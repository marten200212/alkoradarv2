'use strict';
const { batchHours } = require('../collectors/catalog-coverage');
/** Start the existing import and photo-refresh schedules after the HTTP server is listening. */
function startBackgroundJobs({ collector, rimi, other, photos }) {
  if (process.env.RETAILER_CHECK === '1' || process.env.RIMI_PROBE === '1') {
    require('../retailer-check')
      .run()
      .catch((err) => console.error('[RETAILER TEST] FAIL:', err.message));
  }

  if (process.env.RIMI_IMPORT === '1') {
    rimi.refresh();
    setInterval(() => rimi.refresh(), batchHours() * 3600000).unref();
  }

  if (process.env.OTHER_IMPORT) {
    const refreshOther = () =>
      other.refresh().catch((e) => console.error('[OTHER IMPORT]', e.message));
    refreshOther();
    setInterval(refreshOther, batchHours() * 3600000).unref();
  }

  if (process.env.NO_AUTO_SYNC !== '1') {
    const refreshPhotos = () =>
      photos.refresh().catch((e) => console.warn('[PHOTO CACHE]', e.message));
    setTimeout(refreshPhotos, 10000).unref();
    setInterval(refreshPhotos, 86400000).unref();
    collector.refresh();
    setInterval(() => collector.refresh(), 86400000).unref();
  }
}

module.exports = { startBackgroundJobs };
