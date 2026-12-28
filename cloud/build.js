// Prepares the files Cloudflare serves, plus the first catalogue from seed/catalog.xlsx.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DIST = path.join(__dirname, 'dist');
const X = require('../lib/excel');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
(async () => {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'sample/qaser-tech-sample.xlsx'), path.join(DIST, 'template.xlsx'));
  fs.copyFileSync(require.resolve('exceljs/dist/exceljs.min.js'), path.join(DIST, 'exceljs.min.js'));
  fs.copyFileSync(path.join(__dirname, 'local-excel.js'), path.join(DIST, 'local-excel.js'));
  // The same Excel code as the Node server, wrapped so a plain <script> can load it.
  fs.writeFileSync(path.join(DIST, 'lib.js'), 'window.QTLIB = {};\n' + ['fields', 'normalize', 'shorthand', 'keys', 'excel']
    .map((n) => `QTLIB[${JSON.stringify(n)}] = (() => { const module = { exports: {} }, { require, Buffer } = window.QTNODE;\n${read(`lib/${n}.js`)}\nreturn module.exports; })();\n`).join('\n'));
  fs.writeFileSync(path.join(DIST, 'admin.html'), read('public/admin.html').replace('<script src="/admin.js">', '<script src="/exceljs.min.js"></script><script src="/local-excel.js"></script><script src="/lib.js"></script><script src="/admin.js">'));
  fs.writeFileSync(path.join(DIST, '_headers'), '/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/*\n  X-Content-Type-Options: nosniff\n');
  const own = path.join(ROOT, 'seed/catalog.xlsx');
  let products = [];
  if (fs.existsSync(own)) { const sheets = await X.parseFile(fs.readFileSync(own), own); products = X.buildProducts(sheets, X.guessMapping(sheets)).products.map(({ embedded, ...p }) => p); }
  fs.writeFileSync(path.join(__dirname, 'seed.json'), JSON.stringify(products));
  console.log(`cloud build: ${products.length} laptops`);
})();
