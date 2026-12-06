'use strict';
const { request, readLimited, checkRobots, validGTIN } = require('../retailer-check');
const { category } = require('./other-parser');

const origin = 'https://www.selver.ee';
// IDs used by the public e-Selver light- and strong-alcohol category listings.
const categoryIds = [29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45];
const fields = [
  'sku',
  'url_key',
  'url_path',
  'name',
  'prices',
  'product_main_ean',
  'product_volume',
  'category_ids',
  'category',
  'image',
  'extension_attributes.deposit_data',
];

function listingURL(offset) {
  const url = new URL('/api/catalog/vue_storefront_catalog_et/product/_search', origin);
  const must = [
    { terms: { visibility: [2, 3, 4] } },
    { terms: { status: [0, 1] } },
    { terms: { category_ids: categoryIds } },
  ];
  url.search = new URLSearchParams({
    from: String(offset),
    size: '48',
    sort: 'position:asc',
    request: JSON.stringify({ query: { bool: { filter: { bool: { must } } } } }),
    _source_include: fields.join(','),
  });
  return url.href;
}

function observation(product, time) {
  if (
    !product ||
    !Array.isArray(product.category_ids) ||
    !product.category_ids.some((id) => categoryIds.includes(id)) ||
    typeof product.name !== 'string' ||
    !product.name.trim() ||
    product.name.length > 160 ||
    !/^T\d+$/.test(product.sku)
  )
    return null;
  const slug = product.url_path || product.url_key;
  if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) return null;
  // Group zero is the anonymous public offer. Member and unit prices have different meanings.
  const offers = product.prices?.filter((p) => p.customer_group_id === 0) || [];
  const price = offers.length === 1 && offers[0].final_price;
  if (!Number.isFinite(price) || price <= 0 || price > 100000) return null;
  const barcode = validGTIN(product.product_main_ean);
  const path = product.image;
  const hasPhoto =
    typeof path === 'string' &&
    /^\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.(?:jpg|jpeg|png|webp)$/i.test(path) &&
    !/placeholder|no.image/i.test(path);
  const deposit = product.extension_attributes?.deposit_data?.price_incl_tax;
  const group =
    product.category?.find((c) => categoryIds.includes(Number(c.category_id)))?.name || '';
  return {
    id: 'selver-' + product.sku,
    name: product.name.trim(),
    store: 'Selver',
    city: 'Estonian online catalog (city unspecified)',
    category: category(product.name, '') || category('', group) || 'other',
    quantity: String(product.product_volume || ''),
    country: 'EE',
    currency: 'EUR',
    price,
    date: time.slice(0, 10),
    checkedAt: time,
    sourceAge: 'automatically checked',
    link: origin + '/' + slug,
    barcode,
    barcodeVerified: !!barcode,
    deposit: Number.isFinite(deposit) && deposit >= 0 ? deposit : null,
    photoUrl: hasPhoto ? origin + '/img/800/800/resize' + path : '',
  };
}

async function collectSelver({
  fetcher = fetch,
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  const cache = new Map(),
    seen = new Set(),
    listedIds = new Set(),
    rows = [];
  let total,
    offset = 0;
  do {
    const url = listingURL(offset);
    if (!(await checkRobots(url, fetcher, cache)))
      throw Error('Selver robots.txt disallows catalog access');
    const response = await request(url, fetcher);
    if (!response.ok) {
      await response.body?.cancel();
      throw Error('Selver HTTP ' + response.status);
    }
    if (!/application\/json/i.test(response.headers.get('content-type') || '')) {
      await response.body?.cancel();
      throw Error('Expected Selver catalog JSON');
    }
    const data = JSON.parse(await readLimited(response));
    const hits = data.hits?.hits,
      count = data.hits?.total;
    if (
      data.timed_out ||
      data._shards?.failed ||
      !Array.isArray(hits) ||
      !hits.length ||
      hits.length > 48 ||
      count?.relation !== 'eq' ||
      !Number.isSafeInteger(count.value) ||
      count.value < 1 ||
      count.value > 10000 ||
      (total !== undefined && count.value !== total)
    )
      throw Error('Incomplete or changing Selver listing');
    total = count.value;
    const time = new Date().toISOString();
    for (const hit of hits) {
      if (!hit._id || seen.has(hit._id)) throw Error('Duplicate or missing Selver result ID');
      seen.add(hit._id);
      if (hit._source?.sku) listedIds.add('selver-' + hit._source.sku);
      const row = observation(hit._source, time);
      if (row) rows.push(row);
    }
    offset += hits.length;
    if (offset < total) await wait(2500);
  } while (offset < total);
  if (offset !== total || !rows.length || new Set(rows.map((r) => r.id)).size !== rows.length)
    throw Error('Invalid Selver catalog snapshot');
  return { rows, listedIds, checked: offset, skipped: offset - rows.length };
}
module.exports = { collectSelver, observation };
