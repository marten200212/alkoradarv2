AlkoRadar V3.9.1 — catalog quality patch (requires V3.9 speed/language fix)

INSTALL
Upload the included files to their existing paths in GitHub and commit together if possible. This is a PATCH, not a complete website. Keep all other files and your Railway volume. No Railway variables change. If webhooks do not deploy, use Deploy Latest Commit. Refresh the website after deployment. No server or retailer collector replacements are needed.

Changed: public/app.js, public/ui.js, public/catalog.json, photo-enrichment.js, package.json, README-update.txt.
New: catalog-quality-extra.test.js.

CATALOG
Ten additional individually reviewed Selver indexed product records (28 total Selver records; 62 total bundled observations). Sources are the individual www.selver.ee product URLs in public/catalog.json. The indexed prices were visible in search results on 2026-12-02 and cross-checked against the displayed unit prices; the underlying listings were crawled weeks earlier and did not load as readable full pages during this review. Their actual observation dates, present prices, availability, bottle deposits, barcodes and images are unverified. They are labelled historical rather than current. No automated Selver access added. No data copied from restricted comparison sites.
Lidl and Grossi official catalogues were located (https://www.lidl.ee/c/kliendilehed/s10019751 and https://grossitoidukaubad.ee/sooduspakkumised/kliendileht/), but item-level alcohol prices could not be verified. No fake records or live integrations were added for either. Selecting an empty retailer now offers a link to its official catalogue in the selected interface language.

QUALITY
Duplicate retailer records retain the newest validated price and a matching older photo when available, with explicit incompatible GTINs kept separate. The underlying database is not edited or deleted by display deduplication. Cross-retailer matching remains conservative: valid verified GTIN, exact unit volume, exact pack count and same category. Comparison lists retain one observation per retailer/location, with latest preferred observation, item price, calculated unit price, date, and deposit details. Different package sizes are not compared as identical. No guessed product matches. Actual product counts may change as duplicate displays are consolidated.

PHOTO FALLBACK
Preserve matching retailer images across duplicate observations. Look up Open Food Facts front-image variants only for verified GTINs and allowed HTTPS image host; prioritize products with no known retailer image. Keep the existing persistent rate-limit cooldown and attribution. New Selver snapshots do not have verified photo references. Missing images may remain if no valid product code or photo is available. Live external photo retrieval is not verified by this patch.

TESTING
Node 22.16.0: npm run check and npm test (88/88 passed). Local Chromium content-mode test with simulated price API responses checked product rendering, cross-store deduplication, 28 Selver records, Lidl catalogue link and all three languages without page errors. Live Railway database not accessible here, no live full-price audit. Existing collectors untouched. Public data and image reuse permissions and Estonia alcohol advertising compliance remain unresolved; the 18+ self-confirmation is not sufficient to establish legal compliance.
