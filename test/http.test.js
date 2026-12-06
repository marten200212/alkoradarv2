'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { startOfflineServer } = require('../test-support/offline-server');

function request(server, path, headers = {}, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request(server.url + path, { method, headers }, (res) => {
      let body = '';
      res.setEncoding('utf8').on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject).end();
  });
}

test('local HTTP contracts for visitors and confirmed adults', async (t) => {
  const server = await startOfflineServer();
  t.after(server.close);
  const adult = { cookie: 'alkoradar_adult=yes' };
  const page = await request(server, '/');
  assert.match(page.body, /action="\/age\/confirm"/);
  assert.equal(page.headers['cache-control'], 'no-store');
  assert.equal(page.headers['x-frame-options'], 'DENY');
  for (const asset of ['/ui.js', '/style.css', '/favicon.svg']) {
    assert.equal((await request(server, asset)).status, 200);
  }
  for (const path of ['/app.js', '/catalog.json', '/api/photo-catalog']) {
    assert.equal((await request(server, path)).status, 403);
  }
  for (const [action, location, age] of [
    ['confirm', '/', '86400'],
    ['decline', '/age/denied', '0'],
  ]) {
    const result = await request(server, '/age/' + action, {}, 'POST');
    assert.equal(result.status, 303);
    assert.equal(result.headers.location, location);
    assert.equal(
      result.headers['set-cookie'][0],
      'alkoradar_adult=' +
        (action === 'confirm' ? 'yes' : '') +
        '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
        age
    );
  }
  assert.equal(
    (await request(server, '/age/confirm', { origin: 'https://example.invalid' }, 'POST')).status,
    403
  );
  assert.match((await request(server, '/', adult)).body, /id="results"/);
  assert.match((await request(server, '/age/denied')).body, /Access restricted/);
  const contracts = {
    'open-prices': [
      'rows',
      'updated',
      'scanned',
      'total',
      'partial',
      'source',
      'license',
      'running',
      'lastAttempt',
      'error',
    ],
    'rimi-prices': ['enabled', 'running', 'error', 'checked', 'saved', 'updated', 'rows'],
    'other-prices': ['rows', 'stores'],
    'photo-catalog': [],
  };
  for (const [route, keys] of Object.entries(contracts)) {
    const response = await request(server, '/api/' + route, adult);
    assert.equal(response.status, 200);
    assert.equal(response.headers['content-type'], 'application/json');
    assert.deepEqual(Object.keys(JSON.parse(response.body)).sort(), keys.sort());
  }
  assert.equal((await request(server, '/missing', adult)).status, 404);
  assert.equal((await request(server, '/api/open-prices', adult, 'POST')).status, 404);
});

test('hosted health, redirect, access and review modes', async (t) => {
  const domain = 'review.example';
  const review = await startOfflineServer({
    HOST: '0.0.0.0',
    PRIVATE_DOMAIN: domain,
    PRIVATE_REVIEW: '1',
  });
  t.after(review.close);
  const secure = { host: domain, 'x-forwarded-proto': 'https' };
  assert.deepEqual(JSON.parse((await request(review, '/health')).body), { ok: true });
  assert.equal((await request(review, '/')).status, 403);
  const redirect = await request(review, '/', { host: domain });
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.location, 'https://' + domain + '/');
  assert.match((await request(review, '/', secure)).body, /Private dashboard/);
  assert.equal((await request(review, '/api/open-prices', secure)).status, 403);
  const password = 'fixture-password-only';
  const privateSite = await startOfflineServer({
    PRIVATE_DOMAIN: domain,
    PRIVATE_PASSWORD: password,
  });
  t.after(privateSite.close);
  assert.equal((await request(privateSite, '/', secure)).status, 401);
  const headers = {
    ...secure,
    authorization: 'Basic ' + Buffer.from('alkoradar:' + password).toString('base64'),
  };
  const confirm = await request(privateSite, '/age/confirm', headers, 'POST');
  assert.equal(confirm.status, 303);
  assert.match(confirm.headers['set-cookie'][0], /; Secure$/);
});
