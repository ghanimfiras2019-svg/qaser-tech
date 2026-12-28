const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./lib/store');
const { FIELDS, FIELD_IDS } = require('./lib/fields');
const { derive, tidy, parsePrice, parseStock } = require('./lib/normalize');
const X = require('./lib/excel');
const photos = require('./lib/photos');

const app = express();
const PUB = path.join(__dirname, 'public');
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY || 'loopback, linklocal, uniquelocal');
app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' https: http: data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  next();
});

/* ---------- admin sign-in ---------- */
const pw = process.env.ADMIN_PASSWORD
  ? { value: process.env.ADMIN_PASSWORD }
  : store.secret('admin-password.txt', () => crypto.randomBytes(9).toString('base64url'));
const SECRET = store.secret('session-secret.txt', () => crypto.randomBytes(32).toString('hex')).value;
const DAY = 864e5;
const hmac = (s) => crypto.createHmac('sha256', SECRET + pw.value).update(s).digest('hex');
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());
const signedIn = (req) => {
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)qt=(\d+)\.([0-9a-f]{64})/);
  return !!m && Number(m[1]) > Date.now() && same(m[2], hmac(m[1]));
};
const tries = new Map();
setInterval(() => { for (const [k, t] of tries) if (t.until < Date.now()) tries.delete(k); }, 6e5).unref();

const admin = express.Router();
// A custom header cannot be sent cross-site without CORS approval, so forged requests stop here.
admin.use((req, res, next) => (req.method !== 'GET' && req.get('X-Admin') !== '1' ? res.status(403).json({ error: 'طلب غير مسموح' }) : next()));
admin.post('/login', express.json({ limit: '4kb' }), (req, res) => {
  const t = tries.get(req.ip);
  if (t && t.n >= 8 && t.until > Date.now()) return res.status(429).json({ error: 'محاولات كثيرة. انتظر 15 دقيقة ثم حاول مجدداً.' });
  if (typeof req.body.password !== 'string' || !same(req.body.password, pw.value)) {
    tries.set(req.ip, { n: (t && t.until > Date.now() ? t.n : 0) + 1, until: Date.now() + 9e5 });
    return res.status(401).json({ error: 'كلمة السر غير صحيحة' });
  }
  tries.delete(req.ip);
  const exp = String(Date.now() + 7 * DAY);
  res.cookie('qt', `${exp}.${hmac(exp)}`, { httpOnly: true, sameSite: 'strict', secure: req.secure, maxAge: 7 * DAY, path: '/' });
  res.json({ ok: true });
});
admin.post('/logout', (req, res) => { res.clearCookie('qt', { path: '/' }); res.json({ ok: true }); });
admin.use((req, res, next) => (signedIn(req) ? next() : res.status(401).json({ error: 'سجّل الدخول أولاً', login: true })));

const adminState = () => {
  const s = store.get();
  return { settings: s.settings, products: s.products, sample: s.sample, updatedAt: s.updatedAt, canUndo: store.hasBackup(), fields: FIELDS.map(({ id, ar, en }) => ({ id, ar, en })) };
};
admin.get('/state', (req, res) => res.json(adminState()));

/* ---------- Excel import: upload -> preview -> confirm ---------- */
const pending = new Map();
setInterval(() => { for (const [k, v] of pending) if (v.at < Date.now() - 36e5) pending.delete(k); }, 6e5).unref();

function cleanMapping(m, sheets) {
  const out = {}, headers = new Set(sheets.flatMap((s) => s.headers).filter(Boolean));
  for (const h of headers) { const f = m && Object.hasOwn(m, h) ? m[h] : 'extra'; out[h] = FIELD_IDS.includes(f) || f === 'ignore' ? f : 'extra'; }
  return out;
}
function preview(token) {
  const { sheets, mapping, name } = pending.get(token);
  const { products, warnings } = X.buildProducts(sheets, mapping);
  const s = store.get();
  const have = new Set(s.sample ? [] : s.products.map((p) => p.key));
  const updated = products.filter((p) => have.has(p.key)).length;
  return {
    token, name, sheets: sheets.map((x) => ({ name: x.name, rows: x.rows.length })), columns: X.columns(sheets, mapping),
    total: products.length, updated, added: products.length - updated, missing: have.size - updated,
    images: products.filter((p) => p.embedded || p.image).length,
    warnings: warnings.slice(0, 100), warningCount: warnings.length,
    rows: products.slice(0, 6).map(({ embedded, key, ...p }) => p),
  };
}
admin.post('/preview', express.raw({ type: () => true, limit: '60mb' }), async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new X.UserError('الملف فارغ');
  const name = String(req.query.name || 'file.xlsx').slice(0, 200);
  const sheets = await X.parseFile(req.body, name);
  const token = crypto.randomBytes(12).toString('hex');
  if (pending.size >= 3) pending.delete(pending.keys().next().value);
  pending.set(token, { at: Date.now(), sheets, name, mapping: X.guessMapping(sheets) });
  res.json(preview(token));
});
const needPending = (req, res, next) => (pending.has(req.params.token) ? next() : res.status(410).json({ error: 'انتهت صلاحية المعاينة. ارفع الملف مرة أخرى.' }));
admin.post('/preview/:token', needPending, express.json(), (req, res) => {
  const p = pending.get(req.params.token);
  p.mapping = cleanMapping(req.body.mapping, p.sheets);
  res.json(preview(req.params.token));
});
admin.post('/import/:token', needPending, express.json(), (req, res) => {
  const { sheets, mapping } = pending.get(req.params.token);
  const { products } = X.buildProducts(sheets, mapping);
  if (!products.length) return res.status(400).json({ error: 'لا يوجد أي لابتوب صالح للإضافة. تأكد من تحديد عمود الموديل.' });
  const s = store.get();
  const old = s.sample ? [] : s.products;
  const byKey = new Map(old.map((p) => [p.key, p]));
  const incoming = products.map(({ embedded, ...p }) => {
    const prev = byKey.get(p.key);
    const img = embedded && store.saveImage(embedded);
    if (img) p.image = img;
    if (!prev) return p;
    // Photos and "hidden" set in the admin panel survive a new upload of the same laptop.
    const kept = { id: prev.id, hidden: prev.hidden, image: p.image || prev.image, imageAuto: !p.image && prev.imageAuto ? true : undefined };
    return req.body.mode === 'merge' ? { ...prev, ...p, extra: { ...prev.extra, ...p.extra }, ...kept } : { ...p, ...kept };
  });
  let next = incoming;
  if (req.body.mode === 'merge') {
    const inc = new Map(incoming.map((p) => [p.key, p]));
    next = [...old.map((p) => { const n = inc.get(p.key); inc.delete(p.key); return n || p; }), ...inc.values()];
  }
  store.backup();
  store.save({ ...s, products: next, sample: false });
  pending.delete(req.params.token);
  photos.kick();
  res.json({ ok: true, total: next.length });
});
admin.post('/undo', (req, res) => (store.restore() ? (photos.kick(), res.json({ ok: true })) : res.status(400).json({ error: 'لا توجد نسخة سابقة' })));

/* ---------- products and settings ---------- */
function applyFields(p, body) {
  for (const f of FIELD_IDS) {
    if (!(f in body)) continue;
    const v = body[f];
    if (f === 'price' || f === 'oldPrice') p[f] = parsePrice(v);
    else if (f === 'stock') p.stock = parseStock(v);
    else if (f === 'image') { if (v === (p.image || '')) continue; delete p.imageAuto; p.image = /^(https?:\/\/|\/uploads\/)/.test(v || '') ? String(v).slice(0, 2000) : ''; }
    else p[f] = tidy(f, String(v ?? '').slice(0, 5000));
  }
  if ('hidden' in body) p.hidden = !!body.hidden;
  return p;
}
admin.post('/products', express.json(), (req, res) => {
  const s = store.get(), p = applyFields({ extra: {} }, req.body);
  if (!p.model) return res.status(400).json({ error: 'اكتب اسم الموديل' });
  p.key = X.keyOf(p);
  if (!s.sample && s.products.some((o) => o.key === p.key)) return res.status(409).json({ error: 'هذا اللابتوب موجود بالفعل بنفس المواصفات' });
  p.id = X.idOf(p.key);
  store.save({ ...s, products: [p, ...(s.sample ? [] : s.products)], sample: false });
  photos.kick();
  res.json(p);
});
const withProduct = (req, res, next) => { req.product = store.get().products.find((p) => p.id === req.params.id); return req.product ? next() : res.status(404).json({ error: 'اللابتوب غير موجود' }); };
const put = (p) => { const s = store.get(); store.save({ ...s, products: s.products.map((o) => (o.id === p.id ? p : o)) }); return p; };
admin.patch('/products/:id', withProduct, express.json(), (req, res) => {
  const p = applyFields({ ...req.product }, req.body);
  if (!p.model) return res.status(400).json({ error: 'اسم الموديل مطلوب' });
  res.json(put(p));
});
admin.delete('/products/:id', withProduct, (req, res) => { const s = store.get(); store.save({ ...s, products: s.products.filter((p) => p.id !== req.product.id) }); res.json({ ok: true }); });
admin.post('/products/:id/image', withProduct, express.raw({ type: () => true, limit: '10mb' }), (req, res) => {
  const image = Buffer.isBuffer(req.body) && store.saveImage(req.body);
  if (!image) return res.status(400).json({ error: 'الصورة يجب أن تكون JPG أو PNG أو WebP' });
  res.json(put({ ...req.product, image, imageAuto: undefined }));
});
admin.get('/photos', (req, res) => res.json(photos.overview()));
admin.put('/photos/key', express.json(), (req, res) => {
  const key = String(req.body.key || '').trim();
  if (key && !/^[\w-]{20,100}$/.test(key)) return res.status(400).json({ error: 'هذا لا يبدو مفتاح Serper. انسخه كاملاً من حسابك.' });
  photos.setKey(key);
  if (key) photos.kick();
  res.json(photos.overview());
});
admin.post('/photos/run', (req, res) => { photos.kick({ retry: true }); res.json(photos.overview()); });
admin.post('/products/:id/photo-next', withProduct, async (req, res) => ((await photos.another(req.product)) ? res.json(photos.overview()) : res.status(404).json({ error: 'لا توجد صور أخرى مناسبة. ارفع صورة من «تعديل».' })));
admin.post('/products/:id/photo-remove', withProduct, (req, res) => { photos.remove(req.product); res.json(photos.overview()); });
admin.put('/settings', express.json(), (req, res) => {
  const s = store.get(), settings = { ...s.settings };
  for (const k of Object.keys(settings)) if (typeof req.body[k] === 'string') settings[k] = req.body[k].trim().slice(0, 300);
  settings.whatsapp = tidy('', settings.whatsapp).replace(/\D/g, '').replace(/^00/, '');
  for (const k of ['instagram', 'facebook']) if (settings[k] && !/^https?:\/\//i.test(settings[k])) settings[k] = 'https://' + settings[k].replace(/^\/+/, '');
  if (settings.whatsapp && (settings.whatsapp.startsWith('0') || settings.whatsapp.length < 9)) return res.status(400).json({ error: 'اكتب رقم الواتساب مع رمز الدولة، مثال: 9647XXXXXXXXX' });
  store.save({ ...s, settings });
  res.json(settings);
});
const sendXlsx = (res, buf, name) => res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${name}"` }).send(buf);
admin.get('/export.xlsx', async (req, res) => sendXlsx(res, await X.writeWorkbook(store.get().products), 'qaser-tech-laptops.xlsx'));
admin.get('/template.xlsx', (req, res) => res.download(path.join(__dirname, 'sample', 'qaser-tech-sample.xlsx'), 'qaser-tech-template.xlsx'));
app.use('/api/admin', admin);

/* ---------- public ---------- */
app.get('/api/catalog', (req, res) => {
  const s = store.get();
  res.set('Cache-Control', 'no-cache').json({
    settings: s.settings, sample: s.sample, updatedAt: s.updatedAt,
    fields: FIELDS.map(({ id, ar, en }) => ({ id, ar, en })),
    products: s.products.filter((p) => !p.hidden).map(({ key, hidden, ...p }) => derive(p)),
  });
});
app.use('/api', (req, res) => res.status(404).json({ error: 'غير موجود' }));
app.use('/uploads', express.static(store.UPLOADS, { immutable: true, maxAge: '365d', fallthrough: false }));
app.get('/admin', (req, res) => res.set('X-Robots-Tag', 'noindex').sendFile(path.join(PUB, 'admin.html')));
app.use('/fonts', express.static(path.join(PUB, 'fonts'), { immutable: true, maxAge: '365d' }));

// Pages are drawn in the browser, but titles are filled here so shared links preview well in WhatsApp.
const html = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shell = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
function page(req, res) {
  const s = store.get();
  const p = req.params.id && s.products.find((x) => x.id === req.params.id && !x.hidden);
  const title = p ? `${p.brand} ${p.model} | قصر التقنيات` : 'قصر التقنيات | QASR AL-TAQANIYAT';
  const desc = p ? [p.cpu, p.ram, p.storage, p.gpu, p.price && `${p.price} ${s.settings.currency}`].filter(Boolean).join(' · ') : (s.settings.taglineAr || 'كل اللابتوبات المتوفرة لدينا بمواصفاتها وأسعارها.');
  const pic = p ? p.image : '/img/icon-512.png', img = pic && pic.startsWith('/') ? `${req.protocol}://${req.get('host')}${pic}` : pic;
  const meta = `<title>${html(title)}</title>\n<meta name="description" content="${html(desc)}">\n<meta property="og:title" content="${html(title)}">\n<meta property="og:description" content="${html(desc)}">${img ? `\n<meta property="og:image" content="${html(img)}">` : ''}`;
  res.status(req.params.id && !p ? 404 : 200).set('Cache-Control', 'no-cache').type('html').send(shell.replace(/<title>.*<\/title>/, () => meta));
}
app.get(['/', '/compare', '/laptop/:id'], page);
app.use(express.static(PUB, { index: false }));
app.use((req, res) => res.redirect('/'));

app.use((err, req, res, next) => {
  if (err instanceof X.UserError) return res.status(400).json({ error: err.message });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'الملف كبير جداً' });
  if (err.status && err.status < 500) return res.status(err.status).json({ error: 'طلب غير صالح' });
  console.error(err);
  res.status(500).json({ error: 'حدث خطأ في الخادم' });
});
// Express 4 does not catch async errors by itself.
for (const layer of admin.stack) if (layer.route) for (const h of layer.route.stack) {
  const fn = h.handle;
  if (fn.constructor.name === 'AsyncFunction') h.handle = (req, res, next) => fn(req, res, next).catch(next);
}

async function start(port = process.env.PORT || 3000) {
  if (!store.get().updatedAt) {
    // First run only: load the shop's own price list, or clearly marked sample laptops without one.
    const own = path.join(__dirname, 'seed', 'catalog.xlsx'), demo = path.join(__dirname, 'sample', 'qaser-tech-sample.xlsx');
    const f = process.env.SEED_FILE || (fs.existsSync(own) ? own : demo);
    if (fs.existsSync(f)) {
      const sheets = await X.parseFile(fs.readFileSync(f), f);
      store.save({ ...store.get(), products: X.buildProducts(sheets, X.guessMapping(sheets)).products, sample: f.endsWith('qaser-tech-sample.xlsx') });
    }
  }
  return new Promise((ok) => {
    const srv = app.listen(port, () => {
      console.log(`QASER TECH   http://localhost:${srv.address().port}\nAdmin        http://localhost:${srv.address().port}/admin`);
      if (pw.fresh) console.log(`Admin password (saved in ${path.join(store.DIR, 'admin-password.txt')}): ${pw.value}`);
      photos.kick();
      ok(srv);
    });
  });
}
if (require.main === module) start();
module.exports = { app, start };
