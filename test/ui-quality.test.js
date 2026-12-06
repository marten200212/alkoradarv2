'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { createPhotoCache, retryDelay } = require('../collectors/photo-enrichment');
const ui = require('../public/ui');
test('search ignores diacritics, punctuation, and differences in volume notation', () => {
  const r = { name: 'Saku Õlu 0,5 L', store: 'Rimi', barcode: '1234567890123' };
  assert.equal(ui.searchMatches('olu 500ml', r), true);
  assert.equal(ui.searchMatches('Rimi 0.5l', r), true);
  assert.equal(ui.searchMatches('1234567890124', r), false);
  assert.equal(ui.searchMatches('700ml', r), false);
  assert.equal(ui.searchMatches('500ml', { name: 'Example 1500ml' }), false);
  assert.equal(ui.searchMatches('500ml', { name: 'Example', quantity: '0.5l' }), true);
});
test('one typo or adjacent transposition permitted for long words, not barcodes or sizes', () => {
  assert.equal(ui.searchMatches('whiksy', { name: 'Whisky 700ml' }), true);
  assert.equal(ui.searchMatches('whisky', { name: 'Whisky 500ml' }, 'Whisky'), true);
  assert.equal(ui.searchMatches('vodka', { name: 'Cider 500ml' }), false);
  assert.equal(ui.searchMatches('700ml', { name: 'Whisky 500ml' }), false);
});
test('three language translations preserve category identity and placeholders', () => {
  ui.setLanguage('et');
  assert.equal(ui.t('Beer'), 'Õlu');
  assert.equal(ui.t('{n} pack', { n: 6 }), '6 tk pakis');
  ui.setLanguage('ru');
  assert.equal(ui.t('Price descending'), 'Цена по убыванию');
  assert.equal(ui.t('Page {p} of {n}', { p: 2, n: 3 }), 'Страница 2 из 3');
  ui.setLanguage('en');
  assert.equal(ui.t('Product name'), 'Product name');
});
test('Retry-After is respected with one-hour minimum', () => {
  assert.equal(retryDelay('7200', 0), 7200000);
  assert.equal(retryDelay('1', 0), 3600000);
  assert.equal(retryDelay('Thu, 01 Jan 1970 03:00:00 GMT', 0), 10800000);
});
test('rate limit cooldown persists across restarts without discarding existing photos', async () => {
  const db = new DatabaseSync(':memory:');
  let now = Date.now(),
    calls = 0;
  const r = { barcode: '4006381333931', barcodeVerified: true, country: 'EE' };
  const cfg = {
    now: () => now,
    delay: async (ms) => {
      now += ms;
    },
    fetcher: async () => {
      calls++;
      return { ok: false, status: 429, headers: { get: () => '7200' } };
    },
  };
  let p = createPhotoCache(db, () => [r], cfg);
  await p.refresh();
  p = createPhotoCache(db, () => [r], cfg);
  await p.refresh();
  assert.equal(calls, 1);
  now += 7200001;
  await p.refresh();
  assert.equal(calls, 2);
  db.close();
});
test('skip products already carrying photos and preserve cached values if a refresh has no image', async () => {
  const db = new DatabaseSync(':memory:');
  let calls = 0,
    now = Date.now();
  const r = { barcode: '4006381333931', barcodeVerified: true, country: 'EE' };
  const cfg = {
    now: () => now,
    delay: async (ms) => {
      now += ms;
    },
    fetcher: async () => {
      calls++;
      return {
        ok: true,
        json: async () => ({
          status: 1,
          product: {
            code: r.barcode,
            image_front_url: calls === 1 ? 'https://images.openfoodfacts.org/a.jpg' : '',
          },
        }),
      };
    },
  };
  await createPhotoCache(
    db,
    () => [{ ...r, photoUrl: 'https://example.test/real.jpg' }],
    cfg
  ).refresh();
  assert.equal(calls, 0);
  const cache = createPhotoCache(db, () => [r], cfg);
  await cache.refresh();
  assert.equal(calls, 1);
  now += 91 * 86400000;
  await cache.refresh();
  assert.equal(calls, 2);
  assert.equal(cache.get()['04006381333931'], 'https://images.openfoodfacts.org/a.jpg');
  db.close();
});
