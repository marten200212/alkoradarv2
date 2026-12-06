'use strict';

const path = require('node:path');

/** Check a hostname without a URL scheme, port or path. */
function validDomain(value) {
  return /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(
    value
  );
}

/**
 * Read and validate deployment settings. No network or database access.
 * @param {NodeJS.ProcessEnv} env
 * @param {string} baseDir Directory containing server.js.
 */
function readServerConfig(env, baseDir) {
  const port = Number(env.PORT || 3000);
  const hosted = Boolean(
    env.RAILWAY_ENVIRONMENT_ID ||
      env.RAILWAY_PROJECT_ID ||
      env.HOST === '0.0.0.0' ||
      env.PRIVATE_PASSWORD
  );
  const host = hosted ? '0.0.0.0' : '127.0.0.1';
  const domain = (env.PRIVATE_DOMAIN || env.RAILWAY_PUBLIC_DOMAIN || '').trim().toLowerCase();
  const password = env.PRIVATE_PASSWORD || '';

  const extraDomains = (env.EXTRA_DOMAINS || '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  if (extraDomains.some((value) => !validDomain(value))) {
    throw Error('EXTRA_DOMAINS must be comma-separated domain names without URL schemes or paths.');
  }

  const allowedDomains = new Set([domain, ...extraDomains]);
  if (hosted && !validDomain(domain)) {
    throw Error('Hosted mode requires a valid PRIVATE_DOMAIN (or RAILWAY_PUBLIC_DOMAIN).');
  }
  if (hosted && password && password.length < 16) {
    throw Error(
      'Optional PRIVATE_PASSWORD must be at least 16 characters, or remove it to disable login.'
    );
  }

  const file =
    env.PRIVATE_DB_FILE ||
    (env.RAILWAY_VOLUME_MOUNT_PATH
      ? path.join(env.RAILWAY_VOLUME_MOUNT_PATH, 'private-prices.sqlite')
      : path.join(baseDir, 'private-prices.sqlite'));

  if (
    hosted &&
    env.RAILWAY_VOLUME_MOUNT_PATH &&
    path.dirname(path.resolve(file)) !== path.resolve(env.RAILWAY_VOLUME_MOUNT_PATH)
  ) {
    throw Error('PRIVATE_DB_FILE must be inside the attached volume.');
  }

  return { port, hosted, host, domain, password, allowedDomains, file };
}

module.exports = { readServerConfig };
