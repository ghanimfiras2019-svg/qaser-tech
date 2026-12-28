// Finds a photo for every laptop without one: Google Images (through serper.dev) -> best match -> saved on our server.
const fs = require('fs'), path = require('path'), http = require('http'), https = require('https'), dns = require('dns'), net = require('net');
const store = require('./store');
const { rank, choices, queryOf } = require('./photo-rank');

const KEY_FILE = path.join(store.DIR, 'serper-key.txt'), CACHE = path.join(store.DIR, 'photos.json');
const getKey = () => process.env.SERPER_API_KEY || (fs.existsSync(KEY_FILE) ? fs.readFileSync(KEY_FILE, 'utf8').trim() : '');
const setKey = (k) => { if (k) fs.writeFileSync(KEY_FILE, k, { mode: 0o600 }); else fs.rmSync(KEY_FILE, { force: true }); };

// One entry per model, so variants share a photo and a weekly re-upload costs no new searches.
let cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const saveCache = () => { fs.writeFileSync(CACHE + '.tmp', JSON.stringify(cache)); fs.renameSync(CACHE + '.tmp', CACHE); };

/* ---------- network ---------- */
class Stop extends Error {}
async function search(q, tries = 3) {
  const r = await fetch('https://google.serper.dev/images', { method: 'POST', headers: { 'X-API-KEY': getKey(), 'Content-Type': 'application/json' }, body: JSON.stringify({ q, num: 20 }), signal: AbortSignal.timeout(20000) });
  if (r.ok) return (await r.json()).images || [];
  const body = await r.text();
  if (/credit/i.test(body)) throw new Stop('انتهى رصيد البحث في Serper. اشحنه ثم اضغط «ابحث الآن».');
  if (r.status === 401 || r.status === 403) throw new Stop('مفتاح Serper غير صحيح. انسخه مجدداً من حسابك.');
  if (r.status === 429 && tries) { await new Promise((ok) => setTimeout(ok, 1100 + Math.random() * 900)); return search(q, tries - 1); }
  if (r.status === 429) throw new Stop('طلبات كثيرة على Serper. حاول بعد دقائق.');
  throw new Error('search ' + r.status);
}

// Image addresses come from strangers, so the server must never be tricked into calling its own network.
const blocked = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]) blocked.addSubnet(a, n, 'ipv4');
const publicIp = (ip) => net.isIPv4(ip) && !blocked.check(ip, 'ipv4');
const lookup = (host, opt, cb) => dns.lookup(host, { family: 4, all: true }, (e, list) => {
  if (e) return cb(e);
  if (!list.length || !list.every((x) => publicIp(x.address))) return cb(new Error('private address'));
  return opt.all ? cb(null, list) : cb(null, list[0].address, 4);
});
function download(url, hops = 3) {
  return new Promise((ok, no) => {
    const u = new URL(url), host = u.hostname.replace(/^\[|\]$/g, '');
    if (!/^https?:$/.test(u.protocol) || (net.isIP(host) && !publicIp(host))) return no(new Error('address refused'));
    const req = (u.protocol === 'https:' ? https : http).get(u, { lookup, headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'image/jpeg,image/png,image/webp' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        if (!hops) return no(new Error('too many redirects'));
        try { return download(new URL(res.headers.location, u).href, hops - 1).then(ok, no); } catch (e) { return no(e); }
      }
      if (res.statusCode !== 200) { res.resume(); return no(new Error('status ' + res.statusCode)); }
      const parts = []; let size = 0;
      res.on('data', (c) => { size += c.length; if (size > 8e6) req.destroy(new Error('too big')); else parts.push(c); });
      res.on('end', () => ok(Buffer.concat(parts)));
      res.on('error', no);
    });
    const timer = setTimeout(() => req.destroy(new Error('timeout')), 15000);
    req.on('error', no).on('close', () => clearTimeout(timer));
  });
}
const deps = { search, download, minBytes: 4000 };

/* ---------- work ---------- */
// Try candidates in order until one really downloads as a picture.
async function take(entry) {
  entry.image = ''; entry.page = '';
  while (entry.next < entry.list.length) {
    const c = entry.list[entry.next++];
    try {
      const buf = await deps.download(c.url);
      const image = buf.length >= deps.minBytes && store.saveImage(buf);
      if (image) { entry.image = image; entry.page = c.page; break; }
    } catch { /* site refused or picture gone: use the next one */ }
  }
}
const wants = (p) => !p.image || p.imageAuto;
function apply(q) {
  const s = store.get(), e = cache[q];
  let changed = false;
  const products = s.products.map((p) => {
    if (queryOf(p) !== q || !wants(p) || (p.image || '') === (e.image || '')) return p;
    changed = true;
    const { imageAuto, ...rest } = p;
    return e.image ? { ...rest, image: e.image, imageAuto: true } : { ...rest, image: '' };
  });
  if (changed) store.save({ ...s, products });
}

const status = { running: false, done: 0, total: 0, error: '' };
let again = false;
async function run({ retry = false } = {}) {
  if (status.running) { again = true; return; }
  const s = store.get();
  if (s.sample) return;
  if (retry) for (const e of Object.values(cache)) if (!e.image && !e.off) e.stale = true;
  const queries = [...new Set(s.products.filter((p) => !p.image).map(queryOf))];
  for (const q of queries) if (cache[q] && cache[q].image) apply(q);
  const todo = queries.filter((q) => !cache[q] || cache[q].stale);
  if (!getKey() || !todo.length) return;
  const about = new Map(s.products.map((p) => [queryOf(p), p]));
  Object.assign(status, { running: true, done: 0, total: todo.length, error: '' });
  let failed = 0;
  const worker = async () => {
    while (todo.length && !status.error) {
      const q = todo.shift();
      try {
        const e = { list: choices(about.get(q), await deps.search(q)), next: 0 };
        await take(e);
        cache[q] = e; saveCache(); apply(q);
        status.done++;
      } catch (err) {
        if (err instanceof Stop) status.error = err.message;
        else { console.error('photo:', q, err.message); if (++failed >= 5) status.error = 'تعذّر الاتصال بخدمة البحث. حاول لاحقاً.'; }
      }
    }
  };
  try { await Promise.all([worker(), worker(), worker()]); } finally { status.running = false; }
  if (again) { again = false; if (!status.error) return run(); }
}
const kick = (o) => { run(o).catch((e) => { status.running = false; status.error = 'توقف البحث بسبب خطأ في الخادم.'; console.error(e); }); };

async function another(p) {
  const q = queryOf(p), e = cache[q];
  if (!e || e.next >= e.list.length) return false;
  const old = { image: e.image, page: e.page };
  await take(e);
  if (!e.image) Object.assign(e, old); // nothing left: keep what we had
  saveCache(); apply(q);
  return e.image !== old.image;
}
function remove(p) {
  const q = queryOf(p);
  cache[q] = { list: [], next: 0, ...cache[q], image: '', page: '', off: true };
  saveCache(); apply(q);
}
function overview() {
  const ps = store.get().products, m = new Map();
  for (const p of ps) { const q = queryOf(p), e = cache[q]; if (!m.has(q)) m.set(q, { id: p.id, name: `${p.brand} ${p.model}`.trim(), image: p.image || '', auto: !!p.imageAuto, page: p.imageAuto && e ? e.page : '', more: !!(e && e.next < e.list.length), off: !!(e && e.off), searched: !!e }); }
  return { ...status, hasKey: !!getKey(), fromEnv: !!process.env.SERPER_API_KEY, models: [...m.values()] };
}
module.exports = { kick, run, another, remove, overview, setKey, rank, download, deps, Stop };
