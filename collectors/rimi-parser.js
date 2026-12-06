'use strict';
const { correctedDrinkCategory } = require('../public/drink-category');
const { attrs, SOURCES, extract } = require('../retailer-check');
const { quantity } = require('./other-parser');
const ROOT = 'https://www.rimi.ee/epood/ee/tooted/alkohol/c/SH-1';
const origin = 'https://www.rimi.ee';
const SITEMAP = origin + '/epood/sitemap.xml';
// Public category URLs confirmed in the Estonian retailer catalog; do not infer IDs.
const categorySeeds = [
  'olu/c/SH-1-6',
  'vein/c/SH-1-11',
  'siider/c/SH-1-8',
  'kange-alkohol/c/SH-1-20',
  'kange-alkohol/viski/c/SH-1-14',
  'olu/import-olu/c/SH-1-6-3',
  'olu/tume-olu/c/SH-1-6-2',
  'olu/hele-olu/c/SH-1-6-1',
  'olu/multipakid/c/SH-1-6-4',
].map((x) => origin + '/epood/ee/tooted/alkohol/' + x);
function productURL(href) {
  try {
    const u = new URL(href, ROOT);
    if (
      u.origin !== origin ||
      u.username ||
      u.password ||
      !/^\/epood\/ee\/tooted\/alkohol\/(?:[^/]+\/)+p\/\d+\/?$/.test(u.pathname)
    )
      return '';
    return origin + u.pathname.replace(/\/$/, '');
  } catch {
    return '';
  }
}
function discover(html) {
  const urls = new Map();
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    const u = productURL(attrs(m[0]).href);
    if (u) urls.set(u.split('/').pop(), u);
  }
  return [...urls.values()];
}
function sitemapLinks(xml) {
  const products = new Map(),
    children = new Set();
  for (const m of xml.matchAll(/<loc\b[^>]*>\s*([^<]+?)\s*<\/loc>/gi)) {
    const raw = m[1].replace(/&amp;/g, '&');
    const p = productURL(raw);
    if (p) {
      products.set(p.split('/').pop(), p);
      continue;
    }
    try {
      const u = new URL(raw);
      if (
        u.origin === origin &&
        !u.username &&
        !u.password &&
        !u.search &&
        !u.hash &&
        u.pathname.startsWith('/epood/') &&
        /sitemap[^/]*\.xml$/i.test(u.pathname) &&
        u.href !== SITEMAP
      )
        children.add(u.href);
    } catch {}
  }
  return { products: [...products.values()], children: [...children] };
}
function categoryLinks(html) {
  const found = new Set();
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    try {
      const u = new URL(attrs(m[0]).href, ROOT);
      if (
        u.origin === origin &&
        /^\/epood\/ee\/tooted\/alkohol\/(?:[^/]+\/)+c\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)
      )
        found.add(origin + u.pathname.replace(/\/$/, ''));
    } catch {}
  }
  return [...found];
}
function classify(url, name) {
  const t = (decodeURIComponent(url) + ' ' + name).toLowerCase();
  if (/alkoholivaba|alkoholita|alcohol.free|non.alcoholic|(?<![\d.,])0(?:[,.]0+)?\s*%/.test(t))
    return 'free';
  if (/vahuvein|sparkling|champagne|šampanja|prosecco|frizzante|cava/.test(t)) return 'sparkling';
  if (/\/olu\/|õlu|\bbeer\b/.test(t)) return 'beer';
  if (/siider|cider/.test(t)) return 'cider';
  if (/kokteil|segujook|long.drink|seltzer/.test(t)) return 'rtd';
  if (/liköör|likoor|liqueur/.test(t)) return 'liqueur';
  if (/viski|whisk[ey]|bourbon/.test(t)) return 'whisky';
  if (/viin|vodka/.test(t)) return 'vodka';
  if (/tequila|tekiila|mezcal/.test(t)) return 'tequila';
  if (/rumm|\brum\b/.test(t)) return 'rum';
  if (/džinn|dzinn|\bgin\b/.test(t)) return 'gin';
  if (/konjak|cognac|brandy|brandi|brändi/.test(t)) return 'brandy';
  if (/vein|wine/.test(t)) return 'wine';
  return 'other';
}
function parseProduct(html, url, now = new Date()) {
  if (!productURL(url)) return null;
  const data = extract(html, { ...SOURCES[0], page: url, pattern: /\S/, anySize: true });
  if (!data) return null;
  const name = data.name.trim().replace(/\s+/g, ' ');
  if (name.length > 160) return null;
  const ml = quantity(name);
  if (!ml) return null;
  const sku = url.split('/').pop();
  return {
    id: 'rimi-' + sku,
    name,
    category: correctedDrinkCategory(name, classify(url, name)),
    quantity: Math.round(ml) + ' ml',
    price: data.price,
    store: 'Rimi',
    city: 'Estonian online catalog (city unspecified)',
    country: 'EE',
    currency: 'EUR',
    date: now.toISOString().slice(0, 10),
    checkedAt: now.toISOString(),
    sourceAge: 'automatically checked',
    link: url,
    photoUrl: data.photo,
    barcode: data.barcode || '',
    barcodeVerified: !!data.barcode,
    deposit: null,
  };
}
module.exports = {
  ROOT,
  origin,
  SITEMAP,
  categorySeeds,
  productURL,
  discover,
  sitemapLinks,
  categoryLinks,
  parseProduct,
};
