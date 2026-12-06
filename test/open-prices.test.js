const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { gzipSync } = require('node:zlib');
const { DatabaseSync } = require('node:sqlite');
const { normalize, latest, collect, createCollector } = require('../collectors/open-prices');
const now = new Date('2026-12-02T12:00:00Z');
const location = {
  id: 5,
  type: 'OSM',
  osm_address_country_code: 'EE',
  osm_name: 'TEST store',
  osm_address_city: 'Tallinn',
};
const product = {
  id: 10,
  code: '1234567890123',
  product_name: 'TEST ONLY',
  categories_tags: ['en:beers'],
  quantity: '500 ml',
  image_url: 'https://images.openfoodfacts.org/images/products/test.jpg',
};
const price = {
  id: 1,
  type: 'PRODUCT',
  location_id: 5,
  product_id: 10,
  product_code: product.code,
  currency: 'EUR',
  price_is_discounted: false,
  price_per: null,
  duplicate_of: null,
  price: '1.50',
  date: '2026-12-01',
};
function fixture({
  locations = [location],
  prices = [price],
  products = [product],
  gzip = true,
} = {}) {
  const data = { locations, prices, products };
  return async (url) => {
    if (url.hostname === 'world.openfoodfacts.org') return new Response('', { status: 404 });
    assert.equal(url.hostname, 'prices.openfoodfacts.org');
    const name = url.pathname.split('/').pop().split('.')[0];
    assert.ok(data[name]);
    const raw = Buffer.from(data[name].map((x) => JSON.stringify(x)).join('\n') + '\n');
    return new Response(gzip ? gzipSync(raw) : raw);
  };
}
const opts = { today: now, wait: async () => {} };
test('direct gzip export joins exact product, location, price and image', async () => {
  const out = await collect({ ...opts, fetcher: fixture() });
  assert.equal(out.rows.length, 1);
  assert.equal(out.rows[0].price, 1.5);
  assert.equal(out.rows[0].image, product.image_url);
  assert.equal(out.rows[0].city, 'Tallinn');
  assert.equal(out.withPhotos, 1);
  assert.equal(out.rows[0].barcodeVerified, false);
});
test('a checksum-valid code shared by the product and price is usable for comparison', async () => {
  const code = '4006381333931';
  const fetcher = fixture({
    products: [{ ...product, code }],
    prices: [{ ...price, product_code: code }],
  });
  assert.equal((await collect({ ...opts, fetcher })).rows[0].barcodeVerified, true);
});
test('already decompressed exports supported', async () =>
  assert.equal((await collect({ ...opts, fetcher: fixture({ gzip: false }) })).rows.length, 1));
test('non-Estonian and Prisma observations excluded', async () => {
  for (const l of [
    { ...location, osm_address_country_code: 'FI' },
    { ...location, osm_name: 'Prisma Tallinn' },
    { ...location, osm_brand: 'Prisma', osm_name: 'Other' },
  ])
    assert.equal((await collect({ ...opts, fetcher: fixture({ locations: [l] }) })).rows.length, 0);
});
test('foreign currency, stale, discounted, duplicate and wrong unit excluded', async () => {
  for (const change of [
    { currency: 'USD' },
    { date: '2025-01-01' },
    { price_is_discounted: true },
    { duplicate_of: 10 },
    { price_per: 'LITER' },
  ])
    assert.equal(
      (await collect({ ...opts, fetcher: fixture({ prices: [{ ...price, ...change }] }) })).rows
        .length,
      0
    );
});
test('barcode mismatches and unrelated products excluded', async () => {
  for (const change of [{ code: '9876543210987' }, { categories_tags: ['en:bread'] }])
    assert.equal(
      (await collect({ ...opts, fetcher: fixture({ products: [{ ...product, ...change }] }) })).rows
        .length,
      0
    );
});
test('latest price per location wins', async () => {
  const out = await collect({
    ...opts,
    fetcher: fixture({ prices: [price, { ...price, id: 2, date: '2026-12-02', price: '2.25' }] }),
  });
  assert.equal(out.rows.length, 1);
  assert.equal(out.rows[0].price, 2.25);
});
test('missing or unsafe image never substituted', async () => {
  const out = await collect({
    ...opts,
    fetcher: fixture({ products: [{ ...product, image_url: 'https://example.com/fake.jpg' }] }),
  });
  assert.equal(out.rows[0].image, '');
});
test('temporary errors retry; persistent failure is not empty success', async () => {
  let calls = 0;
  const real = fixture();
  assert.equal(
    (
      await collect({
        ...opts,
        fetcher: async (url) => (++calls === 1 ? new Response('', { status: 503 }) : real(url)),
      })
    ).rows.length,
    1
  );
  await assert.rejects(
    collect({ ...opts, fetcher: async () => new Response('', { status: 503 }) }),
    /HTTP 503/
  );
});
test('bad gzip or malformed export rejected', async () => {
  await assert.rejects(
    collect({ ...opts, fetcher: async () => new Response(Buffer.from([31, 139, 0, 1])) })
  );
  await assert.rejects(
    collect({ ...opts, fetcher: async () => new Response('<html>Error</html>') })
  );
});
test('missing city permitted only for explicitly Estonian location', async () => {
  const out = await collect({
    ...opts,
    fetcher: fixture({ locations: [{ ...location, osm_address_city: null }] }),
  });
  assert.equal(out.rows[0].city, 'Estonia (city unknown)');
});
test('failed sync retains previously saved snapshot', async () => {
  const db = new DatabaseSync(':memory:');
  let fail = false;
  const collector = createCollector(db, {
    collectFn: async () => {
      if (fail) throw Error('offline');
      return {
        rows: [{ store: 'Test', date: new Date().toISOString().slice(0, 10) }],
        updated: 'previous',
      };
    },
  });
  await collector.refresh();
  fail = true;
  const out = await collector.refresh();
  assert.equal(out.rows.length, 1);
  assert.match(out.error, /offline/);
  db.close();
});

test('missing photo fetched by exact barcode through product API', async () => {
  const f = fixture({ products: [{ ...product, image_url: null }] });
  const out = await collect({
    ...opts,
    fetcher: async (url) =>
      url.hostname === 'world.openfoodfacts.org'
        ? new Response(
            JSON.stringify({
              status: 1,
              product: { code: product.code, image_front_url: product.image_url },
            })
          )
        : f(url),
  });
  assert.equal(out.rows[0].image, product.image_url);
});
