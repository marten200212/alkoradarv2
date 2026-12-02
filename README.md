# AlkoRadar Private V3
A local-only personal price dashboard. This replaces the public V2 UI with a simpler private version, not a production deployment. No third-party price comparison databases are copied. No fictional records are included.

## Start
Install Node.js 22.13+; extract this folder, open a terminal in it, and run `npm start`. Open http://127.0.0.1:3000. No npm install is needed. Stop with Ctrl+C. The server only binds to 127.0.0.1 and rejects non-local Host headers. Do not expose it through a proxy or deploy it to Railway. If the V2 Railway domain is active, remove its public domain separately. The app is designed for adults; it is local-only and does not include V2's age gate or admin system.

Open Prices sync starts on launch, then every 24h while running. Use Sync open data to try again. A successful response may contain zero eligible records; there is no guarantee of comprehensive Estonian coverage. Local tests use synthetic fixtures, not a live feed. Observations must be EUR, in Estonia, from the last 90 days, non-discounted and matched to a barcode. Prisma is excluded. Broader category matching and the open dataset's product image URL are supported. Images are loaded from Open Food Facts only, and may be absent or fail. The app includes source links and attribution: database ODbL 1.0, product photos CC BY-SA. Source: https://huggingface.co/datasets/openfoodfacts/open-prices.

Use Add a price note to manually record an individual price from an Estonian store, including source URL and optional photo you may use. These notes are self-reported, not verified by the collector, and may be older than 90 days. They are saved in your browser's localStorage; export JSON before clearing browser data. The open dataset is saved separately in private-prices.sqlite. No automated extraction from EestiHinnad, Tarbi Targalt or other restricted/unconfirmed sites is included. External links open those sites normally.

## Tests
`npm test` and `npm run check`. Live network behavior and all browser interactions have not been independently validated.
