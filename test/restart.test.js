'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { startOfflineServer } = require('../test-support/offline-server');

test('existing retailer rows, queue, cooldown and photos survive two offline startups', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'alkoradar-upgrade-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, 'existing.sqlite');
  const db = new DatabaseSync(file);
  const record = {
    id: 'rimi-123',
    name: 'Fixture',
    store: 'Rimi',
    price: 2.4,
    link: 'https://www.rimi.ee/epood/ee/tooted/alkohol/olu/a/p/123',
  };
  const photo = 'https://images.openfoodfacts.org/fixture.jpg';
  const queue = JSON.stringify([record.link]);
  const cooldown = String(Date.now() + 86400000);
  try {
    db.exec(
      'CREATE TABLE rimi_catalog(id TEXT PRIMARY KEY,payload TEXT NOT NULL); CREATE TABLE rimi_import_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE off_photo_cache(code TEXT PRIMARY KEY,url TEXT NOT NULL,checked INTEGER NOT NULL)'
    );
    db.prepare('INSERT INTO rimi_catalog VALUES(?,?)').run(record.id, JSON.stringify(record));
    const meta = db.prepare('INSERT INTO rimi_import_meta VALUES(?,?)');
    meta.run('queue', queue);
    meta.run('coverageCooldown', cooldown);
    db.prepare('INSERT INTO off_photo_cache VALUES(?,?,?)').run('4006381333931', photo, 1);
  } finally {
    db.close();
  }
  for (let boot = 0; boot < 2; boot++) {
    const server = await startOfflineServer({ PRIVATE_DB_FILE: file });
    try {
      const options = { headers: { cookie: 'alkoradar_adult=yes' } };
      const prices = await (await fetch(server.url + '/api/rimi-prices', options)).json();
      assert.deepEqual(prices.rows, [record]);
      const photos = await (await fetch(server.url + '/api/photo-catalog', options)).json();
      assert.equal(photos['4006381333931'], photo);
    } finally {
      await server.close();
    }
  }
  const reopened = new DatabaseSync(file);
  try {
    const read = reopened.prepare('SELECT value FROM rimi_import_meta WHERE key=?');
    assert.equal(read.get('queue').value, queue);
    assert.equal(read.get('coverageCooldown').value, cooldown);
  } finally {
    reopened.close();
  }
});
