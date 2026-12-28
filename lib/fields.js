// The fields the site understands, and the column titles (Arabic/English) that map to them.
// Any column that matches nothing is still kept and shown on the laptop page as an extra spec.
const FIELDS = [
  { id: 'sku', ar: 'رمز المنتج', en: 'SKU', alias: ['sku', 'code', 'item code', 'part number', 'رمز', 'الرمز', 'كود', 'الكود', 'كود المنتج', 'رقم المنتج', 'رقم الصنف', 'رمز الصنف'] },
  { id: 'brand', ar: 'الماركة', en: 'Brand', alias: ['brand', 'manufacturer', 'make', 'vendor', 'ماركه', 'الشركه', 'الشركه المصنعه', 'النوع', 'العلامه التجاريه'] },
  { id: 'model', ar: 'الموديل', en: 'Model', alias: ['model', 'name', 'laptop', 'laptop name', 'model name', 'product', 'product name', 'title', 'item', 'موديل', 'الاسم', 'اسم الجهاز', 'اسم المنتج', 'اللابتوب', 'اسم اللابتوب', 'الجهاز', 'الصنف', 'اسم الصنف', 'المنتج', 'الطراز'] },
  { id: 'category', ar: 'الفئة', en: 'Category', alias: ['category', 'use', 'segment', 'فئه', 'التصنيف', 'الاستخدام', 'القسم'] },
  { id: 'condition', ar: 'الحالة', en: 'Condition', alias: ['condition', 'state', 'grade', 'حاله', 'حاله الجهاز'] },
  { id: 'cpu', ar: 'المعالج', en: 'Processor', alias: ['cpu', 'processor', 'chip', 'معالج', 'البروسيسور', 'بروسيسور'] },
  { id: 'ram', ar: 'الذاكرة RAM', en: 'Memory (RAM)', alias: ['ram', 'memory', 'ram gb', 'رام', 'الرام', 'الذاكره', 'الذاكره العشوائيه', 'الرامات'] },
  { id: 'storage', ar: 'التخزين', en: 'Storage', alias: ['storage', 'ssd', 'hdd', 'hard', 'hard disk', 'hard drive', 'disk', 'سعه التخزين', 'الهارد', 'هارد', 'الهارد ديسك', 'القرص', 'القرص الصلب', 'مساحه التخزين'] },
  { id: 'gpu', ar: 'كرت الشاشة', en: 'Graphics', alias: ['gpu', 'graphics', 'graphics card', 'vga', 'video card', 'graphic card', 'كرت الشاشه', 'كارت الشاشه', 'بطاقه الرسوميات', 'الكرت', 'معالج الرسوميات'] },
  { id: 'screen', ar: 'الشاشة', en: 'Screen', alias: ['screen', 'display', 'screen size', 'size', 'lcd', 'شاشه', 'حجم الشاشه', 'مقاس الشاشه', 'قياس الشاشه'] },
  { id: 'os', ar: 'نظام التشغيل', en: 'Operating system', alias: ['os', 'operating system', 'windows', 'system', 'النظام', 'الويندوز'] },
  { id: 'color', ar: 'اللون', en: 'Color', alias: ['color', 'colour', 'لون'] },
  { id: 'battery', ar: 'البطارية', en: 'Battery', alias: ['battery', 'بطاريه'] },
  { id: 'weight', ar: 'الوزن', en: 'Weight', alias: ['weight', 'وزن'] },
  { id: 'warranty', ar: 'الكفالة', en: 'Warranty', alias: ['warranty', 'guarantee', 'كفاله', 'الضمان', 'ضمان'] },
  { id: 'price', ar: 'السعر', en: 'Price', alias: ['price', 'sale price', 'selling price', 'unit price', 'سعر', 'سعر البيع', 'السعر النهائي', 'السعر بعد الخصم', 'السعر الحالي'] },
  { id: 'oldPrice', ar: 'السعر قبل الخصم', en: 'Old price', alias: ['old price', 'original price', 'regular price', 'price before', 'list price', 'السعر القديم', 'السعر الاصلي', 'قبل الخصم'] },
  { id: 'stock', ar: 'الكمية', en: 'Stock', alias: ['stock', 'qty', 'quantity', 'availability', 'available', 'in stock', 'كميه', 'المخزون', 'التوفر', 'متوفر', 'العدد'] },
  { id: 'image', ar: 'الصورة', en: 'Image', alias: ['image', 'photo', 'picture', 'image url', 'image link', 'img', 'صوره', 'رابط الصوره', 'الصور'] },
  { id: 'description', ar: 'الوصف', en: 'Description', alias: ['description', 'notes', 'details', 'note', 'وصف', 'ملاحظات', 'التفاصيل', 'تفاصيل', 'المواصفات'] },
];

const digits = (s) => String(s)
  .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660)
  .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0)
  .replace(/٫/g, '.').replace(/٬/g, ',');

// Fold spelling variants so "الذاكرة (GB)" and "الذاكره" compare equal.
const fold = (s) => digits(s ?? '').toLowerCase()
  .replace(/[\u064b-\u0652\u0640]/g, '')
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/\([^)]*\)/g, ' ')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const LOOKUP = new Map();
for (const f of FIELDS) for (const a of [f.ar, f.en, f.id, ...f.alias]) LOOKUP.set(fold(a), f.id);

function guessField(header) {
  const h = fold(header);
  if (!h) return null;
  if (LOOKUP.has(h)) return LOOKUP.get(h);
  // "Price USD", "السعر بالدينار", "RAM Size": accept a known title of 3+ letters at the start or end.
  let best = null;
  for (const [a, id] of LOOKUP) {
    if (a.length < 3) continue;
    if ((h.startsWith(a + ' ') || h.endsWith(' ' + a)) && (!best || a.length > best.a.length)) best = { a, id };
  }
  return best ? best.id : null;
}

const BRANDS = ['HP', 'Dell', 'Lenovo', 'Asus', 'Acer', 'Apple', 'MSI', 'Microsoft', 'Samsung', 'Huawei', 'Honor', 'Toshiba', 'Dynabook', 'Razer', 'Gigabyte', 'LG', 'Fujitsu', 'Sony', 'Panasonic', 'Xiaomi', 'Alienware'];
const BRAND_AR = { 'اتش بي': 'HP', 'ديل': 'Dell', 'لينوفو': 'Lenovo', 'اسوس': 'Asus', 'ايسر': 'Acer', 'ابل': 'Apple', 'مايكروسوفت': 'Microsoft', 'سامسونج': 'Samsung', 'هواوي': 'Huawei', 'توشيبا': 'Toshiba' };
const HINTS = [[/^(macbook)/i, 'Apple'], [/^(thinkpad|ideapad|yoga|legion|loq|thinkbook)/i, 'Lenovo'], [/^(latitude|inspiron|xps|vostro|precision)/i, 'Dell'], [/^(elitebook|probook|pavilion|envy|omen|victus|spectre|zbook)/i, 'HP'], [/^(zenbook|vivobook|rog|tuf|expertbook)/i, 'Asus'], [/^(aspire|nitro|predator|swift|travelmate)/i, 'Acer'], [/^surface/i, 'Microsoft']];

function knownBrand(s) {
  const f = fold(s);
  return BRANDS.find((b) => fold(b) === f) || BRAND_AR[f] || null;
}
function brandFromModel(model) {
  const m = String(model || '').trim();
  const first = knownBrand(m.split(/\s+/)[0]);
  if (first) return first;
  const hit = HINTS.find(([re]) => re.test(m));
  return hit ? hit[1] : null;
}

module.exports = { FIELDS, FIELD_IDS: FIELDS.map((f) => f.id), digits, fold, guessField, knownBrand, brandFromModel };
