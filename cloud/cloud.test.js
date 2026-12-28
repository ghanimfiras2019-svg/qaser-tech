// Needs the shop's price list in seed/catalog.xlsx (kept out of git).
// Runs the real Worker locally, with a fake image search, and drives the real admin page in a browser.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), PORT = 8791, STUB = 8792, base = `http://127.0.0.1:${PORT}`;
const PNG = Buffer.concat([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), Buffer.alloc(5000)]);
let dev, stub, cookie = '', searches = 0, picked = 0, hits = 0, mode = 'ok', log = '';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const call = async (method, url, body, h = {}) => {
  const raw = Buffer.isBuffer(body);
  const r = await fetch(base + url, { method, headers: { 'X-Admin': '1', cookie, 'Content-Type': 'application/json', ...h }, body: raw ? body : body && JSON.stringify(body) });
  return { status: r.status, headers: r.headers, json: await r.json().catch(() => null) };
};
const settle = async () => { for (let i = 0; i < 500; i++) { const p = (await call('GET', '/api/admin/photos')).json; if (!p.running) return p; await wait(60); } throw new Error('photos never settled'); };

test.before(async () => {
  stub = http.createServer((q, r) => {
    if (q.method === 'POST') { let b = ''; q.on('data', (c) => { b += c; }).on('end', () => {
      if (mode === 'ok' && !(++hits % 9)) { r.writeHead(429); return r.end('{"message":"Rate limit exceeded"}'); }
      searches++;
      if (mode === 'credit') { r.writeHead(400); return r.end('{"message":"Not enough credits"}'); }
      const t = JSON.parse(b).q.replace(' laptop', '');
      r.end(JSON.stringify({ images: /V510/.test(t) ? [] : [0, 1, 2].map((n) => ({ title: t, imageUrl: `http://127.0.0.1:${STUB}/${n}.png`, link: 'https://shop.com/p', domain: 'shop.com', imageWidth: 900, imageHeight: 700 })) }));
    }); return; }
    if (q.url === '/pick.png') picked++;
    if (q.url === '/0.png') { r.writeHead(403); return r.end(); }
    r.end(PNG);
  }).listen(STUB);
  const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' };
  for (const k of Object.keys(env)) if (/_proxy$/i.test(k)) delete env[k];
  dev = spawn(path.join(ROOT, 'node_modules/.bin/wrangler'), ['dev', '--port', PORT, '--ip', '127.0.0.1', '--persist-to', fs.mkdtempSync(path.join(os.tmpdir(), 'qtc-')), '--test-scheduled', '--var', `SERPER_URL:http://127.0.0.1:${STUB}/`, '--var', `PICKS:${JSON.stringify({ 'Dell 3400 laptop': `http://127.0.0.1:${STUB}/pick.png` })}`], { cwd: ROOT, env, detached: true });
  dev.stdout.on('data', (d) => { log += d; }); dev.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 120; i++) { if (await fetch(base + '/api/catalog').then((r) => r.ok, () => false)) return; await wait(250); }
  throw new Error(log);
});
test.after(() => { process.kill(-dev.pid, 'SIGKILL'); stub.close(); });

test('shows the shop details, logo and phone icon', async () => {
  const c = await (await fetch(base + '/api/catalog')).json();
  assert.match(c.settings.address, /الموصل/); assert.match(c.settings.facebook, /facebook\.com/); assert.equal(c.settings.warrantyDays, '10'); assert.equal(c.settings.whatsapp, '9647774089981');
  for (const f of ['/img/ring.webp', '/img/logo.webp', '/manifest.webmanifest']) assert.equal((await fetch(base + f, { redirect: 'manual' })).status, 200, f);
});
test('opens with the shop price list; pages have titles', async () => {
  const c = (await call('GET', '/api/catalog')).json;
  assert.equal(c.products.length, 158); assert.ok(!('key' in c.products[0]));
  const p = c.products.find((x) => x.model === 'Precision 7560');
  const h = await fetch(`${base}/laptop/${p.id}`); assert.equal(h.status, 200); assert.match(await h.text(), /<title>Dell Precision 7560 \| قصر التقنيات/);
  assert.equal((await fetch(base + '/laptop/none')).status, 404);
  assert.match(h.headers.get('content-security-policy'), /default-src 'self'/);
});
test('shared links show the logo, and the small line at the end opens the panel', async () => {
  assert.match(await (await fetch(base + '/')).text(), /og:image" content="http[^"]+\/img\/icon-512\.png"/);
  const { chromium } = require('playwright'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto(base + '/'); await p.click('.copy a'); await p.waitForSelector('#login'); assert.equal(new URL(p.url()).pathname, '/admin'); await b.close();
});
test('admin is closed', async () => {
  for (const [m, u] of [['GET', '/state'], ['GET', '/photos'], ['POST', '/import'], ['POST', '/images'], ['PUT', '/photos/key'], ['PUT', '/settings'], ['PUT', '/password']]) assert.equal((await call(m, '/api/admin' + u, m === 'GET' ? undefined : {})).status, 401, u);
  assert.equal((await call('GET', '/api/admin/state', undefined, { cookie: `qt=${Date.now() + 1e6}.${'a'.repeat(64)}` })).status, 401);
  assert.equal((await call('GET', '/api/admin/state')).json.setup, true);
  assert.equal((await call('POST', '/api/admin/login', { password: '' })).status, 401);
  assert.equal((await call('POST', '/api/admin/setup', { password: 'abc' })).status, 400);
  const { chromium } = require('playwright'), b = await chromium.launch(), p = await b.newPage();
  await p.goto(base + '/admin'); await p.fill('[data-setup]', 'test-password'); await p.click('.login .btn'); await p.waitForSelector('#drop', { timeout: 8000 }); await b.close();
  assert.equal((await call('POST', '/api/admin/setup', { password: 'intruder1' })).status, 409);
  assert.equal((await call('GET', '/api/admin/state')).json.setup, false);
  assert.equal((await call('POST', '/api/admin/login', { password: 'intruder1' })).status, 401);
  assert.equal((await call('POST', '/api/admin/login', { password: 'test-password' }, { 'X-Admin': '' })).status, 403);
  cookie = (await call('POST', '/api/admin/login', { password: 'test-password' })).headers.get('set-cookie').split(';')[0];
  assert.equal((await call('GET', '/api/admin/state')).status, 200);
});
test('changing the password signs other devices out, and only the owner can', async () => {
  const other = (await call('POST', '/api/admin/login', { password: 'test-password' })).headers.get('set-cookie').split(';')[0], mine = cookie;
  assert.equal((await call('PUT', '/api/admin/password', { current: 'wrong-one', password: 'new-password' })).status, 400);
  assert.equal((await call('PUT', '/api/admin/password', { current: 'test-password', password: 'short' })).status, 400);
  const { chromium } = require('playwright'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto(base + '/admin'); await p.fill('[name=password]', 'test-password'); await p.click('.login .btn'); await p.click('[data-tab=settings]');
  await p.fill('[name=current]', 'test-password'); await p.fill('#pass [name=password]', 'new-password'); await p.click('#pass .btn'); await p.waitForFunction(() => /تغيّرت/.test(document.querySelector('#toast').textContent));
  await p.reload(); await p.waitForSelector('#drop'); await b.close();
  for (const c of [other, mine]) assert.equal((await call('GET', '/api/admin/state', undefined, { cookie: c })).status, 401);
  assert.equal((await call('POST', '/api/admin/login', { password: 'test-password' })).status, 401);
  cookie = (await call('POST', '/api/admin/login', { password: 'new-password' })).headers.get('set-cookie').split(';')[0];
  const back = await call('PUT', '/api/admin/password', { current: 'new-password', password: 'test-password' }); assert.equal(back.status, 200);
  cookie = back.headers.get('set-cookie').split(';')[0];
});
test('owner uploads Excel and CSV in the browser, keeps ids, exports, undoes', { timeout: 60000 }, async () => {
  const { chromium } = require('playwright');
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('a');
  ws.addRow(['Brand', 'Model', 'CPU', 'Ram', 'SSD', 'Screen', 'GPU', 'Quantity', 'PRICE', 'الكيبورد']);
  ws.addRow(['DELL', 'PR 7560', 'I7 11TH', 16, 512, 15, '4G EX', 20, 499, 'مضيء']);
  ws.addRow(['DELL', 9999, 'I5 11TH', 8, 256, 14, null, 1, 100, '']);
  ws.addImage(wb.addImage({ buffer: PNG, extension: 'png' }), { tl: { col: 10, row: 2 }, ext: { width: 9, height: 9 } });
  const f = path.join(os.tmpdir(), 'qt-new.xlsx'); await wb.xlsx.writeFile(f);
  const before = (await call('GET', '/api/admin/state')).json.products.find((p) => p.model === 'Precision 7560' && p.price === 520 && p.gpu === '4GB EX' && p.stock === 27);
  const b = await chromium.launch(), p = await b.newPage(); const errors = [];
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto(base + '/admin'); await p.fill('[name=password]', 'test-password'); await p.click('.login .btn');
  await p.setInputFiles('#file', f); await p.waitForSelector('[data-a=publish]');
  assert.match(await p.textContent('.facts'), /2لابتوب في الملف1جديد1موجود/);
  await p.click('[data-a=publish]'); await p.waitForSelector('#plist table');
  let s = (await call('GET', '/api/admin/state')).json;
  assert.equal(s.products.length, 2);
  assert.deepEqual([s.products[0].id, s.products[0].price, s.products[0].stock, s.products[0].extra['الكيبورد']], [before.id, 499, 20, 'مضيء']);
  assert.equal((await fetch(base + s.products[1].image)).headers.get('content-type'), 'image/png');
  await p.click('[data-tab=import]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('a[href$="export.xlsx"]')]);
  const X = require('../lib/excel'), back = await X.parseFile(fs.readFileSync(await dl.path()), 'a.xlsx');
  assert.equal(X.buildProducts(back, X.guessMapping(back)).products[0].key, s.products[0].key);
  await p.setInputFiles('#file', { name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from('\ufeffالماركة;الموديل;السعر\nHP;"Test ""X"" 1";٥٠٠\n') });
  await p.check('[value=merge]'); await p.click('[data-a=publish]'); await p.waitForSelector('#plist table');
  s = (await call('GET', '/api/admin/state')).json; assert.equal(s.products.length, 3); assert.deepEqual([s.products[2].model, s.products[2].price], ['Test "X" 1', 500]);
  await p.click('[data-tab=import]'); await p.setInputFiles('#file', { name: 'x.xlsx', mimeType: 'a/b', buffer: Buffer.from('nope') });
  await p.waitForSelector('#toast.bad');
  await p.click('[data-a=undo]'); await p.waitForFunction(() => /\(2\)/.test(document.querySelector('.tabs').textContent));
  await b.close(); assert.deepEqual(errors, []);
  const seed = require('./seed.json'); assert.equal((await call('POST', '/api/admin/import', { mode: 'replace', products: seed })).json.total, 158);
});
test('photos fill in by themselves from the timer, survive edits at the same time, and stay under control', { timeout: 60000 }, async () => {
  assert.equal(searches, 0);
  const ids = (await call('GET', '/api/admin/state')).json.products;
  await call('PUT', '/api/admin/photos/key', { key: 'k'.repeat(40) });
  await fetch(base + '/__scheduled?cron=*+*+*+*+*');
  await Promise.all(ids.slice(0, 8).map((p, i) => call('PATCH', '/api/admin/products/' + p.id, { price: 1000 + i })));
  const o = await settle(); assert.equal(o.error, '');
  let { products } = (await call('GET', '/api/admin/state')).json;
  assert.deepEqual(products.slice(0, 8).map((p) => p.price), [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007]);
  assert.equal(searches, 122);
  assert.deepEqual([...new Set(products.filter((p) => !p.image).map((p) => p.model))], ['V510']);
  assert.equal((await fetch(base + products[0].image)).status, 200);
  assert.doesNotMatch(JSON.stringify((await call('GET', '/api/catalog')).json) + JSON.stringify(o), /kkkkkk/);
  const picks = async () => (await call('GET', '/api/admin/photos')).json.models.find((m) => m.name === 'Dell 3400');
  for (let i = 0; i < 20 && (await picks()).page; i++) { await fetch(base + '/__scheduled'); await wait(150); }
  assert.equal((await picks()).page, '', 'the checked photo replaces the one the search found');
  const old = products.find((p) => p.model === '3400');
  await call('POST', `/api/admin/products/${old.id}/photo-next`); await fetch(base + '/__scheduled'); await wait(300);
  assert.equal((await picks()).page, 'https://shop.com/p', 'the owner has the last word'); assert.equal(picked, 1);
  const [a, twin] = products.filter((p) => p.model === '3330');
  await call('POST', `/api/admin/products/${twin.id}/image`, PNG);
  assert.equal((await call('POST', `/api/admin/products/${a.id}/photo-next`)).status, 200);
  assert.equal((await call('POST', `/api/admin/products/${a.id}/photo-next`)).status, 404);
  products = (await call('GET', '/api/admin/state')).json.products;
  const [a2, t2] = products.filter((p) => p.model === '3330');
  assert.ok(a2.image && a2.image !== a.image && a2.imageAuto && !t2.imageAuto && t2.image !== a2.image);
  await call('POST', `/api/admin/products/${a.id}/photo-remove`); await settle();
  products = (await call('GET', '/api/admin/state')).json.products;
  assert.deepEqual(products.filter((p) => p.model === '3330').map((p) => p.image), ['', t2.image]);
  mode = 'credit'; await call('POST', '/api/admin/products', { brand: 'HP', model: 'New 77', price: '10' });
  const e = await settle(); assert.match(e.error, /رصيد/);
  const n = searches; await fetch(base + '/__scheduled'); await wait(300); assert.equal(searches, n);
});
test('bad input gets clear answers', async () => {
  const id = (await call('GET', '/api/admin/state')).json.products[0].id;
  assert.equal((await call('POST', `/api/admin/products/${id}/image`, Buffer.from('<svg onload=alert(1)></svg>'))).status, 400);
  assert.equal((await call('PUT', '/api/admin/settings', { whatsapp: '0791234567' })).status, 400);
  assert.equal((await call('PATCH', '/api/admin/products/' + id, { image: 'javascript:alert(1)' })).json.image, '');
  assert.equal((await call('POST', '/api/admin/import', { products: 'x' })).status, 400);
  assert.equal((await call('GET', '/uploads/..%2f..%2fx')).status, 404);
  let s; for (let i = 0; i < 9; i++) s = (await call('POST', '/api/admin/login', { password: 'x' + i })).status;
  assert.equal(s, 429);
});
