const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
const UPLOADS = path.join(DIR, 'uploads');
const FILE = path.join(DIR, 'store.json');
fs.mkdirSync(UPLOADS, { recursive: true });

const DEFAULTS = {
  settings: { whatsapp: '', phone: '', email: '', address: '', hours: '', instagram: '', facebook: '', currency: '$', taglineAr: '', taglineEn: '' },
  products: [], sample: false, updatedAt: null,
};
let state;
if (fs.existsSync(FILE)) {
  // A damaged file must stop the server: starting empty would overwrite the catalogue on the next save.
  const saved = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  state = { ...DEFAULTS, ...saved, settings: { ...DEFAULTS.settings, ...saved.settings } };
} else state = structuredClone(DEFAULTS);

function writeAtomic(file, data, mode) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data, { mode });
  fs.renameSync(tmp, file);
}
function save(next) {
  next.updatedAt = new Date().toISOString();
  writeAtomic(FILE, JSON.stringify(next, null, 1));
  state = next;
}
// Keep the previous catalogue so one wrong upload can be undone.
const BACKUP = path.join(DIR, 'store.previous.json');
function backup() { writeAtomic(BACKUP, JSON.stringify(state)); }
function restore() {
  if (!fs.existsSync(BACKUP)) return false;
  const old = JSON.parse(fs.readFileSync(BACKUP, 'utf8'));
  save({ ...state, products: old.products, sample: old.sample });
  fs.unlinkSync(BACKUP);
  return true;
}

function secret(name, make) {
  const f = path.join(DIR, name);
  if (fs.existsSync(f)) return { value: fs.readFileSync(f, 'utf8').trim(), fresh: false };
  const value = make();
  writeAtomic(f, value, 0o600);
  return { value, fresh: true };
}

// Trust the bytes, not the file name. SVG is refused on purpose: it can carry scripts.
function imageType(b) {
  if (!b || b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  if (b.readUInt32BE(0) === 0x89504e47) return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (b.toString('latin1', 0, 3) === 'GIF') return 'gif';
  return null;
}
function saveImage(buf) {
  const ext = imageType(buf);
  if (!ext) return null;
  const name = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16) + '.' + ext;
  const f = path.join(UPLOADS, name);
  if (!fs.existsSync(f)) fs.writeFileSync(f, buf);
  return '/uploads/' + name;
}

module.exports = { DIR, UPLOADS, get: () => state, save, backup, restore, hasBackup: () => fs.existsSync(BACKUP), secret, saveImage };
