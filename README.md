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
| HTTP routing, security headers, age confirmation, collector scheduling | `server.js` |
| Environment validation, domain allowlist and database location | `server-config.js` |
| Open Prices observations | `open-prices.js` |
| Rimi integration | `rimi-import.js` |
| Other retailer integrations | `other-import.js` |
| Coverage, discovery and backoff | `catalog-coverage.js` |
| Image enrichment by verified barcode | `photo-enrichment.js` |
| Browser controller, filtering, rendering and feed loading | `public/app.js` |
| Pure catalog validation, package parsing, grouping and photo matching | `public/catalog-model.js` |
| Shared translations, language state and search normalization | `public/ui.js` |
| Drink classification | `public/drink-category.js` |
| Historical retailer snapshots | `public/catalog.json` |
| Styles and responsive rules | `public/style.css` |
| Automated regression tests | Root-level `*.test.js` |

The browser fetches separate observation feeds, validates and deduplicates
records, then builds display-only product groups. Verified barcode + package
identity is preferred. The conservative exact-name fallback does not establish
a verified barcode or authorize cross-product photo substitution. Each group
keeps one preferred observation per retailer/location, ordered by recorded
price. Uncertain matches remain separate.

In `public/app.js`, rendering is divided into `renderOfferRow`,
`renderComparison`, `renderProductCard`, `renderEmptyResults`, and
`bindProductCards`. The `draw` function coordinates filtering, grouping and
pagination. Keep rendering and data collection separate. The catalog model has a CommonJS export for direct unit tests and a browser namespace for the existing no-build deployment. Browser tests load the same dependencies as the HTML entrypoint.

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
| `OTHER_IMPORT` | Existing other-retailer import configuration |
| `CATALOG_BATCH_HOURS` | Existing collector batch cadence |
| `NO_AUTO_SYNC` | Set to 1 to disable Open Prices and photo refresh schedules |

Keep credentials in Railway environment variables, never in the repository.
The 18+ gate is a self-declaration rather than identity verification. It does
not establish legal clearance for publishing alcohol prices or images. Respect
retailer access restrictions and data-use terms.

## Contributing

Use a small review branch and pull request. The Code quality workflow runs the
existing syntax checks and Node test suite. For formatting, `npm run format`
uses a pinned Prettier version; `npm run format:check` reports formatting
differences. The formatter is optional and requires npm registry access. A
full formatter-only migration has not yet been applied, so do not treat the
format check as a required CI gate until the baseline has been normalized.

Keep formatting-only commits separate from business-logic changes. Preserve
source URLs, observation dates, deposit information, package sizes and
verified-barcode boundaries. Run the tests and smoke-test the age screen,
language switch, search, store filters, comparisons and mobile cards before
merging behavior changes.

This refactor deliberately retains existing runtime paths and data contracts.
Future work can extract browser modules and retailer adapters in independently
tested steps instead of a single high-risk rewrite.
