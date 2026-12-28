const ExcelJS = require('exceljs');
const { FIELDS, FIELD_IDS, fold, guessField, knownBrand, brandFromModel } = require('./fields');
const { parsePrice, parseStock, tidy } = require('./normalize');
const { expand } = require('./shorthand');
const { keyOf, idOf } = require('./keys');

const ROW_NUMBER = new Set(['sn', 's n', 'no', 'serial', 'serial number', 'م', 'ت', 'الرقم', 'تسلسل', 'التسلسل', 'الرقم التسلسلي']);
const TOTAL = /^(grand )?total$|^(المجموع|الاجمالي|مجموع)( |$)/;

const MAX_ROWS = 20000, MAX_COLS = 80;

function cellValue(cell) {
  let v = cell.value;
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    if ('result' in v || 'formula' in v || 'sharedFormula' in v) v = v.result;
    if (v && v.richText) v = v.richText.map((t) => t.text).join('');
    else if (v && v.hyperlink) {
      const t = v.text && v.text.richText ? v.text.richText.map((x) => x.text).join('') : String(v.text ?? '');
      v = /^https?:/i.test(v.hyperlink) && !/^https?:/i.test(t) ? { text: t, url: v.hyperlink } : t;
    } else if (v && v.error) v = '';
  }
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'boolean') return v ? 'نعم' : 'لا';
  if (typeof v === 'string') return v.trim();
  return v ?? '';
}
const text = (v) => (v && typeof v === 'object' ? v.text : String(v ?? ''));

async function readWorkbook(buffer, filename) {
  const wb = new ExcelJS.Workbook();
  const isZip = buffer[0] === 0x50 && buffer[1] === 0x4b;
  if (isZip) await wb.xlsx.load(buffer);
  else if (buffer.length > 3 && buffer.readUInt32BE(0) === 0xd0cf11e0) {
    throw new UserError('هذا ملف Excel قديم (‎.xls) أو محمي بكلمة سر. افتحه في Excel واحفظه بصيغة ‎.xlsx ثم ارفعه.');
  } else if (/\.csv$/i.test(filename)) {
    const { Readable } = require('stream');
    let s = buffer.toString('utf8').replace(/^\ufeff/, '');
    if (s.includes('\ufffd')) s = new TextDecoder('windows-1256').decode(buffer);
    const first = s.split('\n', 1)[0];
    const delimiter = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    // Keep text as typed: the default parser would turn "11-12" into a date.
    await wb.csv.read(Readable.from([s]), { map: (v) => v, parserOptions: { delimiter } });
  } else throw new UserError('الملف ليس بصيغة Excel. الصيغ المقبولة: ‎.xlsx و ‎.csv');
  return wb;
}

class UserError extends Error {}

// Sheet -> { name, headers, rows:[{n, cells, image}] }. The header row is found by content, so title rows above it are fine.
function readSheet(wb, ws) {
  const lastCol = Math.min(ws.columnCount, MAX_COLS), lastRow = Math.min(ws.rowCount, MAX_ROWS);
  const rowCells = (n) => { const r = ws.getRow(n); return Array.from({ length: lastCol }, (_, i) => cellValue(r.getCell(i + 1))); };
  let head = null;
  for (let n = 1; n <= Math.min(lastRow, 15); n++) {
    const cells = rowCells(n);
    const score = new Set(cells.map((c) => guessField(text(c))).filter(Boolean)).size;
    if (score >= 2 && (!head || score > head.score)) head = { n, cells, score };
  }
  if (!head) return null;
  const seen = {};
  const headers = head.cells.map((c) => {
    const h = text(c).replace(/\s+/g, ' ').trim();
    if (!h) return '';
    seen[h] = (seen[h] || 0) + 1;
    return seen[h] > 1 ? `${h} (${seen[h]})` : h;
  });
  const images = {};
  for (const im of ws.getImages ? ws.getImages() : []) {
    const media = wb.getImage(im.imageId);
    const r = Math.floor((im.range.tl.nativeRow ?? im.range.tl.row)) + 1;
    if (media && media.buffer && !images[r]) images[r] = Buffer.from(media.buffer);
  }
  const rows = [];
  let section = null;
  for (let n = head.n + 1; n <= lastRow; n++) {
    const cells = rowCells(n);
    const filled = cells.filter((c) => text(c) !== '');
    if (!filled.length) continue;
    // A lone (or merged-across) value is a section title such as "HP", not a laptop.
    if (new Set(filled.map(text)).size === 1 && headers.filter(Boolean).length > 2) { section = knownBrand(text(filled[0])); continue; }
    rows.push({ n, cells, image: images[n] || null, section });
  }
  return { name: ws.name, headers, rows };
}

async function parseFile(buffer, filename) {
  let wb;
  try { wb = await readWorkbook(buffer, filename); }
  catch (e) { if (e instanceof UserError) throw e; throw new UserError('تعذّرت قراءة الملف. تأكد أنه يفتح في Excel وأنه غير تالف.'); }
  const sheets = wb.worksheets.filter((w) => w.state === 'visible' || !w.state).map((w) => readSheet(wb, w)).filter((s) => s && s.rows.length);
  if (!sheets.length) throw new UserError('لم أجد جدول لابتوبات في الملف. يجب أن يحتوي صفاً فيه عناوين الأعمدة مثل: الموديل، المعالج، السعر.');
  return sheets;
}

function guessMapping(sheets) {
  const mapping = {};
  for (const s of sheets) {
    const used = new Set(s.headers.map((h) => mapping[h]).filter(Boolean));
    // Exact titles claim their field first, so "Price" beats "Price note".
    const order = s.headers.filter(Boolean).map((h) => ({ h, f: guessField(h) })).sort((a, b) => fold(a.h).length - fold(b.h).length);
    for (const { h, f } of order) {
      if (h in mapping) continue;
      // Row counters and serial numbers are for the shop, not for customers.
      mapping[h] = f && !used.has(f) ? f : ROW_NUMBER.has(fold(h)) || h === '#' ? 'ignore' : 'extra';
      if (f) used.add(f);
    }
  }
  return mapping;
}

function columns(sheets, mapping) {
  const out = new Map();
  for (const s of sheets) s.headers.forEach((h, i) => {
    if (!h) return;
    const c = out.get(h) || { header: h, field: mapping[h], samples: [] };
    for (const r of s.rows) { if (c.samples.length >= 3) break; const t = text(r.cells[i]); if (t && !c.samples.includes(t)) c.samples.push(t.slice(0, 60)); }
    out.set(h, c);
  });
  return [...out.values()];
}

function buildProducts(sheets, mapping) {
  const products = [], warnings = [], count = {};
  for (const s of sheets) {
    const sheetBrand = knownBrand(s.name);
    for (const r of s.rows) {
      if (r.cells.some((c) => TOTAL.test(fold(text(c))))) continue;
      const p = { extra: {} };
      s.headers.forEach((h, i) => {
        const f = mapping[h], raw = r.cells[i], t = text(raw);
        if (!h || !f || f === 'ignore' || t === '') return;
        if (f === 'price' || f === 'oldPrice') p[f] = parsePrice(typeof raw === 'number' ? raw : t);
        else if (f === 'stock') p.stock = parseStock(typeof raw === 'number' ? raw : t);
        else if (f === 'image') { const u = raw && raw.url ? raw.url : t; if (/^https?:\/\//i.test(u)) p.image = u; }
        else if (FIELD_IDS.includes(f)) {
          p[f] = tidy(f, t);
          // An "SSD" column says what the number is. 500GB is a hard-disk size, so it stays unlabelled.
          if (f === 'storage' && fold(h) === 'ssd' && /^\d+(GB|TB)$/.test(p[f]) && p[f] !== '500GB') p[f] += ' SSD';
        }
        else p.extra[h] = raw && raw.url && !t ? raw.url : t;
      });
      const where = { sheet: s.name, row: r.n };
      if (!p.model) { warnings.push({ ...where, type: 'skipped', text: 'بدون اسم موديل، لن يُضاف' }); continue; }
      p.brand = (p.brand && (knownBrand(p.brand) || p.brand)) || brandFromModel(p.model) || r.section || sheetBrand || '';
      // "HP EliteBook 840" with brand HP reads better as "EliteBook 840".
      if (p.brand && fold(p.model).startsWith(fold(p.brand) + ' ')) p.model = p.model.slice(p.brand.length).trim();
      expand(p);
      if (!p.price) warnings.push({ ...where, type: 'price', text: `${p.brand} ${p.model}: بدون سعر، سيظهر «اسأل عن السعر»` });
      if (p.oldPrice && p.price && p.oldPrice <= p.price) delete p.oldPrice;
      let key = keyOf(p);
      count[key] = (count[key] || 0) + 1;
      if (count[key] > 1) {
        warnings.push({ ...where, type: 'duplicate', text: `${p.brand} ${p.model}: مكرر في الملف، سيظهر مرتين` });
        key += '#' + count[key];
      }
      p.key = key; p.id = idOf(key);
      if (r.image) p.embedded = r.image;
      products.push(p);
    }
  }
  return { products, warnings };
}

async function writeWorkbook(products) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Laptops', { views: [{ state: 'frozen', ySplit: 1, rightToLeft: true }] });
  const extras = [...new Set(products.flatMap((p) => Object.keys(p.extra || {})))];
  const wide = { model: 30, cpu: 26, gpu: 24, storage: 16, description: 48, image: 34, screen: 22 };
  ws.columns = [...FIELDS.map((f) => ({ header: f.ar, key: f.id, width: wide[f.id] || 15 })), ...extras.map((h, i) => ({ header: h, key: 'x' + i, width: 18 }))];
  for (const p of products) {
    const row = {};
    for (const f of FIELDS) row[f.id] = p[f.id] ?? '';
    if (!/^https?:/.test(row.image)) row.image = '';
    extras.forEach((h, i) => { row['x' + i] = (p.extra || {})[h] ?? ''; });
    ws.addRow(row);
  }
  const head = ws.getRow(1);
  head.height = 24;
  head.eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF5E1237' } }; c.alignment = { vertical: 'middle' }; });
  ws.autoFilter = { from: 'A1', to: { row: 1, column: ws.columnCount } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

module.exports = { parseFile, guessMapping, columns, buildProducts, writeWorkbook, keyOf, idOf, UserError };
