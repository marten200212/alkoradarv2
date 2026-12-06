'use strict';
const { correctedDrinkCategory } = require('../public/drink-category');
const { validGTIN } = require('../retailer-check');
const DATASET = 'https://prices.openfoodfacts.org/';
const EXPORT = 'https://prices.openfoodfacts.org/data/';
const { Readable } = require('node:stream');
const { createGunzip } = require('node:zlib');
const { StringDecoder } = require('node:string_decoder');
const LICENSE = 'https://opendatacommons.org/licenses/odbl/1-0/';
const clean = (v, n = 160) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const imageURL = (v) => {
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
};
const categories = [
  ['free', /non-alcoholic|alcohol-free|de-alcoholi[sz]ed/],
  ['sparkling', /sparkling-wines|champagnes|proseccos/],
  ['beer', /\bbeers?\b|lagers|stouts|ales|porters/],
  ['cider', /\bciders?\b/],
  ['vodka', /\bvodkas?\b/],
  ['whisky', /\bwhisk(?:y|ies|ey|eys)\b|bourbons/],
  ['rum', /\brums?\b/],
  ['gin', /\bgins?\b/],
  ['tequila', /\btequilas?\b/],
  ['brandy', /brandies|brandys|brandy|cognacs?/],
  ['liqueur', /liqueurs?/],
  ['rtd', /ready-to-drink|alcoholic-cocktails|alcopops|long-drinks|hard-seltzers/],
  ['wine', /\bwines?\b/],
  ['other', /alcoholic-beverages|spirits|sake|meads|vermouths/],
];
function normalize(r, today = new Date()) {
  if (
    !r ||
    String(r.location_osm_address_country_code).toLowerCase() !== 'ee' ||
    r.currency !== 'EUR' ||
    r.duplicate_of != null ||
    r.price_is_discounted !== false ||
    r.type !== 'PRODUCT' ||
    (r.price_per != null && r.price_per !== 'UNIT')
  )
    return null;
  const tags = Array.isArray(r.product_categories_tags)
    ? r.product_categories_tags.join(' ').toLowerCase()
    : '';
  const category = categories.find(([k, re]) => re.test(tags))?.[0];
  const barcode = clean(r.product_code, 14),
    name = clean(r.product_product_name || r.product_name),
    store = clean(r.location_osm_brand || r.location_osm_name),
    city = clean(r.location_osm_address_city),
    location = String(r.location_id ?? '');
  const price =
    typeof r.price === 'number' || (typeof r.price === 'string' && r.price.trim())
      ? Number(r.price)
      : NaN;
  const date = clean(r.date, 30).slice(0, 10),
    stamp = Date.parse(date + 'T00:00:00Z');
  if (
    !category ||
    !name ||
    !store ||
    /\bprisma\b/i.test(store) ||
    !/^\d+$/.test(location) ||
    !/^\d{8,14}$/.test(barcode) ||
    !Number.isFinite(price) ||
    price <= 0 ||
    price > 100000 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(stamp) ||
    stamp > today.getTime() ||
    today.getTime() - stamp > 90 * 86400000 ||
    !Number.isSafeInteger(r.id)
  )
    return null;
  return {
    id: r.id,
    barcode,
    barcodeVerified: r.matchedProductCode === barcode && Boolean(validGTIN(barcode)),
    name,
    category: correctedDrinkCategory(name, category, tags.replace(/en:/g, ' ').replace(/-/g, ' ')),
    store,
    city: city || 'Estonia (city unknown)',
    location,
    price,
    date,
    quantity: clean(r.product_quantity, 80),
    brand: clean(r.product_brands),
    image: imageURL(r.product_image_url),
    source: DATASET,
  };
}
function latest(rows, today) {
  let map = new Map();
  for (const raw of rows) {
    let r = normalize(raw, today);
    if (!r) continue;
    let key = r.barcode + '|' + r.location,
      prev = map.get(key);
    if (!prev || r.date > prev.date || (r.date === prev.date && r.id > prev.id)) map.set(key, r);
  }
  return [...map.values()].sort(
    (a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name)
  );
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function request(url, fetcher, wait) {
  const delays = [2000, 5000];
  for (let attempt = 0; ; attempt++) {
    const res = await fetcher(url, {
      signal: AbortSignal.timeout(300000),
      redirect: 'follow',
      headers: { 'User-Agent': 'AlkoRadar/0.3 (open data price observations)' },
    });
    if (res.ok) return res;
    if (![429, 502, 503, 504].includes(res.status) || attempt >= delays.length)
      throw Error('Open data endpoint HTTP ' + res.status);
    const hint = res.headers?.get?.('retry-after');
    const seconds = hint == null ? NaN : Number(hint);
    const retryMs = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(hint || '') - Date.now();
    // Long provider-requested pauses are handled by the next scheduled sync.
    if (Number.isFinite(retryMs) && retryMs > 60000)
      throw Error('Open data endpoint HTTP ' + res.status + '; provider requested a longer pause');
    await wait(Math.max(delays[attempt], Number.isFinite(retryMs) ? retryMs : 0));
  }
}
// Read the provider's daily JSONL export incrementally, not into a giant buffer.
async function scanExport(name, fetcher, wait, visit) {
  const res = await request(new URL(name + '.jsonl.gz', EXPORT), fetcher, wait);
  if (!res.body) throw Error('Missing ' + name + ' export body');
  const reader = res.body.getReader();
  let first;
  try {
    first = await reader.read();
    if (first.done) throw Error('Empty ' + name + ' export');
    // HTTP clients sometimes decompress Content-Encoding automatically. Detect the file format.
    const initial = Buffer.from(first.value);
    let prefix = initial;
    if (prefix.length < 2) {
      const next = await reader.read();
      if (!next.done) prefix = Buffer.concat([prefix, Buffer.from(next.value)]);
    }
    async function* bytes() {
      yield prefix;
      while (true) {
        const x = await reader.read();
        if (x.done) break;
        yield Buffer.from(x.value);
      }
    }
    const source = Readable.from(bytes());
    let stream = source;
    if (prefix[0] === 31 && prefix[1] === 139) {
      stream = createGunzip();
      source.on('error', (e) => stream.destroy(e));
      source.pipe(stream);
    }
    let pending = '',
      count = 0,
      decodedBytes = 0;
    const decoder = new StringDecoder('utf8');
    const line = (text) => {
      if (!text.trim()) return;
      const row = JSON.parse(text);
      if (!row || typeof row !== 'object' || Array.isArray(row) || !Number.isSafeInteger(row.id))
        throw Error('Invalid ' + name + ' export row');
      count++;
      visit(row);
    };
    try {
      for await (const chunk of stream) {
        decodedBytes += chunk.length;
        if (decodedBytes > 1024 * 1024 * 1024) throw Error(name + ' export exceeds safety limit');
        pending += decoder.write(chunk);
        let pos;
        while ((pos = pending.indexOf('\n')) >= 0) {
          line(pending.slice(0, pos));
          pending = pending.slice(pos + 1);
        }
        if (pending.length > 4 * 1024 * 1024) throw Error('Invalid export line length');
      }
      pending += decoder.end();
      line(pending);
      if (!count) throw Error('Empty ' + name + ' export');
      return count;
    } finally {
      source.destroy();
      if (stream !== source) stream.destroy();
    }
  } finally {
    try {
      await reader.cancel();
    } catch {}
    reader.releaseLock();
  }
}
function joinRow(price, loc, product) {
  if (!loc || !product || String(product.code) !== String(price.product_code)) return null;
  return {
    ...price,
    matchedProductCode: String(product.code),
    location_osm_address_country_code: loc.osm_address_country_code,
    location_osm_brand: loc.osm_brand,
    location_osm_name: loc.osm_name,
    location_osm_address_city: loc.osm_address_city,
    product_categories_tags: product.categories_tags,
    product_product_name: product.product_name,
    product_quantity: product.quantity,
    product_brands: product.brands,
    product_image_url: product.image_url,
  };
}
// A small, rate-limited photo fallback; a photo lookup failure never blocks price sync.
async function fillPhotos(rows, fetcher, wait) {
  const missing = [...new Set(rows.filter((r) => !r.image).map((r) => r.barcode))].slice(0, 12);
  let attempts = 0;
  for (const barcode of missing) {
    if (attempts++) await wait(6000);
    try {
      const u = new URL('https://world.openfoodfacts.org/api/v2/product/' + barcode + '.json');
      u.searchParams.set('fields', 'code,image_front_url,image_url');
      const res = await fetcher(u, {
        signal: AbortSignal.timeout(15000),
        headers: { 'User-Agent': 'AlkoRadar/0.3 (open data photo lookup)' },
      });
      if ([429, 503].includes(res.status)) break;
      if (!res.ok) continue;
      const data = await res.json();
      if (data.status !== 1 || String(data.product?.code) !== barcode) continue;
      const image = imageURL(data.product.image_front_url) || imageURL(data.product.image_url);
      if (image) for (const r of rows) if (r.barcode === barcode && !r.image) r.image = image;
    } catch (e) {
      console.warn('Photo lookup unavailable:', e.message);
      break;
    }
  }
}
async function collect({ fetcher = fetch, today = new Date(), wait = sleep } = {}) {
  const locations = new Map(),
    prices = [],
    products = new Map(),
    needed = new Set();
  let eeCount = 0;
  await scanExport('locations', fetcher, wait, (loc) => {
    if (
      String(loc.osm_address_country_code).toLowerCase() === 'ee' &&
      loc.type === 'OSM' &&
      (loc.osm_brand || loc.osm_name) &&
      !/\bprisma\b/i.test([loc.osm_brand, loc.osm_name, loc.osm_display_name].join(' '))
    )
      locations.set(loc.id, {
        osm_address_country_code: loc.osm_address_country_code,
        osm_brand: loc.osm_brand,
        osm_name: loc.osm_name,
        osm_address_city: loc.osm_address_city,
      });
  });
  const total = await scanExport('prices', fetcher, wait, (r) => {
    if (!locations.has(r.location_id) || r.currency !== 'EUR' || r.type !== 'PRODUCT') return;
    eeCount++;
    const stamp = Date.parse(r.date + 'T00:00:00Z');
    if (
      !Number.isFinite(stamp) ||
      stamp > today.getTime() ||
      today.getTime() - stamp > 90 * 86400000 ||
      r.duplicate_of != null ||
      r.price_is_discounted !== false ||
      (r.price_per != null && r.price_per !== 'UNIT') ||
      !/^[0-9]{8,14}$/.test(r.product_code || '') ||
      !Number.isSafeInteger(r.product_id)
    )
      return;
    prices.push(r);
    needed.add(r.product_id);
  });
  if (needed.size)
    await scanExport('products', fetcher, wait, (r) => {
      if (needed.has(r.id))
        products.set(r.id, {
          code: r.code,
          categories_tags: r.categories_tags,
          product_name: r.product_name,
          quantity: r.quantity,
          brands: r.brands,
          image_url: r.image_url,
        });
    });
  const rows = latest(
    prices
      .map((r) => joinRow(r, locations.get(r.location_id), products.get(r.product_id)))
      .filter(Boolean),
    today
  );
  await fillPhotos(rows, fetcher, wait);
  return {
    rows,
    scanned: eeCount,
    total,
    eligibleLocations: locations.size,
    matchedProducts: products.size,
    withPhotos: rows.filter((r) => r.image).length,
    partial: false,
    updated: today.toISOString(),
    source: DATASET,
    license: LICENSE,
  };
}
function createCollector(db, { collectFn = collect } = {}) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS open_price_snapshot (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);'
  );
  const blank = {
    rows: [],
    updated: null,
    scanned: 0,
    total: null,
    partial: false,
    source: DATASET,
    license: LICENSE,
  };
  let running = false,
    lastAttempt = null,
    error = null,
    retryTimer = null,
    failures = 0;
  const get = () => {
    const s = db.prepare('SELECT data FROM open_price_snapshot WHERE id=1').get();
    let data = s ? JSON.parse(s.data) : blank;
    return {
      ...data,
      rows: data.rows.filter(
        (r) =>
          !/\bprisma\b/i.test(r.store) &&
          Date.now() - Date.parse(r.date + 'T00:00:00Z') <= 90 * 86400000
      ),
      running,
      lastAttempt,
      error,
    };
  };
  async function refresh() {
    if (running) return get();
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    running = true;
    lastAttempt = new Date().toISOString();
    try {
      const data = await collectFn();
      db.prepare(
        'INSERT INTO open_price_snapshot VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data'
      ).run(JSON.stringify(data));
      error = null;
      failures = 0;
      console.log(
        'Open Prices:',
        data.rows.length,
        'eligible observations from',
        data.scanned,
        'rows'
      );
    } catch (e) {
      error = e.message;
      failures++;
      const delay = Math.min(60, 15 * 2 ** Math.min(failures - 1, 2)) * 60000;
      error += '; automatic retry in ' + delay / 60000 + ' min';
      console.error('Open Prices sync failed:', error);
      retryTimer = setTimeout(() => {
        retryTimer = null;
        refresh();
      }, delay);
      retryTimer.unref();
    } finally {
      running = false;
    }
    return get();
  }
  return { get, refresh };
}
module.exports = { normalize, latest, collect, createCollector, scanExport, joinRow };
