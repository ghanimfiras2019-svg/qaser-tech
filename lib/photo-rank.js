// Decides which search result is really a photo of the laptop.
const { cpuGen } = require('./normalize');
const { PICKS } = require('./photo-picks');

// The shop writes a bare "Dell 5540". With a 4th to 6th generation processor that is the Latitude E5540 of 2014,
// not the Latitude 5540 of 2023, and the two look nothing alike.
function officialModel(p) {
  const gen = cpuGen(p.cpu);
  // Same name every year: an 8th generation X1 Carbon is the Gen 6, not today's.
  if (p.model === 'ThinkPad X1 Carbon' && gen === 8) return 'ThinkPad X1 Carbon Gen 6';
  return p.brand === 'Dell' && /^[567]\d[4-7]0$/.test(p.model) && gen >= 4 && gen <= 6 ? `Latitude E${p.model}` : p.model;
}
const queryOf = (p) => [p.brand, officialModel(p), 'laptop'].filter(Boolean).join(' ');

const flat = (s) => ` ${String(s || '').toLowerCase().replace(/\bgen(?:eration)?[\s.]*(\d+)/g, 'g$1').replace(/[^a-z0-9]+/g, ' ').trim()} `;
const NOT_LAPTOP = /\b(battery|batteries|charger|adapter|keyboard|replacement|motherboard|hinge|palmrest|bezel|case|cover|skin|sleeve|bag|backpack|sticker|fan|cooler|dock|docking|heatsink|cable|parts?|ram|ssd|manual|teardown|disassembly|logo|wallpaper)\b/;
const BAD_SITE = /(shutterstock|alamy|dreamstime|istockphoto|gettyimages|depositphotos|123rf|adobe|youtube|ytimg|facebook|fbsbx|instagram|pinterest|tiktok|reddit|ifixit)\./i;
// Makers' pages also carry close-ups, family pictures and adverts for this year's laptop.
const BAD_PICTURE = /dell-pro|video_imagery|[-_](keyboard|detail|bottom|side-ports|ports)[-_.]/i;
const LINES = ['latitude', 'inspiron', 'vostro', 'precision', 'xps', 'alienware', 'probook', 'elitebook', 'zbook', 'pavilion', 'studio', 'fury', 'firefly', 'thinkpad', 'ideapad', 'thinkbook', 'yoga', 'legion', 'carbon', 'extreme', 'desktop', 'tower', 'monitor'];

function rank(p, images) {
  // "X1 Carbon (6th Gen)" names the laptop; elsewhere "8th Gen" is the processor.
  const title = (x) => (/carbon/i.test(p.model) ? flat(x.title).replace(/ (\d+)(?:st|nd|rd|th)(?: gen(?:eration)?)? /, ' g$1 ') : flat(x.title));
  const words = flat(officialModel(p)).trim().split(' '), brand = flat(p.brand).trim();
  const numbers = words.filter((w) => /\d/.test(w)), named = words.some((w) => ['studio', 'fury', 'firefly'].includes(w));
  // "ZBook Studio 15 G5" is often listed as just "ZBook Studio G5".
  const must = !numbers.length ? words : named ? numbers.filter((w) => !/^1[4-7]$/.test(w)) : numbers;
  const bare = /^\d+$/.test(words[0]); // "Dell 5570": the shop did not say which line, so any line may match.
  return images.map((x, i) => {
    const t = title(x);
    if (!/^https?:\/\//i.test(x.imageUrl || '') || BAD_SITE.test(x.imageUrl) || BAD_SITE.test(`${x.domain || ''}.`) || BAD_SITE.test(x.link || '')) return null;
    if (NOT_LAPTOP.test(t) || !must.every((w) => t.includes(` ${w} `))) return null;
    const w = x.imageWidth || 0, h = x.imageHeight || 0, r = w / h;
    if (w && h && (w < 400 || r < 0.75 || r > 2.2)) return null;
    let s = -i;
    if (brand && t.includes(` ${brand} `)) s += 6;
    s += 3 * words.filter((k) => t.includes(` ${k} `)).length;
    for (const l of LINES) if (t.includes(` ${l} `) && !words.includes(l) && !(bare && /latitude|inspiron|vostro/.test(l))) s -= 12;
    for (const l of LINES) if (words.includes(l) && !t.includes(` ${l} `)) s -= l === 'studio' || l === 'fury' || l === 'firefly' ? 14 : 3;
    const g = t.match(/ g(\d+) /);
    if (g && g[1] !== '1' && !words.includes('g' + g[1])) s -= 14; // a later generation of the same name
    if (bare && t.includes(' latitude ')) s += 10; // a business shop: Latitude first, Inspiron or Vostro when that is all there is
    if (/\b(support|drivers|articles)\b/.test(t)) s -= 7;
    if (/\b(review|reviews|benchmarks|hands on|unboxing|refurbished|used)\b/.test(t)) s -= 7; // desk photos and close-ups rather than product shots
    if (/ rugged /.test(t) && !words.includes('rugged')) s -= 20;
    if (BAD_PICTURE.test(x.imageUrl)) s -= 20;
    if (/ebay\./i.test(x.domain || '')) s -= 5;
    if (/ 2 in 1 | convertible /.test(t) && !/2.?in.?1/i.test(p.model)) s -= 10;
    if (/(^|\.)(dell|hp|lenovo|asus|acer|msi|apple)\.com$/i.test(x.domain || '')) s += 6;
    if (w >= 800) s += 2;
    return { url: x.imageUrl, page: /^https?:/i.test(x.link || '') ? x.link : '', s };
  }).filter((x) => x && x.s > -10).sort((a, z) => z.s - a.s).slice(0, 10).map(({ url, page }) => ({ url, page }));
}

// What to try for a laptop, in order: the hand-checked photo if there is one, then the search results.
function choices(p, images) {
  const pick = PICKS[queryOf(p)], found = rank(p, images);
  return pick ? [{ url: pick, page: '' }, ...found.filter((x) => x.url !== pick)] : found;
}

module.exports = { rank, choices, queryOf };
