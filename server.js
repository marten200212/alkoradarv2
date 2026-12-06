'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { createCollector } = require('./collectors/open-prices');
const { readServerConfig } = require('./server/config');

const { createRequestHandler } = require('./server/request-handler');
const { startBackgroundJobs } = require('./server/background-jobs');
const config = readServerConfig(process.env, __dirname);
const { port, hosted, host, password, file } = config;

// All collectors share the existing persistent SQLite database.
const db = new DatabaseSync(file);
const collector = createCollector(db);
const rimi = require('./collectors/rimi-import').createRimiImporter(db);
const other = require('./collectors/other-import').createOtherImporter(db, {
  selverFallback: () => require('./data/selver.json'),
});
const photos = require('./collectors/photo-enrichment').createPhotoCache(db, () => [
  ...rimi.get().rows,
  ...other.get().rows,
  ...JSON.parse(fs.readFileSync(path.join(__dirname, 'public', 'catalog.json'), 'utf8')),
]);

const services = { collector, rimi, other, photos };
const server = http.createServer(
  createRequestHandler(config, services, path.join(__dirname, 'public'))
);
server.listen(port, host, () => {
  const mode = hosted
    ? password
      ? 'password-protected hosted'
      : 'public hosted (no login)'
    : 'local';
  console.log(`AlkoRadar ${mode} mode listening on port ${port}`);
  startBackgroundJobs(services);
});
