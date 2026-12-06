'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { discover, parseProduct, createRimiImporter } = require('../collectors/rimi-import');
const url = 'https://www.rimi.ee/epood/ee/tooted/alkohol/olu/hele-olu/saku/p/1359902';
const list = `<a href="${url}">Product</a><a href="${url}?foo=bar">duplicate</a><a href="https://www.rimi.lv/epood/ee/tooted/alkohol/olu/x/p/23">wrong country</a>`;
const item = (extra = {}) =>
  `<script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name: 'Õlu Saku Originaal 4,7% 0,5l purk', image: 'https://rimibaltic-res.cloudinary.com/test.png', offers: { '@type': 'Offer', price: 1.25, priceCurrency: 'EUR', ...extra } })}</script>`;
const response = (body, type = 'text/html', status = 200) =>
  new Response(body, { status, headers: { 'content-type': type } });
test('discover unique Estonian product links', () => assert.deepEqual(discover(list), [url]));
test('parse matching structured price and package', () => {
  const r = parseProduct(item(), url);
  assert.equal(r.price, 1.25);
  assert.equal(r.quantity, '500 ml');
  assert.equal(r.category, 'beer');
  assert.equal(r.country, 'EE');
  assert.equal(r.photoUrl, 'https://rimibaltic-res.cloudinary.com/test.png');
});
test('reject wrong currency and member price', () => {
  assert.equal(parseProduct(item({ priceCurrency: 'USD' }), url), null);
  assert.equal(parseProduct(item({ validForMemberTier: 'member' }), url), null);
});
test('persist imported rows and retain previous on access failure', async () => {
  const db = new DatabaseSync(':memory:');
  let blocked = false;
  const importer = createRimiImporter(db, {
    maxPages: 1,
    wait: async () => {},
    log: () => {},
    fetcher: async (u) =>
      u.endsWith('/robots.txt')
        ? response(blocked ? 'User-agent: *\nDisallow: /' : 'User-agent: *\nAllow: /', 'text/plain')
        : u.includes('/c/SH-1')
          ? response(list)
          : response(item()),
  });
  await importer.refresh();
  assert.equal(importer.get().rows.length, 1);
  assert.equal(importer.get().saved, 1);
  blocked = true;
  await importer.refresh();
  assert.match(importer.get().error, /robots/);
  assert.equal(importer.get().rows.length, 1);
  db.close();
});
test('category discovery stays inside Estonian alcohol category paths', () => {
  const { categoryLinks } = require('../collectors/rimi-import');
  const good = 'https://www.rimi.ee/epood/ee/tooted/alkohol/olu/c/SH-1-2';
  assert.deepEqual(
    categoryLinks(
      `<a href="${good}?x=1">beer</a><a href="https://www.rimi.lv/epood/ee/tooted/alkohol/olu/c/SH-1-2">foreign</a><a href="/epood/ee/tooted/toit/c/123">food</a>`
    ),
    [good]
  );
});
test('overflow product links persist across importer recreation and resume without losing records', async () => {
  const db = new DatabaseSync(':memory:'),
    urls = [url, url.replace('1359902', '1359903'), url.replace('1359902', '1359904')],
    html = urls.map((u) => `<a href="${u}">drink</a>`).join('');
  const opts = {
    maxPages: 1,
    maxProducts: 1,
    wait: async () => {},
    log: () => {},
    fetcher: async (u) =>
      u.endsWith('/robots.txt')
        ? response('User-agent: *\nAllow: /', 'text/plain')
        : u.includes('/c/SH-1')
          ? response(html)
          : response(item()),
  };
  let imp = createRimiImporter(db, opts);
  await imp.refresh();
  assert.equal(imp.get().rows.length, 1);
  imp = createRimiImporter(db, opts);
  await imp.refresh();
  assert.equal(imp.get().rows.length, 2);
  await imp.refresh();
  assert.equal(imp.get().rows.length, 3);
  db.close();
});
test('Rimi sitemap only accepts Estonian alcohol links and same-host XML children', () => {
  const { sitemapLinks } = require('../collectors/rimi-import');
  const r = sitemapLinks(
    `<urlset><loc>${url}</loc><loc>https://www.rimi.lv/epood/ee/tooted/alkohol/olu/a/p/1</loc><loc>https://www.rimi.ee/epood/sitemap-products.xml</loc><loc>https://example.com/sitemap.xml</loc><loc>https://www.rimi.ee/epood/ee/tooted/toit/a/p/4</loc></urlset>`
  );
  assert.deepEqual(r.products, [url]);
  assert.deepEqual(r.children, ['https://www.rimi.ee/epood/sitemap-products.xml']);
});
test('repeated page triggers advertised sitemap and saves extra links', async () => {
  const db = new DatabaseSync(':memory:'),
    extra = url.replace('1359902', '1359905');
  const opts = {
    maxPages: 2,
    maxProducts: 2,
    wait: async () => {},
    log: () => {},
    fetcher: async (u) =>
      u.endsWith('/robots.txt')
        ? response(
            'User-agent: *\nAllow: /\nSitemap: https://www.rimi.ee/epood/sitemap.xml',
            'text/plain'
          )
        : u.endsWith('/sitemap.xml')
          ? response(`<urlset><url><loc>${extra}</loc></url></urlset>`, 'application/xml')
          : u.includes('/c/SH-1')
            ? response(list)
            : response(item()),
  };
  const imp = createRimiImporter(db, opts);
  await imp.refresh();
  assert.equal(imp.get().rows.length, 2);
  db.close();
});
test('Rimi multipack is total volume, decimal ABV ending in zero stays alcoholic', () => {
  const r = parseProduct(item().replace('4,7% 0,5l', '4,0% 6x0,5l'), url);
  assert.equal(r.quantity, '3000 ml');
  assert.equal(r.category, 'beer');
});
test('a removed Rimi product does not block other queued products', async () => {
  const db = new DatabaseSync(':memory:'),
    bad = url.replace('1359902', '1359906');
  const imp = createRimiImporter(db, {
    maxPages: 1,
    maxProducts: 2,
    wait: async () => {},
    log: () => {},
    fetcher: async (u) =>
      u.endsWith('/robots.txt')
        ? response('User-agent: *\nAllow: /', 'text/plain')
        : u.includes('/c/SH-1')
          ? response(`<a href="${bad}">missing</a><a href="${url}">valid</a>`)
          : u === bad
            ? response('missing', 'text/html', 404)
            : response(item()),
  });
  await imp.refresh();
  assert.equal(imp.get().rows.length, 1);
  assert.equal(imp.get().checked, 2);
  db.close();
});
test('one-based pagination follows page two and resumes old database without losing queue', async () => {
  const db = new DatabaseSync(':memory:'),
    extra = url.replace('1359902', '1359922'),
    calls = [];
  const opts = {
    maxPages: 2,
    maxProducts: 3,
    wait: async () => {},
    log: () => {},
    fetcher: async (u) => {
      calls.push(u);
      return u.endsWith('/robots.txt')
        ? response('User-agent: *\nAllow: /', 'text/plain')
        : u.includes('/c/SH-1')
          ? response(u.includes('currentPage=2') ? `<a href="${extra}">second</a>` : list)
          : response(item());
    },
  };
  let imp = createRimiImporter(db, opts);
  db.prepare('INSERT INTO rimi_import_meta VALUES(?,?)').run('page', '0');
  await imp.refresh();
  assert(calls.some((u) => u.endsWith('?currentPage=2')));
  assert(!calls.some((u) => u.includes('currentPage=1')));
  assert.equal(imp.get().rows.length, 2);
  assert.equal(db.prepare('SELECT value FROM rimi_import_meta WHERE key=?').get('page').value, '3');
  db.close();
});
test('existing Rimi catalog with empty root advances into verified public categories without discarding earlier records', async () => {
  const db = new DatabaseSync(':memory:'),
    { categorySeeds } = require('../collectors/rimi-import');
  const calls = [];
  const importer = createRimiImporter(db, {
    maxPages: 2,
    maxProducts: 3,
    wait: async () => {},
    log: () => {},
    fetcher: async (u) => {
      calls.push(u);
      if (u.endsWith('/robots.txt')) return response('User-agent: *\nAllow: /', 'text/plain');
      if (u.includes('/c/SH-1'))
        return response(u === categorySeeds[1] ? list : '<html>Empty</html>');
      return response(item());
    },
  });
  db.prepare('INSERT INTO rimi_catalog VALUES(?,?)').run(
    'prior',
    JSON.stringify({ id: 'prior', price: 1 })
  );
  db.prepare('INSERT INTO rimi_import_meta VALUES(?,?)').run('updated', '2026-12-01T10:00:00Z');
  await importer.refresh();
  assert(calls.includes(categorySeeds[0]));
  assert(calls.includes(categorySeeds[1]));
  assert.equal(importer.get().rows.length, 2);
  assert.equal(
    db.prepare('SELECT value FROM rimi_import_meta WHERE key=?').get('categorySeedVersion').value,
    '1'
  );
  db.close();
});
