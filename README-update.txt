AlkoRadar V3.8 — catalog quality update

Upload all files in this archive to the existing repository. Keep Railway variables and the attached database volume. Do not delete the database. Existing importers continue operating as configured.

Changes: conservative retailer-row deduplication (shared category URLs are not treated as identical products); group only matching verified GTIN and exact unit volume/pack count; comparison shows dates and deposits. The displayed price is the latest matching observation, not necessarily the cheapest. Recognize verified 13-digit retailer codes on supported Aldar pages. Photo fallback uses matching verified identifiers and a persistent Open Food Facts cache; missing or unavailable photos remain placeholders. Preserve category-specific size/pack filters and contain-fit product pictures. Hide technical hero status text and collapse source credits. Add six dated Selver search-index observations; no Selver automated access, no Lidl/Grossi price import. Three existing snapshot entries were spot checked; this is not a full price audit.

Do not treat cached or recorded observations as live prices. Reuse permissions and public alcohol advertising compliance are not established. No new retailer permissions are asserted. Live Railway and photo endpoint testing remain necessary.

Local tests: npm test; npm run check.
