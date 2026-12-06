'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const { startOfflineServer } = require('../test-support/offline-server');

async function run() {
  const [output, baseline] = process.argv.slice(2);
  if (!output) throw Error('Usage: node scripts/visual-check.cjs OUTPUT [BASELINE]');
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    channel: process.env.CHROME_PATH ? undefined : 'chrome',
    headless: true,
  });
  const server = await startOfflineServer();
  try {
    for (const width of [360, 361, 380, 381, 390, 720, 721, 1000, 1001, 1280]) {
      const page = await browser.newPage({
        viewport: { width, height: 800 },
        locale: 'et-EE',
        timezoneId: 'UTC',
        reducedMotion: 'reduce',
      });
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await page.clock.setFixedTime(new Date('2026-12-15T12:00:00Z'));
      let failFeed = false;
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== server.url)
          return route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="30" fill="#789"/></svg>',
          });
        if (failFeed && url.pathname === '/api/rimi-prices')
          return route.fulfill({ status: 503, body: 'Unavailable' });
        return route.continue();
      });
      async function snapshot(name, locator) {
        const file = width + '-' + name + '.png';
        const bytes = await (locator || page).screenshot({
          animations: 'disabled',
          caret: 'hide',
          path: path.join(output, file),
        });
        if (baseline)
          assert.ok(
            bytes.equals(await fs.readFile(path.join(baseline, file))),
            'Visual mismatch: ' + file
          );
      }
      await page.goto(server.url);
      await snapshot('age');
      await page.locator('form[action="/age/decline"] button').click();
      await snapshot('denied');
      await page.goto(server.url);
      await page.locator('form[action="/age/confirm"] button').click();
      const cards = page.locator('article.product');
      await cards.first().waitFor();
      await page.waitForLoadState('networkidle');
      await snapshot('dashboard');
      await snapshot('card', cards.first());
      await page.locator('#nextPage').click();
      assert.equal(await page.locator('#prevPage').isEnabled(), true);
      await page.locator('#prevPage').click();
      await page.locator('[data-language]').selectOption('en');
      await page.locator('#theme').click();
      await page.locator('#sort').selectOption('price');
      await page.locator('#store').selectOption('Rimi');
      await cards.first().waitFor();
      const detail = cards.first().locator('.price-details');
      await detail.locator('summary').click();
      failFeed = true;
      const response = page.waitForResponse(
        (r) => r.url().endsWith('/api/rimi-prices') && r.status() === 503
      );
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await response;
      await page.waitForFunction(() =>
        document.getElementById('rimiStatus').textContent.includes('503')
      );
      assert.equal(await detail.getAttribute('open'), '');
      await snapshot('expanded-light-en', cards.first());
      await page.locator('[data-language]').selectOption('ru');
      await page.locator('#q').fill('zzzz-unmatched');
      await page.locator('#results .empty').waitFor();
      await snapshot('empty-ru', page.locator('#results'));
      const sample = {
        name: 'Fixture Lager 500 ml',
        category: 'beer',
        quantity: '500 ml',
        country: 'EE',
        currency: 'EUR',
        date: '2026-12-14',
        barcode: '4006381333931',
        barcodeVerified: true,
        sourceAge: 'automatically checked',
      };
      const rimi = {
        ...sample,
        id: 'fixture-rimi',
        store: 'Rimi',
        price: 2,
        link: 'https://www.rimi.ee/fixture',
      };
      const other = {
        ...sample,
        id: 'fixture-coop',
        store: 'Coop',
        price: 1.75,
        link: 'https://coophaapsalu.ee/fixture',
      };
      const feeds = {
        'rimi-prices': { rows: [rimi] },
        'other-prices': { rows: [other], stores: [] },
        'open-prices': {
          rows: [{ ...sample, id: 'fixture-open', store: 'Fixture Shop', price: 2.5 }],
        },
        'photo-catalog': { 4006381333931: 'https://images.openfoodfacts.org/fixture.jpg' },
      };
      await page.route('**/api/*', (route) =>
        route.fulfill({ json: feeds[new URL(route.request().url()).pathname.split('/').pop()] })
      );
      await page.reload();
      await page.locator('#q').fill('Fixture Lager');
      const comparison = cards
        .filter({ hasText: 'Fixture Lager' })
        .first()
        .locator('details.comparison:not(.price-details)');
      await comparison.locator('summary').click();
      assert.ok((await comparison.locator('.offer-row').count()) >= 2);
      await snapshot('matched-offers', comparison);
      feeds['rimi-prices'].rows = [{ ...rimi, price: 2.1 }];
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await page.waitForFunction(() =>
        Array.from(document.querySelectorAll('details[open] .offer-row strong')).some((el) =>
          /2[.,]10/.test(el.textContent)
        )
      );
      await page.route(server.url + '/', async (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: await fs.readFile(path.join(__dirname, '../public/public-notice.html')),
        })
      );
      await page.goto(server.url);
      await snapshot('private-notice');
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
