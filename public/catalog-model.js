'use strict';

/**
 * Catalog domain logic shared by the browser and Node regression tests.
 * Rows are immutable observations: grouping changes presentation, not source records.
 * Only verified barcodes may establish photo identity.
 */
(function exposeCatalog(root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./drink-category').correctedDrinkCategory);
  } else {
    root.AlkoCatalog = factory(root.correctedDrinkCategory);
  }
})(globalThis, function createCatalogModel(correctedDrinkCategory) {
  const cats = {
    beer: 'Beer',
    wine: 'Wine',
    cider: 'Cider',
    vodka: 'Vodka',
    whisky: 'Whisky & bourbon',
    rum: 'Rum',
    gin: 'Gin',
    tequila: 'Tequila',
    brandy: 'Brandy & cognac',
    liqueur: 'Liqueurs',
    sparkling: 'Sparkling wine',
    rtd: 'Cocktails & long drinks',
    free: 'Alcohol-free',
    other: 'Other alcoholic drinks',
  };
  const validLink = (v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
    } catch {
      return '';
    }
  };
  const image = (v) => {
    if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v || '')) return v;
    const url = validLink(v);
    return url && new URL(url).hostname === 'images.openfoodfacts.org' ? url : '';
  };

  const estonianDateFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Tallinn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const today = () => {
    const parts = Object.fromEntries(
      estonianDateFormat.formatToParts(new Date()).map((p) => [p.type, p.value])
    );
    return `${parts.year}-${parts.month}-${parts.day}`;
  };

  const retailerHosts = {
    Lidl: ['www.lidl.ee'],
    Grossi: ['publuu.com', 'toiduained.hind24.ee'],
    Rimi: ['www.rimi.ee'],
    'Barbora (Maxima)': ['barbora.ee'],
    SuperAlko: ['superalko.ee', 'www.superalko.ee'],
    CityAlko: ['cityalko.ee', 'www.cityalko.ee'],
    Coop: ['coophaapsalu.ee'],
    Selver: ['www.selver.ee', 'selver.ee'],
  };
  const photoHosts = [
    'www.alecoq.ee',
    'liviko.ee',
    'hind24.ee',
    'www.selver.ee',
    'rimibaltic-res.cloudinary.com',
    'cdn.barbora.ee',
    'www.superalko.ee',
    'superalko.ee',
    'www.cityalko.ee',
    'cityalko.ee',
    'coophaapsalu.ee',
  ];
  const sourceHost = (url, hosts) => {
    const u = validLink(url);
    return u && hosts.includes(new URL(u).hostname) ? u : '';
  };
  function cleanChecked(r) {
    if (
      !r ||
      r.country !== 'EE' ||
      r.currency !== 'EUR' ||
      !Object.hasOwn(retailerHosts, r.store) ||
      !Object.hasOwn(cats, r.category) ||
      typeof r.name !== 'string' ||
      !r.name.trim() ||
      r.name.length > 160 ||
      !Number.isFinite(r.price) ||
      r.price <= 0 ||
      r.price > 100000 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(r.date || '') ||
      !Number.isFinite(Date.parse(r.date)) ||
      r.date > today() ||
      !sourceHost(r.link, retailerHosts[r.store])
    )
      throw Error('Invalid Estonian retailer record.');
    return {
      id: String(r.id || [r.store, r.name, r.quantity].join('|')).slice(0, 200),
      name: r.name,
      category: r.category,
      store: r.store,
      city: r.store === 'Coop' ? 'Haapsalu' : 'Estonian online catalog (city unspecified)',
      country: 'EE',
      currency: 'EUR',
      price: r.price,
      date: r.date,
      quantity: String(r.quantity || '').slice(0, 80),
      sourceAge: String(r.sourceAge || 'not known').slice(0, 80),
      ...(r.sourceAge === 'dated flyer' &&
      /^\d{4}-\d{2}-\d{2}$/.test(r.offerFrom) &&
      /^\d{4}-\d{2}-\d{2}$/.test(r.offerThrough)
        ? { offerFrom: r.offerFrom, offerThrough: r.offerThrough }
        : {}),
      checkedAt:
        typeof r.checkedAt === 'string' && Number.isFinite(Date.parse(r.checkedAt))
          ? r.checkedAt
          : '',
      link: sourceHost(r.link, retailerHosts[r.store]),
      photoUrl: sourceHost(r.photoUrl, photoHosts) || '',
      barcode: String(r.barcode || '').slice(0, 14),
      barcodeVerified: r.barcodeVerified === true,
      photoNote: String(r.photoNote || '').slice(0, 200),
      deposit: Number.isFinite(r.deposit) && r.deposit >= 0 ? r.deposit : null,
    };
  }

  const packageCache = new WeakMap();
  const identityCache = new WeakMap();

  // Pack metadata is derived conservatively from explicit retailer descriptions.
  function packageInfo(row) {
    if (packageCache.has(row)) return packageCache.get(row);
    const info = computePackageInfo(row);
    packageCache.set(row, info);
    return info;
  }
  function computePackageInfo(row) {
    const quantity = String(row.quantity || '').trim();
    const explicitPack = /^\d{1,2}\s*[x×*]\s*\d+(?:[.,]\d+)?\s*(?:ml|cl|l)$/i.test(quantity);
    const name = (String(row.name || '') + (explicitPack ? ' ' + quantity : ''))
      .normalize('NFKC')
      .toLowerCase();
    const unitRe = /(\d+(?:[.,]\d+)?)\s*(ml|cl|l)(?![a-z])/gi;
    const toMl = (v, u) => {
      const n =
        Number(String(v).replace(',', '.')) * ({ ml: 1, cl: 10, l: 1000 }[u.toLowerCase()] || 0);
      return Number.isFinite(n) && n >= 10 && n <= 50000 ? Math.round(n) : null;
    };
    const namedVolumes = [...name.matchAll(unitRe)].map((m) => toMl(m[1], m[2])).filter(Boolean);
    const uniqueVolumes = [...new Set(namedVolumes)];
    const counts = [];
    const add = (n) => {
      n = Number(n);
      if (Number.isInteger(n) && n >= 2 && n <= 100) counts.push(n);
    };
    for (const m of name.matchAll(
      /(?:^|[^\d.,])([1-9]\d?)\s*[x×*]\s*\d+(?:[.,]\d+)?\s*(?:ml|cl|l)(?![a-z])/gi
    ))
      add(m[1]);
    for (const m of name.matchAll(/\d+(?:[.,]\d+)?\s*(?:ml|cl|l)\s*[x×*]\s*([1-9]\d?)(?![\d.,])/gi))
      add(m[1]);
    for (const m of name.matchAll(
      /(?:^|[^\d.,])([1-9]\d?)\s*(?:[-–]\s*)?(?:pack\b|pakk\b|tk\b|pcs\b|purki\b|pudelit\b|bottles?\b|cans?\b)/gi
    ))
      add(m[1]);
    for (const m of name.matchAll(/\b(?:pack\s+of|case\s+of|multipack\s+of)\s*([1-9]\d?)\b/gi))
      add(m[1]);
    const distinct = [...new Set(counts)];
    const packHint =
      distinct.length > 0 ||
      /\b(?:multipack|multi[- ]pack|multi[- ]pakk|case|crate|kast|kohver|komplekt|pakk|pack|pakend|bundle)\b/i.test(
        name
      );
    const q = String(row.quantity || '')
      .trim()
      .match(/^(\d+(?:[.,]\d+)?)\s*(ml|cl|l)$/i);
    const stored = q ? toMl(q[1], q[2]) : null;
    const count = distinct.length === 1 ? distinct[0] : packHint ? null : 1;
    let unitMl = uniqueVolumes.length === 1 ? uniqueVolumes[0] : null;
    if (count === 1 && !unitMl && uniqueVolumes.length === 0) unitMl = stored;
    // A known multipack volume must be explicit, not inferred from a potentially total quantity.
    if (count === 1 && unitMl && stored && unitMl !== stored) unitMl = null;
    if (
      distinct.length > 1 ||
      (count > 1 && unitMl && stored && stored !== unitMl && stored !== count * unitMl)
    )
      unitMl = null;
    return { count, unitMl, isPack: packHint, totalMl: count && unitMl ? count * unitMl : null };
  }
  function packageMatches(info, size, pack) {
    const sizeOK =
      !size || (size === 'unknown' ? info.unitMl === null : info.unitMl === Number(size));
    const packOK =
      !pack ||
      (pack === 'single'
        ? info.count === 1
        : pack === 'multi'
          ? info.isPack
          : pack === 'unknown'
            ? info.count === null
            : info.count === Number(pack));
    return sizeOK && packOK;
  }

  // Retailer observation validation and deduplication.
  function normalizedName(r) {
    return String(r.name || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }
  function newer(a, b) {
    const rank = (r) =>
      r.sourceAge === 'automatically checked'
        ? 2
        : r.sourceAge === 'manually checked online'
          ? 1
          : 0;
    return (
      rank(a) > rank(b) ||
      (rank(a) === rank(b) &&
        String(a.checkedAt || a.date || '') > String(b.checkedAt || b.date || ''))
    );
  }
  function verifiedCode(r) {
    const b = String(r.barcode || '');
    if (r.barcodeVerified !== true || !/^(?:\d{8}|\d{12,14})$/.test(b) || /^0+$/.test(b)) return '';
    let sum = 0;
    for (let i = b.length - 2, n = 0; i >= 0; i--, n++) sum += Number(b[i]) * (n % 2 === 0 ? 3 : 1);
    return (10 - (sum % 10)) % 10 === Number(b.at(-1)) ? b.padStart(14, '0') : '';
  }
  function samePackage(a, b) {
    const x = packageInfo(a),
      y = packageInfo(b);
    return Boolean(x.unitMl && x.count && x.unitMl === y.unitMl && x.count === y.count);
  }
  function mergeObservation(a, b) {
    const chosen = newer(a, b) ? a : b,
      older = chosen === a ? b : a;
    const ac = verifiedCode(chosen),
      bc = verifiedCode(older);
    const compatible =
      samePackage(chosen, older) &&
      (!ac || !bc || ac === bc) &&
      (ac && bc ? ac === bc : normalizedName(chosen) === normalizedName(older));
    if (!compatible) return chosen;
    const photo = sourceHost(older.photoUrl, photoHosts);
    return !sourceHost(chosen.photoUrl, photoHosts) && photo
      ? { ...chosen, photoUrl: photo }
      : chosen;
  }
  function dedupeRetailerRows(rows) {
    const paths = new Map(),
      ids = new Map();
    for (const row of rows) {
      let key;
      const prefix = [row.store, row.city].join('|');
      const pack = packageInfo(row);
      const suffix = [normalizedName(row), pack.unitMl, pack.count, row.quantity].join('|');
      try {
        const u = new URL(row.link);
        const path = u.pathname.replace(/^\/index\.php\//, '/').replace(/\/$/, '');
        const sku = row.store === 'Rimi' ? path.match(/\/p\/(\d+)$/)?.[1] : '';
        const product =
          /^\/(?:p|product-detail|toode)\/[^/]+$/i.test(path) ||
          (row.store === 'Selver' && /^\/[^/]+$/.test(path));
        key =
          prefix +
          '|' +
          (sku
            ? 'sku|' + sku
            : u.hostname.replace(/^www\./, '') +
              path +
              (product ? '|' + pack.unitMl + '|' + pack.count : '|' + suffix));
      } catch {
        key = prefix + '|' + row.id + '|' + suffix;
      }
      const old = paths.get(key);
      if (
        old &&
        verifiedCode(old) &&
        verifiedCode(row) &&
        verifiedCode(old) !== verifiedCode(row)
      ) {
        key += '|' + verifiedCode(row);
        const variant = paths.get(key);
        paths.set(key, variant ? mergeObservation(row, variant) : row);
      } else paths.set(key, old ? mergeObservation(row, old) : row);
    }
    const out = [];
    for (const row of paths.values()) {
      const id = identity(row);
      if (!id) {
        out.push(row);
        continue;
      }
      const key = [row.store, row.city, id].join('|');
      const old = ids.get(key);
      ids.set(key, old ? mergeObservation(row, old) : row);
    }
    return [...out, ...ids.values()];
  }

  function identity(r) {
    if (identityCache.has(r)) return identityCache.get(r);
    const value = computeIdentity(r);
    identityCache.set(r, value);
    return value;
  }
  function computeIdentity(r) {
    const b = String(r.barcode || ''),
      p = packageInfo(r);
    if (!r.barcodeVerified || !/^(?:\d{8}|\d{12,14})$/.test(b) || !p.unitMl || !p.count) return '';
    let sum = 0;
    for (let i = b.length - 2, n = 0; i >= 0; i--, n++) sum += Number(b[i]) * (n % 2 === 0 ? 3 : 1);
    return !/^0+$/.test(b) && (10 - (sum % 10)) % 10 === Number(b.at(-1))
      ? b.padStart(14, '0') + '|' + p.unitMl + '|' + p.count
      : '';
  }
  function groupOffers(rows) {
    const map = new Map(),
      out = [];
    for (const r of rows) {
      const id = identity(r);
      if (!id) {
        out.push(r);
        continue;
      }
      const key = r.category + '|' + id;
      const old = map.get(key);
      if (!old || newer(r, old)) map.set(key, r);
    }
    return [...out, ...map.values()];
  }
  function matchesByIdentity(rows) {
    const groups = new Map();
    for (const r of rows) {
      const id = identity(r);
      if (!id) continue;
      const key = r.category + '|' + id;
      if (!groups.has(key)) groups.set(key, new Map());
      const group = groups.get(key),
        storeKey = [
          r.store,
          String(r.city || '')
            .trim()
            .toLowerCase(),
        ].join('|');
      const old = group.get(storeKey);
      group.set(storeKey, old ? mergeObservation(r, old) : r);
    }
    const map = new Map();
    for (const [key, group] of groups) map.set(key, [...group.values()]);
    return map;
  }
  function comparisonOffers(r, matches) {
    const key = identity(r);
    if (!key) return [];
    const group = matches.get(r.category + '|' + key) || [];
    const peers = group.filter(
      (x) =>
        x.store !== r.store ||
        String(x.city || '')
          .trim()
          .toLowerCase() !==
          String(r.city || '')
            .trim()
            .toLowerCase()
    );
    return peers.length
      ? [r, ...peers].sort(
          (a, b) => a.price - b.price || String(a.store).localeCompare(String(b.store))
        )
      : [];
  }

  // Display-only matching. Keep GTIN-based photo attribution and source deduplication separate.
  const comparisonTypeWords = {
    vodka: ['viin', 'vodka'],
    beer: ['õlu', 'beer'],
    wine: ['vein', 'wine'],
    cider: ['siider', 'cider'],
    whisky: ['viski', 'whisky', 'whiskey'],
    rum: ['rumm', 'rum'],
    gin: ['džinn', 'gin'],
    tequila: ['tekiila', 'tequila'],
    brandy: ['brändi', 'brandy', 'konjak', 'cognac'],
    liqueur: ['liköör', 'liqueur'],
    sparkling: ['vahuvein'],
    rtd: ['kokteil', 'cocktail'],
    free: [],
    other: [],
  };
  // Selver includes the producer and omits the strength in these titles. The two
  // Coop Haapsalu product pages identify the glass and PET variants by these GTINs.
  const lauaComparisonNames = new Map([
    ['04740050002123', 'viin laua 40%'],
    ['04740050003663', 'viin laua 40% pet'],
  ]);
  function comparisonName(r) {
    const p = packageInfo(r),
      types = comparisonTypeWords[r.category];
    if (!types || !p.count || !p.unitMl) return '';
    let name = normalizedName(r);
    if (
      r.category === 'vodka' &&
      p.unitMl === 500 &&
      /^laua viin, liviko, 50 cl(?: plast)?$/.test(name)
    ) {
      name = lauaComparisonNames.get(verifiedCode(r)) || name;
    }
    // Retailers also label products as "style, BRAND, volume". Move only an
    // explicitly delimited uppercase brand, retaining the order within each field.
    const branded = /^([^,]+),\s*([\p{Lu}][\p{Lu}\d .&'-]*),\s*(\d.*)$/u.exec(r.name);
    if (branded && name === normalizedName(r))
      name = (branded[2] + ' ' + branded[1] + ' ' + branded[3]).toLowerCase();
    const strengths = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map((m) =>
      Number(m[1].replace(',', '.'))
    );
    if (new Set(strengths).size > 1 || strengths.some((n) => n < 0 || n > 100)) return '';
    // Some feeds put the container only in the quantity field ("50 cl pet").
    const containerWords =
      String(r.quantity || '')
        .toLowerCase()
        .match(/\b(?:pet|plast|plastpudel|purk|can|klaas|klaaspudel|pudel|bottle)\b/g) || [];
    name = (name + ' ' + containerWords.join(' '))
      .replace(/[’‘]/g, "'")
      .replace(/\b(?:plast|plastpudel|plastic bottle)\b/g, 'pet')
      .replace(/\b(?:klaaspudel|glass bottle)\b/g, 'klaas')
      .replace(/\bcan\b/g, 'purk')
      .replace(/\bbottle\b/g, 'pudel')
      .replace(/\b\d+\s*[x×*]\s*(?=\d+(?:[.,]\d+)?\s*(?:ml|cl|l)\b)/g, ' ')
      .replace(/(\d+(?:[.,]\d+)?\s*(?:ml|cl|l))\s*[x×*]\s*\d+\b/g, '$1')
      .replace(/\b\d+\s*[-–]?\s*(?:pack|pakk|pcs|tk)\b/g, ' ')
      .replace(/\d+(?:[.,]\d+)?\s*%/g, ' ')
      .replace(/\d+(?:[.,]\d+)?\s*(?:ml|cl|l)(?!\p{L})/gu, ' ')
      .replace(/[\s,]+/g, ' ')
      .trim();
    // Retailers place category words before or after the brand.
    const containers = new Set();
    const tokens = name.split(' ').filter((token) => {
      if (['pet', 'purk', 'klaas', 'pudel'].includes(token)) {
        containers.add(token);
        return false;
      }
      return !types.includes(token);
    });
    if (
      !tokens.length ||
      !tokens.some(
        (t) =>
          /^\p{L}{3,}$/u.test(t) &&
          ![
            'bottle',
            'pudel',
            'purk',
            'can',
            'pet',
            'klaas',
            'plast',
            'lager',
            'pilsner',
            'light',
            'hele',
            'alcoholic',
            'alcohol-free',
            'alkoholivaba',
            'alkohol',
            'alcohol',
            'dry',
            'sweet',
            'white',
            'red',
            'valge',
            'punane',
            'classic',
            'original',
            'premium',
          ].includes(t)
      )
    )
      return '';
    // Keep meaningful punctuation, style, flavour and container terms. Do not use fuzzy search.
    return {
      base: JSON.stringify([
        r.category,
        p.unitMl,
        p.count,
        tokens.join(' '),
        [...containers].sort(),
      ]),
      strength: strengths[0] ?? null,
    };
  }
  function exactProductNameKey(r) {
    const name = comparisonName(r);
    return name ? JSON.stringify([name.base, name.strength]) : '';
  }
  function buildProductGroups(rows) {
    const buckets = new Map(),
      byRow = new WeakMap(),
      groups = new Map();
    const codeKey = (r) => (identity(r) ? 'gtin|' + r.category + '|' + identity(r) : '');
    for (const r of rows) {
      const name = comparisonName(r);
      if (name) {
        if (!buckets.has(name.base)) buckets.set(name.base, new Map());
        const strengths = buckets.get(name.base);
        if (!strengths.has(name.strength)) strengths.set(name.strength, []);
        strengths.get(name.strength).push(r);
      }
    }
    for (const [base, strengths] of buckets) {
      // Resolve an omitted ABV only when the exact variant has one known strength
      // and the combined evidence points to a single verified package identity.
      if (strengths.has(null) && strengths.size === 2) {
        const known = [...strengths.keys()].find((strength) => strength !== null);
        const combined = strengths.get(known).concat(strengths.get(null));
        if (new Set(combined.map(codeKey).filter(Boolean)).size === 1) {
          strengths.set(known, combined);
          strengths.delete(null);
        }
      }
      for (const [strength, bucket] of strengths) {
        const codes = new Set(bucket.map(codeKey).filter(Boolean));
        if (codes.size > 1) continue;
        const resolved = [...codes][0] || 'name|' + JSON.stringify([base, strength]);
        for (const r of bucket) byRow.set(r, resolved);
      }
    }
    let n = 0;
    for (const r of rows) {
      const key = byRow.get(r) || codeKey(r) || 'single|' + ++n;
      byRow.set(r, key);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }
    // Keep one latest/preferred price per retailer and location; do not choose a cheaper old snapshot.
    for (const [key, group] of groups) {
      const stores = new Map();
      for (const r of group) {
        const city = String(r.city || '')
          .trim()
          .toLowerCase();
        const location = !city || /city unspecified/i.test(city) ? '' : city;
        const sk = JSON.stringify([r.store, location]);
        const old = stores.get(sk);
        if (!old || newer(r, old)) stores.set(sk, r);
      }
      groups.set(
        key,
        [...stores.values()].sort(
          (a, b) => a.price - b.price || String(a.store).localeCompare(String(b.store))
        )
      );
    }
    return { byRow, groups };
  }
  function productGroupKey(record, productGroups) {
    return productGroups?.byRow.get(record) || '';
  }
  function productGroupOffers(record, productGroups) {
    const list = productGroups?.groups.get(productGroupKey(record, productGroups)) || [];
    return list.length > 1 ? list : [];
  }
  function groupedDisplayRows(rows, productGroups, store = '') {
    const seen = new Set(),
      displayRows = [];
    for (const record of rows) {
      const key = productGroupKey(record, productGroups);
      if (!key) {
        displayRows.push(record);
        continue;
      }
      if (seen.has(key)) continue;
      seen.add(key);
      const offers = productGroups.groups.get(key) || [record];
      displayRows.push(offers.find((offer) => !store || offer.store === store) || record);
    }
    return displayRows;
  }
  function comparisonDescription(r, offers) {
    const id = identity(r);
    return id && offers.every((x) => identity(x) === id)
      ? 'Same barcode and package size. Dates and deposits may differ.'
      : 'Matched by product name and package size. Check variants, dates and deposits.';
  }

  // Dates and photo provenance are independent of presentation.
  function ageDays(r, now = new Date()) {
    if (
      (r.store === 'Selver' && !(r.sourceAge === 'automatically checked' && r.checkedAt)) ||
      (r.kind === 'checked' &&
        !['automatically checked', 'manually checked online'].includes(r.sourceAge))
    )
      return null;
    const date = Date.parse(r.checkedAt || r.date || '');
    if (!Number.isFinite(date) || date > now.getTime()) return null;
    return (now.getTime() - date) / 86400000;
  }

  function freshnessMatches(r, filter, now = new Date()) {
    const d = ageDays(r, now);
    return (
      !filter ||
      (filter === 'recent' && d !== null && d <= 7) ||
      (filter === 'older' && (d === null || d > 7))
    );
  }

  function photoChoices(r, peers, offPhotos = {}) {
    const result = [];
    const add = (url, store) => {
      if (url && !result.some((x) => x.url === url)) result.push({ url, store });
    };
    add(sourceHost(r.photoUrl, photoHosts), r.store);
    const key = identity(r);
    if (key) {
      for (const peer of peers) {
        if (peer.country === 'EE' && peer.currency === 'EUR' && identity(peer) === key) {
          add(sourceHost(peer.photoUrl, photoHosts), peer.store);
          if (peer.kind === 'open') add(image(peer.image), 'Open Food Facts');
        }
      }
      add(image(offPhotos[key.split('|')[0]]), 'Open Food Facts');
    }
    return result;
  }
  function retailerPhoto(r, peers, offPhotos = {}) {
    return photoChoices(r, peers, offPhotos)[0] || { url: '', store: '' };
  }

  function distinctAlcoholCount(rows) {
    const alcoholic = rows.filter((r) => r.category !== 'free');
    const groups = buildProductGroups(alcoholic);
    const products = new Set(
      alcoholic.map((r) => {
        const key = productGroupKey(r, groups);
        if (!key.startsWith('single|')) return key;
        const pack = packageInfo(r);
        return JSON.stringify([r.category, normalizedName(r), pack.unitMl, pack.count]);
      })
    );
    return products.size;
  }

  /** Combine and classify observation sources without changing the original inputs. */
  function buildVisibleRows(rimiRows, otherRows, bundled, open) {
    const starterRows = otherRows.some((row) => row.store === 'Selver')
      ? bundled.filter((row) => row.store !== 'Selver')
      : bundled;
    const observations = [
      ...dedupeRetailerRows([...rimiRows, ...otherRows, ...starterRows]).map((r) => ({
        ...r,
        kind: 'checked',
      })),
      ...open.map((r) => ({ ...r, kind: 'open' })),
    ]
      .map((r) => ({ ...r, category: correctedDrinkCategory(r.name, r.category) }))
      .filter(
        (r) =>
          r &&
          r.name &&
          r.store &&
          !/\bprisma\b/i.test(r.store) &&
          cats[r.category] &&
          Number.isFinite(r.price) &&
          r.price > 0
      );
    const hiddenStores = new Set();
    for (const store of ['Lidl', 'Grossi']) {
      const alcoholic = observations.filter((r) => r.store === store);
      if (distinctAlcoholCount(alcoholic) < 100) hiddenStores.add(store);
    }
    return observations.filter((r) => !hiddenStores.has(r.store));
  }

  return {
    cats,
    validLink,
    image,
    today,
    cleanChecked,
    normalizedName,
    newer,
    verifiedCode,
    samePackage,
    mergeObservation,
    dedupeRetailerRows,
    identity,
    groupOffers,
    matchesByIdentity,
    comparisonOffers,
    exactProductNameKey,
    buildProductGroups,
    productGroupKey,
    productGroupOffers,
    groupedDisplayRows,
    comparisonDescription,
    ageDays,
    freshnessMatches,
    photoChoices,
    retailerPhoto,
    packageInfo,
    packageMatches,
    distinctAlcoholCount,
    buildVisibleRows,
  };
});
