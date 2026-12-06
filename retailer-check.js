'use strict';
const AGENT = 'AlkoRadar';
const rimiPage =
  'https://www.rimi.ee/epood/ee/tooted/alkohol/olu/hele-olu/olu-saku-originaal-4-7-vol-0-5l-purk/p/1359902';
const SOURCES = [
  {
    key: 'rimi',
    store: 'Rimi',
    page: rimiPage,
    pattern: /saku\s+originaal/i,
    photos: ['rimibaltic-res.cloudinary.com', 'www.rimi.ee'],
    product: true,
  },
  {
    key: 'barbora',
    store: 'Barbora (Maxima)',
    page: 'https://barbora.ee/p/viin-laua-40-proc-500-ml',
    pattern: /laua\s+viin|viin\s+laua/i,
    photos: ['cdn.barbora.ee', 'barbora.ee'],
    product: true,
  },
  {
    key: 'superalko',
    store: 'SuperAlko',
    page: 'https://superalko.ee/index.php/product-detail/vana-tallinn-40-50cl-pet',
    pattern: /vana\s+tallinn/i,
    photos: ['superalko.ee', 'www.superalko.ee'],
    product: true,
  },
  {
    key: 'cityalko',
    store: 'CityAlko',
    page: 'https://www.cityalko.ee/product-detail/vana-tallinn-40-50cl-pet',
    pattern: /vana\s+tallinn/i,
    photos: ['cityalko.ee', 'www.cityalko.ee'],
    product: true,
  },
  { key: 'selver', store: 'Selver', page: 'https://www.selver.ee/', product: false },
  { key: 'coop', store: 'Coop', page: 'https://www.coop.ee/coopi-e-poed', product: false },
  {
    key: 'coop-former-prisma',
    store: 'Coop (former Prisma catalog)',
    page: 'https://www.prismamarket.ee/',
    product: false,
    legacy: true,
  },
  {
    key: 'lidl',
    store: 'Lidl',
    page: 'https://www.lidl.ee/c/toit-ja-jook/s10068374',
    product: false,
  },
  { key: 'grossi', store: 'Grossi', page: 'https://grossitoidukaubad.ee/', product: false },
];
const text = (v) =>
  String(v ?? '').replace(
    /&(?:amp|quot|apos|lt|gt|#39|#34);/g,
    (x) =>
      ({
        '&amp;': '&',
        '&quot;': '"',
        '&apos;': "'",
        '&lt;': '<',
        '&gt;': '>',
        '&#39;': "'",
        '&#34;': '"',
      })[x]
  );
function attrs(s) {
  const o = {};
  for (const m of s.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))
    o[m[1].toLowerCase()] = text(m[2] ?? m[3] ?? m[4]);
  return o;
}
// Honor the most specific applicable group and rule; ties allow. Fail closed on unavailable robots.
function allowed(robots, url) {
  let groups = [],
    group = null,
    seenRules = false;
  for (let line of robots.split(/\r?\n/)) {
    line = line.split('#')[0].trim();
    const m = line.match(/^([\w-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const k = m[1].toLowerCase(),
      v = m[2].trim();
    if (k === 'user-agent') {
      if (!group || seenRules) {
        group = { agents: [], rules: [] };
        groups.push(group);
        seenRules = false;
      }
      group.agents.push(v.toLowerCase());
    } else if (group && ['allow', 'disallow'].includes(k)) {
      seenRules = true;
      if (v) group.rules.push({ allow: k === 'allow', path: v });
    }
  }
  const ranks = groups.map((g) =>
    Math.max(
      -1,
      ...g.agents.map((a) => (a === '*' ? 0 : AGENT.toLowerCase().startsWith(a) ? a.length : -1))
    )
  );
  const max = Math.max(-1, ...ranks);
  if (max < 0) return true;
  const target = new URL(url).pathname + new URL(url).search;
  let best = null;
  for (let i = 0; i < groups.length; i++)
    if (ranks[i] === max)
      for (const r of groups[i].rules) {
        const end = r.path.endsWith('$');
        const pat = (end ? r.path.slice(0, -1) : r.path)
          .split('*')
          .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('.*');
        if (new RegExp('^' + pat + (end ? '$' : '')).test(target)) {
          const n = r.path.replace(/[*$]/g, '').length;
          if (!best || n > best.n || (n === best.n && r.allow)) best = { n, allow: r.allow };
        }
      }
  return !best || best.allow;
}
async function request(url, fetcher, method = 'GET') {
  return fetcher(url, {
    method,
    headers: {
      'User-Agent': AGENT + '/4.0',
      Accept: method === 'HEAD' ? 'image/*' : 'text/html,text/plain,application/xhtml+xml',
      'Cache-Control': 'no-cache',
    },
    signal: AbortSignal.timeout(12000),
    redirect: 'manual',
  });
}
async function readLimited(res, max = 3_000_000) {
  const n = Number(res.headers.get('content-length'));
  if (n > max) throw Error('response too large');
  if (!res.body) return '';
  const reader = res.body.getReader(),
    chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > max) throw Error('response too large');
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks).toString('utf8');
  } finally {
    await reader.cancel().catch(() => {});
  }
}
async function checkRobots(url, fetcher, cache) {
  const origin = new URL(url).origin;
  if (!cache.has(origin)) {
    const r = await request(origin + '/robots.txt', fetcher);
    if (r.status === 404 || r.status === 410) {
      await r.body?.cancel();
      cache.set(origin, '');
    } else if (!r.ok || !/^text\/(plain|x-robots)/i.test(r.headers.get('content-type') || '')) {
      await r.body?.cancel();
      throw Error('robots.txt unavailable or redirected: HTTP ' + r.status);
    } else cache.set(origin, await readLimited(r, 256000));
  }
  return allowed(cache.get(origin), url);
}
function validGTIN(raw) {
  const v = String(raw ?? '').trim();
  if (!/^(?:\d{8}|\d{12,14})$/.test(v) || /^0+$/.test(v)) return '';
  let sum = 0;
  for (let i = v.length - 2, n = 0; i >= 0; i--, n++) sum += Number(v[i]) * (n % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(v.at(-1)) ? v : '';
}
function extract(html, source) {
  const products = [];
  function visit(v) {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) {
      v.forEach(visit);
      return;
    }
    if ([v['@type']].flat().includes('Product')) products.push(v);
    for (const x of Object.values(v)) if (x && typeof x === 'object') visit(x);
  }
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (attrs(m[1]).type === 'application/ld+json') {
      try {
        visit(JSON.parse(m[2]));
      } catch {}
    }
  }
  const metas = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const k = a.property || a.name || a.itemprop;
    if (k && a.content) {
      if (metas[k] && metas[k] !== a.content) metas[k] = null;
      else if (!Object.hasOwn(metas, k)) metas[k] = a.content;
    }
  }
  const matched = products.filter((p) => source.pattern?.test(text(p.name)));
  const p = matched.length === 1 ? matched[0] : null;
  if (products.length && !p) return null;
  const name = text(p?.name || metas['og:title']);
  if (!source.pattern?.test(name)) return null;
  const sizeText = [name, p?.size, p?.description && String(p.description).slice(0, 200)]
    .filter(Boolean)
    .join(' ');
  if (!source.anySize && !/\b(?:500\s*ml|50\s*cl|0[,.]5\s*l(?:\b|$))/i.test(sizeText)) return null;
  const offers = p?.offers;
  const o = Array.isArray(offers) ? (offers.length === 1 ? offers[0] : null) : offers;
  if (offers && !o) return null;
  if (
    o &&
    ([o['@type']].flat().includes('AggregateOffer') || o.priceSpecification || o.validForMemberTier)
  )
    return null;
  const raw = o?.price ?? metas['product:price:amount'] ?? metas.price,
    currency = o?.priceCurrency ?? metas['product:price:currency'] ?? metas.priceCurrency;
  const price = Number(
    String(raw ?? '')
      .trim()
      .replace(',', '.')
  );
  if (currency !== 'EUR' || !Number.isFinite(price) || price <= 0 || price > 10000) return null;
  if (o?.availability && /OutOfStock|Discontinued|SoldOut/i.test(o.availability)) return null;
  let im = p?.image || metas['og:image'];
  if (Array.isArray(im)) im = im[0];
  if (im && typeof im === 'object') im = im.url || im.contentUrl;
  let photo = '';
  try {
    const u = new URL(im, source.page);
    if (
      im &&
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      source.photos.includes(u.hostname)
    )
      photo = u.href;
  } catch {}
  const codes = [p?.gtin, p?.gtin8, p?.gtin12, p?.gtin13, p?.gtin14, metas.gtin, metas.gtin13]
    .map(validGTIN)
    .filter(Boolean);
  const code =
    codes.length && new Set(codes.map((v) => v.padStart(14, '0'))).size === 1 ? codes[0] : '';
  return { name, price, currency, photo, ...(code ? { barcode: code } : {}) };
}
async function probe(source, fetcher, cache) {
  const result = {
    store: source.store,
    key: source.key,
    checkedAt: new Date().toISOString(),
    status: 'FAIL',
    message: '',
  };
  try {
    if (!(await checkRobots(source.page, fetcher, cache)))
      return { ...result, status: 'BLOCKED', message: 'robots.txt disallows sample path' };
    const r = await request(source.page, fetcher);
    result.http = r.status;
    if (!r.ok) {
      await r.body?.cancel();
      return {
        ...result,
        status: r.status === 403 || r.status === 429 ? 'BLOCKED' : 'FAIL',
        message: 'Page HTTP ' + r.status + '; no redirects or restrictions bypassed',
      };
    }
    if (!/text\/html|application\/xhtml\+xml/i.test(r.headers.get('content-type') || '')) {
      await r.body?.cancel();
      return { ...result, status: 'INCOMPLETE', message: 'Expected HTML' };
    }
    if (!source.product) {
      await r.body?.cancel();
      return {
        ...result,
        status: source.legacy ? 'LEGACY_ONLY' : 'CATALOG_ONLY',
        message: source.legacy
          ? 'Former Prisma site reachable; historical information is not a current Coop price feed'
          : 'Public catalog reachable; individual price and image extraction not implemented',
      };
    }
    const data = extract(await readLimited(r), source);
    if (data) {
      result.sample = { name: data.name, price: data.price, currency: data.currency };
    }
    if (!data)
      return {
        ...result,
        status: 'INCOMPLETE',
        message: 'No unambiguous EUR price with matching sample name and size',
      };
    if (!data.photo)
      return {
        ...result,
        status: 'PRICE_ONLY',
        message: 'Matched sample price fields; no permitted-host photo URL identified',
      };
    if (!(await checkRobots(data.photo, fetcher, cache)))
      return {
        ...result,
        status: 'PRICE_ONLY',
        message: 'Sample price parsed; photo robots.txt disallows request',
      };
    const image = await request(data.photo, fetcher, 'HEAD');
    await image.body?.cancel();
    const ok = image.ok && /^image\//i.test(image.headers.get('content-type') || '');
    return {
      ...result,
      status: ok ? 'PASS' : 'PRICE_ONLY',
      message: ok
        ? 'Matched sample EUR price and image HTTP response; no catalog data written'
        : 'Sample price parsed; photo HTTP ' + image.status,
    };
  } catch (err) {
    return {
      ...result,
      message: err.message + (err.cause?.code ? ' (' + err.cause.code + ')' : ''),
    };
  }
}
async function run(
  fetcher = fetch,
  log = console.log,
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
  onResult = () => {}
) {
  const results = [],
    cache = new Map();
  for (const source of SOURCES) {
    const r = await probe(source, fetcher, cache);
    results.push(r);
    log(
      '[RETAILER TEST] ' +
        r.store +
        ' ' +
        r.status +
        ' — ' +
        r.message +
        (r.sample ? ' | ' + JSON.stringify(r.sample) : '')
    );
    onResult(r);
    await wait(1500);
  }
  return results;
}
module.exports = {
  SOURCES,
  allowed,
  extract,
  probe,
  run,
  attrs,
  request,
  readLimited,
  checkRobots,
  validGTIN,
};
if (require.main === module)
  run().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
