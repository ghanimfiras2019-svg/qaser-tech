const { digits } = require('./fields');

// "1,250.00 JOD" -> 1250, "1.250,50" -> 1250.5, "٩٥٠" -> 950
function parsePrice(v) {
  if (typeof v === 'number') return v > 0 && isFinite(v) ? v : null;
  const m = digits(v ?? '').replace(/(\d)\s+(?=\d{3}(\D|$))/g, '$1').match(/\d[\d.,]*/);
  if (!m) return null;
  let s = m[0].replace(/[.,]+$/, '');
  const dot = s.lastIndexOf('.'), com = s.lastIndexOf(',');
  if (dot >= 0 && com >= 0) s = dot > com ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
  else if (com >= 0) s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (/^\d{1,3}(\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return n > 0 && isFinite(n) ? n : null;
}

// Number of units, or null when only "available" is known.
function parseStock(v) {
  if (v === '' || v == null) return null;
  if (typeof v === 'number') return Math.max(0, Math.floor(v));
  const s = digits(v).trim().toLowerCase();
  if (/^-?\d+(\.\d+)?/.test(s)) return Math.max(0, Math.floor(parseFloat(s)));
  if (/غير متوفر|غير متاح|نفذ|نفد|انتهى|^لا$|^no$|out|sold|unavailable|false/.test(s)) return 0;
  return null;
}

const bareNumber = (s) => /^\d+(\.\d+)?$/.test(s);
function tidy(field, value) {
  const s = digits(value ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (bareNumber(s)) {
    const n = Number(s);
    if (field === 'ram') return `${n}GB`;
    if (field === 'storage') return n < 16 ? `${n}TB` : `${n}GB`;
    if (field === 'screen') return `${n}"`;
  }
  return field === 'description' || field === 'warranty' ? String(value).trim() : s;
}

function gb(text, sum) {
  const all = [...digits(text || '').matchAll(/(\d+(?:\.\d+)?)\s*(tb|t\b|تيرا|gb|g\b|جيجا|جيغا|غيغا)/gi)]
    .map((m) => Number(m[1]) * (/^(t|تيرا)/i.test(m[2]) ? 1024 : 1));
  if (!all.length) return null;
  return sum ? all.reduce((a, b) => a + b, 0) : all[0];
}

function cpuFamily(cpu) {
  const s = digits(cpu || '');
  let m;
  if ((m = s.match(/ultra\s*([579])/i))) return `Core Ultra ${m[1]}`;
  if ((m = s.match(/\bi\s?-?([3579])\b/i))) return `Core i${m[1]}`;
  if ((m = s.match(/ryzen\s*(?:ai\s*)?(?:max\+?\s*)?([3579])\b/i))) return `Ryzen ${m[1]}`;
  if ((m = s.match(/\bm([1-9])\b/i))) return `Apple M${m[1]}`;
  if ((m = s.match(/core\s*([3579])\b/i))) return `Core ${m[1]}`;
  if ((m = s.match(/snapdragon|celeron|pentium|xeon|athlon/i))) return m[0][0].toUpperCase() + m[0].slice(1).toLowerCase();
  if ((m = s.match(/\bamd a\d+/i))) return 'AMD A';
  return null;
}

function cpuGen(cpu) {
  const s = digits(cpu || '');
  const said = s.match(/(\d{1,2})\s*(?:st|nd|rd|th)\b/i);
  if (said) return Number(said[1]);
  const m = s.match(/\bi[3579]-?\s?(\d{4,5})/i);
  return m ? Number(m[1].length === 5 || /^1[0-4]/.test(m[1]) ? m[1].slice(0, 2) : m[1][0]) : null;
}

// Values used for filtering and sorting, computed from the text in the sheet.
function derive(p) {
  const inch = digits(p.screen || '').match(/(?:^|\D)(1[0-9](?:\.\d+)?)(?!\d)/);
  return { ...p, ramGb: gb(p.ram, false), storageGb: gb(p.storage, true), cpuFamily: cpuFamily(p.cpu), cpuGen: cpuGen(p.cpu), gpuGb: gb(p.gpu, false), inch: inch ? Number(inch[1]) : null };
}

module.exports = { parsePrice, parseStock, tidy, derive, cpuFamily, cpuGen, gb };
