'use strict';
// Free servers allow very little computing per request, so the admin's browser does the Excel work.
class Bytes extends Uint8Array {
  readUInt32BE(i) { return new DataView(this.buffer, this.byteOffset).getUint32(i); }
  toString() { return new TextDecoder().decode(this); }
  static from(x) { if (x instanceof ArrayBuffer) return new Bytes(x); const b = new Bytes(x.length); b.set(x); return b; }
}
window.QTNODE = {
  Buffer: Bytes,
  // The server works out the real ids; here only the keys matter.
  require: (n) => (n === 'exceljs' ? window.ExcelJS : n === 'crypto' ? { createHash: () => ({ update() { return this; }, digest: () => '' }) } : window.QTLIB[n.replace('./', '')]),
};
(() => {
  let pend = null;
  function csv(bytes) {
    let s = new TextDecoder().decode(bytes).replace(/^\ufeff/, '');
    if (s.includes('\ufffd')) s = new TextDecoder('windows-1256').decode(bytes);
    const first = s.split('\n', 1)[0], sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = [[]]; let cell = '', quoted = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quoted) { if (c === '"') { if (s[i + 1] === '"') { cell += c; i++; } else quoted = false; } else cell += c; }
      else if (c === '"' && !cell) quoted = true;
      else if (c === sep) { rows.at(-1).push(cell); cell = ''; }
      else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
      else cell += c;
    }
    rows.at(-1).push(cell);
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Sheet1');
    rows.forEach((r) => ws.addRow(r));
    return wb.xlsx.writeBuffer();
  }
  function preview(S) {
    const { sheets, mapping, name } = pend, { products, warnings } = QTLIB.excel.buildProducts(sheets, mapping);
    const have = new Set(S.products.map((p) => p.key)), updated = products.filter((p) => have.has(p.key)).length;
    return { token: 'local', name, sheets: sheets.map((s) => ({ name: s.name, rows: s.rows.length })), columns: QTLIB.excel.columns(sheets, mapping), total: products.length, updated, added: products.length - updated, missing: have.size - updated, images: products.filter((p) => p.embedded || p.image).length, warnings: warnings.slice(0, 100), warningCount: warnings.length, rows: products.slice(0, 6) };
  }
  async function send(method, url, body, type) {
    const r = await fetch('/api/admin' + url, { method, headers: { 'X-Admin': '1', 'Content-Type': type }, body }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'حدث خطأ غير متوقع');
    return j;
  }
  // Returns undefined for anything the server should answer itself.
  window.QTLocal = async (method, url, body, S) => {
    if (url.startsWith('/preview?')) {
      const name = new URLSearchParams(url.split('?')[1]).get('name');
      let bytes = Bytes.from(await body.arrayBuffer());
      if (/\.csv$/i.test(name) && !(bytes[0] === 0x50 && bytes[1] === 0x4b)) bytes = Bytes.from(await csv(bytes));
      const sheets = await QTLIB.excel.parseFile(bytes, name);
      pend = { sheets, name, mapping: QTLIB.excel.guessMapping(sheets) };
      return preview(S);
    }
    if (url === '/preview/local') { pend.mapping = body.mapping; return preview(S); }
    if (url === '/import/local') {
      const { products } = QTLIB.excel.buildProducts(pend.sheets, pend.mapping);
      for (const p of products) if (p.embedded) { p.image = (await send('POST', '/images', p.embedded, 'application/octet-stream').catch(() => ({}))).image || p.image; delete p.embedded; }
      const r = await send('POST', '/import', JSON.stringify({ mode: body.mode, products }), 'application/json');
      pend = null;
      return r;
    }
  };
  document.addEventListener('click', async (e) => {
    if (!e.target.closest('a[href="/api/admin/export.xlsx"]')) return;
    e.preventDefault();
    const s = await fetch('/api/admin/state').then((r) => r.json());
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([await QTLIB.excel.writeWorkbook(s.products)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.download = 'qaser-tech-laptops.xlsx'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
})();
