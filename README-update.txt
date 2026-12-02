AlkoRadar multistore diagnostic update 3.1.0

Upload all files and public/ contents to the existing GitHub repository.
Keep your Railway domain, volume, variables, and npm run start:prices command.
Set RETAILER_CHECK=1 in Railway Variables, deploy, and open Deploy Logs.
If RIMI_PROBE=1 is already set, it also activates all checks.
Look for [RETAILER TEST] lines (nine source checks for eight retailers).

PASS: one specific sample product's EUR price and image response matched.
PRICE_ONLY: price extracted; photo not verified.
CATALOG_ONLY: page reachable but no individual price collector implemented.
LEGACY_ONLY: former Prisma catalog reachable; not treated as a current Coop feed.
BLOCKED: automated access disallowed or HTTP access restricted; no bypass.
INCOMPLETE: no unambiguous product data found.
FAIL: network, HTTP, or other error.

These are diagnostics, not automatic catalog integrations. No test results are
written into the price database. Existing 34 dated retailer snapshots and photo
references are preserved. Open Prices continues to sync separately. No current
Coop prices are invented or relabeled from old Prisma records. All eight chains
are selectable; stores without records will return an empty listing.

Coop confirmed all 13 former Prisma locations had converted by 24 Nov 2026:
https://www.coop.ee/uudised/viimane-prisma-eestis-avas-uksed-coopina
The legacy Prisma catalog is checked separately, without treating it as a live feed.

The checks use bounded requests to public pages, honor robots rules, stop on
blocks, and do not bypass authentication. A successful sample does not establish
reuse rights, nationwide availability, or full catalog coverage. Review retailer
terms and alcohol advertising law before public deployment. Existing hosted mode
without a password is public. Tests use synthetic responses and do not establish
live retailer access. Turn RETAILER_CHECK off after the diagnostic if desired.

Local verification: npm test (20 tests); npm run check (syntax).
