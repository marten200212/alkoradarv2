'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { SOURCES, allowed, extract, probe, run } = require('../retailer-check');
const source = SOURCES[0];
const fixture = (extra = {}) =>
  `<script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name: 'Saku Originaal 500 ml', image: 'https://rimibaltic-res.cloudinary.com/test.png', offers: { '@type': 'Offer', price: '1.23', priceCurrency: 'EUR', ...extra } })}</script>`;
const response = (body, type = 'text/html', status = 200) =>
  new Response(body, { status, headers: { 'content-type': type } });
test('all eight chains and former Prisma source grouped under Coop', () => {
  assert.equal(SOURCES.length, 9);
  assert.equal(SOURCES.find((x) => x.legacy).store, 'Coop (former Prisma catalog)');
  assert.equal(SOURCES.find((x) => x.legacy).product, false);
});
test('robots blocks private paths and honors specific allow', () => {
  assert.equal(
    allowed('User-agent: *\nDisallow: /epood\nAllow: /epood/ee/tooted', source.page),
    true
  );
  assert.equal(allowed('User-agent: *\nDisallow: /', source.page), false);
});
test('extract matched product price and image', () =>
  assert.deepEqual(extract(fixture(), source), {
    name: 'Saku Originaal 500 ml',
    price: 1.23,
    currency: 'EUR',
    photo: 'https://rimibaltic-res.cloudinary.com/test.png',
  }));
test('reject non-EUR and membership or out-of-stock prices', () => {
  for (const v of [
    { priceCurrency: 'USD' },
    { validForMemberTier: 'member' },
    { availability: 'https://schema.org/OutOfStock' },
  ])
    assert.equal(extract(fixture(v), source), null);
});
test('mocked product check passes with sample and image response', async () => {
  const result = await probe(
    source,
    async (u, o) =>
      u.endsWith('/robots.txt')
        ? response('User-agent: *\nAllow: /', 'text/plain')
        : o.method === 'HEAD'
          ? response(null, 'image/png')
          : response(fixture()),
    new Map()
  );
  assert.equal(result.status, 'PASS');
  assert.equal(result.sample.price, 1.23);
});
test('blocked robots means no product requests', async () => {
  let calls = 0;
  const r = await probe(
    source,
    async () => {
      calls++;
      return response('User-agent: *\nDisallow: /', 'text/plain');
    },
    new Map()
  );
  assert.equal(r.status, 'BLOCKED');
  assert.equal(calls, 1);
});
test('legacy catalog never becomes current price source', async () => {
  const r = await probe(
    SOURCES.find((x) => x.legacy),
    async (u) =>
      u.endsWith('/robots.txt')
        ? response('User-agent: *\nAllow: /', 'text/plain')
        : response(fixture()),
    new Map()
  );
  assert.equal(r.status, 'LEGACY_ONLY');
  assert.equal(r.sample, undefined);
});
test('run checks all sources and logs nine distinct outcomes', async () => {
  const logs = [];
  const rows = await run(
    async (u) =>
      u.endsWith('/robots.txt')
        ? response('User-agent: *\nAllow: /', 'text/plain')
        : response('<html></html>'),
    (x) => logs.push(x),
    async () => {}
  );
  assert.equal(rows.length, 9);
  assert.equal(logs.length, 9);
  assert.equal(rows.filter((r) => r.status === 'CATALOG_ONLY').length, 4);
  assert.equal(rows.filter((r) => r.status === 'LEGACY_ONLY').length, 1);
});
test('only checksum-valid explicitly identified GTIN enters product data', () => {
  const { validGTIN } = require('../retailer-check');
  assert.equal(validGTIN('4006381333931'), '4006381333931');
  assert.equal(validGTIN('4006381333932'), '');
  const html = fixture().replace('"name":', '"gtin13":"4006381333931","name":');
  assert.equal(extract(html, source).barcode, '4006381333931');
  assert.equal(extract(html.replace('4006381333931', '4006381333932'), source).barcode, undefined);
});
