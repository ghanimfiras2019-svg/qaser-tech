// Decides which search result is really a photo of the laptop.
const queryOf = (p) => [p.brand, p.model, 'laptop'].filter(Boolean).join(' ');

const flat = (s) => ` ${String(s || '').toLowerCase().replace(/\bgen(?:eration)?[\s.]*(\d+)/g, 'g$1').replace(/[^a-z0-9]+/g, ' ').trim()} `;
const NOT_LAPTOP = /\b(battery|batteries|charger|adapter|keyboard|replacement|motherboard|hinge|palmrest|bezel|case|cover|skin|sleeve|bag|backpack|sticker|fan|cooler|dock|docking|heatsink|cable|parts?|ram|ssd|manual|teardown|disassembly|logo|wallpaper)\b/;
const BAD_SITE = /(shutterstock|alamy|dreamstime|istockphoto|gettyimages|depositphotos|123rf|adobe|youtube|ytimg|facebook|fbsbx|instagram|pinterest|tiktok|reddit|ifixit)\./i;
const LINES = ['latitude', 'inspiron', 'vostro', 'precision', 'xps', 'alienware', 'probook', 'elitebook', 'zbook', 'pavilion', 'studio', 'fury', 'firefly', 'thinkpad', 'ideapad', 'thinkbook', 'yoga', 'legion', 'carbon', 'extreme', 'desktop', 'tower', 'monitor'];

function rank(p, images) {
  const title = (x) => flat(`${x.title} `), words = flat(p.model).trim().split(' '), brand = flat(p.brand).trim();
  const numbers = words.filter((w) => /\d/.test(w)), must = numbers.length ? numbers : words;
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
    if (/(^|\.)(dell|hp|lenovo|asus|acer|msi|apple)\.com$/i.test(x.domain || '')) s += 6;
    if (w >= 800) s += 2;
    return { url: x.imageUrl, page: /^https?:/i.test(x.link || '') ? x.link : '', s };
  }).filter((x) => x && x.s > -10).sort((a, z) => z.s - a.s).slice(0, 10).map(({ url, page }) => ({ url, page }));
}

module.exports = { rank, queryOf };
