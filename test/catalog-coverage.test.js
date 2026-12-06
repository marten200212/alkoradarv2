'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { createCoverage, batchHours, restricted } = require('../collectors/catalog-coverage');
const { createOtherImporter, cfg, discover } = require('../collectors/other-import');
const { createRimiImporter } = require('../collectors/rimi-import');
const response = (body, type = 'text/html', status = 200) =>
  new Response(body, { status, headers: { 'content-type': type } });
test('coverage persists across recreation, distinguishes old unverified attempts and outstanding queue', () => {
  const db = new DatabaseSync(':memory:');
  let c = createCoverage(db, 'test');
  c.old([{ link: 'old', date: '2026-12-01' }], ['legacy']);
  c.add(['old', 'fresh', 'fresh', 'bad', 'removed']);
  c.outcome('bad', 'rejected', 'ambiguous');
  c.outcome('removed', 'unavailable', '404');
  c.page('catalog');
  c = createCoverage(db, 'test');
  const s = c.snapshot({ queue: ['fresh', 'fresh'], pendingPages: 2 });
  assert.equal(s.discovered, 5);
  assert.equal(s.saved, 1);
  assert.equal(s.pending, 1);
  assert.equal(s.unknown, 1);
  assert.equal(s.rejected, 1);
  assert.equal(s.unavailable, 1);
  assert.equal(s.queued, 1);
  assert.equal(s.catalogPagesRead, 1);
  assert.equal(s.pendingCatalogPages, 2);
  assert.equal(s.fullInventoryVerified, false);
  db.close();
});
test('coverage separates stores and deduplicates equivalent SKU keys', () => {
  const db = new DatabaseSync(':memory:');
  const a = createCoverage(db, 'rimi', (u) => u.split('/').pop());
  a.add(['old/123', 'new/123']);
  a.outcome('new/123', 'saved');
  const b = createCoverage(db, 'other');
  b.add(['123']);
  assert.equal(a.snapshot().discovered, 1);
  assert.equal(a.snapshot().saved, 1);
  assert.equal(b.snapshot().pending, 1);
  db.close();
});
test('batch schedule defaults to daily and clamps to six hours minimum', () => {
  assert.equal(batchHours(''), 24);
  assert.equal(batchHours('6'), 6);
  assert.equal(batchHours('1'), 6);
  assert.equal(batchHours('999'), 24);
  assert.equal(batchHours('bad'), 24);
  assert(restricted('HTTP 429'));
  assert(restricted('HTTP 403'));
  assert(restricted('robots.txt disallows requested page'));
  assert(!restricted('HTTP 404'));
});
test('observed pagination link elements are followed only within retailer allowlist', () => {
  const s = cfg[0];
  const r = discover(
    `<link rel="next" href="${s.roots[0]}?page=2"><link rel="next" href="https://barbora.lv/c/ABCD/joogid/olu-ja-siider"><link rel="canonical" href="${s.roots[0]}?page=3">`,
    s.roots[0],
    s
  );
  assert.deepEqual(r.pages, [s.roots[0] + '?page=2']);
});
test('large discovered product and page queues are retained beyond old caps', async () => {
  const db = new DatabaseSync(':memory:'),
    s = cfg[0],
    urls = Array.from({ length: 5001 }, (_, i) => 'https://barbora.ee/p/example-' + i),
    pages = Array.from({ length: 401 }, (_, i) => s.roots[0] + '?page=' + (i + 2));
  const logs = [];
  const imp = createOtherImporter(db, {
    maxPages: 1,
    maxProducts: 1,
    enabled: () => new Set(['barbora']),
    wait: async () => {},
    log: (x) => logs.push(x),
    fetcher: async (u) =>
      u.endsWith('/robots.txt')
        ? response('User-agent: *\nAllow: /', 'text/plain')
        : u === urls[0]
          ? response('<h1>Example beer 500ml</h1><p>2.00€</p><p>4€/l</p>')
          : response([...urls, ...pages].map((u) => `<a href="${u}">x</a>`).join('')),
  });
  await imp.refresh();
  const m = JSON.parse(
    db.prepare('SELECT payload FROM other_meta WHERE store_key=?').get('barbora').payload
  );
  assert.equal(m.queue.length, 5000);
  assert(m.pages.length > 400);
  const c = JSON.parse(logs.find((x) => x.startsWith('[COVERAGE] ')).slice(11));
  assert.equal(c.discovered, 5001);
  assert.equal(c.saved, 1);
  assert.equal(c.queued, 5000);
  db.close();
});
test('retailer rate limit pauses subsequent runs even after importer restart', async () => {
  const db = new DatabaseSync(':memory:');
  let n = 0;
  const options = {
    maxPages: 1,
    enabled: () => new Set(['barbora']),
    wait: async () => {},
    log: () => {},
    fetcher: async (u) => {
      n++;
      return u.endsWith('/robots.txt')
        ? response('User-agent: *\nAllow: /', 'text/plain')
        : response('rate limit', 'text/html', 429);
    },
  };
  await createOtherImporter(db, options).refresh();
  const first = n;
  await createOtherImporter(db, options).refresh();
  assert.equal(n, first);
  db.close();
});
test('Rimi rate limit persists across restarts without making extra calls', async () => {
  const db = new DatabaseSync(':memory:');
  let n = 0;
  const options = {
    maxPages: 1,
    wait: async () => {},
    log: () => {},
    fetcher: async (u) => {
      n++;
      return u.endsWith('/robots.txt')
        ? response('User-agent: *\nAllow: /', 'text/plain')
        : response('rate limit', 'text/html', 429);
    },
  };
  await createRimiImporter(db, options).refresh();
  const first = n;
  await createRimiImporter(db, options).refresh();
  assert.equal(n, first);
  db.close();
});
