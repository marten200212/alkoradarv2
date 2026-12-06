'use strict';
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const net = require('node:net');

async function startOfflineServer(settings = {}) {
  const reservation = net.createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  const dir = await mkdtemp(path.join(tmpdir(), 'alkoradar-'));
  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: {
      SystemRoot: process.env.SystemRoot || '',
      PORT: String(port),
      NO_AUTO_SYNC: '1',
      PRIVATE_DB_FILE: path.join(dir, 'test.sqlite'),
      ...settings,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const exited = once(child, 'exit');
  async function close() {
    child.kill();
    await exited;
    await rm(dir, { recursive: true, force: true });
  }
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Offline server startup timed out')), 10000);
      child.stdout.on('data', (data) => {
        if (data.toString().includes('listening on port')) {
          clearTimeout(timer);
          resolve();
        }
      });
      exited.then(() => {
        clearTimeout(timer);
        reject(Error('Offline server exited'));
      }, reject);
    });
    return { url: 'http://127.0.0.1:' + port, close };
  } catch (error) {
    await close();
    throw error;
  }
}
module.exports = { startOfflineServer };
