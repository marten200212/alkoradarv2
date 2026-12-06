'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const catalog = require('../public/catalog-model');

test('500 ml Laua glass and PET each show their matching retailer observations', () => {
  const product = (store, name, price, barcode) => ({
    store,
    name,
    price,
    barcode,
    barcodeVerified: Boolean(barcode),
    category: 'vodka',
    quantity: '500 ml',
  });
  const glass = product('Selver', 'Laua viin, LIVIKO, 50 cl', 7.39, '4740050002123');
  const pet = product('Selver', 'Laua viin, LIVIKO, 50 cl plast', 7.99, '4740050003663');
  const barbora = product('Barbora (Maxima)', 'Viin LAUA 40% 500ml', 7.15);
  const coop = product('Coop', 'Viin Laua 40% 0.5L pet', 8.29);
  const rows = [glass, pet, barbora, coop];
  const groups = catalog.buildProductGroups(rows);
  assert.deepEqual(catalog.productGroupOffers(glass, groups), [barbora, glass]);
  assert.deepEqual(catalog.productGroupOffers(pet, groups), [pet, coop]);
  assert.equal(catalog.groupedDisplayRows(rows, groups).length, 2);
});

test('Lidl and Grossi qualify independently at 100 distinct alcoholic products', () => {
  const rows = Array.from({ length: 100 }, (_, i) => ({
    store: 'Lidl',
    name: 'Example lager ' + i,
    price: 2,
    category: 'beer',
    quantity: '500 ml',
  }));
  const grossi = rows.slice(0, 99).map((r) => ({ ...r, store: 'Grossi' }));
  const extra = [
    { ...grossi[0], price: 3, city: 'Tartu' },
    { ...grossi[0], name: 'Alcohol-free beer 0.0%', category: 'free' },
    { ...grossi[0], store: 'Rimi' },
  ];
  const visible = catalog.buildVisibleRows([], [], [], [...rows, ...grossi, ...extra]);
  assert.deepEqual([...new Set(visible.map((r) => r.store))], ['Lidl', 'Rimi']);
  assert.equal(visible.filter((r) => r.store === 'Lidl').length, 100);
});

test('catalog model works directly in Node without DOM, VM or network', () => {
  const rimi = Object.freeze({
    name: 'Laua Viin 40%',
    category: 'vodka',
    quantity: '500 ml',
    store: 'Rimi',
    price: 7.19,
    sourceAge: 'automatically checked',
    date: '2026-12-02',
    city: 'Estonian online catalog (city unspecified)',
  });
  const maxima = Object.freeze({
    ...rimi,
    name: 'Viin Laua 40% 0,5l',
    store: 'Barbora (Maxima)',
    price: 7.15,
  });
  const rows = [rimi, maxima];
  const groups = catalog.buildProductGroups(rows);
  assert.deepEqual(catalog.groupedDisplayRows(rows, groups), [maxima]);
  assert.deepEqual(catalog.productGroupOffers(maxima, groups), [maxima, rimi]);
  assert.equal(catalog.packageInfo(rimi).unitMl, 500);
  assert.equal(catalog.identity(rimi), '');
  assert.equal(rimi.price, 7.19);
});

test('visible catalog classification does not mutate imported observations', () => {
  const row = Object.freeze({
    name: 'Vodka & orange juice 12%',
    category: 'vodka',
    price: 2,
    store: 'Coop',
    link: 'https://coophaapsalu.ee/toode/example/',
  });
  const visible = catalog.buildVisibleRows([], [row], [], []);
  assert.equal(visible[0].category, 'rtd');
  assert.equal(row.category, 'vodka');
});
