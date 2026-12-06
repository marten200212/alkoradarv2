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
    '\nthis.dedupe=dedupeRetailerRows;this.matches=matchesByIdentity;this.offers=comparisonOffers;this.identity=identity;this.photoChoices=photoChoices;',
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
test('new price retains matching old photo without replacing price or date', () => {
  const older = { ...base, photoUrl: 'https://rimibaltic-res.cloudinary.com/test.jpg' };
  const newer = { ...base, date: '2026-12-02', price: 3 };
  const rows = ctx.dedupe([older, newer]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].price, 3);
  assert.equal(rows[0].date, newer.date);
  assert.equal(rows[0].photoUrl, older.photoUrl);
});
test('different verified barcodes at same URL remain separate', () => {
  const a = { ...base, barcode: '4006381333931' },
    b = { ...base, barcode: '4740050002345', name: 'Different 500 ml' };
  assert.ok(ctx.identity(b));
  assert.equal(ctx.dedupe([a, b]).length, 2);
});
test('comparisons contain one observation per retailer/location, preserve different locations and exclude different categories or pack counts', () => {
  const peer = { ...base, store: 'Coop', city: 'Haapsalu', price: 3 },
    updated = { ...peer, date: '2026-12-02', price: 4 };
  const others = [
    peer,
    updated,
    { ...peer, city: 'Tartu', price: 5 },
    { ...peer, category: 'cider' },
    { ...peer, name: 'Example 6 × 500 ml', quantity: '3000 ml' },
  ];
  const offers = ctx.offers(base, ctx.matches([base, ...others]));
  assert.equal(offers.length, 3);
  assert.deepEqual(
    Array.from(offers, (x) => x.price),
    [2, 4, 5]
  );
});
test('a photo from another size cannot replace an older missing product photo', () => {
  const older = {
    ...base,
    barcodeVerified: false,
    photoUrl: 'https://rimibaltic-res.cloudinary.com/test.jpg',
  };
  const changed = { ...base, name: 'Example 700 ml', quantity: '700 ml', date: '2026-12-02' };
  assert.equal(ctx.dedupe([older, changed])[0].photoUrl, undefined);
});
test('OFF uses alternative front-photo fields with verified matching product code and safe host', async () => {
  const mock = async () => ({
    ok: true,
    json: async () => ({
      status: 1,
      product: {
        code: base.barcode,
        image_front_url: 'https://evil.example/a.jpg',
        selected_images: { front: { display: { en: 'https://images.openfoodfacts.org/a.jpg' } } },
      },
    }),
  });
  assert.equal(await lookup(base.barcode, mock), 'https://images.openfoodfacts.org/a.jpg');
});
test('photo enrichment prioritizes codes with no existing photo from any retailer', async () => {
  const db = new DatabaseSync(':memory:');
  let requested = '';
  const missing = { ...base, barcode: '4740050002345' };
  const cache = createPhotoCache(
    db,
    () => [base, { ...base, photoUrl: 'https://rimibaltic-res.cloudinary.com/test.jpg' }, missing],
    {
      limit: 1,
      delay: async () => {},
      fetcher: async (url) => {
        requested = url;
        return { status: 404, ok: false };
      },
    }
  );
  await cache.refresh();
  assert.ok(requested.includes(missing.barcode));
  db.close();
});
test('all 91 Selver snapshots have unique direct source links, no claimed current prices', () => {
  const rows = JSON.parse(fs.readFileSync('public/catalog.json', 'utf8')).filter(
    (x) => x.store === 'Selver'
  );
  assert.equal(rows.length, 91);
  assert.equal(new Set(rows.map((x) => x.link)).size, 91);
  assert.ok(
    rows.every(
      (x) =>
        x.sourceAge.includes('not live') &&
        new URL(x.link).hostname === 'www.selver.ee' &&
        x.country === 'EE' &&
        x.currency === 'EUR' &&
        x.price > 0
    )
  );
});
test('expanded Selver snapshots have valid retailer-listed GTINs and remain historical', () => {
  const { gtin } = require('../collectors/photo-enrichment');
  const rows = JSON.parse(fs.readFileSync('public/catalog.json', 'utf8')).filter(
    (x) => x.store === 'Selver' && x.barcodeVerified
  );
  assert.ok(rows.length >= 21);
  for (const r of rows) {
    assert.equal(gtin(r.barcode), r.barcode);
    assert.ok(r.sourceAge.includes('not live'));
    assert.ok(!r.photoUrl);
    assert.equal(r.deposit, null);
  }
});

vm.runInContext(
  'this.buildProductGroups=buildProductGroups;this.groupedDisplayRows=groupedDisplayRows;this.productGroupOffers=productGroupOffers;',
  ctx
);
const laua = {
  ...base,
  name: 'Laua Viin 40%',
  category: 'vodka',
  city: 'Estonian online catalog (city unspecified)',
  barcode: '',
  barcodeVerified: false,
  sourceAge: 'today',
  price: 7.19,
};
const lauaNew = {
  ...laua,
  name: 'Viin Laua 40% 0,5l',
  barcode: base.barcode,
  barcodeVerified: true,
  sourceAge: 'automatically checked',
  date: '2026-12-05',
};
const lauaMaxima = {
  ...laua,
  store: 'Barbora (Maxima)',
  sourceAge: 'manually checked online',
  price: 7.15,
};
const lauaCoop = { ...laua, store: 'Coop', city: 'Haapsalu', price: 8.2 };
test('name and package fallback groups Laua Viin with one newest offer per retailer/location, cheapest first', () => {
  const rows = [laua, lauaNew, lauaMaxima, lauaCoop],
    g = ctx.buildProductGroups(rows);
  const heads = ctx.groupedDisplayRows(rows, g);
  assert.equal(heads.length, 1);
  assert.equal(heads[0], lauaMaxima);
  const offers = ctx.productGroupOffers(heads[0], g);
  assert.deepEqual(
    Array.from(offers, (x) => x.price),
    [7.15, 7.19, 8.2]
  );
  assert.equal(offers[1], lauaNew);
  assert.equal(ctx.groupedDisplayRows([laua], g)[0], lauaMaxima);
  assert.equal(ctx.groupedDisplayRows([laua], g, 'Rimi')[0], lauaNew);
});
test('name fallback preserves size, strength, pack, flavour and container differences', () => {
  const rows = [laua, lauaNew, lauaMaxima, lauaCoop];
  for (const variant of [
    { ...lauaCoop, name: 'Laua Viin 40% 0,7l', quantity: '700 ml' },
    { ...lauaCoop, name: 'Laua Viin 38%' },
    { ...lauaCoop, name: 'Laua Viin 6 × 500 ml', quantity: '3000 ml' },
    { ...lauaCoop, name: 'Laua Viin 40% lemon' },
    { ...lauaCoop, name: 'Laua Viin 40% purk' },
  ]) {
    const all = [...rows, variant];
    assert.equal(ctx.groupedDisplayRows(all, ctx.buildProductGroups(all)).length, 2);
  }
});
test('ambiguous name cannot bridge conflicting verified barcodes', () => {
  const rows = [
    laua,
    lauaNew,
    lauaMaxima,
    { ...lauaCoop, barcode: '4740050002345', barcodeVerified: true },
  ];
  assert.equal(ctx.groupedDisplayRows(rows, ctx.buildProductGroups(rows)).length, 4);
});
