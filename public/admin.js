'use strict';
(() => {
const $ = (s, r = document) => r.querySelector(s), app = $('#app'), dlg = $('#dlg');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let S = null, tab = 'import', P = null, q = '';
let toastT;
function toast(m, bad) { const x = $('#toast'); x.textContent = m; x.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => { x.className = ''; }, bad ? 6000 : 2600); }

async function api(method, url, body) {
  // The free-hosting build reads and writes Excel in the browser (see cloud/local-excel.js).
  const local = window.QTLocal && await window.QTLocal(method, url, body, S);
  if (local) return local;
  const raw = body instanceof Blob;
  let r;
  try { r = await fetch('/api/admin' + url, { method, headers: { 'X-Admin': '1', ...(body && !raw ? { 'Content-Type': 'application/json' } : raw ? { 'Content-Type': 'application/octet-stream' } : {}) }, body: raw ? body : body && JSON.stringify(body) }); }
  catch { throw new Error('انقطع الاتصال بالموقع. حاول مجدداً.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (j.login) login(j.setup); throw new Error(j.error || 'حدث خطأ غير متوقع'); }
  return j;
}
const run = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message, true); } };
const reload = async () => { S = await api('GET', '/state'); draw(); };

function login(setup) {
  S = null; if (dlg.open) dlg.close();
  app.innerHTML = `<form class="login" id="login"><span class="logo"><img src="/img/mark.webp" alt="" width="36" height="36">قصر التقنيات</span><h1>${setup ? 'أهلاً بك' : 'لوحة التحكم'}</h1><label class="field">${setup ? 'اختر كلمة سر للوحة التحكم' : 'كلمة السر'}<input type="password" name="password" required autofocus${setup ? ' minlength="8" data-setup' : ''} autocomplete="${setup ? 'new' : 'current'}-password" dir="ltr">${setup ? '<small>8 أحرف أو أكثر. احفظها، ستدخل بها في المرات القادمة.</small>' : ''}</label><p class="err" id="lerr" role="alert"></p><button class="btn primary">${setup ? 'ابدأ' : 'دخول'}</button></form>`;
}
const TABS = [['import', 'رفع ملف Excel'], ['products', 'اللابتوبات'], ['photos', 'الصور'], ['settings', 'معلومات المتجر']];
function draw() {
  app.innerHTML = `<header class="top"><div class="wrap"><a class="logo" href="/"><img src="/img/mark.webp" alt="" width="36" height="36">قصر التقنيات</a><div class="top-end"><a class="ghost" href="/" target="_blank">افتح الموقع</a><button class="ghost" data-a="logout">خروج</button></div></div></header>
<div class="wrap"><div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" data-tab="${k}">${l}${k === 'products' ? ` (${S.products.length})` : ''}</button>`).join('')}</div><div class="panel" id="panel"></div></div>`;
  ({ import: P ? drawPreview : drawImport, products: drawProducts, photos: drawPhotos, settings: drawSettings })[tab]();
}

/* ---------- Excel ---------- */
function drawImport() {
  $('#panel').innerHTML = `<h1>ارفع ملف اللابتوبات</h1><p class="lead">كل صف في الملف لابتوب، وكل عمود معلومة عنه. ستشاهد النتيجة وتراجعها قبل أن يتغيّر أي شيء في الموقع.</p>
<label class="drop" id="drop"><input class="sr" type="file" id="file" accept=".xlsx,.xlsm,.csv"><b>اسحب الملف هنا أو اضغط لاختياره</b><span>‎.xlsx أو ‎.csv، والصور الموجودة داخل صفوف ملف ‎.xlsx تُضاف تلقائياً</span></label>
<div class="row"><a class="btn" href="/api/admin/template.xlsx">نزّل نموذج جاهز</a>${S.products.length ? '<a class="btn" href="/api/admin/export.xlsx">نزّل القائمة الحالية Excel</a>' : ''}${S.canUndo ? '<button class="btn" data-a="undo">تراجع عن آخر رفع</button>' : ''}</div>
${S.sample ? '<p class="warns">الموقع يعرض الآن لابتوبات تجريبية. ستختفي كلها عند أول ملف ترفعه.</p>' : ''}`;
}
const upload = run(async (file) => {
  if (!file) return;
  const d = $('#drop b'); d.textContent = 'جارٍ قراءة الملف…';
  try { P = await api('POST', '/preview?name=' + encodeURIComponent(file.name), file); P.mode = 'replace'; } finally { if (S && !P) drawImport(); }
  draw();
});
function drawPreview() {
  const opt = (c) => `<option value="extra"${c.field === 'extra' ? ' selected' : ''}>مواصفة إضافية</option><option value="ignore"${c.field === 'ignore' ? ' selected' : ''}>لا تعرضه</option>${S.fields.map((f) => `<option value="${f.id}"${c.field === f.id ? ' selected' : ''}>${esc(f.ar)}</option>`).join('')}`;
  const cols = ['brand', 'model', 'cpu', 'ram', 'storage', 'gpu', 'screen', 'price', 'stock'];
  const name = (id) => esc(S.fields.find((f) => f.id === id).ar);
  $('#panel').innerHTML = `<h1>راجع قبل النشر</h1><p class="lead"><bdi>${esc(P.name)}</bdi>${P.sheets.length > 1 ? ` · ${P.sheets.length} أوراق: ${P.sheets.map((s) => esc(s.name)).join('، ')}` : ''}</p>
<div class="facts num"><span><b>${P.total}</b>لابتوب في الملف</span><span><b>${P.added}</b>جديد</span><span><b>${P.updated}</b>موجود وسيُحدَّث</span><span><b>${P.images}</b>له صورة</span></div>
<h2>معنى كل عمود</h2><p class="lead">تعرّفنا على الأعمدة تلقائياً. صحّح ما يلزم من القائمة.</p>
<div class="tbl"><table><thead><tr><th>العمود في ملفك</th><th>أمثلة منه</th><th>يظهر في الموقع كـ</th></tr></thead><tbody>${P.columns.map((c, i) => `<tr><td><b>${esc(c.header)}</b></td><td><bdi>${c.samples.map(esc).join('، ')}</bdi></td><td><select data-col="${i}" aria-label="${esc(c.header)}">${opt(c)}</select></td></tr>`).join('')}</tbody></table></div>
<h2>أول ${P.rows.length} لابتوبات كما ستُقرأ</h2><div class="tbl"><table><thead><tr>${cols.map((c) => `<th>${name(c)}</th>`).join('')}</tr></thead><tbody>${P.rows.map((r) => `<tr>${cols.map((c) => `<td><bdi>${esc(r[c] ?? '')}</bdi></td>`).join('')}</tr>`).join('')}</tbody></table></div>
${P.warningCount ? `<details class="warns"${P.warningCount < 6 ? ' open' : ''}><summary>ملاحظات على الملف (${P.warningCount})</summary><ul>${P.warnings.map((w) => `<li>${P.sheets.length > 1 ? esc(w.sheet) + '، ' : ''}صف ${w.row}: ${esc(w.text)}</li>`).join('')}</ul></details>` : ''}
<fieldset class="modes"><legend class="sr">طريقة الرفع</legend><label><input type="radio" name="mode" value="replace"${P.mode === 'replace' ? ' checked' : ''}><span><b>الملف هو القائمة الكاملة</b><small>${P.missing ? `سيُحذف من الموقع ${P.missing} لابتوب غير موجود في الملف.` : 'أي لابتوب غير موجود في الملف يُحذف من الموقع.'}</small></span></label>
<label><input type="radio" name="mode" value="merge"${P.mode === 'merge' ? ' checked' : ''}><span><b>أضف وحدّث فقط</b><small>يضيف الجديد ويحدّث الموجود، ولا يحذف شيئاً.</small></span></label></fieldset>
<div class="row"><button class="btn primary" data-a="publish"${P.total ? '' : ' disabled'}>انشر في الموقع</button><button class="btn" data-a="cancel">إلغاء</button></div>`;
}
const remap = run(async () => {
  const mapping = Object.fromEntries(P.columns.map((c) => [c.header, c.field])), mode = P.mode, y = scrollY;
  P = { ...await api('POST', '/preview/' + P.token, { mapping }), mode };
  drawPreview(); scrollTo({ top: y, behavior: 'instant' });
});

/* ---------- products ---------- */
function drawProducts() {
  $('#panel').innerHTML = `<div class="bar"><h1>اللابتوبات</h1><label class="field"><span class="sr">بحث</span><input type="search" id="pq" placeholder="بحث" value="${esc(q)}"></label><button class="btn primary" data-a="new">أضف لابتوب</button></div><div class="tbl" id="plist"></div>`;
  plist();
}
function plist() {
  const w = q.toLowerCase().split(/\s+/).filter(Boolean);
  const all = S.products.filter((p) => { const x = [p.sku, p.brand, p.model, p.cpu, p.ram, p.storage].join(' ').toLowerCase(); return w.every((k) => x.includes(k)); }), r = all.slice(0, 200);
  $('#plist').innerHTML = r.length ? `<table><thead><tr><th>الصورة</th><th>اللابتوب</th><th>السعر</th><th>الكمية</th><th>ظاهر</th><th></th></tr></thead><tbody>${r.map((p) => `<tr data-id="${p.id}" class="${p.hidden ? 'off' : ''}"><td>${p.image ? `<img class="thumb" src="${esc(p.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="thumb none">بلا صورة</span>'}</td><td><b><bdi>${esc([p.brand, p.model].join(' '))}</bdi></b><br><bdi>${esc([p.cpu, p.ram, p.storage].filter(Boolean).join(' · '))}</bdi></td><td><input class="n num" inputmode="decimal" data-q="price" value="${p.price ?? ''}" aria-label="السعر"></td><td><input class="n num" inputmode="numeric" data-q="stock" value="${p.stock ?? ''}" aria-label="الكمية" placeholder="متوفر"></td><td><input type="checkbox" data-q="visible"${p.hidden ? '' : ' checked'} aria-label="ظاهر في الموقع"></td><td><button class="btn" data-a="edit">تعديل</button></td></tr>`).join('')}</tbody></table>${all.length > 200 ? `<p class="lead" style="padding:12px">يظهر أول 200 من ${all.length}. استخدم البحث للوصول للباقي.</p>` : ''}` : `<div class="empty"><h2>${S.products.length ? 'لا نتائج لهذا البحث' : 'لا توجد لابتوبات بعد'}</h2></div>`;
}
const swap = (p) => { S.products = S.products.map((o) => (o.id === p.id ? p : o)); };
function editor(p) {
  dlg.innerHTML = `<form id="ed" data-id="${p ? p.id : ''}"><h2>${p ? `<bdi>${esc(p.brand + ' ' + p.model)}</bdi>` : 'لابتوب جديد'}</h2><div class="form">${S.fields.map((f) => (f.id === 'description' ? `<label class="field full">${esc(f.ar)}<textarea name="${f.id}" rows="3">${esc(p?.[f.id])}</textarea></label>` : f.id === 'image' ? `<label class="field">رابط الصورة<input name="image" dir="ltr" value="${esc(p?.image)}"></label><label class="field">أو ارفع صورة<input type="file" id="edimg" accept="image/jpeg,image/png,image/webp,image/gif"></label>` : `<label class="field">${esc(f.ar)}<input dir="auto" name="${f.id}" value="${esc(p?.[f.id])}"${f.id === 'model' ? ' required' : ''}></label>`)).join('')}</div><div class="row"><button class="btn primary">حفظ</button><button type="button" class="btn" data-a="close">إلغاء</button>${p ? '<button type="button" class="btn danger" data-a="del" style="margin-inline-start:auto">حذف اللابتوب</button>' : ''}</div></form>`;
  dlg.showModal();
}

/* ---------- photos ---------- */
let H = null, poll;
async function drawPhotos() { try { H = await api('GET', '/photos'); photoView(); } catch (e) { toast(e.message, true); } }
function photoView() {
  clearTimeout(poll);
  if (tab !== 'photos' || !S || !$('#panel')) return;
  const have = H.models.filter((m) => m.image), none = H.models.filter((m) => !m.image);
  const item = (m) => `<li class="ph" data-id="${m.id}"><div class="ph-i">${m.image ? `<img src="${esc(m.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span>${m.off ? 'بلا صورة باختيارك' : m.searched ? 'لم نجد صورة مناسبة' : 'لم يُبحث عنها بعد'}</span>`}</div><b><bdi>${esc(m.name)}</bdi></b>${m.auto ? `<span class="row">${m.more ? '<button class="btn" data-a="phnext">صورة أخرى</button>' : ''}<button class="btn" data-a="phdel">احذفها</button></span>${m.page ? `<a href="${esc(m.page)}" target="_blank" rel="noopener noreferrer">مصدر الصورة</a>` : ''}` : ''}</li>`;
  $('#panel').innerHTML = `<h1>الصور التلقائية</h1><p class="lead">أي لابتوب بلا صورة يبحث الموقع عن صورته في Google ويضيفها وحده، بعد كل ملف ترفعه. الصور التي تضيفها أنت لا تتغيّر.</p>
${H.hasKey ? '' : `<p class="warns">لتشغيل البحث: أنشئ حساباً في <a href="https://serper.dev" target="_blank" rel="noopener">serper.dev</a>، وانسخ «API Key» من حسابك، والصقه هنا. مرة واحدة فقط.</p>`}
${H.fromEnv ? '' : `<form id="phkey" class="row"><label class="field">مفتاح Serper<input name="key" type="password" dir="ltr" autocomplete="off" placeholder="${H.hasKey ? 'محفوظ' : ''}" required></label><button class="btn${H.hasKey ? '' : ' primary'}" style="align-self:end">${H.hasKey ? 'غيّر المفتاح' : 'احفظ وابدأ'}</button></form>`}
${H.error ? `<p class="err" role="alert">${esc(H.error)}</p>` : ''}
<div class="facts num" role="status"><span><b>${have.length}</b>موديل له صورة</span><span><b>${none.length}</b>بلا صورة</span>${H.running ? `<span>يبحث الآن: ${H.done} من ${H.total}</span>` : ''}</div>
${H.hasKey && !H.running && none.some((m) => !m.off) ? '<button class="btn primary" data-a="phrun">ابحث الآن عن الناقص</button>' : ''}
<ul class="phs">${[...none, ...have].map(item).join('')}</ul>`;
  if (H.running) poll = setTimeout(async () => { if (document.activeElement?.name === 'key') { poll = setTimeout(photoView, 3000); return; } if (tab === 'photos' && S) await drawPhotos(); }, 2500);
}

/* ---------- settings ---------- */
const SET = [['whatsapp', 'رقم الواتساب', 'مع رمز الدولة، مثال: 9647XXXXXXXXX. بدونه يفتح زر الطلب صفحتكم على فيسبوك.'], ['phone', 'رقم الهاتف'], ['currency', 'العملة', 'كما تظهر بجانب السعر، مثال: د.أ أو $'], ['email', 'البريد الإلكتروني'], ['address', 'العنوان'], ['addressEn', 'العنوان بالإنجليزية'], ['hours', 'ساعات العمل'], ['warrantyDays', 'أيام الضمان', 'رقم فقط، مثال: 10'], ['instagram', 'رابط Instagram'], ['facebook', 'رابط Facebook'], ['taglineAr', 'جملة تعريفية بالعربية'], ['taglineEn', 'جملة تعريفية بالإنجليزية']];
function drawSettings() {
  $('#panel').innerHTML = `<h1>معلومات المتجر</h1><p class="lead">تظهر في أعلى الموقع وأسفله. اترك أي خانة فارغة لإخفائها.</p><form id="set"><div class="form">${SET.map(([k, l, h]) => `<label class="field">${l}<input name="${k}" value="${esc(S.settings[k] ?? '')}" dir="auto">${h ? `<small>${h}</small>` : ''}</label>`).join('')}</div><div class="row"><button class="btn primary">حفظ</button></div></form>${S.canPassword ? `<h2>كلمة السر</h2><p class="lead">لوحة التحكم لك وحدك. عند تغيير كلمة السر يخرج كل جهاز آخر كان داخلاً.</p><form id="pass"><div class="form"><label class="field">كلمة السر الحالية<input type="password" name="current" required autocomplete="current-password" dir="ltr"></label><label class="field">كلمة السر الجديدة<input type="password" name="password" required minlength="8" autocomplete="new-password" dir="ltr"><small>8 أحرف أو أكثر</small></label></div><div class="row"><button class="btn">غيّر كلمة السر</button></div></form>` : ''}`;
}

/* ---------- events ---------- */
const ACT = {
  logout: async () => { await api('POST', '/logout'); login(); },
  cancel: async () => { P = null; draw(); },
  undo: async () => { if (!confirm('الرجوع إلى القائمة كما كانت قبل آخر رفع؟ أي تعديل على اللابتوبات بعده سيضيع.')) return; await api('POST', '/undo'); await reload(); toast('رجعت القائمة السابقة'); },
  publish: async (x) => {
    if (P.mode === 'replace' && P.missing && !confirm(`سيُحذف ${P.missing} لابتوب غير موجود في الملف. هل تريد المتابعة؟`)) return;
    x.disabled = true;
    try { const r = await api('POST', '/import/' + P.token, { mode: P.mode }); P = null; tab = 'products'; await reload(); toast(`نُشرت القائمة: ${r.total} لابتوب`); } finally { x.disabled = false; }
  },
  new: async () => editor(null),
  edit: async (x) => editor(S.products.find((p) => p.id === x.closest('tr').dataset.id)),
  close: async () => dlg.close(),
  phrun: async () => { H = await api('POST', '/photos/run'); photoView(); },
  phnext: async (x) => { x.disabled = true; try { H = await api('POST', `/products/${x.closest('li').dataset.id}/photo-next`); photoView(); } finally { x.disabled = false; } },
  phdel: async (x) => { H = await api('POST', `/products/${x.closest('li').dataset.id}/photo-remove`); photoView(); },
  del: async () => { const id = $('#ed').dataset.id; if (!confirm('حذف هذا اللابتوب من الموقع؟')) return; await api('DELETE', '/products/' + id); dlg.close(); await reload(); toast('حُذف اللابتوب'); },
};
document.addEventListener('click', run(async (e) => {
  const x = e.target.closest('button'); if (!x) return;
  if (x.dataset.tab) { tab = x.dataset.tab; if (tab === 'products') S = await api('GET', '/state'); draw(); } else if (x.dataset.a) await ACT[x.dataset.a](x);
}));
document.addEventListener('change', run(async (e) => {
  const x = e.target;
  if (x.id === 'file') return upload(x.files[0]);
  if (x.name === 'mode') { P.mode = x.value; return; }
  if (x.dataset.col) {
    const c = P.columns[x.dataset.col];
    // One column per field: the previous owner becomes an extra spec.
    if (x.value !== 'extra' && x.value !== 'ignore') for (const o of P.columns) if (o.field === x.value) o.field = 'extra';
    c.field = x.value; return remap();
  }
  if (x.dataset.q) {
    const tr = x.closest('tr'), id = tr.dataset.id, k = x.dataset.q;
    try { const p = await api('PATCH', '/products/' + id, k === 'visible' ? { hidden: !x.checked } : { [k]: x.value }); swap(p); tr.classList.toggle('off', !!p.hidden); if (k !== 'visible') x.value = p[k] ?? ''; toast('حُفظ'); }
    catch (err) { if (S) plist(); throw err; }
  }
}));
document.addEventListener('input', (e) => { if (e.target.id === 'pq') { q = e.target.value; plist(); } });
document.addEventListener('submit', run(async (e) => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries([...new FormData(f)].filter(([, x]) => typeof x === 'string'));
  if (f.id === 'login') { try { await api('POST', $('[data-setup]') ? '/setup' : '/login', v); await reload(); } catch (err) { const l = $('#lerr'); if (l) l.textContent = err.message; else throw err; } }
  else if (f.id === 'phkey') { H = await api('PUT', '/photos/key', v); photoView(); toast('حُفظ المفتاح وبدأ البحث'); }
  else if (f.id === 'pass') { await api('PUT', '/password', v); f.reset(); toast('تغيّرت كلمة السر'); }
  else if (f.id === 'set') { S.settings = await api('PUT', '/settings', v); drawSettings(); toast('حُفظت المعلومات'); }
  else if (f.id === 'ed') {
    const img = $('#edimg').files[0];
    const p = f.dataset.id ? await api('PATCH', '/products/' + f.dataset.id, v) : await api('POST', '/products', v);
    f.dataset.id = p.id;
    if (img) await api('POST', `/products/${p.id}/image`, img);
    dlg.close(); await reload(); toast('حُفظ اللابتوب');
  }
}));
for (const ev of ['dragover', 'dragleave', 'drop']) document.addEventListener(ev, (e) => {
  e.preventDefault();
  const d = $('#drop'); if (!d) return;
  d.classList.toggle('over', ev === 'dragover' && d.contains(e.target));
  if (ev === 'drop' && e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]);
});
api('GET', '/state').then((s) => { S = s; draw(); }).catch((e) => { if (!$('#login')) { login(); toast(e.message, true); } });
})();
