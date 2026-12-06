'use strict';
// One classification policy for imports and the existing catalog. Only changes category.
function correctedDrinkCategory(name, previous, productType = '') {
  const fold = (v) =>
    String(v || '')
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/&amp;/g, '&')
      .replace(/[‐‑‒–—−]/g, '-');
  const t = fold(name),
    type = fold(productType);
  const m =
    t.match(/(?<![\d.,])(\d{1,2}(?:[.,]\d+)?)\s*%/) ||
    type.match(/(?<![\d.,])(\d{1,2}(?:[.,]\d+)?)\s*%/);
  const abv = m ? Number(m[1].replace(',', '.')) : null;
  const spirits = ['vodka', 'gin', 'rum', 'whisky', 'tequila', 'brandy', 'liqueur'];
  const hard = spirits.includes(previous);
  const spirit =
    /\b(?:vodka|viin(?:a)?|gin|dzinn(?:i)?|r[ou]mm?(?:i)?|whisk(?:y|ey)|viski|bourbon|scotch|tequila|tekiila|mezcal|brandy|brandi|konjak(?:i)?|cognac|armagnac|liqueur|likoor(?:i)?)\b/;
  const free = /\b(?:alkoholivaba|alkoholita|alcohol[ -]free|non[ -]alcoholic|zero[ -]alcohol)\b/;
  if (previous === 'free' || free.test(t) || free.test(type) || abv === 0) return 'free';
  // Actual cider and beer product types should not become spirits just because of a flavour.
  const cider = /\b(?:siider|siidri|cider)\b/;
  if (cider.test(t) || cider.test(type)) return 'cider';
  // Explicit packaged mixed drinks outrank their base spirit and remain mixed at any ABV.
  const ready =
    /\b(?:long[\s-]*drin(?:k)?s?|lonkero|seltzer|alcopops?|wine[ -]cooler|spirit[ -]cooler|alkoholisegujook|segujook(?:id)?|kokteili?jook(?:id)?|ready[\s-]*to[\s-]*drink|rtd|premix(?:ed)?|pre[ -]mixed|mixed[ -]drinks?|alkohoolne\s+kokteil|alkoholikokteil)\b/;
  const cocktail =
    /\b(?:kokteil(?:id|i)?|cocktails?|mojito|margarita|pina[ -]colada|bloody[ -]mary|tequila[ -]sunrise|espresso[ -]martini|whisk(?:y|ey)[ -]sour|amaretto[ -]sour|moscow[ -]mule|cuba[ -]libre|negroni|daiquiri|old[ -]fashioned|cosmopolitan|spritz|paloma|mai[ -]tai)\b/;
  const liqueur =
    /\b(?:likoor(?:id|i)?|liqueurs?|kokteililikoor|kokteili[ -]likoor|cocktail[ -]liqueur|koorelikoor|urdilikoor)\b/;
  // A named liqueur intended as a cocktail ingredient is not itself a ready-made cocktail.
  const ingredient =
    /\b(?:kokteililikoor|kokteili[ -]likoor|cocktail[ -]liqueur|liqueur[ -]for[ -]cocktails?|cocktail[ -]bitters|kokteilibitter)\b/.test(
      t
    ) || liqueur.test(type);
  const explicitMixer =
    /\b(?:tonic|toonik|tooniku(?:ga)?|cola|koola(?:ga)?|coca[ -]cola|pepsi|soda|sooda(?:ga)?|ginger[ -](?:ale|beer)|ingveriolu(?:ga)?|lemonade|limonaad(?:iga)?|energy[ -]drink|energiajoogiga|juice|mahl(?:aga)?)\b/;
  const pairedMixer =
    /(?:&|\+|\b(?:and|ja|with|koos)\b)\s*(?:[a-z0-9-]+\s+){0,2}(?:tonic|toonik|tooniku|cola|koola|coca[ -]cola|pepsi|soda|sooda|ginger[ -](?:ale|beer)|lemonade|limonaad|juice|mahl|energy[ -]drink)\b/.test(
      t
    );
  const mixedLabel = /\b(?:mix|mixed|mixer)\b|\bmuu\s+alk\.?\s*jook\b/;
  const hasSpirit = hard || spirit.test(t) || spirit.test(type);
  if (ready.test(t) || ready.test(type) || previous === 'rtd') return 'rtd';
  if (
    hasSpirit &&
    explicitMixer.test(t) &&
    (pairedMixer || spirit.test(t) || (abv !== null && abv <= 25))
  )
    return 'rtd';
  if (cocktail.test(type) && !ingredient) return 'rtd';
  if (cocktail.test(t) && !ingredient && (!liqueur.test(t) || (abv !== null && abv <= 10)))
    return 'rtd';
  if (hasSpirit && mixedLabel.test(t) && (abv === null || abv <= 25)) return 'rtd';
  // Genuine liqueurs are a distinct category, including lower-strength cream liqueurs.
  if (liqueur.test(t) || liqueur.test(type))
    return abv !== null && abv > 0 && abv <= 10
      ? hasSpirit && mixedLabel.test(t)
        ? 'rtd'
        : 'other'
      : 'liqueur';
  // Low-strength spirit-labelled records cannot be treated as straight spirits.
  if (hasSpirit && abv !== null && abv > 0 && abv <= 10)
    return spirit.test(t) || mixedLabel.test(t) ? 'rtd' : 'other';
  // Keep uncertain lower-strength spirit records outside hard-liquor categories.
  // Do not guess that an unidentified low-strength drink is a cocktail.
  if (hard && previous !== 'liqueur' && abv !== null && abv > 10 && abv < 25) return 'other';
  return previous;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { correctedDrinkCategory };
