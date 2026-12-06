'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { observation, collectSelver } = require('../collectors/selver');
const { createOtherImporter } = require('../collectors/other-import');
const { ageDays } = require('../public/catalog-model');
const product = {
  sku: 'T123',
  url_key: 'example-lager',
  category_ids: [30],
  name: 'Lager 500 ml',
  product_volume: '500 ml',
  product_main_ean: '4744109011777',
  prices: [
    { customer_group_id: 1, final_price: 1 },
    { customer_group_id: 0, final_price: 1.69 },
  ],
  image: '/4/7/4744109011777.jpg',
  extension_attributes: { deposit_data: { price_incl_tax: 0.1 } },
};
const at = '2026-01-02T03:04:05.000Z';
const hit = (p) => ({ _id: p.sku, _source: p });
const page = (items, total = items.length) =>
  Response.json({ hits: { hits: items, total: { relation: 'eq', value: total } } });
const robots = () =>
  new Response('User-agent: *\nDisallow: /api/\nAllow: /api/catalog/vue_storefront_catalog_et/', {
    headers: { 'content-type': 'text/plain' },
  });
test('Selver public selling price, deposit, identity and primary image', () => {
  const row = observation(product, at);
  assert.equal(row.price, 1.69);
  assert.equal(row.deposit, 0.1);
  assert.equal(row.barcodeVerified, true);
  assert.equal(row.photoUrl, 'https://www.selver.ee/img/800/800/resize/4/7/4744109011777.jpg');
  assert.equal(ageDays(row, new Date(at)), 0);
  assert.equal(ageDays({ ...row, sourceAge: 'snapshot' }, new Date(at)), null);
  for (const p of [
    { prices: [] },
    { prices: [product.prices[0]] },
    { url_path: 'https://example.com' },
    { category_ids: [999] },
  ])
    assert.equal(observation({ ...product, ...p }, at), null);
  assert.equal(observation({ ...product, image: '/../logo.svg' }, at).photoUrl, '');
});
test('Selver paginates with a finite total and rejects incomplete or duplicate pages', async () => {
  for (const duplicate of [false, true]) {
    const offsets = [];
    const fetcher = async (url) => {
      if (url.endsWith('/robots.txt')) return robots();
      const offset = Number(new URL(url).searchParams.get('from'));
      offsets.push(offset);
      return page([hit({ ...product, sku: duplicate ? 'T123' : 'T' + offset })], 2);
    };
    const pending = collectSelver({ fetcher, wait: async () => {} });
    if (duplicate) await assert.rejects(pending, /Duplicate/);
    else assert.equal((await pending).rows.length, 2);
    assert.deepEqual(offsets, [0, 1]);
  }
});
test('Selver snapshot survives a blocked refresh and cooldown survives importer restart', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  let blocked = false,
    requests = 0,
    photos = false;
  const options = {
    enabled: () => new Set(['selver']),
    log: () => {},
    showSelverPhotos: () => photos,
    fetcher: async (url) => {
      requests++;
      if (url.endsWith('/robots.txt')) return robots();
      return blocked ? new Response('', { status: 429 }) : page([hit(product)]);
    },
  };
  const importer = createOtherImporter(db, options);
  await importer.refresh();
  assert.equal(importer.get().rows[0].photoUrl, '');
  photos = true;
  const original = importer.get().rows;
  assert.ok(original[0].photoUrl);
  blocked = true;
  await importer.refresh();
  const after = requests;
  await createOtherImporter(db, options).refresh();
  assert.equal(requests, after);
  assert.deepEqual(importer.get().rows, original);
  assert.match(importer.get().stores.find((s) => s.key === 'selver').error, /429/);
});

test('dashboard feed serves the complete dated Selver fallback with all imports disabled', async (t) => {
  const { startOfflineServer } = require('../test-support/offline-server');
  const server = await startOfflineServer();
  t.after(server.close);
  const response = await fetch(server.url + '/api/other-prices', {
    headers: { cookie: 'alkoradar_adult=yes' },
  });
  assert.equal(response.status, 200);
  const { rows, stores } = await response.json();
  const selver = rows.filter((row) => row.store === 'Selver');
  assert.equal(selver.length, 1354);
  assert.equal(new Set(selver.map((row) => row.id)).size, 1354);
  assert.equal(stores.find((s) => s.key === 'selver').enabled, false);
  assert.equal(stores.find((s) => s.key === 'selver').count, 1354);
  assert.ok(
    selver.every(
      (row) =>
        row.checkedAt.startsWith('2026-12-06') &&
        row.photoUrl.startsWith('https://www.selver.ee/img/')
    )
  );
});

test('SELVER_PHOTOS=0 hides images while preserving the Selver price feed', async (t) => {
  const { startOfflineServer } = require('../test-support/offline-server');
  const server = await startOfflineServer({ SELVER_PHOTOS: '0' });
  t.after(server.close);
  const response = await fetch(server.url + '/api/other-prices', {
    headers: { cookie: 'alkoradar_adult=yes' },
  });
  const selver = (await response.json()).rows.filter((row) => row.store === 'Selver');
  assert.equal(selver.length, 1354);
  assert.ok(selver.every((row) => row.photoUrl === ''));
});
