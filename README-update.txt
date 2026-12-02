AlkoRadar V3.9 — multilingual, mobile and data-quality update

INSTALL
Upload all files inside this update into the same paths in your existing GitHub repository. The archive is a PATCH, not a complete project. Keep the existing public/catalog.json, public/drink-category.js, all five retailer importers and tests, and all other files not included here. Do not remove the attached Railway volume or change PRIVATE_DB_FILE. No variable changes needed for normal use. Make one commit if possible, deploy latest commit on Railway and refresh the browser.

New files: public/ui.js, public/favicon.svg, ui-quality.test.js.
Changed: server.js, package.json, photo-enrichment.js, public/index.html, public/app.js, public/style.css, public/age.html, public/age-denied.html, public/public-notice.html, README-update.txt.

FEATURES
English, Estonian, Russian interface and age confirmation. Product names and source descriptions remain as supplied by the retailer. Language preference is local to the browser. Touch-friendly mobile cards and filters. Size and pack count only for selected categories. Search tolerates accents, punctuation, common single-letter typos and volume notation (70cl, 0.7l, 700ml); numeric volumes and verified identifiers are not fuzzy matched for product comparisons. Default alphabetical sort. Identical verified GTIN + package size and count comparisons show all matching retailer observations and dates, including the displayed offer. Expanded price details remain open on refresh. Historical/older prices get a compact label. Price details include dates, deposit information, source and uncertainty. No fictional prices or new retailer feeds.

PHOTOS
Use matching retailer images or the attributed Open Food Facts cache. Photo lookup is limited to 20 candidates per batch with at least 5 seconds between requests; existing image references remain cached. Persistent cooldown honors Retry-After (minimum one hour) for 429 or 503, surviving redeployments. No image guessed from a similar name. Photos may still be missing. Open Food Facts API documentation: https://openfoodfacts.github.io/openfoodfacts-server/api/ . Data and photo reuse permissions for retailer sources remain unresolved.

PRICE ACCURACY
On Dec 2, 2026 three bundled snapshots were spot-checked against the published SuperAlko, CityAlko and Barbora product pages. All three displayed prices matched. This is not a full price audit; the live Railway database is not available here. Online catalog observations are not guaranteed current in-store prices or stock. Coop remains Haapsalu-specific and Selver snapshots may be historical. Existing five retailer collectors unchanged. Lidl and Grossi are not integrated.

OPTIONAL CUSTOM DOMAIN
After obtaining a domain and reviewing legal/data-use requirements, add it in Railway Settings > Networking > Custom Domain and choose the existing service port. At the domain registrar add the exact CNAME and TXT records Railway supplies. Once configured, set EXTRA_DOMAINS to the exact additional domain(s), e.g. www.alkoradar.ee,alkoradar.ee (only those configured). Leave the existing PRIVATE_DOMAIN unchanged. The existing Railway URL and additional configured domains will be accepted. Never put https:// or a path into these variables. Cookies are host-specific, so each host can request age confirmation. Railway handles certificates. No domain is registered or connected by this patch. Domain documentation: https://docs.railway.com/networking/domains/working-with-domains .

TESTING
Run npm test and npm run check using Node 22.13+. 81 automated tests passed; simulated browser checks for languages, mobile widths, product loading, search, comparisons, category filters and sorting passed, as did local HTTP age confirmation and API checks. Chromium direct navigation blocked by environment, so browser checks used local content and simulated API responses. Live deployment and missing photo retrieval still need verification. Public hosting without password remains public; self-confirmation is not identity verification and does not establish legal compliance. Keep public launch subject to legal review.
