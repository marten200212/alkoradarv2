# AlkoRadar

An Estonian alcohol price-observation comparison site, built with plain browser
JavaScript, a Node.js HTTP server and persistent SQLite. The site displays dated
observations rather than guaranteed live prices or stock.

## Local development

Requirements: Node.js 22.13 or later (including the built-in `node:sqlite`
module). The application does not currently require third-party runtime
dependencies.

```sh
npm run check
npm test
NO_AUTO_SYNC=1 npm start
```

Open `http://localhost:3000`. The final command is for a POSIX-compatible
shell; in PowerShell set `$env:NO_AUTO_SYNC = '1'` first. Leave retailer
import/probe flags unset for local development. Use a disposable local database,
not the production volume.

## Architecture

| Responsibility | Location |
| --- | --- |
| Process startup, SQLite connection and service construction | `server.js` |
| HTTP routing, headers, age confirmation and static asset allowlist | `server/request-handler.js` |
| Collector scheduling | `server/background-jobs.js` |
| Environment validation, domain allowlist and database location | `server/config.js` |
| Open Prices observations | `collectors/open-prices.js` |
| Rimi integration | `collectors/rimi-import.js` |
| Other retailer integrations | `collectors/other-import.js` |
| Coverage, discovery and backoff | `collectors/catalog-coverage.js` |
| Image enrichment by verified barcode | `collectors/photo-enrichment.js` |
| Browser controller, feed loading, filtering and rendering | `public/app.js` |
| Shared language UI and search | `public/ui.js` |
| Package identity, matching, grouping and photo eligibility | `public/catalog-model.js` |
| Retailer URL discovery and parsing | `collectors/rimi-parser.js`, `collectors/other-parser.js` |
| Drink classification | `public/drink-category.js` |
| Historical retailer snapshots | `public/catalog.json` |
| Styles and responsive rules | `public/style.css` |
| Automated regression tests | `test/*.test.js` |

The browser fetches separate observation feeds, validates and deduplicates
records, then builds display-only product groups. Verified barcode + package
identity is preferred. The conservative exact-name fallback does not establish
a verified barcode or authorize cross-product photo substitution. Each group
keeps one preferred observation per retailer/location, ordered by recorded
price. Uncertain matches remain separate.

In `public/app.js`, rendering is divided into `renderOfferRow`,
`renderComparison`, `renderProductCard`, `renderEmptyResults`, and
`bindProductCards`. The `draw` function coordinates filtering, grouping and
pagination. Keep rendering and data collection separate. The model can be required directly in Node. Browser-controller tests load the same dependencies as the dashboard.

## Deployment and configuration

Railway uses the existing start command and database volume. Do not remove the
volume or change the database path as part of a refactor.

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port (default 3000) |
| `PRIVATE_DOMAIN` / `RAILWAY_PUBLIC_DOMAIN` | Expected hosted domain |
| `EXTRA_DOMAINS` | Optional comma-separated additional hostnames |
| `PRIVATE_PASSWORD` | Optional hosted HTTP Basic password, at least 16 characters |
| `PRIVATE_REVIEW` | Set to 1 to hide the dashboard in hosted no-password mode |
| `PRIVATE_DB_FILE` | Optional SQLite path; in hosted volume mode must stay inside the volume |
| `RAILWAY_VOLUME_MOUNT_PATH` | Persistent volume location (Railway-provided when configured) |
| `RIMI_IMPORT` | Set to 1 to enable the Rimi collector |
| `OTHER_IMPORT` | Comma-separated keys such as `barbora,superalko,cityalko,coop,selver` |
| `CATALOG_BATCH_HOURS` | Retailer batch interval in hours (default 24, clamped to 6–24) |
| `SELVER_PHOTOS` | Defaults to 1. Set to 0 to hide original Selver images while continuing to collect their URLs. |
| `NO_AUTO_SYNC` | Set to 1 to disable Open Prices and photo refresh schedules |

Keep credentials in Railway environment variables, never in the repository.
The 18+ gate is a self-declaration rather than identity verification. It does
not establish legal clearance for publishing alcohol prices or images. Respect
retailer access restrictions and data-use terms.

## HTTP and storage contracts

`GET /health` returns `{"ok":true}` before host or age checks. In hosted mode, the expected hostname, HTTPS redirect, and optional Basic authentication precede the age gate. Styles, the shared UI helper and the favicon are available to the age pages. In hosted private-review mode without a password, the root serves the notice and data routes return 403.

`POST /age/confirm` sets the HTTP-only `alkoradar_adult` cookie for 24 hours and redirects to `/` with 303. Decline clears it and redirects to `/age/denied`. Hosted cookies add `Secure`. The unconfirmed root serves the age page. A confirmed visitor can request the dashboard, catalog, and these GET endpoints.

| Endpoint | Response | SQLite tables |
| --- | --- | --- |
| `/api/open-prices` | Rows and snapshot/sync metadata | `open_price_snapshot` |
| `/api/rimi-prices` | Rows, progress and last update | `rimi_catalog`, `rimi_import_meta` |
| `/api/other-prices` | Rows and per-store state | `other_catalog`, `other_meta` |
| `/api/photo-catalog` | Barcode-to-image-URL object | `off_photo_cache`, `off_photo_meta` |

Retailer importers also share `catalog_coverage` and `catalog_coverage_pages`. Queue position and cooldowns persist across process restarts. A failed refresh must preserve previously saved observations. Use a disposable SQLite file to exercise these paths.

## Verification

Use a separate branch and pull request. Run `npm run check` and `npm test` from the repository root. Tests use Node’s built-in runner and include parsing fixtures, product identities, HTTP access modes, and offline process restarts. To start locally without remote work, set `NO_AUTO_SYNC=1`, set `PRIVATE_DB_FILE` to a disposable path and leave `RIMI_IMPORT`, `OTHER_IMPORT`, `RETAILER_CHECK` and `RIMI_PROBE` unset. The test server creates this environment automatically.

For visual comparisons use the same Chrome executable, OS, fonts and Playwright Core version on both runs. The harness was verified with Playwright Core 1.55.0. Install it separately as a review tool and set `PLAYWRIGHT_MODULE` to its absolute package directory. Set `CHROME_PATH` to the browser executable or use the installed Chrome channel.

```sh
node scripts/visual-check.cjs /path/to/baseline-images
node scripts/visual-check.cjs /path/to/candidate-images /path/to/baseline-images
```

Run the first command against the reference revision and the second against the candidate. When comparing with a revision that predates the harness, copy the candidate’s `scripts/visual-check.cjs` and `test-support/offline-server.js` into a disposable reference checkout. The harness fixes the clock, serves fixture images, tests multiple feed states and compares each PNG byte for byte. Keep those machine-specific images outside the repository.

The optional pinned formatter is available through `npm run format:check` and `npm run format`. Keep formatting changes separate from behavior changes.

### Selver catalog

Append `selver` to the existing comma-separated `OTHER_IMPORT` setting. The importer runs at startup and on the existing retailer schedule. It reads the public Estonian storefront listing used by the light- and strong-alcohol categories, checks robots.txt, and pauses between pages. It imports the anonymous selling price in EUR and keeps any package deposit separate. A complete run updates SQLite atomically. Failed or inconsistent runs preserve the previous snapshot, and access restrictions trigger the persistent retailer cooldown.

The existing /api/other-prices feed includes dated Selver observations and the latest checked and skipped counts. Bundled historical observations remain labeled historical. The online assortment and prices describe e-Selver, and observations do not establish stock or prices in individual shops.
Before the first successful scheduled Selver import, the dashboard serves the 1,354 observations in `data/selver.json` collected on December 6, 2026. A successful import takes precedence. The fallback keeps its original observation timestamps and follows the same photo-display setting as imported rows.

### Lidl and Grossi coverage

The public catalog shows each of these retailers once it has 100 distinct alcoholic products with price observations. This threshold applies separately to each retailer. Alcohol-free products and repeat observations do not qualify a retailer. Source records remain available for future updates.

The dated starter records include offers whose package price and size were verified on Lidl flyer page 16 and Grossi flyer page 8 for November 30–December 6, 2026. Each retailer filter also opens the publisher’s pictured alcohol assortment. Those pages omit package prices. Two older Grossi observations are explicitly dated to the June 26, 2023 Hind24 survey. These sources are manually reviewed. When adding a flyer, record its validity dates and any deposit separately, preserve the original source link, and verify that the price belongs to the pictured package.
