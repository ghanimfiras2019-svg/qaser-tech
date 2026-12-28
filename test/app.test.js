const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'qt-'));
process.env.ADMIN_PASSWORD = 'test-password';
process.env.SEED_FILE = path.join(__dirname, '..', 'sample', 'qaser-tech-sample.xlsx');
const ExcelJS = require('exceljs');
const { start } = require('../server');
const { parsePrice, parseStock, derive } = require('../lib/normalize');
const { guessField } = require('../lib/fields');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

let base, cookie = '', srv;
const call = async (method, url, body, h = {}) => {
  const raw = Buffer.isBuffer(body);
  const r = await fetch(base + url, { method, headers: { 'X-Admin': '1', cookie, 'Content-Type': raw ? 'application/octet-stream' : 'application/json', ...h }, body: raw ? body : body && JSON.stringify(body) });
  return { status: r.status, headers: r.headers, json: await r.json().catch(() => null) };
};
const book = async (fn) => { const wb = new ExcelJS.Workbook(); fn(wb); return Buffer.from(await wb.xlsx.writeBuffer()); };
const load = async (buf, mode, name = 'a.xlsx') => { const p = await call('POST', '/api/admin/preview?name=' + name, buf); assert.equal(p.status, 200, JSON.stringify(p.json)); const r = await call('POST', '/api/admin/import/' + p.json.token, { mode }); assert.equal(r.status, 200); return p.json; };
const list = async () => (await call('GET', '/api/catalog')).json.products;

test.before(async () => { srv = await start(0); base = 'http://localhost:' + srv.address().port; });
test.after(() => { srv.close(); fs.rmSync(process.env.DATA_DIR, { recursive: true }); });

test('reads prices, stock and sizes', () => {
  for (const [a, b] of [['1,250.50 JOD', 1250.5], ['٩٥٠ دينار', 950], ['1.250,5', 1250.5], ['$ 1,200', 1200], ['1 200', 1200], ['12,5', 12.5], [700, 700], ['اتصل', null], ['', null]]) assert.equal(parsePrice(a), b, a);
  for (const [a, b] of [[3, 3], ['متوفر', null], ['غير متوفر', 0], ['نفذ', 0], ['٥', 5], ['', null]]) assert.equal(parseStock(a), b, a);
  const d = derive({ ram: '16GB DDR5', storage: '512GB SSD + 1TB HDD', cpu: 'Intel Core i7-13700H', screen: 'FHD 15.6 inch 144Hz' });
  assert.deepEqual([d.ramGb, d.storageGb, d.cpuFamily, d.inch], [16, 1536, 'Core i7', 15.6]);
  assert.equal(derive({ cpu: 'AMD Ryzen AI 9 HX 370' }).cpuFamily, 'Ryzen 9');
});
test('recognises column titles', () => {
  for (const [h, f] of [['السعر بالدينار', 'price'], ['الذاكرة (GB)', 'ram'], ['Price USD', 'price'], ['المعالج', 'cpu'], ['كرت الشاشة', 'gpu'], ['حجم الشاشة', 'screen'], ['السعر قبل الخصم', 'oldPrice'], ['لوحة المفاتيح', null]]) assert.equal(guessField(h), f, h);
});
test('starts with marked sample laptops', async () => { const c = (await call('GET', '/api/catalog')).json; assert.equal(c.sample, true); assert.equal(c.products.length, 16); });
test('admin is closed without the password or the header', async () => {
  assert.equal((await call('GET', '/api/admin/state')).status, 401);
  assert.equal((await call('POST', '/api/admin/preview', PNG)).status, 401);
  assert.equal((await call('GET', '/api/admin/export.xlsx')).status, 401);
  assert.equal((await call('POST', '/api/admin/login', { password: 'no' })).status, 401);
  assert.equal((await call('POST', '/api/admin/login', { password: 'test-password' }, { 'X-Admin': '' })).status, 403);
  const r = await call('POST', '/api/admin/login', { password: 'test-password' });
  cookie = r.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('GET', '/api/admin/state')).status, 200);
});
test('imports a messy Arabic sheet: title row, sections, extra column, embedded picture, formula', async () => {
  const buf = await book((wb) => {
    const ws = wb.addWorksheet('الأسعار');
    ws.addRow(['قائمة أسعار اللابتوبات']); ws.mergeCells('A1:G1'); ws.addRow([]);
    ws.addRow(['اسم الجهاز', 'المعالج', 'الرام', 'الهارد', 'السعر', 'الكمية', 'لوحة المفاتيح']);
    ws.addRow(['Lenovo']); ws.mergeCells('A4:G4');
    ws.addRow(['ThinkPad T14', 'Core i5-1240P', 16, 512, { formula: '400+50', result: 450 }, 2, 'مضيئة']);
    ws.addRow(['HP ProBook 450', 'Core i7-1255U', '٨', '1', '٥٢٠ د.أ', 'نفذ', '']);
    ws.addRow(['', 'Core i3', 4, 128, 100, 1, '']);
    ws.addImage(wb.addImage({ buffer: PNG, extension: 'png' }), { tl: { col: 7, row: 4 }, ext: { width: 20, height: 20 } });
  });
  const pv = await load(buf, 'replace');
  assert.equal(pv.warnings.filter((w) => w.type === 'skipped')[0].row, 7);
  const [a, b, ...rest] = await list();
  assert.equal(rest.length, 0);
  assert.deepEqual([a.brand, a.model, a.ram, a.storage, a.price, a.stock, a.extra['لوحة المفاتيح']], ['Lenovo', 'ThinkPad T14', '16GB', '512GB', 450, 2, 'مضيئة']);
  assert.equal((await fetch(base + a.image)).headers.get('content-type'), 'image/png');
  assert.deepEqual([b.model, b.ram, b.storage, b.price, b.stock], ['ProBook 450', '8GB', '1TB', 520, 0]);
});
test('a new price list keeps ids, photos and hidden; merge keeps the rest; undo works', async () => {
  const before = await list();
  const sheet = (price) => Buffer.from(`\ufeffاسم الجهاز;المعالج;الرام;الهارد;الماركة;السعر\nThinkPad T14;Core i5-1240P;16;512;Lenovo;${price}\nZenbook 14;Ultra 7;16;1;Asus;900\n`);
  const pv = await load(sheet(430), 'merge', 'a.csv');
  assert.deepEqual([pv.added, pv.updated], [1, 1]);
  let now = await list();
  assert.equal(now.length, 3);
  const t14 = now.find((p) => p.model === 'ThinkPad T14');
  assert.deepEqual([t14.id, t14.price, t14.image, t14.extra['لوحة المفاتيح']], [before[0].id, 430, before[0].image, 'مضيئة']);
  await call('PATCH', '/api/admin/products/' + t14.id, { hidden: true });
  await load(sheet(410), 'replace', 'a.csv');
  assert.deepEqual((await list()).map((p) => p.model), ['Zenbook 14']);
  assert.equal((await call('GET', '/api/admin/state')).json.products.find((p) => p.id === t14.id).price, 410);
  await call('POST', '/api/admin/undo');
  assert.equal((await call('GET', '/api/admin/state')).json.products.length, 3);
});
test('changing a column meaning changes the result', async () => {
  const buf = Buffer.from('Model,Price,Net\nX1,100,90\n');
  const p = (await call('POST', '/api/admin/preview?name=a.csv', buf)).json;
  const q = (await call('POST', '/api/admin/preview/' + p.token, { mapping: { Model: 'model', Price: 'ignore', Net: 'price' } })).json;
  assert.deepEqual([p.rows[0].price, q.rows[0].price], [100, 90]);
});
test('exported file imports back to the same laptops', async () => {
  const before = (await call('GET', '/api/admin/state')).json.products;
  const r = await fetch(base + '/api/admin/export.xlsx', { headers: { cookie } });
  const pv = await load(Buffer.from(await r.arrayBuffer()), 'replace');
  assert.deepEqual([pv.updated, pv.missing], [before.length, 0]);
});
test('refuses bad files, pictures and numbers with a clear message', async () => {
  for (const f of [Buffer.from('hello'), Buffer.concat([Buffer.from('PK'), Buffer.alloc(50)]), Buffer.from('d0cf11e0a1b11ae1', 'hex')]) { const r = await call('POST', '/api/admin/preview?name=x.xlsx', f); assert.equal(r.status, 400); assert.ok(r.json.error); }
  const id = (await list())[0].id;
  assert.equal((await call('POST', `/api/admin/products/${id}/image`, Buffer.from('<svg onload=alert(1)></svg>'))).status, 400);
  assert.equal((await call('PUT', '/api/admin/settings', { whatsapp: '0791234567' })).status, 400);
  assert.equal((await call('PUT', '/api/admin/settings', { whatsapp: '+962 79 123 4567' })).json.whatsapp, '962791234567');
});
test('shop details fill old blanks once; what the owner clears stays cleared', () => {
  const { SETTINGS, complete } = require('../lib/settings');
  const old = complete({ whatsapp: '9647700000000', address: '', taglineAr: '', currency: 'IQD' });
  assert.deepEqual([old.whatsapp, old.currency, old.address, old.warrantyDays], ['9647700000000', 'IQD', SETTINGS.address, '10']);
  assert.equal(complete({ ...old, address: '' }).address, '');
  const { rev, ...before } = SETTINGS;
  assert.equal(complete({ ...before, whatsapp: '', address: '' }).whatsapp, '9647774089981');
  assert.equal(complete({ ...before, whatsapp: '', address: '' }).address, '');
  assert.equal(complete({ ...SETTINGS, whatsapp: '' }).whatsapp, '');
});
test('laptop page has its own title, escaped; private files are not served', async () => {
  const p = (await call('POST', '/api/admin/products', { brand: 'X', model: '<img src=x>', price: '5' })).json;
  const html = await (await fetch(base + '/laptop/' + p.id)).text();
  assert.match(html, /<title>X &lt;img src=x&gt; \| قصر التقنيات<\/title>/);
  assert.equal((await fetch(base + '/laptop/none')).status, 404);
  assert.doesNotMatch(await (await fetch(base + '/data/session-secret.txt')).text(), /^[0-9a-f]{64}$/);
});
test('sign-in is limited after repeated wrong passwords', async () => {
  let s; for (let i = 0; i < 9; i++) s = (await call('POST', '/api/admin/login', { password: 'x' + i })).status;
  assert.equal(s, 429);
});
test('reads the shop price list: every row, right totals, shorthand spelled out, stable after export', { skip: !fs.existsSync(path.join(__dirname, '..', 'seed', 'catalog.xlsx')) && 'needs seed/catalog.xlsx' }, async () => {
  const X = require('../lib/excel');
  const read = async (buf) => { const s = await X.parseFile(buf, 'a.xlsx'); return X.buildProducts(s, X.guessMapping(s)); };
  const { products: a, warnings } = await read(fs.readFileSync(path.join(__dirname, '..', 'seed', 'catalog.xlsx')));
  assert.equal(a.length, 158);
  assert.deepEqual(warnings, []);
  assert.equal(a.reduce((n, p) => n + p.stock, 0), 292);
  assert.ok(a.every((p) => p.price > 0 && p.brand && !('SN' in p.extra)));
  const find = (m, f = () => true) => a.find((p) => p.model === m && f(p));
  assert.deepEqual([find('Precision 5550').gpu, find('Precision 5550').screen, find('Precision 5550').cpu], ['4GB EX', '15" Touch', 'Core i7 10th Gen']);
  assert.deepEqual([find('255 G8').cpu, find('255 G8').gpu], ['Ryzen 5 5500U', undefined]);
  assert.equal(find('3330').extra['ملاحظة'], 'Monitor B');
  assert.ok(find('EliteBook 840 G9') && find('ThinkPad X1 Carbon') && find('ZBook Firefly 15 G7') && find('5289 2-in-1'));
  const { products: b } = await read(await X.writeWorkbook(a));
  assert.deepEqual(b.map((p) => p.key), a.map((p) => p.key));
});

test('photo choice: right model only, no parts, stock sites or sibling lines', () => {
  const { rank } = require('../lib/photos');
  const im = (title, domain = 'shop.com', w = 1000, h = 750) => ({ title, domain, imageUrl: `https://${domain}/${encodeURIComponent(title)}.jpg`, link: `https://${domain}/p`, imageWidth: w, imageHeight: h });
  const top = (p, l) => rank(p, l).map((x) => decodeURIComponent(x.url.split('/').pop().replace('.jpg', '')));
  assert.deepEqual(top({ brand: 'HP', model: 'ZBook 15 G3' }, [im('HP ZBook Studio 15 G3'), im('HP ZBook 15 G5'), im('Battery for HP ZBook 15 G3'), im('HP ZBook 15 G3 Mobile Workstation'), im('HP ZBook 15 G3', 'alamy.com'), im('HP ZBook 15 G3 small', 'x.com', 200, 150)]), ['HP ZBook 15 G3 Mobile Workstation', 'HP ZBook Studio 15 G3']);
  assert.deepEqual(top({ brand: 'Lenovo', model: 'ThinkPad L15 G3' }, [im('Lenovo ThinkPad L15 Gen 3'), im('Lenovo ThinkPad L15 Gen 1')]), ['Lenovo ThinkPad L15 Gen 3']);
  assert.equal(top({ brand: 'Dell', model: '5420' }, [im('Dell Precision 5420'), im('Dell Latitude 5420')])[0], 'Dell Latitude 5420');
  assert.equal(top({ brand: 'Dell', model: '3510', cpu: 'Core i5 10th Gen' }, [im('Vostro 3510 Laptop', 'dell.com'), im('Dell Latitude 3510')])[0], 'Dell Latitude 3510');
  assert.deepEqual(top({ brand: 'Dell', model: '5540', cpu: 'Core i5 4th Gen' }, [im('Dell Latitude 5540'), im('Dell Latitude E5540')]), ['Dell Latitude E5540']);
  assert.deepEqual(top({ brand: 'Dell', model: '3595', cpu: 'AMD A9' }, [im('Dell Inspiron 3595')]), ['Dell Inspiron 3595']);
  assert.equal(top({ brand: 'Lenovo', model: 'ThinkPad T14', cpu: 'Core i7 10th Gen' }, [im('ThinkPad T14 Gen 7', 'lenovo.com'), im('Lenovo ThinkPad T14')])[0], 'Lenovo ThinkPad T14');
  assert.equal(top({ brand: 'HP', model: 'ZBook Studio 15 G3' }, [im('HP ZBook 15 G3'), im('HP ZBook Studio G3')])[0], 'HP ZBook Studio G3');
  assert.equal(top({ brand: 'Lenovo', model: 'ThinkPad X1 Carbon', cpu: 'Core i7 8th Gen' }, [im('Lenovo X1 Carbon Gen 13'), im('Lenovo ThinkPad X1 Carbon (6th Gen)')])[0], 'Lenovo ThinkPad X1 Carbon (6th Gen)');
});
test('photo download refuses internal addresses', async () => {
  const { download } = require('../lib/photos');
  for (const u of ['http://127.0.0.1/a.png', 'http://localhost/a.png', 'http://169.254.169.254/x', 'http://[::1]/a', 'file:///etc/passwd']) await assert.rejects(download(u), u);
});
test('photos arrive by themselves, are shared per model, reused, replaceable and never touch manual ones', async () => {
  const ph = require('../lib/photos');
  let searches = 0;
  const pic = (n) => Buffer.concat([PNG, Buffer.from('x' + n)]);
  ph.deps.minBytes = 10;
  ph.deps.search = async (q) => { searches++; const t = q.replace(' laptop', ''); return t.includes('Nope') ? [] : [1, 2, 3].map((n) => ({ title: t, imageUrl: `https://img.com/${n}`, domain: 'img.com', link: 'https://img.com/p', imageWidth: 900, imageHeight: 700 })); };
  ph.deps.download = async (u) => { if (u.endsWith('/1')) throw new Error('403'); return pic(u); };
  const idle = async () => { do await new Promise((r) => setTimeout(r, 20)); while ((await call('GET', '/api/admin/photos')).json.running); };
  const csv = (extra = '') => Buffer.from('Brand,Model,CPU,Price\nDell,5420,I5 11TH,195\nDell,5420,I7 11TH,205\nHP,Nope 1,I5 6TH,90\n' + extra);
  await load(csv(), 'replace', 'a.csv');
  assert.equal(searches, 0);
  assert.equal((await call('PUT', '/api/admin/photos/key', { key: 'short' })).status, 400);
  await call('PUT', '/api/admin/photos/key', { key: 'k'.repeat(40) }); await idle();
  let [a, b, c] = await list();
  assert.equal(searches, 2); assert.ok(a.image && a.imageAuto); assert.equal(a.image, b.image); assert.ok(!c.image);
  assert.doesNotMatch(JSON.stringify((await call('GET', '/api/catalog')).json) + JSON.stringify((await call('GET', '/api/admin/photos')).json), /kkkkkk/);
  await load(csv('Dell,5420,I3 11TH,150\n'), 'replace', 'a.csv'); await idle();
  assert.equal(searches, 2); assert.equal((await list())[3].image, a.image);
  await call('POST', `/api/admin/products/${b.id}/image`, PNG);
  assert.equal((await call('POST', `/api/admin/products/${a.id}/photo-next`)).status, 200);
  let now = await list();
  assert.notEqual(now[0].image, a.image); assert.equal(now[3].image, now[0].image);
  const manual = now[1]; assert.ok(!manual.imageAuto && manual.image !== now[0].image);
  assert.equal((await call('POST', `/api/admin/products/${a.id}/photo-next`)).status, 404);
  assert.equal((await list())[0].image, now[0].image);
  await call('POST', `/api/admin/products/${a.id}/photo-remove`); await call('POST', '/api/admin/photos/run'); await idle();
  now = await list();
  assert.ok(!now[0].image); assert.equal(now[1].image, manual.image);
  ph.deps.search = async () => { throw new ph.Stop('رصيد'); };
  await load(csv('Dell,7420,I5 11TH,200\n'), 'replace', 'a.csv'); await idle();
  assert.equal((await call('GET', '/api/admin/photos')).json.error, 'رصيد');
});
