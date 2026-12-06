'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadBrowserModules } = require('../test-support/browser-context');
const fs = require('node:fs');
const ctx = { URL };
vm.createContext(ctx);
loadBrowserModules(ctx);
vm.runInContext(
  fs.readFileSync('public/app.js', 'utf8') + '\nthis.dedupe=dedupeRetailerRows;',
  ctx
);
const base = {
  store: 'Rimi',
  city: 'Estonian online catalog (city unspecified)',
  link: 'https://www.rimi.ee/epood/ee/tooted/alkohol/olu/a/p/123',
  name: 'Example',
  quantity: '500 ml',
  sourceAge: 'automatically checked',
  date: '2026-12-01',
};
test('unit-price sort uses total pack volume and places unknown volumes last', () => {
  const rows = [
    { name: 'Unknown', quantity: '', price: 1 },
    { name: 'Single', quantity: '500 ml', price: 2 },
    { name: 'Pack', quantity: '6 x 500 ml', price: 9 },
  ];
  assert.deepEqual(
    ctx.sortRows(rows, 'unit-price').map((r) => r.name),
    ['Pack', 'Single', 'Unknown']
  );
});
test('same Rimi SKU under changed URL merges for display only, newer auto observation wins', () => {
  const newer = { ...base, link: base.link.replace('/a/', '/b/'), date: '2026-12-02', price: 2 };
  const rows = ctx.dedupe([
    base,
    newer,
    { ...base, date: '2026-12-02', sourceAge: 'historical', price: 1 },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].price, 2);
});
test('do not merge different stores, locations or product IDs', () => {
  const rows = ctx.dedupe([
    base,
    { ...base, store: 'Other' },
    { ...base, city: 'Tartu' },
    { ...base, link: base.link.replace('/123', '/124') },
  ]);
  assert.equal(rows.length, 4);
});
vm.runInContext(
  'this.freshnessMatches=freshnessMatches;this.freshnessLabel=freshnessLabel;this.retailerPhoto=retailerPhoto;',
  ctx
);
test('freshness filters distinguish recent prices from historical or older observations', () => {
  const now = new Date('2026-12-02T18:00:00Z');
  const checked = {
    kind: 'checked',
    sourceAge: 'automatically checked',
    store: 'Coop',
    date: '2026-12-02',
    checkedAt: '2026-12-02T16:00:00Z',
  };
  assert.equal(ctx.freshnessMatches(checked, 'recent', now), true);
  assert.equal(
    ctx.freshnessMatches({ ...checked, checkedAt: '2026-11-25T17:59:59Z' }, 'recent', now),
    false
  );
  assert.equal(
    ctx.freshnessMatches({ ...checked, store: 'Selver', sourceAge: 'historical' }, 'older', now),
    true
  );
  assert.equal(ctx.freshnessMatches({ ...checked, sourceAge: 'historical' }, 'recent', now), false);
  assert.equal(ctx.AlkoUI.language, 'et');
  assert.match(
    ctx.freshnessLabel({ ...checked, store: 'Selver', sourceAge: 'historical' }, now),
    /Varasem vaatlus/
  );
  ctx.AlkoUI.setLanguage('en');
  assert.match(
    ctx.freshnessLabel({ ...checked, store: 'Selver', sourceAge: 'historical' }, now),
    /Historical/
  );
  ctx.AlkoUI.setLanguage('et');
});
test('photo fallback requires validated matching barcode and volume, with original retailer attribution', () => {
  const product = {
    ...base,
    barcode: '4006381333931',
    barcodeVerified: true,
    country: 'EE',
    currency: 'EUR',
  };
  const peer = {
    ...product,
    store: 'Coop',
    photoUrl: 'https://coophaapsalu.ee/wp-content/uploads/test.jpg',
  };
  assert.equal(ctx.retailerPhoto(product, [peer]).store, 'Coop');
  assert.equal(ctx.retailerPhoto(product, [{ ...peer, quantity: '700 ml' }]).url, '');
  assert.equal(ctx.retailerPhoto(product, [{ ...peer, barcodeVerified: false }]).url, '');
  assert.equal(
    ctx.retailerPhoto(product, [{ ...peer, photoUrl: 'https://example.com/image.jpg' }]).url,
    ''
  );
  assert.equal(
    ctx.retailerPhoto({ ...product, photoUrl: 'https://rimibaltic-res.cloudinary.com/test.png' }, [
      peer,
    ]).store,
    'Rimi'
  );
});
