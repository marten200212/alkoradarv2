# AlkoRadar V3 — restoration update
Upload all files and the complete public folder to the root of your existing GitHub repository. Do not upload the enclosing folder or ZIP. Keep your Railway volume and existing variables; no database reset is required.

Node.js >=22.13; start command: npm run start:prices. Hosted settings: PORT=8080, PRIVATE_DOMAIN=your hostname without https://, PRIVATE_DB_FILE=/data/private-prices.sqlite. PRIVATE_PASSWORD is optional (when set, at least 16 characters). Without a password this website is publicly accessible; do not treat it as private. This prototype is not legally or security-reviewed for public launch.

The complete stylesheet is restored. Static file reads now return an error rather than terminating the server. Direct Open Prices exports are retained; live data availability and coverage are unverified. No fictional records are displayed. Photos are from Open Food Facts where available. Database ODbL 1.0; photos CC BY-SA. Estonia-only open observations, last 90 days, non-discounted, Prisma excluded. Personal notes are browser-local, so do not clear browser data if you need them.

Tests: npm test && npm run check. To run locally without starting the external collector, set NO_AUTO_SYNC=1 and run npm start.
