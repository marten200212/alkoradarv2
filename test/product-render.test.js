'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { loadBrowserModules } = require('../test-support/browser-context');

const source = (name) => fs.readFileSync(path.join(__dirname, '..', 'public', name), 'utf8');

function renderFixture({ query = '', store = '', language = 'et' } = {}) {
  const ctx = { URL };
  vm.createContext(ctx);
  loadBrowserModules(ctx);
  vm.runInContext(source('app.js'), ctx);

  const nodes = new Map();
  ctx.document = {
    getElementById(id) {
      if (!nodes.has(id))
        nodes.set(id, {
          value: '',
          textContent: '',
          innerHTML: '',
          disabled: false,
          querySelectorAll: () => [],
        });
      return nodes.get(id);
    },
  };
  ctx.query = query;
  ctx.store = store;

  // Set the language through the real translation API without invoking DOM-wide translation.
  const doc = ctx.document;
  delete ctx.document;
  ctx.AlkoUI.setLanguage(language);
  ctx.document = doc;

  vm.runInContext(
    [
      "const fixture = {name:'Laua Viin 40%',category:'vodka',quantity:'500 ml',store:'Rimi',city:'Estonian online catalog (city unspecified)',date:'2026-12-02',sourceAge:'automatically checked',price:7.19,barcode:'4006381333931',barcodeVerified:true,link:'https://www.rimi.ee/epood/ee/tooted/alkohol/c/SH-1',photoUrl:'https://rimibaltic-res.cloudinary.com/test.jpg'};",
      "bundled = [fixture, {...fixture,store:'Barbora (Maxima)',price:7.15,link:'https://barbora.ee/p/test',photoUrl:''}];",
      "$('q').value=query; $('store').value=store; draw();",
    ].join('\n'),
    ctx
  );

  return nodes.get('results').innerHTML;
}

test('one product card shows a comparison of both retailer offers', () => {
  const html = renderFixture({ query: 'laua viin 0.5l' });
  assert.equal((html.match(/<article class="product"/g) || []).length, 1);
  assert.match(html, /2 hinnavaatlust/);
  assert.equal((html.match(/class="offer-row"/g) || []).length, 2);
  const comparison = html.slice(html.indexOf('class="offer-row"'));
  assert.ok(comparison.indexOf('Barbora (Maxima)') < comparison.indexOf('Rimi'));
  assert.match(html, /Hinna üksikasjad/);
  assert.match(html, /Hinna allikas/);
});

test('empty results and language changes keep their existing presentation', () => {
  assert.match(renderFixture({ query: 'no matching drink' }), /Sobivaid hinnavaatlusi ei leitud/);
  assert.match(renderFixture({ store: 'Lidl' }), /Kaupluse ametlik kliendileht/);
  assert.match(renderFixture({ store: 'Rimi', language: 'en' }), /2 recorded offers/);
});

test('the comparison is the only list of retailer prices', () => {
  const html = renderFixture({ language: 'en' });
  assert.doesNotMatch(html, /offer-preview/);
  const comparison = html.match(/<section class="comparison">.*?<\/section>/s)[0];
  assert.doesNotMatch(comparison, /<details|<summary/);
  assert.match(comparison, /2 recorded offers/);
  assert.match(comparison, /7\.15/);
  assert.match(comparison, /7\.19/);
  assert.equal((comparison.match(/Observed 2026-12-02/g) || []).length, 2);
});
