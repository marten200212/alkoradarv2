'use strict';
const { request, readLimited, checkRobots } = require('../retailer-check');
const { createCoverage, restricted } = require('./catalog-coverage');
const {
  cfg,
  quantity,
  productURL,
  catalogURL,
  discover,
  photoURL,
  parseProduct,
} = require('./other-parser');
const { collectSelver } = require('./selver');
const selver = { key: 'selver', store: 'Selver' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function createOtherImporter(
  db,
  {
    fetcher = fetch,
    wait = sleep,
    log = console.log,
    maxPages = 10,
    maxProducts = 80,
    selverFallback = () => [],
    showSelverPhotos = () => (process.env.SELVER_PHOTOS ?? '1') === '1',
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
    const storedRows = db
      .prepare('SELECT payload FROM other_catalog')
      .all()
      .map((r) => JSON.parse(r.payload));
    const fallback =
      storedRows.some((row) => row.store === 'Selver') || read(selver).updated
        ? []
        : selverFallback();
    const rows = [...storedRows, ...fallback].map((row) =>
      row.store === 'Selver' && !showSelverPhotos() ? { ...row, photoUrl: '' } : row
    );
    const stores =
      fallback.length || enabled().has('selver') || getMeta.get('selver') ? [...cfg, selver] : cfg;
    return {
      rows,
      stores: stores.map((s) => {
        const m = read(s);
        return {
          key: s.key,
          store: s.store,
          city: s.city || '',
          enabled: enabled().has(s.key),
          count: rows.filter((r) => r.store === s.store).length,
          updated:
            m.updated ||
            (s === selver && fallback.length ? fallback[fallback.length - 1].checkedAt : ''),
          error: m.error || '',
          ...(s === selver
            ? { checked: m.checked ?? fallback.length, skipped: m.skipped || 0 }
            : {}),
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
  async function refreshSelver() {
    const meta = read(selver);
    if (meta.coverageCooldown > Date.now()) return;
    states.set('selver', { running: true });
    try {
      const result = await collectSelver({ fetcher, wait });
      db.exec('BEGIN IMMEDIATE');
      try {
        // Keep the last dated observation for a listed SKU whose new price is ambiguous.
        for (const row of db
          .prepare("SELECT id FROM other_catalog WHERE store_key='selver'")
          .all()) {
          if (!result.listedIds.has(row.id))
            db.prepare("DELETE FROM other_catalog WHERE store_key='selver' AND id=?").run(row.id);
        }
        for (const row of result.rows) up.run(row.id, 'selver', JSON.stringify(row));
        save.run(
          'selver',
          JSON.stringify({
            updated: new Date().toISOString(),
            checked: result.checked,
            skipped: result.skipped,
          })
        );
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      log('[SELVER IMPORT] ' + result.rows.length + ' saved / ' + result.checked + ' listed');
    } catch (error) {
      save.run(
        'selver',
        JSON.stringify({
          ...meta,
          error: error.message,
          coverageCooldown: restricted(error.message) ? Date.now() + 86400000 : 0,
        })
      );
      log('[SELVER IMPORT] ' + error.message);
    } finally {
      states.delete('selver');
    }
  }
  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      for (const s of cfg) if (enabled().has(s.key)) await run(s);
      if (enabled().has('selver')) await refreshSelver();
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
