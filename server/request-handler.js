'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash, timingSafeEqual } = require('node:crypto');
const types = {
  '.json': 'application/json',
  '.html': 'text/html',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
};
function mimeType(asset) {
  return (types[path.extname(asset)] || 'application/javascript') + '; charset=utf-8';
}
function createRequestHandler(
  { port, hosted, password, allowedDomains },
  { collector, rimi, other, photos },
  publicDir
) {
  const digest = (s) => createHash('sha256').update(s).digest();
  const expected = digest('alkoradar:' + password);
  function authenticated(req) {
    const h = req.headers.authorization || '';
    if (!/^Basic [A-Za-z0-9+/=]+$/i.test(h)) return false;
    return timingSafeEqual(digest(Buffer.from(h.slice(6), 'base64').toString('utf8')), expected);
  }
  const files = {
    '/': 'index.html',
    '/app.js': 'app.js',
    '/catalog-model.js': 'catalog-model.js',
    '/drink-category.js': 'drink-category.js',
    '/style.css': 'style.css',
    '/catalog.json': 'catalog.json',
  };
  const ageCookie = 'alkoradar_adult';
  function isAdult(req) {
    return (req.headers.cookie || '').split(';').some((c) => c.trim() === ageCookie + '=yes');
  }
  function ageSet(res, yes) {
    res.setHeader(
      'Set-Cookie',
      ageCookie +
        '=' +
        (yes ? 'yes' : '') +
        '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
        (yes ? '86400' : '0') +
        (hosted ? '; Secure' : '')
    );
  }
  function serve(res, asset) {
    let content;
    try {
      content = fs.readFileSync(path.join(publicDir, asset));
    } catch (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500, {
        'Content-Type': 'text/plain; charset=utf-8',
      });
      return res.end('File unavailable');
    }
    res.writeHead(200, {
      'Content-Type': mimeType(asset),
    });
    return res.end(content);
  }
  // Keep host validation, authentication and the age gate ahead of catalog/API routes.
  return function handleRequest(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data: https://images.openfoodfacts.org https://www.alecoq.ee/wordpress/wp-content/uploads/ https://liviko.ee/static/ https://hind24.ee/img/product/ https://imgproxy.leaflets.schwarz https://www.selver.ee/img/ https://rimibaltic-res.cloudinary.com https://cdn.barbora.ee https://superalko.ee https://www.superalko.ee https://cityalko.ee https://www.cityalko.ee https://coophaapsalu.ee; frame-src https://publuu.com; style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    );
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    if (req.url === '/health' && req.method === 'GET') return send(200, { ok: true });
    const incoming = (req.headers.host || '').toLowerCase();
    if (hosted) {
      if (!allowedDomains.has(incoming)) return send(403, { error: 'Unrecognized host' });
      if (req.headers['x-forwarded-proto'] !== 'https') {
        res.writeHead(308, { Location: 'https://' + incoming + '/' });
        return res.end();
      }
      res.setHeader('Strict-Transport-Security', 'max-age=31536000');
      if (password && !authenticated(req)) {
        res.setHeader('WWW-Authenticate', 'Basic realm="AlkoRadar Private", charset="UTF-8"');
        return send(401, { error: 'Authentication required' });
      }
    } else if (!['127.0.0.1:' + port, 'localhost:' + port].includes(incoming))
      return send(403, { error: 'Local access only' });
    // Allow stylesheet for the age confirmation page.
    if (req.method === 'GET' && ['/style.css', '/ui.js', '/favicon.svg'].includes(req.url))
      return serve(res, req.url.slice(1));
    // Optional private-review mode; no-login mode still requires adult self-confirmation.
    if (hosted && !password && process.env.PRIVATE_REVIEW === '1') {
      if (req.url === '/' && req.method === 'GET') return serve(res, 'public-notice.html');
      return send(403, {
        error: 'Price dashboard is private; administrator must configure access.',
      });
    }
    if (req.method === 'POST' && ['/age/confirm', '/age/decline'].includes(req.url)) {
      const origin = (hosted ? 'https://' : 'http://') + incoming;
      if (
        (req.headers.origin && req.headers.origin !== origin) ||
        req.headers['sec-fetch-site'] === 'cross-site'
      )
        return send(403, { error: 'Invalid request origin' });
      const yes = req.url === '/age/confirm';
      ageSet(res, yes);
      res.writeHead(303, { Location: yes ? '/' : '/age/denied' });
      return res.end();
    }
    if (req.url === '/age/denied' && req.method === 'GET') return serve(res, 'age-denied.html');
    if (req.url === '/' && req.method === 'GET' && !isAdult(req)) return serve(res, 'age.html');
    if (!isAdult(req)) return send(403, { error: '18+ confirmation required' });
    if (req.url === '/api/photo-catalog' && req.method === 'GET') {
      try {
        return send(200, photos.get());
      } catch {
        return send(500, { error: 'Photo cache unavailable' });
      }
    }
    if (req.url === '/api/other-prices' && req.method === 'GET') {
      try {
        return send(200, other.get());
      } catch (err) {
        return send(500, { error: 'Retailer database unavailable' });
      }
    }
    if (req.url === '/api/rimi-prices' && req.method === 'GET') {
      try {
        return send(200, rimi.get());
      } catch (err) {
        return send(500, { error: 'Retailer database unavailable' });
      }
    }
    if (req.url === '/api/open-prices' && req.method === 'GET') {
      try {
        return send(200, collector.get());
      } catch (err) {
        console.error('Price read failed:', err.message);
        return send(500, { error: 'Price database unavailable' });
      }
    }
    const asset = Object.hasOwn(files, req.url) ? files[req.url] : null;
    if (!asset || req.method !== 'GET') return send(404, { error: 'Not found' });
    let content;
    try {
      content = fs.readFileSync(path.join(publicDir, asset));
    } catch (err) {
      console.error('Static asset unavailable:', asset, err.code);
      return send(err.code === 'ENOENT' ? 404 : 500, { error: 'Static asset unavailable' });
    }
    res.writeHead(200, {
      'Content-Type': mimeType(asset),
    });
    res.end(content);
  };
}
module.exports = { createRequestHandler };
