'use strict';
// Coverage describes discovered URLs, not the retailer's full inventory.
function createCoverage(db, key, identify = (u) => u) {
  db.exec(
    `CREATE TABLE IF NOT EXISTS catalog_coverage (retailer TEXT NOT NULL, product_key TEXT NOT NULL, url TEXT NOT NULL, status TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '', last_checked TEXT, PRIMARY KEY(retailer,product_key)); CREATE TABLE IF NOT EXISTS catalog_coverage_pages (retailer TEXT NOT NULL, url TEXT NOT NULL, status TEXT NOT NULL, last_checked TEXT NOT NULL, PRIMARY KEY(retailer,url));`
  );
  const discover = db.prepare(
    "INSERT INTO catalog_coverage(retailer,product_key,url,status) VALUES(?,?,?,'pending') ON CONFLICT(retailer,product_key) DO NOTHING"
  );
  const update = db.prepare(
    'INSERT INTO catalog_coverage VALUES(?,?,?,?,?,?) ON CONFLICT(retailer,product_key) DO UPDATE SET url=excluded.url,status=excluded.status,reason=excluded.reason,last_checked=excluded.last_checked'
  );
  const unknown = db.prepare(
    "INSERT INTO catalog_coverage(retailer,product_key,url,status) VALUES(?,?,?,'unknown') ON CONFLICT(retailer,product_key) DO NOTHING"
  );
  const seed = db.prepare(
    "INSERT INTO catalog_coverage VALUES(?,?,?,'saved','',?) ON CONFLICT(retailer,product_key) DO NOTHING"
  );
  const page = db.prepare(
    'INSERT INTO catalog_coverage_pages VALUES(?,?,?,?) ON CONFLICT(retailer,url) DO UPDATE SET status=excluded.status,last_checked=excluded.last_checked'
  );
  function add(urls) {
    for (const u of urls) {
      const id = identify(u);
      if (id) discover.run(key, id, u);
    }
  }
  function old(rows, done = []) {
    for (const r of rows) {
      const id = identify(r.link);
      if (id) seed.run(key, id, r.link, r.checkedAt || r.date || null);
    }
    for (const u of done) {
      const id = identify(u);
      if (id) unknown.run(key, id, u);
    }
  }
  function outcome(u, status, reason = '') {
    const id = identify(u);
    if (id) update.run(key, id, u, status, String(reason).slice(0, 200), new Date().toISOString());
  }
  function snapshot({
    queue = [],
    pendingPages = null,
    scope = '',
    error = '',
    storedRecords = null,
    cursor = null,
  } = {}) {
    const counts = { pending: 0, saved: 0, rejected: 0, unavailable: 0, unknown: 0 };
    for (const r of db
      .prepare('SELECT status,COUNT(*) AS n FROM catalog_coverage WHERE retailer=? GROUP BY status')
      .all(key))
      counts[r.status] = r.n;
    const pages = db
      .prepare(
        "SELECT COUNT(*) AS n FROM catalog_coverage_pages WHERE retailer=? AND status='read'"
      )
      .get(key).n;
    const discovered = Object.values(counts).reduce((a, b) => a + b, 0);
    return {
      retailer: key,
      scope,
      discovered,
      ...counts,
      storedRecords,
      cursor,
      queued: new Set(queue.map(identify).filter(Boolean)).size,
      catalogPagesRead: pages,
      pendingCatalogPages: pendingPages,
      fullInventoryVerified: false,
      error,
    };
  }
  return {
    add,
    old,
    outcome,
    page: (u, s = 'read') => page.run(key, u, s, new Date().toISOString()),
    snapshot,
  };
}
function batchHours(raw = process.env.CATALOG_BATCH_HOURS) {
  const n = Number(raw || 24);
  return Number.isFinite(n) ? Math.min(24, Math.max(6, n)) : 24;
}
// Do not accelerate after explicit blocks or rate limits. Store-specific cooldowns survive restarts.
function restricted(msg) {
  return /robots|HTTP\s*(?:403|429)\b/i.test(String(msg || ''));
}
module.exports = { createCoverage, batchHours, restricted };
