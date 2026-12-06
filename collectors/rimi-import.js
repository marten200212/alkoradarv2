'use strict';
const { correctedDrinkCategory } = require('../public/drink-category');
const { createCoverage, restricted } = require('./catalog-coverage');
const { createHash } = require('node:crypto');
const { SOURCES, attrs, extract, request, readLimited, checkRobots } = require('../retailer-check');
const ROOT = 'https://www.rimi.ee/epood/ee/tooted/alkohol/c/SH-1';
const origin = 'https://www.rimi.ee';
const SITEMAP = origin + '/epood/sitemap.xml';
// Public category URLs confirmed in the Estonian retailer catalog; do not infer IDs.
const categorySeeds = [
  'olu/c/SH-1-6',
  'vein/c/SH-1-11',
  'siider/c/SH-1-8',
  'kange-alkohol/c/SH-1-20',
  'kange-alkohol/viski/c/SH-1-14',
  'olu/import-olu/c/SH-1-6-3',
  'olu/tume-olu/c/SH-1-6-2',
  'olu/hele-olu/c/SH-1-6-1',
  'olu/multipakid/c/SH-1-6-4',
].map((x) => origin + '/epood/ee/tooted/alkohol/' + x);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
function productURL(href) {
  try {
    const u = new URL(href, ROOT);
    if (
      u.origin !== origin ||
      u.username ||
      u.password ||
      !/^\/epood\/ee\/tooted\/alkohol\/(?:[^/]+\/)+p\/\d+\/?$/.test(u.pathname)
    )
      return '';
    return origin + u.pathname.replace(/\/$/, '');
  } catch {
    return '';
  }
}
function discover(html) {
  const urls = new Map();
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    const u = productURL(attrs(m[0]).href);
    if (u) urls.set(u.split('/').pop(), u);
  }
  return [...urls.values()];
}
function sitemapLinks(xml) {
  const products = new Map(),
    children = new Set();
  for (const m of xml.matchAll(/<loc\b[^>]*>\s*([^<]+?)\s*<\/loc>/gi)) {
    const raw = m[1].replace(/&amp;/g, '&');
    const p = productURL(raw);
    if (p) {
      products.set(p.split('/').pop(), p);
      continue;
    }
    try {
      const u = new URL(raw);
      if (
        u.origin === origin &&
        !u.username &&
        !u.password &&
        !u.search &&
        !u.hash &&
        u.pathname.startsWith('/epood/') &&
        /sitemap[^/]*\.xml$/i.test(u.pathname) &&
        u.href !== SITEMAP
      )
        children.add(u.href);
    } catch {}
  }
  return { products: [...products.values()], children: [...children] };
}
function categoryLinks(html) {
  const found = new Set();
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    try {
      const u = new URL(attrs(m[0]).href, ROOT);
      if (
        u.origin === origin &&
        /^\/epood\/ee\/tooted\/alkohol\/(?:[^/]+\/)+c\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)
      )
        found.add(origin + u.pathname.replace(/\/$/, ''));
    } catch {}
  }
  return [...found];
}
function classify(url, name) {
  const t = (decodeURIComponent(url) + ' ' + name).toLowerCase();
  if (/alkoholivaba|alkoholita|alcohol.free|non.alcoholic|(?<![\d.,])0(?:[,.]0+)?\s*%/.test(t))
    return 'free';
  if (/vahuvein|sparkling|champagne|šampanja|prosecco|frizzante|cava/.test(t)) return 'sparkling';
  if (/\/olu\/|õlu|\bbeer\b/.test(t)) return 'beer';
  if (/siider|cider/.test(t)) return 'cider';
  if (/kokteil|segujook|long.drink|seltzer/.test(t)) return 'rtd';
  if (/liköör|likoor|liqueur/.test(t)) return 'liqueur';
  if (/viski|whisk[ey]|bourbon/.test(t)) return 'whisky';
  if (/viin|vodka/.test(t)) return 'vodka';
  if (/tequila|tekiila|mezcal/.test(t)) return 'tequila';
  if (/rumm|\brum\b/.test(t)) return 'rum';
  if (/džinn|dzinn|\bgin\b/.test(t)) return 'gin';
  if (/konjak|cognac|brandy|brandi|brändi/.test(t)) return 'brandy';
  if (/vein|wine/.test(t)) return 'wine';
  return 'other';
}
function parseProduct(html, url, now = new Date()) {
  if (!productURL(url)) return null;
  const data = extract(html, { ...SOURCES[0], page: url, pattern: /\S/, anySize: true });
  if (!data) return null;
  const name = data.name.trim().replace(/\s+/g, ' ');
  if (name.length > 160) return null;
  const ml = require('./other-import').quantity(name);
  if (!ml) return null;
  const sku = url.split('/').pop();
  return {
    id: 'rimi-' + sku,
    name,
    category: correctedDrinkCategory(name, classify(url, name)),
    quantity: Math.round(ml) + ' ml',
    price: data.price,
    store: 'Rimi',
    city: 'Estonian online catalog (city unspecified)',
    country: 'EE',
    currency: 'EUR',
    date: now.toISOString().slice(0, 10),
    checkedAt: now.toISOString(),
    sourceAge: 'automatically checked',
    link: url,
    photoUrl: data.photo,
    barcode: data.barcode || '',
    barcodeVerified: !!data.barcode,
    deposit: null,
  };
}
function createRimiImporter(
  db,
  { fetcher = fetch, wait = pause, log = console.log, maxPages = 4, maxProducts = 80 } = {}
) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS rimi_catalog(id TEXT PRIMARY KEY, payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS rimi_import_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL)'
  );
  const put = db.prepare(
    'INSERT INTO rimi_catalog(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload'
  );
  const previous = db.prepare('SELECT payload FROM rimi_catalog WHERE id=?');
  const meta = db.prepare(
    'INSERT INTO rimi_import_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value'
  );
  const read = db.prepare('SELECT value FROM rimi_import_meta WHERE key=?');
  const coverage = createCoverage(db, 'rimi', (u) => productURL(u)?.split('/').pop() || '');
  coverage.old(
    db
      .prepare('SELECT payload FROM rimi_catalog')
      .all()
      .map((r) => JSON.parse(r.payload))
  );
  let running = false,
    error = '',
    checked = 0,
    saved = 0;
  const get = () => ({
    enabled: process.env.RIMI_IMPORT === '1',
    running,
    error,
    checked,
    saved,
    updated: read.get('updated')?.value || '',
    rows: db
      .prepare('SELECT payload FROM rimi_catalog')
      .all()
      .map((r) => JSON.parse(r.payload)),
  });
  async function refresh() {
    if (running) return;
    if (Number(read.get('coverageCooldown')?.value || 0) > Date.now()) {
      log('[RIMI IMPORT] access cooldown active');
      return;
    }
    running = true;
    error = '';
    checked = 0;
    saved = 0;
    const cache = new Map();
    try {
      const fetchHtml = async (url) => {
        if (!(await checkRobots(url, fetcher, cache)))
          throw Error('robots.txt disallows ' + new URL(url).pathname);
        const res = await request(url, fetcher);
        if (!res.ok) {
          await res.body?.cancel();
          throw Object.assign(
            Error('HTTP ' + res.status + '; stopped without bypassing restrictions'),
            { status: res.status }
          );
        }
        if (!/text\/html|application\/xhtml\+xml/i.test(res.headers.get('content-type') || '')) {
          await res.body?.cancel();
          throw Error('Expected HTML response');
        }
        return readLimited(res);
      };
      // Persist both the page cursor and the unprocessed URLs before fetching products.
      const list = (k) => JSON.parse(read.get(k)?.value || '[]');
      let categories = list('categories').filter((u) =>
        categoryLinks(`<a href="${u}">`).includes(u)
      );
      let currentRoot = read.get('currentRoot')?.value || ROOT;
      if (currentRoot !== ROOT && !categories.includes(currentRoot)) currentRoot = ROOT;
      let page = Number(read.get('page')?.value || 1);
      if (!Number.isInteger(page) || page < 1 || page > 200) page = 1;
      let queue = list('queue').filter(productURL),
        seen = new Set(list('seenSku')),
        signatures = new Set(list('pageSignatures'));
      coverage.add(queue);
      if (read.get('paginationVersion')?.value !== '2') {
        page = 1;
        signatures.clear();
        meta.run('paginationVersion', '2');
      }
      const seedMigration = read.get('categorySeedVersion')?.value !== '1';
      categories = [...new Set([...categorySeeds, ...categories])];
      if (seedMigration && read.get('updated')?.value && currentRoot === ROOT) {
        currentRoot = categorySeeds[0];
        page = 1;
        signatures.clear();
      }
      const persist = () => {
        db.exec('BEGIN');
        try {
          for (const [k, v] of Object.entries({
            categories: JSON.stringify(categories),
            currentRoot,
            page: String(page),
            queue: JSON.stringify(queue),
            seenSku: JSON.stringify([...seen]),
            pageSignatures: JSON.stringify([...signatures]),
            categorySeedVersion: '1',
          }))
            meta.run(k, v);
          db.exec('COMMIT');
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      };
      const advance = () => {
        const roots = [ROOT, ...categories],
          index = roots.indexOf(currentRoot);
        currentRoot = roots[(index + 1) % roots.length];
        page = 1;
        signatures.clear();
        if (currentRoot === ROOT) seen.clear();
      };
      let sitemapPages = list('sitemapPages'),
        sitemapSeen = new Set(list('sitemapSeen'));
      const saveSitemap = () => {
        meta.run('sitemapPages', JSON.stringify(sitemapPages));
        meta.run('sitemapSeen', JSON.stringify([...sitemapSeen]));
      };
      const enqueue = (urls) => {
        coverage.old(
          [],
          urls.filter((u) => seen.has(u.split('/').pop()))
        );
        coverage.add(urls);
        const queued = new Set(queue.map((u) => u.split('/').pop()));
        for (const u of urls) {
          const sku = u.split('/').pop();
          if (!seen.has(sku) && !queued.has(sku)) {
            queue.push(u);
            queued.add(sku);
          }
        }
      };
      let sitemapAttempted = false;
      async function trySitemap() {
        if (sitemapAttempted) return;
        sitemapAttempted = true;
        // Only the retailer-advertised public sitemap, and same-host XML children.
        const robots = cache.get(origin) || '';
        if (!robots.split(/\r?\n/).some((line) => line.trim() === `Sitemap: ${SITEMAP}`)) return;
        if (
          !sitemapPages.length &&
          sitemapSeen.size &&
          Date.now() - Number(read.get('sitemapCompleted')?.value || 0) > 7 * 86400000
        )
          sitemapSeen.clear();
        if (!sitemapPages.length && !sitemapSeen.size) sitemapPages = [SITEMAP];
        if (!sitemapPages.length) return;
        const url = sitemapPages[0];
        try {
          if (!(await checkRobots(url, fetcher, cache)))
            throw Error('sitemap disallowed by robots');
          const res = await request(url, fetcher);
          if (!res.ok) {
            await res.body?.cancel();
            throw Object.assign(Error('sitemap HTTP ' + res.status), { status: res.status });
          }
          if (!/xml|text\/plain/i.test(res.headers.get('content-type') || '')) {
            await res.body?.cancel();
            throw Error('Expected XML sitemap');
          }
          const result = sitemapLinks(await readLimited(res, 8_000_000));
          enqueue(result.products);
          coverage.page(url);
          sitemapPages.shift();
          sitemapSeen.add(url);
          for (const child of result.children)
            if (!sitemapSeen.has(child) && !sitemapPages.includes(child)) sitemapPages.push(child);
          persist();
          saveSitemap();
          if (!sitemapPages.length) meta.run('sitemapCompleted', String(Date.now()));
          log(
            '[RIMI IMPORT] public sitemap: ' +
              result.products.length +
              ' alcohol links; ' +
              queue.length +
              ' queued'
          );
        } catch (e) {
          if ([403, 429].includes(e.status)) throw e;
          log('[RIMI IMPORT] sitemap unavailable: ' + e.message + '; keeping catalog discovery');
        }
        await wait(2500);
      }
      // Public pagination: retain fingerprints across restarts to avoid repeated pages.
      for (let n = 0; n < maxPages && queue.length < maxProducts; n++) {
        const url = currentRoot + (page > 1 ? '?currentPage=' + page : '');
        let html;
        try {
          html = await fetchHtml(url);
        } catch (e) {
          if ([404, 410].includes(e.status)) {
            advance();
            persist();
            await wait(2500);
            continue;
          }
          if (
            e.name === 'TimeoutError' ||
            e.name === 'AbortError' ||
            /timeout|fetch failed|HTTP (502|503|504)\b/i.test(e.message)
          ) {
            error = 'Catalog request temporarily unavailable; retaining page and queue';
            persist();
            break;
          }
          throw e;
        }
        categories = [...new Set([...categories, ...categoryLinks(html)])];
        coverage.page(url);
        const discovered = discover(html);
        const signature = createHash('sha256')
          .update(
            discovered
              .map((u) => u.split('/').pop())
              .sort()
              .join(',')
          )
          .digest('hex');
        log(
          '[RIMI IMPORT] catalog ' +
            new URL(currentRoot).pathname +
            ' page ' +
            page +
            ' — ' +
            discovered.length +
            ' product links'
        );
        if (!discovered.length || signatures.has(signature)) {
          advance();
          persist();
          await wait(2500);
          await trySitemap();
          continue;
        }
        signatures.add(signature);
        enqueue(discovered);
        page++;
        if (page > 200) {
          log('[RIMI IMPORT] catalog safety limit of 200 pages reached; completeness unverified');
          advance();
        }
        persist();
        await wait(2500);
      }
      if (queue.length < maxProducts) await trySitemap();
      if (!queue.length) {
        log('[RIMI IMPORT] no new URLs in this batch; next catalog page ' + page);
        return;
      }
      let transientCount = 0;
      for (let n = 0; n < maxProducts && queue.length; n++) {
        const url = queue[0];
        let html;
        try {
          html = await fetchHtml(url);
        } catch (e) {
          if ([404, 410].includes(e.status)) {
            coverage.outcome(url, 'unavailable', 'HTTP ' + e.status);
            seen.add(url.split('/').pop());
            queue.shift();
            checked++;
            persist();
            await wait(2500);
            continue;
          }
          if (
            e.name === 'TimeoutError' ||
            e.name === 'AbortError' ||
            /timeout|fetch failed|HTTP (502|503|504)\b/i.test(e.message)
          ) {
            queue.push(queue.shift());
            persist();
            error = 'Temporary product request failure; queued for a later batch';
            if (++transientCount >= 3) break;
            await wait(5000);
            continue;
          }
          throw e;
        }
        categories = [...new Set([...categories, ...categoryLinks(html)])];
        checked++;
        const record = parseProduct(html, url);
        if (record) {
          const old = previous.get(record.id);
          if (!record.photoUrl && old) {
            const prior = JSON.parse(old.payload);
            if (
              prior.name === record.name &&
              prior.quantity === record.quantity &&
              prior.photoUrl
            ) {
              try {
                const im = new URL(prior.photoUrl);
                if (
                  im.protocol === 'https:' &&
                  SOURCES[0].photos.includes(im.hostname) &&
                  !im.username &&
                  !im.password
                )
                  record.photoUrl = im.href;
              } catch {}
            }
          }
          put.run(record.id, JSON.stringify(record));
          coverage.outcome(url, 'saved');
          saved++;
          if (saved === 1 || saved % 10 === 0)
            log('[RIMI IMPORT] ' + saved + ' saved, ' + checked + ' checked');
        }
        if (!record) coverage.outcome(url, 'rejected', 'No unambiguous price or product size');
        seen.add(url.split('/').pop());
        queue.shift();
        persist();
        await wait(2500);
      }
      if (saved) meta.run('updated', new Date().toISOString());
      else error = 'No unambiguous product prices parsed; prior records retained';
      log(
        '[RIMI IMPORT] complete: ' +
          saved +
          ' saved, ' +
          checked +
          ' checked; ' +
          queue.length +
          ' queued; next catalog page ' +
          page
      );
    } catch (e) {
      error = e.message;
      log('[RIMI IMPORT] ' + error + '; previous prices retained');
    } finally {
      running = false;
      if (restricted(error)) meta.run('coverageCooldown', String(Date.now() + 86400000));
      const q = JSON.parse(read.get('queue')?.value || '[]');
      log(
        '[COVERAGE] ' +
          JSON.stringify(
            coverage.snapshot({
              queue: q,
              scope: 'Rimi Estonian online catalog',
              error,
              storedRecords: db.prepare('SELECT COUNT(*) AS n FROM rimi_catalog').get().n,
              cursor: {
                category: read.get('currentRoot')?.value || ROOT,
                page: Number(read.get('page')?.value || 1),
                sitemapPagesPending: JSON.parse(read.get('sitemapPages')?.value || '[]').length,
              },
            })
          )
      );
    }
  }
  return { get, refresh };
}
module.exports = {
  discover,
  categoryLinks,
  parseProduct,
  createRimiImporter,
  productURL,
  sitemapLinks,
  categorySeeds,
};
