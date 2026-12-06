'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const {
  cfg,
  quantity,
  discover,
  parseProduct,
  createOtherImporter,
} = require('../collectors/other-import');
const example = {
  barbora: [
    '/p/example-drink',
    'h1',
    'Example Vodka 40% 500ml',
    '7.00€',
    '14.00€/l',
    'https://cdn.barbora.ee/products/test_l.png',
  ],
  superalko: [
    '/product-detail/example-drink',
    'h3',
    'Example Liqueur 40% 50cl',
    '12.00€',
    '24.00 €/l',
    'https://superalko.ee/images/media/test.webp',
  ],
  cityalko: [
    '/product-detail/example-drink',
    'h3',
    'Example Gin 40% 70cl',
    '14.00€',
    '20.00 €/l',
    'https://cityalko.ee/images/media/test.webp',
  ],
  coop: [
    '/toode/example-drink/',
    'h1',
    'Example õlu 5% 0.5L',
    '2,00 €',
    '4,00€ / L',
    'https://coophaapsalu.ee/wp-content/uploads/test.jpg',
  ],
};
function fixture(s) {
  const [p, h, n, price, unit, photo] = example[s.key],
    url = 'https://' + s.hosts[0] + p;
  return {
    url,
    html: `<html><div><img src="${photo}" alt="${n}"><${h}>${n}</${h}><p>${price}</p><p>${unit}</p></div></html>`,
  };
}
for (const s of cfg)
  test(s.store + ' extracts a single EUR price and matching picture from simulated page', () => {
    const { html, url } = fixture(s),
      r = parseProduct(html, url, s);
    assert(r);
    assert.equal(r.store, s.store);
    assert.equal(r.country, 'EE');
    assert(r.photoUrl);
    if (s.key === 'coop') assert.equal(r.city, 'Haapsalu');
  });
test('reject inconsistent unit price, multiple prices, foreign links and malformed volumes', () => {
  const s = cfg[0],
    { html, url } = fixture(s);
  assert.equal(parseProduct(html.replace('14.00', '18.00'), url, s), null);
  assert.equal(parseProduct(html.replace('7.00€', '7.00€ 8.00€'), url, s), null);
  assert.equal(parseProduct(html, 'https://barbora.lv/p/example-drink', s), null);
  assert.equal(quantity('0.33ml'), 0);
  assert.equal(quantity('6x0.33L'), 1980);
  assert.equal(quantity('500ml 6tk'), 3000);
});
test('discovery rejects other countries and arbitrary queries', () => {
  const s = cfg[0],
    { url } = fixture(s);
  const result = discover(
    `<a href="${url}">valid</a><a href="https://barbora.lv/p/other">bad</a><a href="${s.roots[0]}?page=2">next</a><a href="${s.roots[0]}?evil=yes">bad</a>`,
    s.roots[0],
    s
  );
  assert.deepEqual(result.products, [url]);
  assert.equal(result.pages.length, 1);
});
test('stores parsed rows in SQLite, preserves prior data on blocked subsequent request', async () => {
  const db = new DatabaseSync(':memory:'),
    s = cfg[0],
    { html, url } = fixture(s);
  let blocked = false;
  const calls = [];
  const fetcher = async (u) => {
    calls.push(u);
    if (u.endsWith('/robots.txt'))
      return new Response(blocked ? 'User-agent: *\nDisallow: /' : 'User-agent: *\nAllow: /', {
        headers: { 'content-type': 'text/plain' },
      });
    return new Response(u === url ? html : `<a href="${url}">product</a>`, {
      headers: { 'content-type': 'text/html' },
    });
  };
  const imp = createOtherImporter(db, {
    fetcher,
    wait: async () => {},
    log: () => {},
    enabled: () => new Set(['barbora']),
    maxProducts: 1,
  });
  await imp.refresh();
  assert.equal(imp.get().rows.length, 1);
  blocked = true;
  const n = calls.length;
  await imp.refresh();
  assert.equal(imp.get().rows.length, 1);
  assert.equal(calls.length, n + 1);
  assert.match(imp.get().stores[0].error, /disallows/);
  db.close();
});
test('Barbora discovery restricts category paths to drinks under the selected alcohol category', () => {
  const s = cfg[0],
    root = s.roots[0],
    r = discover(
      '<a href="/c/ABCD/joogid/veed">water</a><a href="/c/ABCD/joogid/olu-ja-siider/hele-olu">beer</a>',
      root,
      s
    );
  assert.equal(r.pages.length, 1);
  assert.match(r.pages[0], /olu-ja-siider/);
});
test('Barbora parser reads split decimal markup with consistent unit price', () => {
  const s = cfg[0],
    { url } = fixture(s);
  const html =
    '<h1>Õlu BAVARIA Premium 5% 500ml</h1><p>1 <span>.</span> <sup>79</sup> €</p><p>3,58€/l</p><p>Taara +0,10€</p>';
  const r = parseProduct(html, url, s);
  assert.equal(r?.price, 1.79);
  assert.equal(r?.deposit, 0.1);
  assert.equal(parseProduct(html.replace('3,58', '9,58'), url, s), null);
});
test('Coop retries timeout, saves next product, persists deferred record', async () => {
  const db = new DatabaseSync(':memory:'),
    s = cfg.find((s) => s.key === 'coop'),
    { html, url } = fixture(s),
    bad = 'https://coophaapsalu.ee/toode/slow-drink/';
  let failures = 0;
  const fetcher = async (u) => {
    if (u.endsWith('/robots.txt'))
      return new Response('User-agent: *\nAllow: /', { headers: { 'content-type': 'text/plain' } });
    if (u === bad) {
      failures++;
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    }
    return new Response(
      u === url ? html : `<a href="${bad}">slow</a><a href="${url}">product</a>`,
      { headers: { 'content-type': 'text/html' } }
    );
  };
  const imp = createOtherImporter(db, {
    fetcher,
    wait: async () => {},
    log: () => {},
    enabled: () => new Set(['coop']),
    maxProducts: 2,
  });
  await imp.refresh();
  assert.equal(failures, 2);
  assert.equal(imp.get().rows.length, 1);
  const meta = JSON.parse(
    db.prepare('SELECT payload FROM other_meta WHERE store_key=?').get('coop').payload
  );
  assert(meta.queue.includes(bad));
  assert(!meta.queue.includes(url));
  db.close();
});
test('discover Aldar alcohol subcategories and exclude snack categories', () => {
  const s = cfg.find((s) => s.key === 'superalko'),
    root = s.roots[0],
    r = discover(
      '<a href="/shop?category=lager">lager</a><a href="/shop?category=maiustused">snacks</a><a href="/shop?category=urdilikoor&page=2">liqueur</a>',
      root,
      s
    );
  assert.equal(r.pages.length, 2);
  assert(r.pages.some((x) => x.includes('lager')));
});
test('Coop alternate public categories and numbered pages accepted', () => {
  const s = cfg.find((s) => s.key === 'coop'),
    root = s.roots[0],
    r = discover(
      '<a href="/tootekategooria/joogid/lahja-alkohol/page/8/">next</a><a href="/tootekategooria/joogid/veed/">water</a>',
      root,
      s
    );
  assert.equal(r.pages.length, 1);
  assert.match(r.pages[0], /page\/8/);
});
test('integer and single-decimal litre prices accepted, decimal ABV stays alcoholic', () => {
  const s = cfg[0],
    { url } = fixture(s);
  let r = parseProduct('<h1>Õlu Example 4.0% 500ml</h1><p>1.50€</p><p>3€/l</p>', url, s);
  assert.equal(r?.price, 1.5);
  assert.equal(r?.category, 'beer');
  r = parseProduct('<h1>Õlu Example 4.0% 500ml</h1><p>0.85€</p><p>1,7€/l</p>', url, s);
  assert.equal(r?.price, 0.85);
});
test('explicit valid EAN trusted, generic store product code is not an EAN', () => {
  const s = cfg[0],
    { html, url } = fixture(s);
  let row = parseProduct(html.replace('</div>', '<p>Tootekood 4006381333931</p></div>'), url, s);
  assert.equal(row.barcodeVerified, false);
  row = parseProduct(html.replace('</div>', '<p>EAN 4006381333931</p></div>'), url, s);
  assert.equal(row.barcodeVerified, true);
});
test('missing product does not block other queued products', async () => {
  const db = new DatabaseSync(':memory:'),
    s = cfg[0],
    { html, url } = fixture(s),
    bad = 'https://barbora.ee/p/missing-drink';
  const imp = createOtherImporter(db, {
    maxProducts: 2,
    enabled: () => new Set(['barbora']),
    wait: async () => {},
    log: () => {},
    fetcher: async (u) =>
      u.endsWith('/robots.txt')
        ? new Response('User-agent: *\nAllow: /', { headers: { 'content-type': 'text/plain' } })
        : u === bad
          ? new Response('Not found', { status: 404 })
          : new Response(
              u === url ? html : `<a href="${bad}">missing</a><a href="${url}">valid</a>`,
              { headers: { 'content-type': 'text/html' } }
            ),
  });
  await imp.refresh();
  assert.equal(imp.get().rows.length, 1);
  assert.equal(imp.get().stores[0].skipped, 1);
  db.close();
});
test('repeated identical headings and explicitly labelled bottle deposit are not ambiguous', () => {
  const s = cfg.find((s) => s.key === 'cityalko'),
    { url } = fixture(s);
  let row = parseProduct(
    '<h3>Example Gin 40% 70cl</h3><h3>Example Gin 40% 70cl</h3><p>14.00€</p><p>Pant 0,10€</p><p>Maht 0.7l</p><p>Ühiku hind 20.00 €/l</p>',
    url,
    s
  );
  assert.equal(row?.price, 14);
  assert.equal(row.deposit, 0.1);
});
test('inconsistent stated volume rejected with explicit reason', () => {
  const s = cfg.find((s) => s.key === 'cityalko'),
    { url } = fixture(s);
  const reasons = [];
  assert.equal(
    parseProduct(
      '<h3>Example Gin 40% 70cl</h3><p>14.00€</p><p>Maht 1l</p><p>20.00 €/l</p>',
      url,
      s,
      new Date(),
      (r) => reasons.push(r)
    ),
    null
  );
  assert.deepEqual(reasons, ['stated volume differs from product title']);
});
test('different product headings and conflicting unlabelled prices remain rejected', () => {
  const s = cfg.find((s) => s.key === 'superalko'),
    { url } = fixture(s);
  assert.equal(
    parseProduct(
      '<h3>Example Gin 40% 70cl</h3><h3>Another Gin 40% 70cl</h3><p>14.00€</p><p>20.00 €/l</p>',
      url,
      s
    ),
    null
  );
  assert.equal(
    parseProduct('<h3>Example Gin 40% 70cl</h3><p>14.00€</p><p>12.00€</p><p>20.00 €/l</p>', url, s),
    null
  );
});
test('unique structured product identity can resolve unrelated recommendation headings', () => {
  const s = cfg.find((s) => s.key === 'cityalko'),
    { url } = fixture(s);
  const data = JSON.stringify({
    '@type': 'Product',
    name: 'Example Gin 40% 70cl',
    offers: { '@type': 'Offer', price: 14, priceCurrency: 'EUR' },
  });
  const html = `<script type="application/ld+json">${data}</script><h3>Another Gin 40% 70cl</h3><h3>Example Gin 40% 70cl</h3><p>14.00€</p><p>20.00 €/l</p>`;
  assert.equal(parseProduct(html, url, s)?.price, 14);
  assert.equal(parseProduct(html.replace('<p>14.00€', '<p>15.00€'), url, s), null);
});
test('Coop-only abbreviated wine names recognized without weakening price checks', () => {
  const s = cfg.find((s) => s.key === 'coop'),
    { url } = fixture(s);
  for (const n of ['Pv Example Primitivo 0.75L', 'Vv Example Chenin Blanc 12% 0.75L']) {
    const html = `<h1>${n}</h1><p>9,99€</p><p>13,32€ / L</p>`;
    assert.equal(parseProduct(html, url, s)?.category, 'wine');
    assert.equal(parseProduct(html.replace('13,32', '8,00'), url, s), null);
  }
  assert.equal(parseProduct('<h1>Vv Example 0.75L</h1><p>9,99€</p><p>8,00€ / L</p>', url, s), null);
  assert.equal(
    parseProduct('<h1>Mineral water 0.75L</h1><p>1,50€</p><p>2,00€ / L</p>', url, s),
    null
  );
});
test('Coop category migration preserves stored price rows and retries previously skipped wine product', async () => {
  const db = new DatabaseSync(':memory:'),
    s = cfg.find((s) => s.key === 'coop'),
    url = 'https://coophaapsalu.ee/toode/pv-example-075l/';
  let calls = [];
  const imp = createOtherImporter(db, {
    maxPages: 1,
    maxProducts: 1,
    enabled: () => new Set(['coop']),
    wait: async () => {},
    log: () => {},
    fetcher: async (u) => {
      calls.push(u);
      return u.endsWith('/robots.txt')
        ? new Response('User-agent: *\nAllow: /', { headers: { 'content-type': 'text/plain' } })
        : new Response('<h1>Pv Example 0.75L</h1><p>9,99€</p><p>13,32€ / L</p>', {
            headers: { 'content-type': 'text/html' },
          });
    },
  });
  db.prepare('INSERT INTO other_meta VALUES(?,?)').run(
    'coop',
    JSON.stringify({ discoveryVersion: 2, pages: [], seen: [], queue: [], done: [url] })
  );
  db.prepare('INSERT INTO other_catalog VALUES(?,?,?)').run(
    'prior',
    'coop',
    JSON.stringify({ id: 'prior', store: 'Coop', price: 2 })
  );
  await imp.refresh();
  assert(calls.includes(url));
  assert.equal(imp.get().rows.length, 2);
  assert.equal(
    JSON.parse(db.prepare('SELECT payload FROM other_meta WHERE store_key=?').get('coop').payload)
      .coopWineVersion,
    1
  );
  db.close();
});
