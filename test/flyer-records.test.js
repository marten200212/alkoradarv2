'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanChecked } = require('../public/catalog-model');
const catalog = require('../public/catalog.json');
test('flyer prices retain their own dates, source, volume and deposit', () => {
  const rows = catalog.filter((r) => r.sourceAge === 'dated flyer').map(cleanChecked);
  assert.deepEqual([...new Set(rows.map((r) => r.store))].sort(), ['Grossi', 'Lidl']);
  for (const row of rows) {
    assert.equal(row.offerFrom, '2026-11-30');
    assert.equal(row.offerThrough, '2026-12-06');
    assert.ok(row.quantity);
    assert.equal(row.category, 'free');
  }
  const corona = rows.find((r) => r.id === 'lidl-7805479');
  assert.equal(corona.price, 1.49);
  assert.equal(corona.deposit, 0.1);
  const archives = catalog.filter((r) => r.sourceAge === 'Hind24 archive').map(cleanChecked);
  assert.ok(archives.every((r) => r.date === '2023-06-26' && !r.offerThrough));
});
