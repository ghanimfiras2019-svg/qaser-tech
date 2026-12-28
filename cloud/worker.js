// The shop's server on Cloudflare's free plan: D1 keeps the catalogue, KV keeps the photos.
import crypto from 'node:crypto';
import seed from './seed.json';
import fieldsLib from '../lib/fields.js';
import normalize from '../lib/normalize.js';
import keys from '../lib/keys.js';
import shop from '../lib/settings.js';
import photoRank from '../lib/photo-rank.js';
import photoPicks from '../lib/photo-picks.js';

const { FIELDS, FIELD_IDS } = fieldsLib, { derive, tidy, parsePrice, parseStock } = normalize, { keyOf, idOf } = keys, { choices, queryOf } = photoRank, PICKS_ALL = photoPicks.PICKS;
const { SETTINGS, complete } = shop;
const fields = FIELDS.map(({ id, ar, en }) => ({ id, ar, en }));
const DAY = 864e5;

class Fail extends Error { constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; } }
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' https: http: data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
};
const json = (v, status = 200, h = {}) => new Response(typeof v === 'string' ? v : JSON.stringify(v), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...HEADERS, ...h } });

/* ---------- storage ---------- */
const publish = (s) => JSON.stringify({ settings: s.settings, sample: false, fields, products: s.products.filter((p) => !p.hidden).map(({ key, hidden, ...p }) => derive(p)) });
async function init(db) {
  const s = { settings: SETTINGS, products: seed };
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT, pub TEXT, ver INTEGER DEFAULT 1)'),
    db.prepare('CREATE TABLE IF NOT EXISTS photos (q TEXT PRIMARY KEY, image TEXT DEFAULT \'\', page TEXT DEFAULT \'\', list TEXT DEFAULT \'[]\', next INTEGER DEFAULT 0, off INTEGER DEFAULT 0, todo INTEGER DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS tries (ip TEXT PRIMARY KEY, n INTEGER, until INTEGER)'),
    db.prepare('INSERT OR IGNORE INTO kv (k, v, pub) VALUES (\'state\', ?, ?)').bind(JSON.stringify(s), publish(s)),
    db.prepare('INSERT OR IGNORE INTO kv (k, v) VALUES (\'lock\', \'0\')'),
    db.prepare('INSERT OR IGNORE INTO kv (k, v) VALUES (\'session\', ?)').bind(crypto.randomBytes(32).toString('hex')),
  ]);
}
async function row(db, k, cols = 'v, ver') {
  const q = () => db.prepare(`SELECT ${cols} FROM kv WHERE k = ?`).bind(k).first();
  try { return await q(); } catch (e) { if (!/no such table/i.test(String(e))) throw e; await init(db); return q(); }
}
const get = async (db, k) => (await row(db, k))?.v ?? '';
const set = (db, k, v) => db.prepare('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(k, v).run();
// What visitors get, ready-made. The first read after an update fills in shop details that did not exist before.
async function catalog(db) {
  const { pub } = await row(db, 'state', 'pub');
  if (pub.includes('"rev":2')) return pub;
  return publish(await change(db, (s) => ({ ...s, settings: complete(s.settings) })));
}
const state = async (db) => JSON.parse(await get(db, 'state'));
// Photos arrive in the background while the owner edits, so a write only lands on the version it was based on.
async function change(db, fn) {
  for (let i = 0; i < 8; i++) {
    const r = await row(db, 'state'), old = JSON.parse(r.v), next = await fn(old);
    if (!next) return old;
    const text = JSON.stringify(next);
    if (text.length > 9e5) throw new Fail(413, 'القائمة كبيرة جداً على الاستضافة المجانية');
    const w = await db.prepare('UPDATE kv SET v = ?, pub = ?, ver = ver + 1 WHERE k = \'state\' AND ver = ?').bind(text, publish(next), r.ver).run();
    if (w.meta.changes) return next;
  }
  throw new Fail(409, 'الموقع مشغول. حاول مرة أخرى.');
}

/* ---------- pictures ---------- */
const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
function imageType(b) {
  const t = (i, n) => String.fromCharCode(...b.subarray(i, i + n));
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  if (b[0] === 0x89 && t(1, 3) === 'PNG') return 'png';
  if (t(0, 4) === 'RIFF' && t(8, 4) === 'WEBP') return 'webp';
  return t(0, 3) === 'GIF' ? 'gif' : null;
}
async function saveImage(env, buf) {
  const ext = imageType(new Uint8Array(buf));
  if (!ext) return '';
  const name = crypto.randomBytes(9).toString('hex') + '.' + ext;
  await env.IMAGES.put(name, buf);
  return '/uploads/' + name;
}
async function body(req, limit) {
  if (Number(req.headers.get('content-length')) > limit) throw new Fail(413, 'الملف كبير جداً');
  const b = await req.arrayBuffer();
  if (b.byteLength > limit) throw new Fail(413, 'الملف كبير جداً');
  return b;
}
const readJson = async (req, limit = 3e6) => { try { return JSON.parse(new TextDecoder().decode(await body(req, limit))) || {}; } catch (e) { if (e instanceof Fail) throw e; throw new Fail(400, 'طلب غير صالح'); } };

/* ---------- automatic photos ---------- */
class Pause extends Error { constructor(m, wait) { super(m); this.wait = wait; } }
const serperKey = async (env) => env.SERPER_API_KEY || get(env.DB, 'serper');
async function search(env, key, q, tries = 3) {
  const r = await fetch(env.SERPER_URL || 'https://google.serper.dev/images', { method: 'POST', headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ q, num: 20 }), signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!r) throw new Pause('تعذّر الاتصال بخدمة البحث. سيعيد الموقع المحاولة وحده.', 6e5);
  if (r.ok) return (await r.json()).images || [];
  const t = await r.text();
  if (/credit/i.test(t)) throw new Pause('انتهى رصيد البحث في Serper. اشحنه ثم اضغط «ابحث الآن».', DAY);
  // Serper allows 5 searches a second: wait a moment rather than give up.
  if (r.status === 429 && tries) { await new Promise((ok) => setTimeout(ok, 1100 + Math.random() * 900)); return search(env, key, q, tries - 1); }
  if (r.status === 401 || r.status === 403) throw new Pause('مفتاح Serper غير صحيح. انسخه مجدداً من حسابك.', 30 * DAY);
  throw new Pause('خدمة البحث مشغولة. سيعيد الموقع المحاولة وحده.', 6e5);
}
async function take(env, e, tries) {
  e.image = ''; e.page = '';
  while (e.next < e.list.length && tries-- > 0) {
    const c = e.list[e.next++];
    try {
      const r = await fetch(c.url, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'image/jpeg,image/png,image/webp' }, signal: AbortSignal.timeout(10000) });
      if (!r.ok || Number(r.headers.get('content-length')) > 6e6) { await r.body?.cancel(); continue; }
      const buf = await r.arrayBuffer();
      if (buf.byteLength < 4000 || buf.byteLength > 6e6) continue;
      const image = await saveImage(env, buf);
      if (image) { e.image = image; e.page = c.page; return; }
    } catch { /* site refused: use the next picture */ }
  }
}
const savePhoto = (db, q, e) => db.prepare('INSERT INTO photos (q, image, page, list, next, off, todo) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT (q) DO UPDATE SET image = ?2, page = ?3, list = ?4, next = ?5, off = ?6, todo = ?7')
  .bind(q, e.image, e.page, JSON.stringify(e.list), e.next, e.off ? 1 : 0, !e.image && !e.off && e.next < e.list.length ? 2 : 0).run();
// found: Map(query -> image address, or '' to clear). Photos the owner chose are never touched.
const apply = (db, found) => change(db, (s) => {
  let changed = false;
  const products = s.products.map((p) => {
    const q = queryOf(p);
    if (!found.has(q) || (p.image && !p.imageAuto) || (p.image || '') === found.get(q)) return p;
    changed = true;
    const { imageAuto, ...rest } = p, image = found.get(q);
    return image ? { ...rest, image, imageAuto: true } : { ...rest, image: '' };
  });
  return changed ? { ...s, products } : null;
});
async function plan(env, s) {
  const { results } = await env.DB.prepare('SELECT q, image, page, off, todo, next, json_array_length(list) AS n FROM photos').all();
  const known = new Map(results.map((r) => [r.q, r])), need = [...new Set(s.products.filter((p) => !p.image).map(queryOf))];
  const pause = JSON.parse(await get(env.DB, 'pause') || 'null');
  return { known, need, todo: need.filter((q) => !known.has(q) || known.get(q).todo), key: await serperKey(env), error: pause && pause.until > Date.now() ? pause.m : '' };
}
// Puts the hand-checked photos in place of automatic ones, once each: what the owner changes afterwards stays.
async function usePicks(env, s) {
  const PICKS = env.PICKS ? JSON.parse(env.PICKS) : PICKS_ALL; // replaced in tests
  const db = env.DB, todo = [...new Set(s.products.filter((p) => !p.image || p.imageAuto).map(queryOf))].filter((q) => PICKS[q]);
  if (!todo.length) return false;
  // Only after the search: a new model gets its checked photo there, along with others to choose from.
  const searched = new Set((await db.prepare('SELECT q FROM photos').all()).results.map((r) => r.q));
  const done = JSON.parse(await get(db, 'picks') || '{}'), left = todo.filter((q) => searched.has(q) && done[q] !== PICKS[q] && !(done[q] >= 3)).slice(0, 4), found = new Map();
  if (!left.length) return false;
  const now = Date.now(), lock = await db.prepare('UPDATE kv SET v = ? WHERE k = \'lock\' AND CAST(v AS INTEGER) < ?').bind(String(now + 9e4), now).run();
  if (!lock.meta.changes) return false; // a search is running: next minute
  try {
    for (const q of left) {
      const r = await db.prepare('SELECT * FROM photos WHERE q = ?').bind(q).first(), old = JSON.parse(r.list);
      if (r.off || old.some((x) => x.url === PICKS[q])) { done[q] = PICKS[q]; continue; }
      const e = { list: [{ url: PICKS[q], page: '' }, ...old.filter((x) => x.url !== PICKS[q])], next: 0 };
      await take(env, e, 1);
      if (!e.image) { done[q] = (Number(done[q]) || 0) + 1; continue; }
      await savePhoto(db, q, e); found.set(q, e.image); done[q] = PICKS[q];
    }
    if (found.size) await apply(db, found);
    await set(db, 'picks', JSON.stringify(done));
  } finally { await set(db, 'lock', '0'); }
  return true;
}
// One small step: a few models each time, called every minute and while the owner watches the photos tab.
async function tick(env) {
  const db = env.DB, now = Date.now();
  let s = await state(db);
  if (await usePicks(env, s)) s = await state(db);
  if (!s.products.some((p) => !p.image)) return;
  const { known, need, todo, key, error } = await plan(env, s);
  const found = new Map(need.filter((q) => known.get(q)?.image).map((q) => [q, known.get(q).image]));
  if (key && !error && todo.length) {
    const lock = await db.prepare('UPDATE kv SET v = ? WHERE k = \'lock\' AND CAST(v AS INTEGER) < ?').bind(String(now + 9e4), now).run();
    if (lock.meta.changes) {
      try {
        const about = new Map(s.products.map((p) => [queryOf(p), p]));
        await Promise.all(todo.slice(0, 4).map(async (q) => {
          const more = known.get(q)?.todo === 2;
          const e = more ? { list: JSON.parse((await db.prepare('SELECT list FROM photos WHERE q = ?').bind(q).first()).list), next: known.get(q).next } : { list: choices(about.get(q), await search(env, key, q)), next: 0 };
          await take(env, e, 5);
          await savePhoto(db, q, e);
          if (e.image) found.set(q, e.image);
        }));
      } catch (e) { await set(db, 'pause', JSON.stringify({ m: e instanceof Pause ? e.message : 'توقف البحث بسبب خطأ. سيعيد الموقع المحاولة وحده.', until: Date.now() + (e.wait || 6e5) })); if (!(e instanceof Pause)) console.error(e); }
      finally { await set(db, 'lock', '0'); }
    }
  }
  if (found.size) await apply(db, found);
}
async function overview(env) {
  const s = await state(env.DB), { known, todo, key, error } = await plan(env, s), m = new Map();
  for (const p of s.products) { const q = queryOf(p), e = known.get(q); if (!m.has(q)) m.set(q, { id: p.id, name: `${p.brand} ${p.model}`.trim(), image: p.image || '', auto: !!p.imageAuto, page: p.imageAuto && e ? e.page : '', more: !!e && e.next < e.n, off: !!(e && e.off), searched: !!e && !e.todo }); }
  return { running: !!key && !error && todo.length > 0, done: m.size - todo.length, total: m.size, error, hasKey: !!key, fromEnv: !!env.SERPER_API_KEY, models: [...m.values()] };
}

/* ---------- admin ---------- */
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest('hex');
// The password is chosen on the first visit to /admin. Setting ADMIN_PASSWORD in Cloudflare overrides it, for example after forgetting it.
const digest = async (env, password) => hmac(await get(env.DB, 'session'), 'password:' + password);
const passwordDigest = async (env) => (env.ADMIN_PASSWORD ? digest(env, env.ADMIN_PASSWORD) : get(env.DB, 'password'));
const sign = async (env, s) => hmac(await get(env.DB, 'session') + await passwordDigest(env), s);
async function session(env, url) {
  const exp = String(Date.now() + 7 * DAY);
  return json({ ok: true }, 200, { 'Set-Cookie': `qt=${exp}.${await sign(env, exp)}; Path=/; Max-Age=604800; HttpOnly; SameSite=Strict${url.protocol === 'https:' ? '; Secure' : ''}` });
}
const strong = (p) => { if (typeof p !== 'string' || p.length < 8) throw new Fail(400, 'اختر كلمة سر من 8 أحرف أو أكثر'); };
// Sessions are signed with the password, so a new one signs every other device out.
async function changePassword(req, env, url) {
  if (env.ADMIN_PASSWORD) throw new Fail(400, 'كلمة السر محددة في Cloudflare، غيّرها من هناك');
  const { current, password } = await readJson(req, 4096), old = await passwordDigest(env);
  if (typeof current !== 'string' || !same(await digest(env, current), old)) throw new Fail(400, 'كلمة السر الحالية غير صحيحة');
  strong(password);
  const w = await env.DB.prepare('UPDATE kv SET v = ? WHERE k = \'password\' AND v = ?').bind(await digest(env, password), old).run();
  if (!w.meta.changes) throw new Fail(409, 'تغيّرت كلمة السر من جهاز آخر');
  return session(env, url);
}
async function setup(req, env, url) {
  const { password } = await readJson(req, 4096);
  strong(password);
  const taken = new Fail(409, 'كلمة السر محددة مسبقاً. حدّث الصفحة وسجّل الدخول.');
  if (await passwordDigest(env)) throw taken;
  const w = await env.DB.prepare('INSERT OR IGNORE INTO kv (k, v) VALUES (\'password\', ?)').bind(await digest(env, password)).run();
  if (!w.meta.changes) throw taken;
  return session(env, url);
}
async function login(req, env, url) {
  const good = await passwordDigest(env);
  if (!good) throw new Fail(401, 'اختر كلمة سر أولاً', { login: true, setup: true });
  const { password } = await readJson(req, 4096), ip = req.headers.get('cf-connecting-ip') || '?', now = Date.now();
  await row(env.DB, 'lock');
  const t = await env.DB.prepare('SELECT n, until FROM tries WHERE ip = ?').bind(ip).first(), n = t && t.until > now ? t.n : 0;
  if (n >= 8) throw new Fail(429, 'محاولات كثيرة. انتظر 15 دقيقة ثم حاول مجدداً.');
  if (typeof password !== 'string' || !same(await digest(env, password), good)) {
    await env.DB.batch([env.DB.prepare('DELETE FROM tries WHERE until < ?').bind(now), env.DB.prepare('INSERT INTO tries VALUES (?1, 1, ?2) ON CONFLICT (ip) DO UPDATE SET n = n + 1, until = ?2').bind(ip, now + 9e5)]);
    throw new Fail(401, 'كلمة السر غير صحيحة');
  }
  await env.DB.prepare('DELETE FROM tries WHERE ip = ?').bind(ip).run();
  return session(env, url);
}
async function signedIn(req, env) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)qt=(\d+)\.([0-9a-f]{64})/);
  return !!m && !!(await passwordDigest(env)) && Number(m[1]) > Date.now() && same(m[2], await sign(env, m[1]));
}
const okImage = (v) => (/^(https?:\/\/|\/uploads\/)/.test(v || '') ? String(v).slice(0, 2000) : '');
function edit(p, b) {
  for (const f of FIELD_IDS) {
    if (!(f in b)) continue;
    const v = b[f];
    if (f === 'price' || f === 'oldPrice') p[f] = parsePrice(v);
    else if (f === 'stock') p.stock = parseStock(v);
    else if (f === 'image') { if (v !== (p.image || '')) { delete p.imageAuto; p.image = okImage(v); } }
    else p[f] = tidy(f, String(v ?? '').slice(0, 5000));
  }
  if ('hidden' in b) p.hidden = !!b.hidden;
  if (!p.model) throw new Fail(400, 'اسم الموديل مطلوب');
  return p;
}
function clean(b) {
  const p = edit({ extra: {} }, Object.fromEntries(Object.entries(b).filter(([k, v]) => FIELD_IDS.includes(k) && v != null && v !== '')));
  for (const [k, v] of Object.entries(b.extra || {}).slice(0, 80)) p.extra[String(k).slice(0, 100)] = String(v).slice(0, 2000);
  p.key = String(b.key || keyOf(p)).slice(0, 1000); p.id = idOf(p.key);
  return p;
}
async function importFile(env, { mode, products }) {
  if (!Array.isArray(products) || !products.length) throw new Fail(400, 'لا يوجد أي لابتوب صالح للإضافة. تأكد من تحديد عمود الموديل.');
  const inc = products.map(clean);
  let before;
  const s = await change(env.DB, (s) => {
    before = s.products;
    const old = new Map(s.products.map((p) => [p.key, p]));
    const next = inc.map((p) => {
      const o = old.get(p.key); if (!o) return p;
      const kept = { id: o.id, hidden: o.hidden, image: p.image || o.image, imageAuto: !p.image && o.imageAuto ? true : undefined };
      return mode === 'merge' ? { ...o, ...p, extra: { ...o.extra, ...p.extra }, ...kept } : { ...p, ...kept };
    });
    if (mode !== 'merge') return { ...s, products: next };
    const m = new Map(next.map((p) => [p.key, p]));
    return { ...s, products: [...s.products.map((p) => { const n = m.get(p.key); m.delete(p.key); return n || p; }), ...m.values()] };
  });
  await set(env.DB, 'previous', JSON.stringify(before));
  return { ok: true, total: s.products.length };
}
async function admin(req, env, ctx, url) {
  const path = url.pathname.slice('/api/admin'.length), is = (m, p) => req.method === m && path === p, db = env.DB;
  // A custom header cannot be sent cross-site without CORS approval, so forged requests stop here.
  if (req.method !== 'GET' && req.headers.get('X-Admin') !== '1') throw new Fail(403, 'طلب غير مسموح');
  if (is('POST', '/login')) return login(req, env, url);
  if (is('POST', '/setup')) return setup(req, env, url);
  if (is('POST', '/logout')) return json({ ok: true }, 200, { 'Set-Cookie': 'qt=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict' });
  if (!(await signedIn(req, env))) throw new Fail(401, 'سجّل الدخول أولاً', { login: true, setup: !(await passwordDigest(env)) });
  const work = () => ctx.waitUntil(tick(env).catch((e) => console.error(e)));

  if (is('PUT', '/password')) return changePassword(req, env, url);
  if (is('GET', '/state')) { const s = await state(db); return json({ ...s, settings: complete(s.settings), sample: false, fields, canPassword: !env.ADMIN_PASSWORD, canUndo: !!(await get(db, 'previous')) }); }
  if (is('GET', '/template.xlsx')) { const r = await env.ASSETS.fetch(new URL('/template.xlsx', url)); return new Response(r.body, { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="qaser-tech-template.xlsx"' } }); }
  if (is('POST', '/images')) { const image = await saveImage(env, await body(req, 1e7)); if (!image) throw new Fail(400, 'الصورة يجب أن تكون JPG أو PNG أو WebP'); return json({ image }); }
  if (is('POST', '/import')) { const r = await importFile(env, await readJson(req)); work(); return json(r); }
  if (is('POST', '/undo')) {
    const prev = await get(db, 'previous'); if (!prev) throw new Fail(400, 'لا توجد نسخة سابقة');
    await change(db, (s) => ({ ...s, products: JSON.parse(prev) })); await set(db, 'previous', ''); work(); return json({ ok: true });
  }
  if (is('PUT', '/settings')) {
    const b = await readJson(req);
    return json((await change(db, (s) => {
      const n = complete(s.settings);
      for (const k of Object.keys(SETTINGS)) if (typeof b[k] === 'string') n[k] = b[k].trim().slice(0, 300);
      n.whatsapp = tidy('', n.whatsapp).replace(/\D/g, '').replace(/^00/, '');
      for (const k of ['instagram', 'facebook']) if (n[k] && !/^https?:\/\//i.test(n[k])) n[k] = 'https://' + n[k].replace(/^\/+/, '');
      if (n.whatsapp && (n.whatsapp.startsWith('0') || n.whatsapp.length < 9)) throw new Fail(400, 'اكتب رقم الواتساب مع رمز الدولة، مثال: 9647XXXXXXXXX');
      return { ...s, settings: n };
    })).settings);
  }
  if (is('GET', '/photos')) { const o = await overview(env); if (o.running) work(); return json(o); }
  if (is('PUT', '/photos/key')) {
    const key = String((await readJson(req)).key || '').trim();
    if (key && !/^[\w-]{20,100}$/.test(key)) throw new Fail(400, 'هذا لا يبدو مفتاح Serper. انسخه كاملاً من حسابك.');
    await set(db, 'serper', key); await set(db, 'pause', ''); work(); return json(await overview(env));
  }
  if (is('POST', '/photos/run')) { await db.prepare('UPDATE photos SET todo = 1 WHERE image = \'\' AND off = 0').run(); await set(db, 'pause', ''); work(); return json(await overview(env)); }
  if (is('POST', '/products')) {
    const p = clean(await readJson(req));
    await change(db, (s) => { if (s.products.some((o) => o.key === p.key)) throw new Fail(409, 'هذا اللابتوب موجود بالفعل بنفس المواصفات'); return { ...s, products: [p, ...s.products] }; });
    work(); return json(p);
  }
  const m = path.match(/^\/products\/([0-9a-f]{10})(?:\/(image|photo-next|photo-remove))?$/);
  if (!m) throw new Fail(404, 'غير موجود');
  const [, id, act] = m, find = (s) => s.products.find((p) => p.id === id) || (() => { throw new Fail(404, 'اللابتوب غير موجود'); })();
  const put = async (fn) => find(await change(db, (s) => { const n = fn({ ...find(s) }); return { ...s, products: s.products.map((o) => (o.id === id ? n : o)) }; }));
  if (req.method === 'PATCH' && !act) { const b = await readJson(req); return json(await put((p) => edit(p, b))); }
  if (req.method === 'DELETE' && !act) { await change(db, (s) => (find(s), { ...s, products: s.products.filter((p) => p.id !== id) })); return json({ ok: true }); }
  if (req.method !== 'POST') throw new Fail(404, 'غير موجود');
  if (act === 'image') { const image = await saveImage(env, await body(req, 1e7)); if (!image) throw new Fail(400, 'الصورة يجب أن تكون JPG أو PNG أو WebP'); return json(await put((p) => ({ ...p, image, imageAuto: undefined }))); }
  const q = queryOf(find(await state(db))), r = await db.prepare('SELECT * FROM photos WHERE q = ?').bind(q).first();
  const e = r ? { ...r, list: JSON.parse(r.list) } : { list: [], next: 0, image: '', page: '' };
  if (act === 'photo-remove') { Object.assign(e, { image: '', page: '', off: 1 }); await savePhoto(db, q, e); await apply(db, new Map([[q, '']])); return json(await overview(env)); }
  if (act === 'photo-next') {
    const old = { image: e.image, page: e.page };
    await take(env, e, 10);
    const got = !!e.image; if (!got) Object.assign(e, old);
    await savePhoto(db, q, e);
    if (!got) throw new Fail(404, 'لا توجد صور أخرى مناسبة. ارفع صورة من «تعديل».');
    await apply(db, new Map([[q, e.image]])); return json(await overview(env));
  }
  throw new Fail(404, 'غير موجود');
}

/* ---------- public ---------- */
const html = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function page(env, url) {
  const shell = await (await env.ASSETS.fetch(new URL('/index.html', url))).text(), id = url.pathname.startsWith('/laptop/') ? url.pathname.split('/')[2] : '';
  const c = JSON.parse(await catalog(env.DB)), p = id && c.products.find((x) => x.id === id);
  const title = p ? `${p.brand} ${p.model} | قصر التقنيات` : 'قصر التقنيات | QASR AL-TAQANIYAT';
  const desc = p ? [p.cpu, p.ram, p.storage, p.gpu, p.price && `${p.price} ${c.settings.currency}`].filter(Boolean).join(' · ') : (c.settings.taglineAr || 'كل اللابتوبات المتوفرة لدينا بمواصفاتها وأسعارها.');
  const img = p ? p.image && new URL(p.image, url).href : new URL('/img/icon-512.png', url).href;
  const meta = `<title>${html(title)}</title>\n<meta name="description" content="${html(desc)}">\n<meta property="og:title" content="${html(title)}">\n<meta property="og:description" content="${html(desc)}">${img ? `\n<meta property="og:image" content="${html(img)}">` : ''}`;
  return new Response(shell.replace(/<title>.*<\/title>/, () => meta), { status: id && !p ? 404 : 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ...HEADERS } });
}
async function route(req, env, ctx) {
  const url = new URL(req.url), path = url.pathname;
  if (path.startsWith('/api/admin/')) return admin(req, env, ctx, url);
  if (path === '/api/catalog') return json(await catalog(env.DB), 200, { 'Cache-Control': 'no-cache' });
  if (path.startsWith('/api/')) throw new Fail(404, 'غير موجود');
  if (path.startsWith('/uploads/')) {
    const name = path.slice(9), ext = name.split('.').pop();
    if (!/^[0-9a-f]+\.(jpg|png|webp|gif)$/.test(name)) return new Response('', { status: 404 });
    const hit = await caches.default.match(req); if (hit) return hit;
    const b = await env.IMAGES.get(name, 'stream');
    if (!b) return new Response('', { status: 404 });
    const r = new Response(b, { headers: { 'Content-Type': TYPES[ext], 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
    ctx.waitUntil(caches.default.put(req, r.clone()));
    return r;
  }
  if (path === '/admin' || path === '/admin.html') { const r = await env.ASSETS.fetch(new URL('/admin.html', url)); return new Response(r.body, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex', ...HEADERS } }); }
  if (path === '/' || path === '/compare' || /^\/laptop\/[^/]+$/.test(path)) return page(env, url);
  return Response.redirect(new URL('/', url).href, 302);
}
export default {
  async fetch(req, env, ctx) {
    try { return await route(req, env, ctx); }
    catch (e) { if (e instanceof Fail) return json({ error: e.message, ...e.extra }, e.status); console.error(e); return json({ error: 'حدث خطأ في الخادم' }, 500); }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(tick(env)); },
};
