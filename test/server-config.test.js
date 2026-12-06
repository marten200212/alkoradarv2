'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { readServerConfig } = require('../server/config');

const baseDir = path.resolve(__dirname);

test('local defaults preserve the original database path and loopback binding', () => {
  const config = readServerConfig({}, baseDir);
  assert.equal(config.port, 3000);
  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.hosted, false);
  assert.equal(config.file, path.join(baseDir, 'private-prices.sqlite'));
});

test('Railway configuration preserves the mounted database and allowed domains', () => {
  const volume = path.resolve(baseDir, 'test-volume');
  const config = readServerConfig(
    {
      RAILWAY_PROJECT_ID: 'test',
      RAILWAY_PUBLIC_DOMAIN: 'EXAMPLE.EE',
      EXTRA_DOMAINS: ' other.ee,example.com ',
      RAILWAY_VOLUME_MOUNT_PATH: volume,
      PORT: '4567',
    },
    baseDir
  );

  assert.equal(config.host, '0.0.0.0');
  assert.equal(config.port, 4567);
  assert.equal(config.file, path.join(volume, 'private-prices.sqlite'));
  assert.deepEqual([...config.allowedDomains], ['example.ee', 'other.ee', 'example.com']);
});

test('configuration rejects invalid hostnames, weak passwords and out-of-volume database paths', () => {
  const hosted = { HOST: '0.0.0.0', PRIVATE_DOMAIN: 'example.ee' };
  assert.throws(() => readServerConfig({ HOST: '0.0.0.0' }, baseDir), /valid PRIVATE_DOMAIN/);
  assert.throws(
    () => readServerConfig({ ...hosted, PRIVATE_PASSWORD: 'short' }, baseDir),
    /16 characters/
  );
  assert.throws(
    () => readServerConfig({ ...hosted, EXTRA_DOMAINS: 'https://other.ee' }, baseDir),
    /EXTRA_DOMAINS/
  );
  assert.throws(
    () =>
      readServerConfig(
        {
          ...hosted,
          RAILWAY_VOLUME_MOUNT_PATH: path.join(baseDir, 'test-volume'),
          PRIVATE_DB_FILE: path.join(baseDir, 'outside.sqlite'),
        },
        baseDir
      ),
    /inside the attached volume/
  );
});
