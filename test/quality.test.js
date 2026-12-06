'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadBrowserModules } = require('../test-support/browser-context');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { lookup, createPhotoCache } = require('../collectors/photo-enrichment');
const ctx = { URL };
vm.createContext(ctx);
loadBrowserModules(ctx);
vm.runInContext(
  fs.readFileSync('public/app.js', 'utf8') +
    '\nthis.dedupe=dedupeRetailerRows;this.group=groupOffers;this.identity=identity;this.photoChoices=photoChoices;this.setPhoto=x=>offPhotos=x;',
  ctx
);
const base = {
  name: 'Example 500 ml',
  category: 'beer',
  store: 'Rimi',
  city: 'Tallinn',
  quantity: '500 ml',
  country: 'EE',
  currency: 'EUR',
  date: '2026-12-01',
  sourceAge: 'automatically checked',
  barcode: '4006381333931',
  barcodeVerified: true,
  link: 'https://www.rimi.ee/epood/ee/tooted/alkohol/olu/a/p/123',
  price: 2,
};
test('shared catalog page is not a shared product ID', () => {
  const row = {
    ...base,
    barcodeVerified: false,
    link: 'https://www.rimi.ee/epood/ee/tooted/alkohol/c/SH-1',
  };
  assert.equal(ctx.dedupe([row, { ...row, name: 'Different drink 500 ml' }]).length, 2);
});
test('matching verified package code groups cross-store offers, not separate pack sizes', () => {
  const other = { ...base, store: 'Coop', date: '2026-12-02', price: 3 };
  const group = ctx.group([
    base,
    other,
    { ...other, name: 'Example 6 × 500 ml', quantity: '3000 ml' },
  ]);
  assert.equal(group.length, 2);
  assert.equal(group[0].price, 3);
  assert.notEqual(
    ctx.identity(base),
    ctx.identity({ ...other, name: 'Example 6 × 500 ml', quantity: '3000 ml' })
  );
});
test('no guessed barcode grouping', () =>
  assert.equal(ctx.group([base, { ...base, store: 'Coop', barcodeVerified: false }]).length, 2));
test('same code, retailer, location: most recent wins', () => {
  const row = { ...base, link: base.link.replace('123', '124'), date: '2026-12-02', price: 4 };
  assert.equal(ctx.dedupe([base, row]).length, 1);
  assert.equal(ctx.dedupe([base, row])[0].price, 4);
});
test('photo fallback only when matching verified code', () => {
  ctx.setPhoto({ '04006381333931': 'https://images.openfoodfacts.org/images/products/test.jpg' });
  assert.equal(ctx.photoChoices(base, [])[0].store, 'Open Food Facts');
  assert.equal(ctx.photoChoices({ ...base, barcodeVerified: false }, []).length, 0);
});
test('OFF response must match requested barcode and image host', async () => {
  const mock = (code, url) => async () => ({
    ok: true,
    json: async () => ({ status: 1, product: { code, image_front_url: url } }),
  });
  assert.equal(await lookup(base.barcode, mock(base.barcode, 'https://evil.example/a.jpg')), '');
  assert.equal(
    await lookup(base.barcode, mock('4740050002529', 'https://images.openfoodfacts.org/a.jpg')),
    ''
  );
  assert.equal(
    await lookup(base.barcode, mock(base.barcode, 'https://images.openfoodfacts.org/a.jpg')),
    'https://images.openfoodfacts.org/a.jpg'
  );
});
test('photo cache persists across initialization, skips unchecked barcode', async () => {
  const db = new DatabaseSync(':memory:');
  let calls = 0;
  const options = {
    fetcher: async () => {
      calls++;
      return {
        ok: true,
        json: async () => ({
          status: 1,
          product: {
            code: base.barcode,
            image_front_url: 'https://images.openfoodfacts.org/a.jpg',
          },
        }),
      };
    },
    delay: async () => {},
  };
  const rows = () => [base, { ...base, barcode: '4740050002529', barcodeVerified: false }];
  const c = createPhotoCache(db, rows, options);
  await c.refresh();
  await createPhotoCache(db, rows, options).refresh();
  assert.equal(calls, 1);
  assert.equal(c.get()['04006381333931'], 'https://images.openfoodfacts.org/a.jpg');
  db.close();
});
