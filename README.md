# AlkoRadar

A working, mobile-first prototype for an Estonian alcohol price information service (18+). It does not sell alcohol. All catalog data is fictitious, including example retailer associations, prices, timestamps and availability. No live retailer data is connected to the demonstration catalog. A separate experimental open-data collector is included in version 0.2.

## Run locally

Requires Node.js 22.13+ (Node's built-in SQLite support). No package installation is necessary.

```sh
npm start
```

Open http://127.0.0.1:3000 in your browser. A randomly generated temporary admin password is printed in the terminal. Use the Admin link in the footer. For a stable password, set `ADMIN_PASSWORD` before starting (e.g. `ADMIN_PASSWORD='a-long-unique-password' npm start` on macOS/Linux; in PowerShell `$env:ADMIN_PASSWORD='a-long-unique-password'; npm start`). The SQLite file is created automatically. The server binds to loopback by default, not the public internet.

The standalone `preview.html` supplied separately (also in this project) runs directly in a modern browser and does not need Node. It is read-only except browser preferences and locally saved demo reports; no server or admin actions work in standalone mode.

## Functionality

- Age confirmation, adult-only UI, accessible navigation, responsive layout, dark/light modes.
- Homepage, category catalog, retailer directory, product details, search suggestions, filters, sorting, city selection, price comparison tables, up to 4 side-by-side products, recently viewed items.
- Estonian, English and Russian translations for core browsing UI. Admin, privacy and some auxiliary messages remain English. Product names are not translated.
- Local database, authenticated admin session, product creation/edit/deletion, full catalog JSON import/export (including retailer and offer editing), duplicate barcode validation, historical catalog snapshots, price change history, and reports with resolve action.
- Optional daily import from an operator-authorized normalized HTTPS feed (`AUTHORIZED_FEED_URL`); feed schema is the same as the JSON exported by the admin interface. The demo label is deliberately enforced server-side. No retailer-specific integration is included. Import errors appear in admin history.
- Discounts disabled; no original/reduced-price pairs or discount rankings. No retailer checkout links, order processing, accounts, tracking or analytics.

## Architecture and limitations

This version uses plain JavaScript, CSS, Node's built-in HTTP server and SQLite, rather than the requested Next.js/React/TypeScript/Tailwind/PostgreSQL stack, because external dependencies could not be downloaded in the build environment. It is a runnable prototype, not a production deployment. Hash-based routes are not full server-rendered SEO pages; the age gate is browser self-declaration, not identity verification. The UI uses neutral category SVG icons rather than actual product photography. No official retailer logos or brand assets are used. Report storage in standalone mode is browser-local only. Database storage is a validated catalog JSON document with relational change/report tables, not a normalized production schema. Automatic matching is limited to duplicate barcode rejection and explicit product/offer grouping; fuzzy matching is not implemented.

Before public release: obtain approved data feeds and retailer permissions, build and test product matching, migrate to a production database and deployment platform, implement verified live data and monitoring, review the complete site's classification under Estonian alcohol advertising and price disclosure rules, obtain legal review of health warnings/privacy/cookies and age gating, implement full translations and SEO, add HTTPS, secure session storage, persistent rate limits, backups, audit/retention policies, security and accessibility testing. Do not remove the demonstration banner until real data and legal readiness have been independently verified. Do not expose this development server directly to the internet.

TTJA guidance: https://ttja.ee/en/business-client/entrepreneurship/consumer-protection-requirements/alcohol

Estonian Advertising Act: https://www.riigiteataja.ee/en/eli/ee/509032026001/consolide

## Version 0.2 — free open-data collector

No email, API key or paid subscription is required by this implementation. The collector uses the publicly documented Hugging Face dataset viewer filter endpoint for the Open Prices dataset from Open Food Facts. The data is community-contributed, not a direct supermarket feed; coverage and freshness are unknown. Network/DNS restrictions prevented live verification in the development environment. The collector was tested with synthetic fixtures only. Do not assume any actual records are present.

1. Install Node.js 22.13 or newer if needed.
2. In this directory run `npm run start:prices`.
3. Open http://127.0.0.1:3000 and confirm age. Click **Open prices** or **Recorded prices (open data)**.
4. A sync starts immediately and repeats every 24 hours while this process is running. Use **Reload status** to see results. For an on-demand sync, sign in via Admin, then return to Open prices and click **Sync now**.
5. Use search, category, city, retailer and sorting controls. Identical barcode observations can be compared by entering the barcode. **Export open data** downloads the separate dataset.

The open-data page excludes unknown country, non-EUR, non-product, discounted, duplicate, stale (>90 days) and unclassifiable records; it keeps the newest observation per barcode and store location. It never substitutes demo prices. No store availability, loyalty, deposits or current checkout prices are inferred. Dataset coverage can be incomplete (including the 5,000-row cap and source indexing limits). On a fetch failure the previous snapshot is retained, subject to the 90-day age filter. The new page currently uses English controls. `npm start` starts without automatic network requests; manual sync remains available to authenticated admins.

The source is https://huggingface.co/datasets/openfoodfacts/open-prices, via https://huggingface.co/docs/dataset-viewer/filter. Contains information from Open Prices / Open Food Facts contributors, made available under the Open Database License (ODbL) 1.0: https://opendatacommons.org/licenses/odbl/1-0/. The separate open-data snapshot and export preserve attribution and licence, and do not mix the fictional catalog with ODbL data. If publishing adapted data, meet the licence obligations including applicable attribution and share-alike requirements. No Tarbi Targalt or supermarket website is scraped. Do not publish without Estonian legal review.

Tests: `npm test` and `npm run check`. The standalone preview remains a demo and cannot synchronize.
