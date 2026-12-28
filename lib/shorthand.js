// Spells out the shop's price-list shorthand. Running it twice gives the same result.
const WORDS = { VOSTRO: 'Vostro', GAMING: 'Gaming', NOTEBOOK: 'Notebook', ZBOOK: 'ZBook', FIREFLY: 'Firefly', STUDIO: 'Studio', FURY: 'Fury', IDEAPAD: 'IdeaPad', THINKPAD: 'ThinkPad', CARBON: 'Carbon', EXTREME: 'Extreme', LATITUDE: 'Latitude', INSPIRON: 'Inspiron', PRECISION: 'Precision', ELITEBOOK: 'EliteBook', PROBOOK: 'ProBook' };

function model(brand, m) {
  m = m.replace(/[A-Z]{4,}/g, (w) => WORDS[w] || w).replace(/\b2\s*in\s*1\b/i, '2-in-1');
  if (brand === 'Dell') return m.replace(/^PR\s+/i, 'Precision ');
  // Only number series that belong to a single product line are named.
  if (brand === 'HP') return m.replace(/^(?=8\d\d G\d)/i, 'EliteBook ').replace(/^(?=[46]\d\d G\d)/i, 'ProBook ');
  if (brand === 'Lenovo') return m.replace(/^(?=[LTXEPW]\d)/i, 'ThinkPad ');
  return m;
}

function expand(p) {
  p.model = model(p.brand, p.model);
  if (p.cpu) p.cpu = p.cpu
    .replace(/^(?:core\s+)?i([3579])\s+(\d+)\s*(st|nd|rd|th)$/i, (_, a, n, o) => `Core i${a} ${n}${o.toLowerCase()} Gen`)
    .replace(/^ryzen/i, 'Ryzen').replace(/^xeon/i, 'Xeon');
  let g = p.gpu || '';
  if (/touch/i.test(g)) {
    g = g.replace(/\s*\+?\s*touch\s*/i, '');
    if (!/touch|لمس/i.test(p.screen || '')) p.screen = `${p.screen || ''} Touch`.trim();
  }
  const note = g.match(/^monitor\s+([A-D])$/i);
  if (note) { p.extra['ملاحظة'] = `Monitor ${note[1].toUpperCase()}`; g = ''; }
  const code = g.match(/^(?:ryzen\s*)?(\d{4}[UHX]S?)$/i);
  if (code && /ryzen/i.test(p.cpu || '')) { if (!p.cpu.includes(code[1])) p.cpu += ' ' + code[1].toUpperCase(); g = ''; }
  g = g.replace(/(\d+)\s*GB?\b/gi, '$1GB').replace(/\bex\b/gi, 'EX').trim();
  if (g) p.gpu = g; else delete p.gpu;
  return p;
}
module.exports = { expand };
