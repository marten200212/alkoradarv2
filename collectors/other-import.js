'use strict';
// Bounded, opt-in collection from public Estonian catalog pages. Never bypass blocks.
const { createCoverage, restricted } = require('./catalog-coverage');
const { createHash } = require('node:crypto');
const { correctedDrinkCategory } = require('../public/drink-category');
const {
  attrs,
  extract,
  request,
  readLimited,
  checkRobots,
  validGTIN,
} = require('../retailer-check');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const baseBar = 'https://barbora.ee';
const aldarCats = [
  'kange-alkohol',
  'veinid',
  'likoorid',
  'olu',
  'siider',
  'long-drinkkokteil',
  'alkoholivaba-vein-olu-kokteil',
  'viin',
  'viski',
  'rumm',
  'dzinn',
  'konjak',
  'brandi',
  'bitter',
  'muu-piiritusjook',
  'tekiila',
  'roosa-vein',
  'punane-vein',
  'valge-vein',
  'vahuvein',
  'sampanja',
  'kangestatud-vein',
  'vermut',
  'glogi',
  'likoor',
  'urdilikoor',
  'kokteililikoor',
  'koorelikoor',
  'marjapuuviljalikoor',
  'lager',
  'ale',
  'nisu',
  'tume',
  'naturaalne-siider',
  'long-drink',
  'kokteil',
];
const cfg = [
  {
    key: 'barbora',
    store: 'Barbora (Maxima)',
    hosts: ['barbora.ee'],
    photos: ['cdn.barbora.ee'],
    heading: 'h1',
    roots: [
      '/c/WDZF/joogid/olu-ja-siider',
      '/c/2KP5/joogid/valged-veinid',
      '/c/2KQE/joogid/punased-ja-roosad-veinid',
      '/c/A6FC/joogid/muud-veinid-ja-veinijoogid',
      '/c/BPZ4/joogid/kange-alkohol',
      '/c/XGBA/joogid/alkoholivabad-joogid',
    ].map((p) => baseBar + p),
    path: /^\/p\/[a-z0-9-]+\/?$/i,
  },
  ...['superalko', 'cityalko'].map((key) => ({
    key,
    store: key === 'superalko' ? 'SuperAlko' : 'CityAlko',
    hosts: [key + '.ee', 'www.' + key + '.ee'],
    photos: [key + '.ee', 'www.' + key + '.ee'],
    heading: 'h3',
    roots: aldarCats
      .filter((c) =>
        [
          'kange-alkohol',
          'veinid',
          'likoorid',
          'olu',
          'siider',
          'long-drinkkokteil',
          'alkoholivaba-vein-olu-kokteil',
          'tekiila',
          'tume',
          'likoor',
          'urdilikoor',
          'lager',
          'ale',
          'naturaalne-siider',
          'long-drink',
          'kokteil',
        ].includes(c)
      )
      .map((c) => 'https://' + key + '.ee/shop?category=' + c),
    path: /^\/(?:index\.php\/)?product-detail\/[a-z0-9-]+\/?$/i,
  })),
  {
    key: 'coop',
    store: 'Coop',
    city: 'Haapsalu',
    hosts: ['coophaapsalu.ee'],
    photos: ['coophaapsalu.ee'],
    heading: 'h1',
    roots: [
      'https://coophaapsalu.ee/tootekategooria/alkohoolsed-joogid/lahja-alkohol/punane-vein/',
      'https://coophaapsalu.ee/tootekategooria/alkohoolsed-joogid/lahja-alkohol/valge-vein/',
      'https://coophaapsalu.ee/tootekategooria/alkohoolsed-joogid/lahja-alkohol/olu/',
      'https://coophaapsalu.ee/tootekategooria/alkohoolsed-joogid/kange-alkohol/viin/',
      'https://coophaapsalu.ee/tootekategooria/alkohoolsed-joogid/',
      'https://coophaapsalu.ee/tootekategooria/alkohoolsed-joogid/page/2/',
      'https://coophaapsalu.ee/tootekategooria/joogid/lahja-alkohol/page/8/',
      'https://coophaapsalu.ee/tootekategooria/joogid/alkoholivabad-joogid/page/2/',
    ],
    path: /^\/toode\/[a-z0-9-]+\/?$/i,
  },
];
function decode(s) {
  return String(s || '').replace(/&(?:nbsp|amp|quot|apos|lt|gt|euro|#\d+|#x[0-9a-f]+);/gi, (x) => {
    const a = {
      '&nbsp;': ' ',
      '&amp;': '&',
      '&quot;': '"',
      '&apos;': "'",
      '&lt;': '<',
      '&gt;': '>',
      '&euro;': '€',
    };
    if (a[x]) return a[x];
    if (x[1] === '#') {
      const n = x[2].toLowerCase() === 'x' ? parseInt(x.slice(3, -1), 16) : Number(x.slice(2, -1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    }
    return x;
  });
}
function plain(s) {
  return decode(
    s
      .replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}
function safeURL(raw, base, hosts) {
  try {
    const u = new URL(raw, base);
    return u.protocol === 'https:' &&
      hosts.includes(u.hostname) &&
      !u.username &&
      !u.password &&
      !u.port
      ? u
      : null;
  } catch {
    return null;
  }
}
function productURL(raw, base, s) {
  const u = safeURL(raw, base, s.hosts);
  if (!u || !s.path.test(u.pathname)) return '';
  u.search = '';
  u.hash = '';
  return u.href;
}
// Follow observed category/pagination links, not guessed API paths or private endpoints.
function catalogURL(raw, base, s) {
  const u = safeURL(raw, base, s.hosts);
  if (!u) return '';
  u.hash = '';
  let good = false;
  if (s.key === 'barbora')
    good = s.roots.some((root) => {
      const r = new URL(root);
      return (
        u.pathname === r.pathname ||
        u.pathname.startsWith(r.pathname + '/') ||
        (/^\/c\/[A-Za-z0-9]+\/joogid\//.test(u.pathname) &&
          u.pathname.split('/')[4] === r.pathname.split('/')[4] &&
          Boolean(u.pathname.split('/')[4]))
      );
    });
  if (s.key === 'coop')
    good =
      /^\/tootekategooria\/(?:alkohoolsed-joogid|joogid\/(?:lahja-alkohol|kange-alkohol|alkoholivabad-joogid))(?:\/[a-z0-9-]+)*\/?$/i.test(
        u.pathname
      );
  if (['superalko', 'cityalko'].includes(s.key))
    good =
      /^\/(?:index\.php\/)?shop\/?$/.test(u.pathname) &&
      aldarCats.includes(u.searchParams.get('category'));
  if (!good) return '';
  for (const [k, v] of u.searchParams)
    if (
      !['category', 'page', 'currentPage', 'paged'].includes(k) ||
      (k !== 'category' && !/^\d{1,3}$/.test(v))
    )
      return '';
  return u.href;
}
function discover(html, url, s) {
  const products = new Set(),
    pages = new Set();
  for (const m of html.matchAll(/<(?:a|link)\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    if (/^<link\b/i.test(m[0]) && !/\bnext\b/i.test(a.rel || '')) continue;
    if (!a.href) continue;
    const p = productURL(a.href, url, s);
    if (p) products.add(p);
    else {
      const c = catalogURL(a.href, url, s);
      if (c && c !== url) pages.add(c);
    }
  }
  return { products: [...products], pages: [...pages] };
}
function quantity(name) {
  const matches = [
    ...name.matchAll(/(?:(\d{1,2})\s*[x×*]\s*)?(\d+(?:[,.]\d+)?)\s*(ml|cl|l)(?![a-z])/gi),
  ];
  if (matches.length !== 1) return 0;
  const m = matches[0];
  let n = Number(m[1] || 1);
  const after = name.slice(m.index + m[0].length).match(/^\s*(\d{1,2})\s*(?:tk|pcs)\b/i);
  if (after) {
    if (m[1]) return 0;
    n = Number(after[1]);
  }
  const ml = n * Number(m[2].replace(',', '.')) * { ml: 1, cl: 10, l: 1000 }[m[3].toLowerCase()];
  return ml >= 50 && ml <= 30000 ? Math.round(ml) : 0;
}
function category(name, details) {
  const t = (name + ' ' + details).toLowerCase();
  if (/alkoholivaba|alkoholita|alcohol.free|non.alcoholic|(?<![\d.,])0(?:[,.]0+)?\s*%/.test(t))
    return 'free';
  if (/vahuvein|sparkling|champagne|šampanja|prosecco|cava|frizzante/.test(t)) return 'sparkling';
  if (/liköör|likoor|liqueur/.test(t)) return 'liqueur';
  if (/kokteil|long\s*drink|long\s*drin|seltzer|segujook/.test(t)) return 'rtd';
  if (/siider|cider/.test(t)) return 'cider';
  if (/õlu|õlle|\bbeer\b|\blager\b|\bstout\b|\bipa\b/.test(t)) return 'beer';
  if (/viski|whisk[ey]|bourbon/.test(t)) return 'whisky';
  if (/viin|vodka/.test(t)) return 'vodka';
  if (/tequila|tekiila|mezcal/.test(t)) return 'tequila';
  if (/\brumm\b|\brum\b/.test(t)) return 'rum';
  if (/džinn|dzinn|\bgin\b/.test(t)) return 'gin';
  if (/konjak|cognac|brandy|brändi|brandi/.test(t)) return 'brandy';
  if (/vein|wine|vermut|vermouth/.test(t)) return 'wine';
  return /\d+(?:[,.]\d+)?\s*%/.test(name) ? 'other' : '';
}
function photoURL(raw, url, s) {
  const u = safeURL(raw, url, s.photos);
  if (!u) return '';
  if (s.key === 'barbora' && !/^\/products\//.test(u.pathname)) return '';
  if (['cityalko', 'superalko'].includes(s.key) && !/^\/images\/media\//.test(u.pathname))
    return '';
  if (s.key === 'coop' && !/^\/wp-content\/uploads\//.test(u.pathname)) return '';
  if (/placeholder|kohat[aä]ide|logo|no.image|default|\.svg$/i.test(u.pathname)) return '';
  return u.href;
}
function getPhoto(html, near, name, url, s, structured) {
  const p = photoURL(structured?.photo, url, s);
  if (p) return p;
  const choices = new Set(),
    matched = new Set();
  for (const m of near.matchAll(/<img\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    for (const raw of [a['data-src'], a.src, a['data-lazy-src']]) {
      if (!raw) continue;
      const p = photoURL(raw, url, s);
      if (!p) continue;
      choices.add(p);
      if (plain(a.alt || '').toLowerCase() === name.toLowerCase()) matched.add(p);
    }
  }
  if (matched.size === 1) return [...matched][0];
  if (choices.size === 1) return [...choices][0];
  return '';
}
function parseProduct(html, url, s, now = new Date(), onSkip = () => {}) {
  const reject = (reason) => {
    onSkip(reason);
    return null;
  };
  if (!productURL(url, url, s)) return reject('invalid product URL');
  const clean = html.replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  const headings = [
    ...clean.matchAll(
      new RegExp('<' + s.heading + '\\b[^>]*>([\\s\\S]*?)<\\/' + s.heading + '>', 'gi')
    ),
  ];
  const structured = extract(html, { ...s, page: url, pattern: /\S/, anySize: true });
  let candidates = headings
    .map((m) => ({ name: plain(m[1]), m }))
    .filter((x) => x.name.length <= 160 && quantity(x.name) > 0 && x.name.length > 4);
  if (!candidates.length) return reject('missing product heading or size');
  if (new Set(candidates.map((x) => x.name.toLowerCase())).size !== 1) {
    if (!structured) return reject('multiple product headings');
    const matched = candidates.filter(
      (x) => x.name.toLowerCase() === plain(structured.name).toLowerCase()
    );
    if (!matched.length) return reject('structured name conflicts');
    candidates = matched;
  }
  // Identical repeated headings do not by themselves imply distinct products.
  const { name, m } = candidates[0],
    ml = quantity(name),
    start = m.index + m[0].length;
  let tail = plain(clean.slice(start, start + 18000));
  // Price amounts may be split across inline elements in Barbora markup.
  if (s.key === 'barbora')
    tail = tail
      .replace(/(\d)\s*([,.])\s*(\d{1,3})(?=\s*€)/g, '$1$2$3')
      .replace(/(?<![\d,.])([0-9]{1,4}) (\d{2})\s*€/g, '$1.$2€');
  // Require a displayed price per litre and exactly one ordinary item price before it.
  // Reject loyalty / multiple-price ambiguity rather than choosing a cheaper number.
  const unit = tail.match(/(\d{1,5}(?:[,.]\d{1,3})?)\s*€\s*\/\s*l\b/i);
  if (!unit || unit.index > 1200) return reject('missing or distant litre price');
  const before = tail
    .slice(0, unit.index)
    .replace(/(?:\btaara|\bpant|\bdeposit)\s*:?\s*\+?\s*\d{1,5}[,.]\d{2}\s*€/gi, ' ');
  if (/aitäh|kliendikaart|loyalty|member price|säästukaart|tavahind|soodushind/i.test(before))
    return reject('conditional or multiple price labels');
  const prices = [
    ...new Set(
      [...before.matchAll(/(?<![\d,.+])(\d{1,5}[,.]\d{2})\s*€/g)].map((x) =>
        Number(x[1].replace(',', '.'))
      )
    ),
  ];
  if (prices.length !== 1) return reject('missing or multiple item prices');
  const price = prices[0],
    perL = Number(unit[1].replace(',', '.'));
  if (
    price <= 0 ||
    price > 10000 ||
    Math.abs(price - (perL * ml) / 1000) > Math.max(0.03, (ml / 1000) * 0.008)
  )
    return reject('item and litre price disagree');
  const details =
    (tail.match(/toote\s+liik\s+(.{1,65}?)(?=\s+ühiku hind|\s+kood|$)/i) || [])[1] || '';
  const detected = correctedDrinkCategory(name, category(name, details), details);
  const type =
    s.key === 'coop' && (!detected || detected === 'other') && /^(?:pv|vv)\s+\S/i.test(name)
      ? 'wine'
      : detected;
  if (!type) return reject('not a recognized drink category');
  const statedSize = (tail.match(/\bmaht\s*:?\s*(\d+(?:[,.]\d+)?\s*(?:ml|cl|l))\b/i) || [])[1];
  if (statedSize && quantity(statedSize) && quantity(statedSize) !== ml)
    return reject('stated volume differs from product title');
  if (
    /(laost otsas|toode pole saadaval|out of stock|sold out)/i.test(tail.slice(0, unit.index + 250))
  )
    return reject('unavailable product');
  if (structured && plain(structured.name).toLowerCase() !== name.toLowerCase())
    return reject('structured name conflicts');
  if (structured && Math.abs(structured.price - price) > 0.001)
    return reject('structured price conflicts');
  const photo = getPhoto(
    html,
    clean.slice(Math.max(0, m.index - 8500), start + 4000),
    name,
    url,
    s,
    structured
  );
  const aldarCode = ['cityalko', 'superalko'].includes(s.key)
    ? (tail.slice(unit.index, unit.index + 600).match(/\bKood\s*:?\s*(\d{13})\b/i) || [])[1]
    : '';
  const explicit = validGTIN(
    (tail.match(/(?:triipkood|\bEAN(?:-13)?|\bGTIN(?:-14)?)\s*:?\s*(\d{8,14})\b/i) || [])[1] ||
      aldarCode
  );
  const barcode =
    structured?.barcode &&
    explicit &&
    structured.barcode.padStart(14, '0') !== explicit.padStart(14, '0')
      ? ''
      : structured?.barcode || explicit || '';
  const deposit = (tail.match(/(?:\btaara|\bpant|\bdeposit)\s*:?\s*\+?\s*(\d+[,.]\d{2})\s*€/i) ||
    [])[1];
  const canonical = productURL(url, url, s);
  return {
    id:
      s.key +
      '-' +
      createHash('sha256')
        .update(new URL(canonical).pathname.replace(/^\/index\.php\//, '/').replace(/\/$/, ''))
        .digest('hex')
        .slice(0, 24),
    name,
    category: type,
    quantity: ml + ' ml',
    price,
    store: s.store,
    city: s.city || 'Estonian online catalog (city unspecified)',
    country: 'EE',
    currency: 'EUR',
    date: now.toISOString().slice(0, 10),
    checkedAt: now.toISOString(),
    sourceAge: 'automatically checked',
    link: canonical,
    photoUrl: photo,
    barcode,
    barcodeVerified: !!barcode,
    deposit: deposit ? Number(deposit.replace(',', '.')) : null,
  };
}
function createOtherImporter(
  db,
  {
    fetcher = fetch,
    wait = sleep,
    log = console.log,
    maxPages = 10,
    maxProducts = 80,
    enabled = () => new Set((process.env.OTHER_IMPORT || '').split(',').map((s) => s.trim())),
  } = {}
) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS other_catalog(id TEXT PRIMARY KEY, store_key TEXT NOT NULL,payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS other_meta(store_key TEXT PRIMARY KEY,payload TEXT NOT NULL)'
  );
  const up = db.prepare(
    'INSERT INTO other_catalog VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload'
  );
  const previous = db.prepare('SELECT payload FROM other_catalog WHERE id=?');
  const save = db.prepare(
    'INSERT INTO other_meta VALUES(?,?) ON CONFLICT(store_key) DO UPDATE SET payload=excluded.payload'
  );
  const getMeta = db.prepare('SELECT payload FROM other_meta WHERE store_key=?');
  const states = new Map();
  let busy = false;
  const read = (s) => JSON.parse(getMeta.get(s.key)?.payload || '{}');
  function get() {
    const rows = db
      .prepare('SELECT payload FROM other_catalog')
      .all()
      .map((r) => JSON.parse(r.payload));
    return {
      rows,
      stores: cfg.map((s) => {
        const m = read(s);
        return {
          key: s.key,
          store: s.store,
          city: s.city || '',
          enabled: enabled().has(s.key),
          count: rows.filter((r) => r.store === s.store).length,
          updated: m.updated || '',
          error: m.error || '',
          ...(states.get(s.key) || {}),
        };
      }),
    };
  }
  async function run(s) {
    let m = read(s),
      st = { running: true, checked: 0, saved: 0, skipped: 0, error: '', skipReasons: {} };
    if (Number(m.coverageCooldown || 0) > Date.now()) {
      log('[OTHER IMPORT] ' + s.store + ' access cooldown active');
      return;
    }
    states.set(s.key, st);
    const coverage = createCoverage(db, s.key, (u) => productURL(u, s.roots[0], s));
    coverage.old(
      db
        .prepare('SELECT payload FROM other_catalog WHERE store_key=?')
        .all(s.key)
        .map((r) => JSON.parse(r.payload)),
      m.done || []
    );
    const cache = new Map();
    let pages = Array.isArray(m.pages) ? m.pages : s.roots.slice(),
      seen = new Set(m.seen || []),
      queue = Array.isArray(m.queue) ? m.queue : [];
    let done = new Set(m.done || []);
    if (Array.isArray(m.deferred)) queue = [...new Set([...queue, ...m.deferred])];
    const deferred = [];
    coverage.add(queue);
    if (m.discoveryVersion !== 2) {
      pages = [...new Set([...pages, ...s.roots.filter((p) => !seen.has(p))])];
      m.discoveryVersion = 2;
    }
    if (s.key === 'coop' && m.coopWineVersion !== 1) {
      const wineRoots = s.roots.filter((p) => /\/(?:punane-vein|valge-vein)\/$/.test(p));
      for (const p of wineRoots) seen.delete(p);
      for (const u of [...done]) {
        if (/\/toode\/(?:pv|vv)-/i.test(u)) {
          done.delete(u);
          if (!queue.includes(u)) queue.push(u);
        }
      }
      pages = [...new Set([...wineRoots, ...pages, ...s.roots.filter((p) => !seen.has(p))])];
      m.coopWineVersion = 1;
    }
    const persist = () =>
      save.run(
        s.key,
        JSON.stringify({
          ...m,
          pages,
          seen: [...seen],
          queue,
          deferred,
          done: [...done],
          error: st.error,
        })
      );
    const transient = (e) =>
      e?.name === 'TimeoutError' ||
      e?.name === 'AbortError' ||
      /timeout|timed out|fetch failed|HTTP (502|503|504)\b/i.test(e?.message || '');
    const longFetch = (url, options) =>
      fetcher(url, { ...options, signal: AbortSignal.timeout(s.key === 'coop' ? 30000 : 18000) });
    async function getHtml(url) {
      for (let attempt = 0; ; attempt++) {
        try {
          if (!(await checkRobots(url, longFetch, cache)))
            throw Error('robots.txt disallows requested page');
          const r = await request(url, longFetch);
          if (!r.ok) {
            await r.body?.cancel();
            throw Object.assign(Error('HTTP ' + r.status + '; no block or redirect bypassed'), {
              status: r.status,
            });
          }
          if (!/text\/html|application\/xhtml\+xml/i.test(r.headers.get('content-type') || '')) {
            await r.body?.cancel();
            throw Error('Expected HTML');
          }
          const html = await readLimited(r);
          await wait(2500);
          return html;
        } catch (e) {
          if (!transient(e) || attempt >= 1) throw e;
          log('[OTHER IMPORT] ' + s.store + ' transient request error; retrying');
          await wait(5000);
        }
      }
    }

    try {
      if (!pages.length && !queue.length) {
        pages = s.roots.slice();
        seen = new Set();
        done = new Set();
      }
      if (!queue.length && pages.every((p) => seen.has(p))) {
        pages = s.roots.slice();
        seen = new Set();
        done = new Set();
      }
      for (let n = 0; n < maxPages && pages.length && queue.length < maxProducts; n++) {
        const url = pages[0];
        if (seen.has(url)) {
          pages.shift();
          continue;
        }
        let catalogHtml;
        try {
          catalogHtml = await getHtml(url);
        } catch (e) {
          if ([404, 410].includes(e.status)) {
            pages.shift();
            seen.add(url);
            persist();
            log('[OTHER IMPORT] ' + s.store + ' catalog page unavailable; moving on');
            continue;
          }
          if (!transient(e)) throw e;
          st.error = 'Catalog request timed out; retained for next batch';
          persist();
          break;
        }
        const result = discover(catalogHtml, url, s);
        coverage.page(url);
        coverage.add(result.products);
        pages.shift();
        seen.add(url);
        const pendingPages = new Set(pages),
          pendingProducts = new Set(queue);
        for (const p of result.pages)
          if (!seen.has(p) && !pendingPages.has(p)) {
            pages.push(p);
            pendingPages.add(p);
          }
        for (const p of result.products)
          if (!done.has(p) && !pendingProducts.has(p)) {
            queue.push(p);
            pendingProducts.add(p);
          }
        log('[OTHER IMPORT] ' + s.store + ' catalog: ' + result.products.length + ' links');
        persist();
      }
      let failures = 0;
      try {
        for (let n = 0; n < maxProducts && queue.length; n++) {
          const url = queue[0];
          let html;
          try {
            html = await getHtml(url);
          } catch (e) {
            if ([404, 410].includes(e.status)) {
              coverage.outcome(url, 'unavailable', 'HTTP ' + e.status);
              done.add(queue.shift());
              st.skipped++;
              st.checked++;
              persist();
              continue;
            }
            if (!transient(e)) throw e;
            deferred.push(queue.shift());
            failures++;
            st.error = 'Some requests timed out; queued for next batch';
            log('[OTHER IMPORT] ' + s.store + ' deferred one product after timeout');
            persist();
            if (failures >= 3) break;
            continue;
          }
          st.checked++;
          let skipReason = '';
          const row = parseProduct(html, url, s, new Date(), (reason) => {
            skipReason = reason;
            st.skipReasons[reason] = (st.skipReasons[reason] || 0) + 1;
          });
          if (row) {
            const old = previous.get(row.id);
            if (!row.photoUrl && old) {
              const prior = JSON.parse(old.payload);
              if (prior.name === row.name && prior.quantity === row.quantity && prior.photoUrl)
                row.photoUrl = photoURL(prior.photoUrl, url, s);
            }
            up.run(row.id, s.key, JSON.stringify(row));
            coverage.outcome(url, 'saved');
            st.saved++;
          } else {
            st.skipped++;
            coverage.outcome(url, 'rejected', skipReason);
          }
          queue.shift();
          done.add(url);
          persist();
        }
      } finally {
        queue.push(...deferred);
        deferred.length = 0;
        persist();
      }
      if (!st.saved)
        st.error = st.checked
          ? 'No unambiguous prices parsed; prior records retained'
          : 'No product links discovered in this batch';
      else m.updated = new Date().toISOString();
      log(
        '[OTHER IMPORT] ' +
          s.store +
          ' ' +
          st.saved +
          ' saved / ' +
          st.checked +
          ' checked / ' +
          st.skipped +
          ' skipped; ' +
          queue.length +
          ' queued; ' +
          (st.error || 'batch complete')
      );
      if (Object.keys(st.skipReasons).length)
        log('[OTHER IMPORT] ' + s.store + ' skip reasons: ' + JSON.stringify(st.skipReasons));
    } catch (e) {
      st.error = e.message;
      log('[OTHER IMPORT] ' + s.store + ' stopped: ' + e.message);
    } finally {
      st.running = false;
      if (restricted(st.error)) m.coverageCooldown = Date.now() + 86400000;
      persist();
      log(
        '[COVERAGE] ' +
          JSON.stringify(
            coverage.snapshot({
              queue,
              pendingPages: pages.length,
              scope: s.city ? s.store + ' ' + s.city : s.store + ' Estonian online catalog',
              error: st.error,
              storedRecords: db
                .prepare('SELECT COUNT(*) AS n FROM other_catalog WHERE store_key=?')
                .get(s.key).n,
            })
          )
      );
    }
  }
  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      for (const s of cfg) if (enabled().has(s.key)) await run(s);
    } finally {
      busy = false;
    }
  }
  return { get, refresh };
}
module.exports = {
  cfg,
  quantity,
  discover,
  parseProduct,
  createOtherImporter,
  productURL,
  catalogURL,
};
