'use strict';
(() => {
const T = {
  ar: {
    search: 'ابحث بالاسم أو المعالج أو أي مواصفة', wa: 'واتساب', call: 'اتصل بنا', other: 'English', sample: 'هذه لابتوبات وأسعار تجريبية للعرض فقط.',
    name: 'قصر التقنيات', field: 'ما اختصاصك؟', budget: 'ميزانيتك', upToN: (n) => 'حتى ' + n, close: 'إغلاق', shop: 'المتجر', contact: 'تواصل', contactUs: 'تواصل معنا', map: 'افتح الخريطة', fb: 'فيسبوك', orderFb: 'اطلب عبر فيسبوك', pasteFb: 'نُسخت تفاصيل اللابتوب، الصقها في الرسالة',
    use: { eng: ['هندسة ورسم', '16GB وكرت شاشة'], design: ['تصميم ومونتاج', 'كرت شاشة 4GB أو أكثر'], code: ['برمجة', '16GB وأكثر'], study: ['دراسة', 'اقتصادي، الجيل 7 فأحدث'], office: ['مكتب ومحاسبة', 'Core i5 وشاشة 15"'], light: ['سفر وتنقل', 'شاشة 14" أو أصغر'] },
    warranty: (n) => `ضمان ${n} ${n >= 3 && n <= 10 ? 'أيام' : 'يوماً'}`, warrantyOn: 'على أجهزة اللابتوب', sale: 'بيع مفرد وجملة', saleOn: 'أسعار خاصة لكميات الجملة',
    show: (n) => n === 0 ? 'لا يوجد مطابق' : n === 1 ? 'اعرض اللابتوب المطابق' : n === 2 ? 'اعرض اللابتوبين المطابقين' : n <= 10 ? `اعرض ${n} لابتوبات` : `اعرض ${n} لابتوب`,
    count: (n) => n === 1 ? 'لابتوب واحد' : n === 2 ? 'لابتوبان' : n >= 3 && n <= 10 ? `${n} لابتوبات` : `${n} لابتوب`,
    clear: 'ابدأ من جديد', filters: 'التصفية', sort: 'الترتيب', sorts: { '': 'المتوفر أولاً', asc: 'السعر: الأقل أولاً', desc: 'السعر: الأعلى أولاً', ram: 'الذاكرة الأكبر', off: 'أكبر خصم' },
    f: { brand: 'الماركة', category: 'الفئة', condition: 'الحالة', cpu: 'المعالج', gen: 'جيل المعالج', ram: 'الذاكرة', storage: 'التخزين', inch: 'حجم الشاشة', gpu: 'كرت الشاشة', vram: 'ذاكرة كرت الشاشة' }, gen: (n) => 'الجيل ' + n, price: 'السعر', upTo: 'حتى', onlyStock: 'المتوفر فقط',
    inStock: 'متوفر', left: (n) => n === 1 ? 'بقيت قطعة واحدة' : n === 2 ? 'بقيت قطعتان' : `بقيت ${n} قطع`, out: 'غير متوفر حالياً', ask: 'اسأل عن السعر',
    none: 'لا يوجد لابتوب بهذه المواصفات', noneHint: 'خفّف أحد الشروط، أو ابدأ البحث من جديد.', emptyShop: 'لم تُضف لابتوبات بعد', emptyHint: 'تابعنا قريباً.', more: 'اعرض المزيد',
    back: 'كل اللابتوبات', order: 'اطلب عبر واتساب', share: 'انسخ الرابط', copied: 'تم نسخ الرابط', cmp: 'قارن', cmpGo: 'قارن الآن', cmpTitle: 'مقارنة', cmpMax: 'يمكنك مقارنة 4 لابتوبات كحد أقصى', cmpEmpty: 'لم تختر لابتوبات للمقارنة', cmpHint: 'اضغط «قارن» على لابتوبين أو أكثر من القائمة.', cmpOne: 'اختر لابتوباً آخر للمقارنة', remove: 'إزالة', touch: 'شاشة لمس', illus: 'الصورة توضيحية للموديل، وقد يختلف شكل الجهاز قليلاً.', specs: 'المواصفات', like: 'قريبة منه', missing: 'هذا اللابتوب لم يعد معروضاً',
    msg: (n, p, u) => `مرحباً، أريد الاستفسار عن هذا اللابتوب:\n${n}${p ? '\nالسعر: ' + p : ''}\n${u}`, fail: 'تعذّر تحميل اللابتوبات', failHint: 'تأكد من اتصالك بالإنترنت ثم أعد المحاولة.', retry: 'أعد المحاولة', visit: 'العنوان', hours: 'ساعات العمل',
  },
  en: {
    search: 'Search by name, processor or any spec', wa: 'WhatsApp', call: 'Call us', other: 'العربية', sample: 'These laptops and prices are samples for demonstration only.',
    name: 'QASR AL-TAQANIYAT', field: 'What do you do?', budget: 'Your budget', upToN: (n) => 'Up to ' + n, close: 'Close', shop: 'Shop', contact: 'Contact', contactUs: 'Contact us', map: 'Open map', fb: 'Facebook', orderFb: 'Order on Facebook', pasteFb: 'Laptop details copied. Paste them in your message.',
    use: { eng: ['Engineering', '16GB and graphics card'], design: ['Design and video', '4GB graphics or more'], code: ['Programming', '16GB or more'], study: ['Study', 'Low price, Gen 7 or newer'], office: ['Office work', 'Core i5, 15" screen'], light: ['Travel', '14" screen or smaller'] },
    warranty: (n) => `${n}-day warranty`, warrantyOn: 'on every laptop', sale: 'Retail and wholesale', saleOn: 'Special prices for bulk orders',
    show: (n) => n === 0 ? 'No match' : `Show ${n} laptop${n > 1 ? 's' : ''}`, count: (n) => `${n} laptop${n === 1 ? '' : 's'}`,
    clear: 'Start over', filters: 'Filters', sort: 'Sort', sorts: { '': 'In stock first', asc: 'Price: low to high', desc: 'Price: high to low', ram: 'Most memory', off: 'Biggest discount' },
    f: { brand: 'Brand', category: 'Category', condition: 'Condition', cpu: 'Processor', gen: 'Processor generation', ram: 'Memory', storage: 'Storage', inch: 'Screen size', gpu: 'Graphics', vram: 'Graphics memory' }, gen: (n) => 'Gen ' + n, price: 'Price', upTo: 'Up to', onlyStock: 'In stock only',
    inStock: 'In stock', left: (n) => `${n} left`, out: 'Out of stock', ask: 'Ask for price',
    none: 'No laptop matches these specs', noneHint: 'Relax one of the filters, or start over.', emptyShop: 'No laptops added yet', emptyHint: 'Check back soon.', more: 'Show more',
    back: 'All laptops', order: 'Order on WhatsApp', share: 'Copy link', copied: 'Link copied', cmp: 'Compare', cmpGo: 'Compare now', cmpTitle: 'Compare', cmpMax: 'You can compare up to 4 laptops', cmpEmpty: 'No laptops picked to compare', cmpHint: 'Tick “Compare” on two or more laptops in the list.', cmpOne: 'Pick another laptop to compare', remove: 'Remove', touch: 'Touch screen', illus: 'Photo shows the model; the actual unit may look slightly different.', specs: 'Specifications', like: 'Similar laptops', missing: 'This laptop is no longer listed',
    msg: (n, p, u) => `Hello, I'd like to ask about this laptop:\n${n}${p ? '\nPrice: ' + p : ''}\n${u}`, fail: 'Could not load the laptops', failHint: 'Check your connection and try again.', retry: 'Try again', visit: 'Address', hours: 'Opening hours',
  },
};
const I = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4" stroke-linecap="round"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.3-4A8.5 8.5 0 1 1 8.500 19z"/></svg>',
  shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="4" y="5" width="16" height="11" rx="1.500"/><path d="M2 20h20"/></svg>',
  filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/></svg>',
  compare: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="3" y="4" width="7" height="16" rx="1.500"/><rect x="14" y="4" width="7" height="16" rx="1.500"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.500-3.300 7.700-8 9-4.700-1.300-8-4.500-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg>',
  fb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M14 21v-8h3l.5-3.500H14V7.500C14 6.500 14.500 6 15.500 6H18V3h-3c-2.800 0-4.500 1.600-4.500 4.200v2.300H7.500V13h3v8z"/></svg>',
  eng: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 20V5l15 15z"/><path d="M8 16v-2.500l2.500 2.500z"/></svg>',
  design: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13 7l4 4"/></svg>',
  code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14"/></svg>',
  study: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.500V17c3.500 2.500 8.500 2.500 12 0v-5.500"/></svg>',
  office: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 13h18"/></svg>',
  light: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M21 3L3 10.500l7 3.500 3.500 7z"/><path d="M21 3L10 14"/></svg>',
};
const keep = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const b = (s) => `<bdi>${esc(s)}</bdi>`;
// Shorthand from the price list, said in the visitor's language.
const say = (v) => {
  v = String(v ?? '');
  if (lang === 'en') return v.replace(/^(.*\S)?\s*\bEX\b/, (_, x) => [x, 'dedicated'].filter(Boolean).join(' ')).replace(/^Monitor ([A-D])$/, 'Screen grade $1').replace(/^ملاحظة$/, 'Note');
  return v.replace(/(\d+)(?:st|nd|rd|th) Gen/, 'الجيل $1').replace(/^(.*\S)?\s*\bEX\b/, (_, x) => ['خارجي', x].filter(Boolean).join(' ')).replace(/\bTouch\b/, 'لمس').replace(/^Monitor ([A-D])$/, 'الشاشة درجة $1');
};
const v = (s) => { const x = say(s); return /[\u0600-\u06ff]/.test(x) ? `<bdi dir="rtl">${esc(x)}</bdi>` : b(x); };
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');

let lang = keep.get('lang', 'ar') === 'en' ? 'en' : 'ar', t = T[lang], D = null, limit = 24, open = false;
let picked = keep.get('compare', []);

/* In the standalone preview file there is no server, so the address lives in memory. */
const demo = window.__DEMO__, ASSET = demo ? '' : '/';
let mem = '/';
const here = () => (demo ? new URL(mem, 'http://x') : new URL(location.href));
function go(url, replace) { if (demo) mem = url; else history[replace ? 'replaceState' : 'pushState'](null, '', url); }

const LISTS = ['brand', 'category', 'condition', 'cpu', 'gen', 'ram', 'storage', 'inch', 'vram'];
const VAL = { brand: (p) => p.brand, category: (p) => p.category, condition: (p) => p.condition, cpu: (p) => p.cpuFamily, gen: (p) => p.cpuGen, vram: (p) => p.gpuGb, ram: (p) => p.ramGb, storage: (p) => p.storageGb, inch: (p) => p.inch && Math.round(p.inch) };
// "Every field has its laptop": each field is a plain rule on the specs, and the rule is written on its button.
const USES = {
  eng: (p) => p.ramGb >= 16 && !!p.gpu,
  design: (p) => p.gpuGb >= 4,
  code: (p) => p.ramGb >= 16,
  study: (p) => p.cpuGen >= 7 && p.price && p.price <= D.cheap,
  office: (p) => p.cpuFamily === 'Core i5' && p.inch >= 15 && p.inch < 16,
  light: (p) => p.inch && p.inch <= 14,
};
const size = (g) => (g >= 1000 ? `${+(g / (g % 1024 ? 1000 : 1024)).toFixed(1)}TB` : `${g}GB`);
const label = (k, v) => (k === 'gen' ? t.gen(v) : k === 'ram' || k === 'storage' || k === 'vram' ? size(+v) : k === 'inch' ? `${v}"` : v);
const money = (n) => { const c = D.settings.currency, s = Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); return /^[$€£]$/.test(c) ? c + s : `${s} ${c}`; };
const nameOf = (p) => [p.brand, p.model].filter(Boolean).join(' ');
const soldOut = (p) => p.stock === 0;

let F;
function readUrl() {
  const q = here().searchParams;
  F = { q: q.get('q') || '', max: +q.get('max') || 0, stock: q.get('stock') === '1', use: USES[q.get('use')] ? q.get('use') : '', sort: t.sorts[q.get('sort')] ? q.get('sort') : '' };
  for (const k of LISTS) F[k] = q.getAll(k);
}
function writeUrl() {
  const q = new URLSearchParams();
  if (F.q) q.set('q', F.q);
  for (const k of LISTS) F[k].forEach((v) => q.append(k, v));
  if (F.use) q.set('use', F.use);
  if (F.max) q.set('max', F.max);
  if (F.stock) q.set('stock', '1');
  if (F.sort) q.set('sort', F.sort);
  go('/' + (String(q) ? '?' + q : ''), true);
}
const fold = (s) => String(s ?? '').toLowerCase().replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064b-\u0652]/g, '');
function match(p, skip) {
  if (F.q && !fold(F.q).split(/\s+/).filter(Boolean).every((w) => p._text.includes(w))) return false;
  for (const k of LISTS) if (k !== skip && F[k].length && !F[k].includes(String(VAL[k](p) ?? ''))) return false;
  if (skip !== 'use' && F.use && !USES[F.use](p)) return false;
  if (skip !== 'max' && F.max && !(p.price && p.price <= F.max)) return false;
  return !(F.stock && soldOut(p));
}
function results() {
  const off = (p) => (p.oldPrice && p.price ? 1 - p.price / p.oldPrice : 0);
  const S = { '': (a, z) => soldOut(a) - soldOut(z), asc: (a, z) => (a.price || 1e12) - (z.price || 1e12), desc: (a, z) => (z.price || 0) - (a.price || 0), ram: (a, z) => (z.ramGb || 0) - (a.ramGb || 0), off: (a, z) => off(z) - off(a) };
  return D.products.filter((p) => match(p)).sort(S[F.sort]);
}
function values(k, skip) {
  const m = new Map();
  for (const p of D.products) { const v = VAL[k](p); if (v == null || v === '') continue; if (!m.has(String(v))) m.set(String(v), 0); if (match(p, skip || k)) m.set(String(v), m.get(String(v)) + 1); }
  const n = ['ram', 'storage', 'inch', 'gen', 'vram'].includes(k);
  return [...m].sort((a, z) => (n ? a[0] - z[0] : k === 'cpu' ? a[0].localeCompare(z[0]) : 0));
}

/* No photo? Draw the laptop at its true relative size: a 17" really is wider than a 13". */
const TINT = [[/أسود|اسود|black|dark/i, '#3a3b42', '#26272c'], [/أزرق|ازرق|blue|navy/i, '#52637d', '#3b4a61'], [/ذهب|gold|بيج|beige/i, '#d3bfa1', '#b7a07e'], [/أبيض|ابيض|white/i, '#eef0f2', '#cdd1d7'], [/رمادي|gr[ae]y|سكني/i, '#7c8089', '#63666f'], [/وردي|pink|rose/i, '#dcb6b4', '#c19694'], [/أحمر|احمر|red/i, '#8f3436', '#702427']];
const WALL = { Dell: '#0f4c81', HP: '#0c6470', Lenovo: '#9b2d20', Asus: '#4a3b78', Acer: '#3f6b2a', Apple: '#5b5f6b' };
function draw(p) {
  const [, a, z] = TINT.find(([re]) => re.test(p.color || '')) || [0, '#bcc1c9', '#9da3ad'];
  const inch = p.inch || 15, w = (inch / 18) * 250, h = w * 0.64, x = 160 - w / 2, y = 196 - h, base = w * 1.14;
  return `<svg viewBox="0 0 320 224" role="img" aria-label="${esc(nameOf(p))}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${a}"/><rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 14}" rx="3" fill="#18161b"/><path d="M${x + 6} ${y + h - 8}V${y + h * .62}L${x + w - 6} ${y + h * .3}V${y + h - 8}z" fill="${WALL[p.brand] || '#8b0101'}"/>${p.inch ? `<text x="160" y="${y + h / 2 + 8}" text-anchor="middle" direction="ltr" fill="#fff" font-family="Alexandria,sans-serif" font-weight="600" font-size="24">${p.inch}″</text>` : ''}<path d="M${160 - base / 2} 196h${base}v3q0 9-14 9h-${base - 28}q-14 0-14-9z" fill="${z}"/><path d="M140 196h40q-1 5-7 5h-26q-6 0-7-5z" fill="#0000002e"/></svg>`;
}
const pic = (p, eager) => `<div class="pic" data-pic="${esc(p.id)}">${p.image ? `<img src="${esc(p.image)}" alt="${esc(nameOf(p))}"${eager ? '' : ' loading="lazy"'} referrerpolicy="no-referrer">` : draw(p)}</div>`;
document.addEventListener('error', (e) => { const box = e.target.tagName === 'IMG' && e.target.closest('[data-pic]'); if (box) { const p = D.products.find((x) => x.id === box.dataset.pic); if (p) box.innerHTML = draw(p); } }, true);

const price = (p) => (p.price ? `<p class="price num">${b(money(p.price))}${p.oldPrice ? `<s>${b(money(p.oldPrice))}</s>` : ''}</p>` : `<p class="price ask">${t.ask}</p>`);
const stock = (p, short) => (soldOut(p) ? `<span class="stock out">${t.out}</span>` : `<span class="stock">${!short && p.stock > 0 && p.stock <= 3 ? t.left(p.stock) : t.inStock}</span>`);
const card = (p) => `<li class="card">${pic(p)}<div class="card-b">${p.condition ? `<p class="by">${b(p.condition)}</p>` : ''}<h2><a href="/laptop/${p.id}">${b(nameOf(p))}</a></h2>
<ul class="specs">${p.cpu ? `<li>${v(p.cpu)}</li>` : ''}${p.ram || p.storage ? `<li><b>${[p.ram, p.storage].filter(Boolean).map(b).join(' · ')}</b></li>` : ''}${p.gpu ? `<li>${t.f.gpu}: ${v(p.gpu)}</li>` : ''}${/touch|لمس/i.test(p.screen || '') ? `<li>${t.touch}</li>` : ''}${p.extra?.['ملاحظة'] ? `<li>${v(p.extra['ملاحظة'])}</li>` : ''}</ul></div>${price(p)}
<div class="card-f">${stock(p, true)}<label class="cmp"><input type="checkbox" data-cmp="${p.id}"${picked.includes(p.id) ? ' checked' : ''}>${t.cmp}</label></div></li>`;

const waLink = (text) => (D.settings.whatsapp ? `https://wa.me/${D.settings.whatsapp}${text ? '?text=' + encodeURIComponent(text) : ''}` : '');
const ext = 'target="_blank" rel="noopener"';

// Orders go to WhatsApp, else Facebook, else the phone: whichever the shop has filled in.
const tel = () => D.settings.phone && 'tel:' + D.settings.phone.replace(/[^\d+]/g, '');
const fbUrl = () => (/^https?:\/\//i.test(D.settings.facebook) ? D.settings.facebook : '');
const brand = () => `<img src="${ASSET}img/mark.webp" alt="" width="40" height="40"><span>${t.name}</span>`;
function frame(main, own) {
  const s = D.settings, wa = waLink(), addr = (lang === 'en' && s.addressEn) || s.address, here_ = here().pathname;
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.body.classList.toggle('has-buy', !!own);
  const big = (href, icon, a, z, out = true) => `<li><a href="${esc(href)}"${out ? ' ' + ext : ''}>${icon}<span><b>${a}</b>${z ? `<small>${z}</small>` : ''}</span></a></li>`;
  app.innerHTML = `${D.sample ? `<div class="sample"><p class="wrap">${t.sample}</p></div>` : ''}
<header class="top"><div class="wrap"><a class="logo" href="/">${brand()}</a>
<form class="search" role="search"><input type="search" id="q" value="${esc(F.q)}" placeholder="${t.search}" aria-label="${t.search}" autocomplete="off" enterkeyhint="search">${I.search}</form>
<button class="ghost" data-lang lang="${lang === 'ar' ? 'en' : 'ar'}">${t.other}</button></div></header>
<main>${main}</main>
<footer class="foot" id="contact"><div class="wrap"><img class="badge" src="${ASSET}img/logo.webp" alt="${t.name}" width="180" height="180" loading="lazy"><div class="reach"><h2>${t.contactUs}</h2><ul>
${wa ? big(wa, I.chat, t.wa, b('+' + s.whatsapp)) : ''}${s.phone ? big(tel(), I.phone, t.call, b(s.phone), false) : ''}${fbUrl() ? big(fbUrl(), I.fb, t.fb) : ''}${/^https?:\/\//i.test(s.instagram) ? big(s.instagram, I.chat, 'Instagram') : ''}${addr ? big('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.address || addr), I.pin, esc(addr), t.map) : ''}</ul>
${s.email || s.hours ? `<p>${[s.email && `<a href="mailto:${esc(s.email)}">${b(s.email)}</a>`, s.hours && `${t.hours}: ${esc(s.hours)}`].filter(Boolean).join('<br>')}</p>` : ''}</div></div><p class="copy"><a href="/admin" rel="nofollow">© ${new Date().getFullYear()} ${t.name}</a></p></footer>
<nav class="tabs-m" aria-label="${t.name}"><a href="/" data-home${here_ === '/' ? ' aria-current="page"' : ''}>${I.shop}${t.shop}</a><button data-sheet>${I.filter}${t.filters}<i id="nfil" hidden></i></button><a href="/compare"${here_ === '/compare' ? ' aria-current="page"' : ''}>${I.compare}${t.cmp}<i id="ncmp" hidden></i></a><button data-contact>${I.chat}${t.contact}</button></nav>${own || ''}<div id="cmpbar"></div>`;
  bar();
}
function bar() {
  picked = picked.filter((id) => D.products.some((p) => p.id === id));
  const on = picked.length && here().pathname !== '/compare';
  document.body.classList.toggle('has-cmp', !!on);
  $('#ncmp').hidden = !picked.length; $('#ncmp').textContent = picked.length;
  $('#cmpbar').innerHTML = on ? `<div class="cmpbar" role="region" aria-label="${t.cmpTitle}"><div class="wrap"><p>${picked.length < 2 ? t.cmpOne : picked.map((id) => b(D.products.find((p) => p.id === id).model)).join(' · ')}</p>${picked.length > 1 ? `<a class="btn" href="/compare?ids=${picked.join(',')}">${t.cmpGo}</a>` : ''}<button class="ghost" data-cmpclear>${t.remove}</button></div></div>` : '';
}

/* ---------- catalogue ---------- */
function budgets() {
  const ps = D.products.map((p) => p.price).filter(Boolean).sort((a, z) => a - z);
  if (ps.length < 3) return [];
  const nice = (n) => { const m = 10 ** Math.floor(Math.log10(n)) / 2; return Math.ceil(n / m) * m; };
  return [...new Set([.2, .4, .6, .8, 1].map((q) => nice(ps[Math.min(ps.length - 1, Math.floor(q * ps.length))])))];
}
function fields() {
  const us = Object.keys(USES).map((k) => [k, D.products.filter((p) => USES[k](p)).length]).filter(([, n]) => n);
  return us.length < 2 ? '' : `<h2>${t.field}</h2><ul>${us.map(([k]) => `<li><button data-use="${k}" aria-pressed="${F.use === k}">${I[k]}<b>${t.use[k][0]}</b><small>${t.use[k][1]}</small></button></li>`).join('')}</ul>`;
}
function money_() {
  // A budget that covers everything is no filter at all.
  const top = Math.max(0, ...D.products.map((p) => p.price || 0)), bs = budgets().filter((n) => n < top);
  return bs.length < 2 ? '' : `<h2>${t.budget}</h2><div class="chips">${bs.map((n) => `<button data-budget="${n}" aria-pressed="${F.max === n}">${t.upToN(b(money(n)))}</button>`).join('')}</div>`;
}
function promises() {
  const n = parseInt(D.settings.warrantyDays, 10), addr = (lang === 'en' && D.settings.addressEn) || D.settings.address;
  return `<ul class="promise wrap">${n > 0 ? `<li>${I.shield}<span><b>${t.warranty(n)}</b>${t.warrantyOn}</span></li>` : ''}<li>${I.box}<span><b>${t.sale}</b>${t.saleOn}</span></li>${addr ? `<li>${I.pin}<span><b>${t.visit}</b>${esc(addr)}</span></li>` : ''}</ul>`;
}
const active = () => F.q || F.use || F.max || F.stock || LISTS.some((k) => F[k].length);
function filters() {
  const ps = D.products.map((p) => p.price).filter(Boolean), lo = Math.floor(Math.min(...ps)), hi = Math.ceil(Math.max(...ps));
  return `${ps.length > 1 && hi > lo ? `<fieldset><legend>${t.price}</legend><label><span id="maxl" class="num">${t.upTo} ${b(money(F.max || hi))}</span><input type="range" data-max min="${lo}" max="${hi}" step="any" value="${F.max || hi}"></label></fieldset>` : ''}
<fieldset><legend>${t.inStock}</legend><label class="opt"><input type="checkbox" data-stock${F.stock ? ' checked' : ''}><span>${t.onlyStock}</span></label></fieldset>
${LISTS.map((k) => { const vs = values(k); return vs.length < 2 ? '' : `<fieldset><legend>${t.f[k]}</legend>${vs.map(([v, n]) => `<label class="opt"><input type="checkbox" data-f="${k}" value="${esc(v)}"${F[k].includes(v) ? ' checked' : ''}><span>${b(label(k, v))}</span><span class="n num">${n}</span></label>`).join('')}</fieldset>`; }).join('')}`;
}
function grid() {
  const r = results();
  if (!D.products.length) return `<div class="empty"><h2>${t.emptyShop}</h2><p>${t.emptyHint}</p></div>`;
  if (!r.length) return `<div class="empty"><h2>${t.none}</h2><p>${t.noneHint}</p><button class="btn primary" data-clear>${t.clear}</button></div>`;
  return `<ul class="grid">${r.slice(0, limit).map(card).join('')}</ul>${r.length > limit ? `<div class="more"><button class="btn" data-more>${t.more}</button></div>` : ''}`;
}
function catalog() {
  document.title = lang === 'ar' ? 'قصر التقنيات | QASR AL-TAQANIYAT' : 'QASR AL-TAQANIYAT';
  const line = String((lang === 'ar' ? D.settings.taglineAr : D.settings.taglineEn) || t.name).split(/\s*(?:\.{2,}|…)\s*/).filter(Boolean);
  frame(`<section class="hero"><div class="wrap"><h1>${line.map((x, i) => (i ? `<span>${esc(x)}</span>` : esc(x))).join(' ')}</h1></div><img class="ring" src="${ASSET}img/ring.webp" alt="" width="800" height="800"></section>
<div class="wrap pick"><section class="uses" id="uses"></section><section class="budget" id="budget"></section></div>
<div class="wrap shop" id="shop"><aside class="sheet-m${open ? ' open' : ''}" id="side" aria-label="${t.filters}"><div class="sheet-h"><b>${t.filters}</b><button class="btn" data-sheet>${t.close}</button></div><div class="filters" id="filters"></div><div class="sheet-f" id="go"></div></aside><section><div class="bar"><h2 id="count" aria-live="polite"></h2><button class="linkish" data-clear id="clr">${t.clear}</button><label><span class="sr">${t.sort}</span><select data-sort>${Object.entries(t.sorts).map(([v, l]) => `<option value="${v}"${F.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div><div id="results"></div></section></div>${promises()}`);
  refresh();
}
function refresh(but) {
  // Remember which control was in use so redrawing the filters does not lose keyboard focus.
  const el = document.activeElement, sel = el && el.dataset && (el.dataset.f ? `[data-f="${el.dataset.f}"][value="${CSS.escape(el.value)}"]` : el.dataset.use ? `[data-use="${el.dataset.use}"]` : el.dataset.budget ? `[data-budget="${el.dataset.budget}"]` : 'stock' in el.dataset ? '[data-stock]' : null);
  const n = results().length;
  const keepX = ['#uses ul', '#budget .chips'].map((q) => $(q)?.scrollLeft || 0);
  $('#uses').innerHTML = fields(); $('#budget').innerHTML = money_();
  ['#uses ul', '#budget .chips'].forEach((q, i) => { if ($(q)) $(q).scrollLeft = keepX[i]; });
  $('#go').innerHTML = `<button class="btn primary" data-show${n ? '' : ' disabled'}>${t.show(n)}</button>${active() ? `<button class="btn" data-clear>${t.clear}</button>` : ''}`;
  $('#clr').hidden = !active();
  const on = LISTS.reduce((a, k) => a + F[k].length, 0) + !!F.max + F.stock + !!F.use;
  $('#nfil').hidden = !on; $('#nfil').textContent = on;
  $('#count').textContent = t.count(n);
  if (but !== 'filters') { const y = $('#filters').scrollTop; $('#filters').innerHTML = filters(); $('#filters').scrollTop = y; }
  $('#results').innerHTML = grid();
  if (sel && !(el.isConnected)) $(sel)?.focus({ preventScroll: true });
}
function changed(but) { limit = 24; writeUrl(); refresh(but); }

/* ---------- laptop page ---------- */
const SHOW = ['category', 'condition', 'cpu', 'ram', 'storage', 'gpu', 'screen', 'os', 'color', 'battery', 'weight', 'warranty', 'sku'];
const fname = (id) => D.fields.find((f) => f.id === id)[lang];
const rowsOf = (p) => [...SHOW.filter((k) => p[k]).map((k) => [fname(k), p[k]]), ...Object.entries(p.extra || {}).filter(([, v]) => v)];
const v_ = v;
const linked = (v) => (/^https?:\/\/\S+$/i.test(v) ? `<a href="${esc(v)}" ${ext}>${b(v)}</a>` : v_(v));
function laptop(id) {
  const p = D.products.find((x) => x.id === id);
  if (!p) return frame(`<div class="wrap detail"><div class="empty"><h1>${t.missing}</h1><p></p><a class="btn primary" href="/">${t.back}</a></div></div>`);
  document.title = `${nameOf(p)} | ${t.name}`;
  const url = demo ? '' : location.origin + '/laptop/' + p.id;
  const near = (x) => (x.category && x.category === p.category ? 0 : 1) + (x.price && p.price ? Math.abs(Math.log(x.price / p.price)) : 1) + (soldOut(x) ? 1 : 0);
  const like = D.products.filter((x) => x.id !== p.id).sort((a, z) => near(a) - near(z)).slice(0, 4);
  const msg = t.msg(nameOf(p) + (p.sku ? ` (${p.sku})` : '') + '\n' + [p.cpu, p.ram, p.storage, p.gpu, p.screen].filter(Boolean).map(say).join(' · '), p.price ? money(p.price) : '', url);
  const wa = waLink(msg);
  const order = wa ? `<a class="btn primary" href="${esc(wa)}" ${ext}>${I.chat}${t.order}</a>` : fbUrl() ? `<a class="btn primary" href="${esc(fbUrl())}" ${ext} data-copy="${esc(msg)}">${I.fb}${t.orderFb}</a>` : tel() ? `<a class="btn primary" href="${esc(tel())}">${I.phone}${t.call}</a>` : '';
  const days = parseInt(D.settings.warrantyDays, 10);
  frame(`<div class="wrap detail"><a class="back" href="/" data-back>${t.back}</a><div class="two"><div>${pic(p, true)}${p.image && p.imageAuto ? `<p class="by note">${t.illus}</p>` : ''}</div><div><h1>${b(nameOf(p))}</h1>${price(p)}<p class="has">${stock(p)}${!p.warranty && days > 0 ? `<span>${I.shield}${t.warranty(days)}</span>` : ''}</p>
<div class="acts">${order}<label class="btn"><input type="checkbox" data-cmp="${p.id}"${picked.includes(p.id) ? ' checked' : ''}>${t.cmp}</label>${demo ? '' : `<button class="btn" data-share="${esc(url)}">${t.share}</button>`}</div>
<h2 class="sr">${t.specs}</h2><dl class="sheet">${rowsOf(p).map(([k, v]) => `<div><dt>${esc(say(k))}</dt><dd>${linked(v)}</dd></div>`).join('')}</dl>${p.description ? `<p class="desc" dir="auto">${esc(p.description)}</p>` : ''}</div></div>
${like.length ? `<section class="like"><h2>${t.like}</h2><ul class="grid">${like.map(card).join('')}</ul></section>` : ''}</div>`, order && `<div class="buy">${price(p)}${order}</div>`);
}

/* ---------- compare ---------- */
function compare() {
  document.title = `${t.cmpTitle} | ${t.name}`;
  const ids = (here().searchParams.get('ids') || picked.join(',')).split(',').filter(Boolean).slice(0, 4);
  const ps = ids.map((id) => D.products.find((p) => p.id === id)).filter(Boolean);
  if (!ps.length) return frame(`<div class="wrap detail"><div class="empty"><h1>${t.cmpEmpty}</h1><p>${t.cmpHint}</p><a class="btn primary" href="/">${t.back}</a></div></div>`);
  const all = ps.map((p) => new Map(rowsOf(p))), keys = [...new Set(all.flatMap((m) => [...m.keys()]))];
  frame(`<div class="wrap detail"><a class="back" href="/">${t.back}</a><h1>${t.cmpTitle}</h1><div class="scroll"><table class="ctable"><thead><tr><td></td>${ps.map((p) => `<th scope="col">${pic(p)}<p class="by">${b(p.brand)}</p><a href="/laptop/${p.id}">${b(p.model)}</a><br><button class="linkish" data-drop="${p.id}">${t.remove}</button></th>`).join('')}</tr></thead>
<tbody><tr class="diff"><th scope="row">${t.price}</th>${ps.map((p) => `<td class="num">${p.price ? b(money(p.price)) : t.ask}</td>`).join('')}</tr>${keys.map((k) => { const vs = all.map((m) => m.get(k) || ''); return `<tr class="${new Set(vs).size > 1 ? 'diff' : ''}"><th scope="row">${esc(say(k))}</th>${vs.map((v) => `<td>${v ? linked(v) : '<span aria-hidden="true">·</span>'}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div></div>`);
}

function route(top) {
  readUrl(); open = false; document.body.classList.remove('sheet-on');
  const p = here().pathname;
  if (p.startsWith('/laptop/')) laptop(p.split('/')[2]); else if (p === '/compare') compare(); else catalog();
  if (top) scrollTo({ top: 0, behavior: 'instant' });
}

/* ---------- events ---------- */
let listUrl = '/', listY = 0, noteT;
// On phones the filters slide up over the list.
function sheet(on) { open = on; $('#side')?.classList.toggle('open', on); document.body.classList.toggle('sheet-on', on); if (on) $('#side [data-sheet]').focus({ preventScroll: true }); }
function note(m) { let n = $('.note-m'); if (!n) { n = document.createElement('div'); n.className = 'note-m'; n.setAttribute('role', 'status'); app.append(n); } n.textContent = m; clearTimeout(noteT); noteT = setTimeout(() => n.remove(), 3500); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) sheet(false); });
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="/"]');
  if (a?.getAttribute('href') === '/admin') return; // a page of its own
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    e.preventDefault();
    const h = a.getAttribute('href');
    if (here().pathname === '/' && h !== '/') { listUrl = here().pathname + here().search; listY = scrollY; }
    if ('back' in a.dataset) { go(listUrl); route(); return scrollTo({ top: listY, behavior: 'instant' }); }
    go(h); limit = 24; return route(true);
  }
  const c = e.target.closest('[data-copy]'); if (c) { navigator.clipboard?.writeText(c.dataset.copy).then(() => note(t.pasteFb), () => {}); return; }
  if (e.target.id === 'side') return sheet(false);
  const x = e.target.closest('button'); if (!x) return;
  const d = x.dataset;
  if ('lang' in d) { readUrl(); lang = lang === 'ar' ? 'en' : 'ar'; t = T[lang]; keep.set('lang', lang); route(); }
  else if ('clear' in d) { for (const k of LISTS) F[k] = []; F.q = ''; F.max = 0; F.stock = false; F.use = ''; $('#q').value = ''; changed(); }
  else if ('show' in d) { sheet(false); $('#shop').scrollIntoView(); }
  else if (d.use) { F.use = F.use === d.use ? '' : d.use; changed(); }
  else if (d.budget) { F.max = F.max === +d.budget ? 0 : +d.budget; changed(); }
  else if ('contact' in d) $('#contact').scrollIntoView();
  else if ('more' in d) { limit += 24; $('#results').innerHTML = grid(); }
  else if ('sheet' in d) { if (!$('#side')) { go(listUrl); route(true); } sheet(!open); }
  else if ('cmpclear' in d) { picked = []; keep.set('compare', picked); document.querySelectorAll('[data-cmp]').forEach((c) => { c.checked = false; }); bar(); }
  else if (d.drop) { picked = (here().searchParams.get('ids') || '').split(',').filter((i) => i && i !== d.drop); keep.set('compare', picked); go('/compare' + (picked.length ? '?ids=' + picked : ''), true); route(); }
  else if (d.share) navigator.clipboard?.writeText(d.share).then(() => { x.textContent = t.copied; setTimeout(() => { x.textContent = t.share; }, 1800); }, () => prompt(t.share, d.share));
  else if ('retry' in d) load();
});
document.addEventListener('change', (e) => {
  const x = e.target, d = x.dataset;
  if (d.f) { F[d.f] = x.checked ? [...F[d.f], x.value] : F[d.f].filter((v) => v !== x.value); changed(); }
  else if ('stock' in d) { F.stock = x.checked; changed(); }
  else if ('sort' in d) { F.sort = x.value; changed('filters'); }
  else if ('max' in d) changed();
  else if (d.cmp) {
    if (x.checked && picked.length >= 4) { x.checked = false; return alert(t.cmpMax); }
    picked = x.checked ? [...picked, d.cmp] : picked.filter((i) => i !== d.cmp);
    keep.set('compare', picked); bar();
  }
});
document.addEventListener('input', (e) => {
  const x = e.target;
  if (x.id === 'q') { if (here().pathname === '/') { F.q = x.value.trim(); changed(); } }
  else if ('max' in x.dataset && x.type === 'range') { const v = Math.ceil(+x.value); F.max = v >= +x.max ? 0 : v; $('#maxl').innerHTML = `${t.upTo} ${b(money(v))}`; limit = 24; refresh('filters'); }
});
document.addEventListener('submit', (e) => {
  if (!e.target.matches('.search')) return;
  e.preventDefault();
  const q = $('#q').value.trim();
  if (here().pathname !== '/') { go('/' + (q ? '?q=' + encodeURIComponent(q) : '')); route(true); }
  $('#shop').scrollIntoView();
});
addEventListener('popstate', () => { if (D) route(); });

async function load() {
  try {
    D = demo || await fetch('/api/catalog').then((r) => { if (!r.ok) throw r; return r.json(); });
    // "Low price" means the cheaper half of what the shop has now.
    const ps = D.products.map((p) => p.price).filter(Boolean).sort((a, z) => a - z); D.cheap = ps[Math.floor(ps.length / 2)] || 0;
    for (const p of D.products) p._text = fold([p.brand, p.model, ...SHOW.map((k) => p[k]), /touch/i.test(p.screen || '') ? 'لمس' : '', p.gpu ? 'كرت خارجي' : '', p.cpuGen ? 'الجيل ' + p.cpuGen : '', p.description, ...Object.values(p.extra || {})].join(' '));
    route();
  } catch (e) { console.error(e); app.innerHTML = `<div class="wrap detail"><div class="empty"><h1>${t.fail}</h1><p>${t.failHint}</p><button class="btn primary" data-retry>${t.retry}</button></div></div>`; }
}
load();
})();
