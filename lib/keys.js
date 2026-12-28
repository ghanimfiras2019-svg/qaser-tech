// A laptop's identity across uploads: its SKU, or else its full specification.
const crypto = require('crypto');
const { fold } = require('./fields');

const keyOf = (p) => (p.sku ? 'sku:' + fold(p.sku) : [p.brand, p.model, p.cpu, p.ram, p.storage, p.gpu, p.screen, p.color, p.condition].map((x) => fold(x || '')).join('|'));
const idOf = (key) => crypto.createHash('sha1').update(key).digest('hex').slice(0, 10);

module.exports = { keyOf, idOf };
