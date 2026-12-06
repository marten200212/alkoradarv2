'use strict';
const DAY = 86400000;
function gtin(v) {
  const b = String(v || '');
  if (!/^(?:\d{8}|\d{12,14})$/.test(b) || /^0+$/.test(b)) return '';
  let sum = 0;
  for (let i = b.length - 2, n = 0; i >= 0; i--, n++) sum += Number(b[i]) * (n % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(b.at(-1)) ? b : '';
}
function safeImage(v) {
  try {
    const u = new URL(v);
    return u.protocol === 'https:' &&
      u.hostname === 'images.openfoodfacts.org' &&
      !u.username &&
      !u.password
      ? u.href
      : '';
  } catch {
    return '';
  }
}
function retryDelay(value, now = Date.now()) {
  if (value == null || String(value).trim() === '') return 3600000;
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - now;
  return Math.max(3600000, Number.isFinite(ms) ? ms : 0);
}
async function lookup(code, fetcher = fetch) {
  const response = await fetcher(
    'https://world.openfoodfacts.org/api/v2/product/' +
      code +
      '?fields=code,image_front_url,image_front_small_url,selected_images',
    {
      headers: {
        'User-Agent':
          'AlkoRadar/3.9 (product photo attribution; alkoradarv2-production.up.railway.app)',
      },
      signal: AbortSignal.timeout(12000),
    }
  );
  if (response.status === 404) return '';
  if (!response.ok) {
    const err = Error('OFF HTTP ' + response.status);
    err.status = response.status;
    err.retryAfter = response.headers?.get?.('retry-after');
    throw err;
  }
  const data = await response.json();
  if (data.status === 0) return '';
  if (gtin(data.product?.code).padStart(14, '0') !== code.padStart(14, '0')) return '';
  const product = data.product || {},
    front = product.selected_images?.front?.display || {};
  return (
    [product.image_front_url, product.image_front_small_url, ...Object.values(front)]
      .map(safeImage)
      .find(Boolean) || ''
  );
}
function createPhotoCache(
  db,
  readRows,
  {
    fetcher = fetch,
    limit = 20,
    delay = (ms) => new Promise((r) => setTimeout(r, ms)),
    now = Date.now,
  } = {}
) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS off_photo_cache(code TEXT PRIMARY KEY,url TEXT NOT NULL,checked INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS off_photo_meta(key TEXT PRIMARY KEY,value INTEGER NOT NULL)'
  );
  const get = db.prepare('SELECT url,checked FROM off_photo_cache WHERE code=?'),
    put = db.prepare(
      'INSERT INTO off_photo_cache(code,url,checked) VALUES(?,?,?) ON CONFLICT(code) DO UPDATE SET url=excluded.url,checked=excluded.checked'
    );
  const readMeta = db.prepare('SELECT value FROM off_photo_meta WHERE key=?'),
    writeMeta = db.prepare(
      'INSERT INTO off_photo_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value'
    );
  let busy = false;
  return {
    get() {
      return Object.fromEntries(
        db
          .prepare("SELECT code,url FROM off_photo_cache WHERE url<>''")
          .all()
          .map((r) => [r.code, r.url])
      );
    },
    async refresh() {
      if (busy) return;
      busy = true;
      try {
        const clock = now();
        if ((readMeta.get('nextAllowed')?.value || 0) > clock) {
          console.log('[PHOTO CACHE] cooldown active; cached photos retained');
          return;
        }
        const rows = readRows(),
          candidates = new Map();
        for (const r of rows) {
          const code = r.barcodeVerified === true && gtin(r.barcode);
          if (!code || r.country !== 'EE') continue;
          const key = code.padStart(14, '0');
          const prior = candidates.get(key);
          candidates.set(key, {
            code,
            missing: !r.photoUrl || !!prior?.missing,
            hasPhoto: !!r.photoUrl || !!prior?.hasPhoto,
          });
        }
        const pending = [...candidates]
          .filter(([key, { missing }]) => {
            if (!missing) return false;
            const old = get.get(key);
            return !old || clock - old.checked > (old.url ? 90 : 30) * DAY;
          })
          .sort(
            (a, b) =>
              Number(a[1].hasPhoto) - Number(b[1].hasPhoto) ||
              (get.get(a[0])?.checked || 0) - (get.get(b[0])?.checked || 0)
          )
          .slice(0, limit);
        let saved = 0,
          checked = 0;
        for (const [key, { code }] of pending) {
          const start = now();
          const previous = readMeta.get('lastRequest')?.value || 0;
          if (previous && start - previous < 5000) await delay(5000 - (start - previous));
          writeMeta.run('lastRequest', now());
          try {
            const url = await lookup(code, fetcher);
            checked++;
            const old = get.get(key);
            put.run(key, url || old?.url || '', now());
            if (url) saved++;
          } catch (err) {
            const pause =
              err.status === 429 || err.status === 503
                ? retryDelay(err.retryAfter, now())
                : 3600000;
            writeMeta.run('nextAllowed', now() + pause);
            console.warn(
              '[PHOTO CACHE]',
              err.message,
              '· deferred until',
              new Date(now() + pause).toISOString()
            );
            break;
          }
        }
        console.log(
          '[PHOTO CACHE] batch complete · ' + saved + ' image references / ' + checked + ' checked'
        );
      } finally {
        busy = false;
      }
    },
  };
}
module.exports = { gtin, safeImage, lookup, createPhotoCache, retryDelay };
