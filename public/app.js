'use strict';
const $ = (id) => document.getElementById(id);
const {
  cats,
  validLink,
  image,
  today,
  cleanChecked,
  dedupeRetailerRows,
  identity,
  groupOffers,
  matchesByIdentity,
  comparisonOffers,
  buildProductGroups,
  productGroupKey,
  productGroupOffers,
  groupedDisplayRows,
  comparisonDescription,
  ageDays,
  freshnessMatches,
  packageInfo,
  packageMatches,
  buildVisibleRows,
} = AlkoCatalog;
const tr = (key, params = {}) =>
  typeof AlkoUI === 'undefined'
    ? key.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ''))
    : AlkoUI.t(key, params);
const e = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const moneyFormats = new Map(),
  collators = new Map();
const currentLang = () => (typeof AlkoUI === 'undefined' ? 'et' : AlkoUI.language);
function money(n) {
  const l = currentLang();
  if (!moneyFormats.has(l))
    moneyFormats.set(
      l,
      new Intl.NumberFormat({ en: 'en-IE', et: 'et-EE', ru: 'ru-RU' }[l] || 'en-IE', {
        style: 'currency',
        currency: 'EUR',
      })
    );
  return moneyFormats.get(l).format(n);
}
// Keep individual source failures from silently appearing as an empty catalog.
const loadingErrors = new Map();
function reportLoad(source, error) {
  if (error) {
    loadingErrors.set(source, String(error.message || error));
    console.warn('[AlkoRadar] ' + source, error);
  } else loadingErrors.delete(source);
  const status = $('status');
  if (!status) return;
  status.hidden = loadingErrors.size === 0;
  status.setAttribute('aria-hidden', String(status.hidden));
  if (loadingErrors.size)
    status.textContent =
      tr('Some price data could not load. Refresh the page to retry.') +
      ' ' +
      [...loadingErrors.keys()].join(', ');
}
if (typeof window !== 'undefined')
  window.addEventListener('error', (ev) => {
    if (ev.error) reportLoad('Website', ev.error);
  });
const expectedStores = ['Rimi', 'Barbora (Maxima)', 'Selver', 'Coop', 'SuperAlko', 'CityAlko'];
const catalogLinks = {
  Lidl: 'https://www.lidl.ee/c/kliendilehed/s10019751',
  Grossi: 'https://grossitoidukaubad.ee/sooduspakkumised/kliendileht/',
  Selver: 'https://www.selver.ee/',
};
let open = [],
  bundled = [],
  rimiRows = [],
  otherRows = [],
  offPhotos = {},
  category = '',
  state = {},
  page = 1;
const pageSize = 48;
const rowSignatures = new Map();
let refreshNeeded = false,
  refreshing = false,
  photoChanged = false;
function updateRows(key, rows, clean) {
  const sig = JSON.stringify(rows);
  if (rowSignatures.get(key) === sig) return null;
  rowSignatures.set(key, sig);
  refreshNeeded = true;
  return clean
    ? rows.flatMap((r) => {
        try {
          return [cleanChecked(r)];
        } catch {
          return [];
        }
      })
    : rows;
}
let visibleInputs = [],
  visibleCache = [],
  catalogMatches = new Map(),
  catalogGroups = null,
  categoryCounts = new Map();
async function loadCatalog() {
  try {
    const res = await fetch('/catalog.json');
    if (!res.ok) throw Error('Catalog returned ' + res.status);
    const rows = await res.json();
    if (!Array.isArray(rows)) throw Error('Invalid catalog');
    const valid = updateRows('catalog', rows, true) ?? bundled;
    if (rows.length && !valid.length) throw Error('No valid catalog records');
    bundled = valid;
    $('catalogStatus').textContent =
      bundled.length +
      ' built-in retailer observations loaded automatically · ' +
      bundled.filter((r) => r.photoUrl).length +
      ' photo references · dated snapshots, not live prices.';
    reportLoad('Starter catalog', null);
  } catch (err) {
    $('catalogStatus').textContent = 'Built-in catalog could not load: ' + err.message;
    reportLoad('Starter catalog', err);
  }
}
// Cache derived rows and display groups until an observation source changes.
function visible() {
  const inputs = [rimiRows, otherRows, bundled, open];
  if (inputs.every((r, i) => r === visibleInputs[i])) return visibleCache;
  visibleInputs = inputs;
  visibleCache = buildVisibleRows(rimiRows, otherRows, bundled, open);
  catalogMatches = matchesByIdentity(visibleCache);
  catalogGroups = buildProductGroups(visibleCache);
  categoryCounts = new Map();
  for (const group of catalogGroups.groups.values()) {
    const c = group[0].category;
    categoryCounts.set('', (categoryCounts.get('') || 0) + 1);
    categoryCounts.set(c, (categoryCounts.get(c) || 0) + 1);
  }
  return visibleCache;
}

// Price freshness and image provenance.
function freshnessLabel(r, now = new Date()) {
  if (r.offerThrough)
    return tr('Flyer: {from} – {through}', { from: r.offerFrom, through: r.offerThrough });
  if (r.sourceAge === 'Hind24 archive') return tr('Hind24 survey: {date}', { date: r.date });
  const days = ageDays(r, now);
  return days === null
    ? tr('Historical snapshot · original observation age unverified')
    : days < 1
      ? tr('Checked or observed within 24 hours')
      : days <= 7
        ? tr('Checked or observed {n}d ago', { n: Math.floor(days) })
        : tr('Older observation · {n}d ago', { n: Math.floor(days) });
}
function photoChoices(record, peers) {
  return AlkoCatalog.photoChoices(record, peers, offPhotos);
}
function retailerPhoto(record, peers) {
  return AlkoCatalog.retailerPhoto(record, peers, offPhotos);
}
function sortRows(rows, sort) {
  const l = currentLang();
  if (!collators.has(l))
    collators.set(l, new Intl.Collator(l, { numeric: true, sensitivity: 'base' }));
  const byName = (a, b) => collators.get(l).compare(a.name, b.name);
  if (sort === 'unit-price') {
    const unitPrice = (r) => r.price / (packageInfo(r).totalMl || 0);
    return rows.sort((a, b) => unitPrice(a) - unitPrice(b) || byName(a, b));
  }
  return rows.sort((a, b) =>
    sort === 'price' ? a.price - b.price : sort === 'price-desc' ? b.price - a.price : byName(a, b)
  );
}
function sizeLabel(ml) {
  return ml >= 1000
    ? tr('{l} L ({n} ml)', { l: Number((ml / 1000).toFixed(3)), n: ml })
    : tr('{n} ml', { n: ml });
}
function packageLabel(info) {
  return info.count > 1
    ? tr('{n} × {size}', {
        n: info.count,
        size: info.unitMl ? sizeLabel(info.unitMl) : tr('Size unknown'),
      })
    : info.isPack
      ? tr('Multipack / case · count unknown') +
        (info.unitMl ? ' · ' + sizeLabel(info.unitMl) + ' ' + tr('each') : '')
      : info.unitMl
        ? sizeLabel(info.unitMl)
        : tr('Size unknown');
}
function packageOptions(all) {
  const infos = all.filter((r) => !category || r.category === category).map(packageInfo);
  const sizes = [...new Set(infos.map((x) => x.unitMl).filter(Boolean))].sort((a, b) => a - b);
  const counts = [...new Set(infos.map((x) => x.count).filter((n) => n > 1))].sort((a, b) => a - b);
  const sizeOptions = [['', 'All sizes'], ...sizes.map((n) => [String(n), sizeLabel(n)])];
  const packOptions = [['', 'All packs']];
  if (infos.some((x) => x.unitMl === null)) sizeOptions.push(['unknown', 'Unknown size']);
  if (infos.some((x) => x.count === 1)) packOptions.push(['single', 'Single bottle / can']);
  if (infos.some((x) => x.isPack)) packOptions.push(['multi', 'All multipacks / cases']);
  packOptions.push(...counts.map((n) => [String(n), tr('{n} pack', { n })]));
  if (infos.some((x) => x.count === null)) packOptions.push(['unknown', 'Unknown pack count']);
  for (const [id, options] of [
    ['size', sizeOptions],
    ['pack', packOptions],
  ]) {
    const el = $(id),
      prev = el.value;
    el.innerHTML = options.map(([v, n]) => opt(v, tr(n))).join('');
    el.value = options.some(([v]) => v === prev) ? prev : '';
  }
}
// Catalog controls and product-card presentation.
const opt = (v, n) => `<option value="${e(v)}">${e(n)}</option>`;
function filters() {
  const all = visible();
  const stores = [...new Set([...expectedStores, ...all.map((r) => r.store)])].sort();
  const select = $('store');
  const previous = select.value;
  const options = [opt('', tr('All stores'))];
  const coverage = [];
  for (const store of stores) {
    const rows = all.filter((r) => r.store === store);
    const count = AlkoCatalog.distinctAlcoholCount(rows);
    const label = tr('{store} · {n} alcoholic products', { store, n: count });
    options.push(opt(store, label));
    const dates = rows.map(observationDate).filter(Boolean).sort();
    const latest = dates.length
      ? tr('Latest dated price: {date}', { date: dates.at(-1) })
      : tr('Observation date unknown');
    coverage.push(
      `<li>${e(label)} · ${e(latest)}${store === 'Coop' ? ' · ' + e(tr('Coop import: Haapsalu')) : ''}</li>`
    );
  }
  select.innerHTML = options.join('');
  select.value = stores.includes(previous) ? previous : '';
  $('retailerCoverage').innerHTML = coverage.join('');
  $('activeCategory').textContent = category ? ' · ' + tr(cats[category]) : '';
  packageOptions(all);
  $('count').textContent = tr('{n} price records', { n: all.length });
  $('categories').innerHTML = [['', 'All drinks'], ...Object.entries(cats)]
    .map(
      ([k, v]) =>
        `<button class="cat" data-category="${e(k)}" aria-pressed="${k === category}"><strong>${e(tr(v))}</strong><small>${e(tr('{n} listings', { n: categoryCounts.get(k) || 0 }))}</small></button>`
    )
    .join('');
  draw();
}

function observationDate(r) {
  if (r.sourceAge === 'Hind24 archive') return r.date;
  if (ageDays(r) === null) return '';
  return (r.checkedAt || r.date || '').slice(0, 10);
}
function priceDateLabel(r) {
  if (r.offerThrough) return freshnessLabel(r);
  const date = observationDate(r);
  return date ? tr('Observed {date}', { date }) : tr('Observation date unknown');
}
function offerPreview(offers) {
  const stores = new Set();
  const lowest = offers
    .filter((offer) => {
      if (stores.has(offer.store)) return false;
      stores.add(offer.store);
      return true;
    })
    .slice(0, 2);
  if (lowest.length < 2) return '';
  return `<ul class="offer-preview" aria-label="${e(tr('Lowest recorded offers'))}">${lowest
    .map(
      (offer) =>
        `<li><strong>${e(offer.store)} · ${money(offer.price)}</strong><small>${e(priceDateLabel(offer))}</small></li>`
    )
    .join('')}</ul>`;
}

/** Render a single retailer observation without changing the displayed price. */
function renderOfferRow(x, r, pack) {
  return `<div class="offer-row"><span class="offer-name">${e(x.store)}${x.city && !/city unspecified/i.test(x.city) ? ' · ' + e(x.city) : ''}${x === r ? ' · ' + e(tr('Shown offer')) : ''}</span><strong>${money(x.price)}</strong><small>${pack.totalMl ? e(tr('{price} / l (calculated)', { price: money(x.price / (pack.totalMl / 1000)) })) + ' · ' : ''}${e(freshnessLabel(x))} · ${e(tr('Observed {date}', { date: x.date }))} · ${e(x.deposit != null ? tr('Deposit {price}', { price: money(x.deposit) }) : tr('Deposit unknown'))} ${validLink(x.link) ? `<a href="${e(validLink(x.link))}" target="_blank" rel="noopener noreferrer">${e(tr('Source'))}</a>` : ''}</small></div>`;
}

/** Render the expandable, ascending-price comparison. */
function renderComparison(r, offers, pack) {
  return offers.length
    ? `<details class="comparison"><summary>${e(tr('Compare {n} recorded offers', { n: offers.length }))}</summary><p class="offer-intro">${e(tr(comparisonDescription(r, offers)))}</p>${offers.map((x) => renderOfferRow(x, r, pack)).join('')}</details>`
    : `<details class="comparison"><summary>${e(tr('1 recorded offer'))}</summary>${renderOfferRow(r, r, pack)}</details>`;
}

/** Render a card. Escaping and source attribution stay identical to the existing UI. */
function renderProductCard(r, matches) {
  const pack = packageInfo(r);
  const related = (matches.get(r.category + '|' + identity(r)) || []).filter((x) => x !== r);
  const offers = productGroupOffers(r, catalogGroups);
  const age = ageDays(r);
  const stale = age === null || age > 7;
  const choices =
    r.kind === 'checked'
      ? photoChoices(r, related)
      : [{ url: image(r.image), store: 'Open Food Facts' }].filter((x) => x.url);
  const photo = choices[0] || { url: '', store: '' };
  const img = photo.url,
    link =
      r.kind === 'open' && /^\d{8,14}$/.test(r.barcode || '')
        ? 'https://world.openfoodfacts.org/product/' + r.barcode
        : validLink(r.link);
  return [
    `<article class="product" data-record="${e(productGroupKey(r, catalogGroups) || [r.store, r.id, r.name].join('|'))}"><div class="productart">${img ? `<img loading="lazy" src="${e(img)}" alt="${e(r.name)}" referrerpolicy="no-referrer" data-photos="${e(JSON.stringify(choices))}" data-photo-index="0" data-photo-store="${e(r.store)}">` : ''}<span class="fallback" ${img ? 'hidden' : ''}>${e(tr('No photo available'))}</span></div>`,
    `<div class="productbody">${stale ? `<span class="tag stale">${e(r.offerThrough || r.sourceAge === 'Hind24 archive' ? freshnessLabel(r) : tr(age === null ? 'Historical price' : 'Older price'))}</span>` : ''}<h3>${e(r.name)}</h3><div class="meta">${e(packageLabel(pack))} · ${e(tr(cats[r.category]))}</div><div class="price">${money(r.price)}</div><div class="meta">${e(r.store)}${r.city && !/city unspecified/i.test(r.city) ? ' · ' + e(r.city) : ''} · ${e(priceDateLabel(r))}</div>${pack.totalMl ? `<p class="muted">${e(tr('{price} / l (calculated)', { price: money(r.price / (pack.totalMl / 1000)) }))}</p>` : ''}${offerPreview(offers)}${renderComparison(r, offers, pack)}`,
    `<div class="productfooter"><details class="comparison price-details"><summary>${e(tr('Price details'))}</summary>${r.city && /city unspecified/i.test(r.city) ? `<p class="muted">${e(r.city)}</p>` : ''}<p class="muted">${e(freshnessLabel(r))}</p><p class="muted">${e(tr(r.kind === 'checked' ? 'Reviewed {date}' : 'Observed {date}', { date: r.date }))}</p>${r.kind === 'checked' ? `<p class="muted">${e(r.deposit != null ? tr('Deposit {price}', { price: money(r.deposit) }) : tr('Deposit unknown'))} · ${e(tr('Current price and stock not verified'))}</p>` : ''}${r.photoNote ? `<p class="muted">${e(r.photoNote)}</p>` : ''}${r.kind === 'checked' && photo.url ? `<a class="photo-credit" ${photo.store === r.store ? 'hidden' : ''} href="${e(photo.url)}" target="_blank" rel="noopener noreferrer">${e(tr(photo.store === 'Open Food Facts' ? 'Photo: Open Food Facts · CC BY-SA' : photo.store === r.store ? 'Original product photo' : 'Matching barcode photo · {store}', { store: photo.store }))}</a>` : ''}</details>`,
    `<div class="buttonrow">${link ? `<a class="secondary small" href="${e(link)}" target="_blank" rel="noopener noreferrer">${e(tr(r.kind === 'open' ? 'Product / photo source' : 'Price source'))}</a>` : ''}</div></div></div></article>`,
  ].join('');
}

function renderEmptyResults(catalogueLink) {
  return `<div class="empty">${e(tr('No matching price records. No invented prices are displayed.'))}${catalogueLink ? `<p><a class="secondary small" href="${e(catalogueLink)}" target="_blank" rel="noopener noreferrer">${e(tr('Official retailer catalogue'))}</a></p>` : ''}</div>`;
}

function expandedDetailsKey(details) {
  return (
    details.closest('article')?.dataset.record +
    '|' +
    (details.classList.contains('price-details') ? 'price' : 'compare')
  );
}

/** Restore open details and try alternate verified photos on load failure. */
function bindProductCards(out, expanded) {
  out.querySelectorAll('details').forEach((details) => {
    details.open = expanded.has(expandedDetailsKey(details));
  });

  out.querySelectorAll('img').forEach((im) => {
    const failed = () => {
      const options = JSON.parse(im.dataset.photos || '[]');
      const next = Number(im.dataset.photoIndex || 0) + 1;
      const credit = im.closest('.product').querySelector('.photo-credit');
      if (options[next]) {
        im.dataset.photoIndex = String(next);
        im.src = options[next].url;
        if (credit) {
          credit.hidden = options[next].store === im.dataset.photoStore;
          credit.href = options[next].url;
          credit.textContent = tr(
            options[next].store === 'Open Food Facts'
              ? 'Photo: Open Food Facts · CC BY-SA'
              : 'Matching barcode photo · {store}',
            { store: options[next].store }
          );
        }
      } else {
        im.hidden = true;
        im.nextElementSibling.hidden = false;
        if (credit) credit.hidden = true;
      }
    };
    im.addEventListener('error', failed);
    if (im.complete && !im.naturalWidth) failed();
  });
}

function draw() {
  const query = $('q').value.trim();
  const all = visible();
  const selectedStore = $('store').value;
  for (const store of ['Lidl', 'Grossi']) {
    const panel = $('flyer' + store);
    if (panel) {
      panel.hidden = selectedStore !== store;
      if (panel.hidden) panel.open = false;
    }
  }
  const rows = all.filter(
    (record) =>
      (!category || record.category === category) &&
      (!selectedStore || record.store === selectedStore) &&
      packageMatches(packageInfo(record), $('size').value, $('pack').value) &&
      (!query ||
        AlkoUI.searchMatches(
          query,
          record,
          tr(cats[record.category]) + ' ' + cats[record.category]
        ))
  );

  const grouped = groupedDisplayRows(rows, catalogGroups, selectedStore);
  sortRows(grouped, $('sort').value);

  const total = grouped.length;
  const last = Math.max(1, Math.ceil(total / pageSize));
  page = Math.min(page, last);
  const start = (page - 1) * pageSize;

  $('resultCount').textContent = tr('{n} product listings · {m} price records', {
    n: total,
    m: rows.length,
  });
  $('pageLabel').textContent = tr('Page {p} of {n}', { p: page, n: last });
  $('prevPage').disabled = page === 1;
  $('nextPage').disabled = page === last;

  const out = $('results');
  const catalogueLink =
    !all.some((r) => r.store === selectedStore) && Object.hasOwn(catalogLinks, selectedStore)
      ? catalogLinks[selectedStore]
      : '';
  const expanded = new Set([...out.querySelectorAll('details[open]')].map(expandedDetailsKey));

  out.innerHTML = grouped.length
    ? grouped
        .slice(start, start + pageSize)
        .map((r) => renderProductCard(r, catalogMatches))
        .join('')
    : renderEmptyResults(catalogueLink);
  bindProductCards(out, expanded);
}

// Browser data loading.
async function load() {
  try {
    const r = await fetch('/api/open-prices');
    if (!r.ok) throw Error('Local server returned ' + r.status);
    state = await r.json();
    open = updateRows('open', state.rows || [], false) ?? open;
    $('status').textContent = state.running
      ? 'Sync in progress…'
      : state.error
        ? 'Sync failed: ' + state.error
        : state.updated
          ? 'Last successful sync: ' +
            new Date(state.updated).toLocaleString() +
            (state.partial ? ' · Partial dataset' : '') +
            (Number.isInteger(state.eligibleLocations)
              ? ' · ' +
                state.eligibleLocations +
                ' Estonian locations; ' +
                state.scanned +
                ' local product observations scanned; ' +
                state.withPhotos +
                ' records with photos'
              : '') +
            (!state.rows?.length
              ? ' · No eligible Open Prices alcohol records in the last 90 days. Retailer snapshots are separate.'
              : '')
          : 'No successful sync yet.';
    reportLoad('Open Prices', null);
  } catch (err) {
    reportLoad('Open Prices', err);
  }
}
async function loadRimi() {
  try {
    const response = await fetch('/api/rimi-prices');
    if (!response.ok) throw Error('HTTP ' + response.status);
    const data = await response.json();
    rimiRows = updateRows('rimi', data.rows || [], true) ?? rimiRows;
    $('rimiStatus').textContent =
      rimiRows.length +
      ' automatically collected Rimi records · ' +
      (data.running
        ? 'Import running: ' + data.saved + ' saved / ' + data.checked + ' checked'
        : data.error
          ? 'Last attempt: ' + data.error
          : data.updated
            ? 'Last completed: ' + new Date(data.updated).toLocaleString()
            : data.enabled
              ? 'Waiting for first import'
              : 'Automatic import not enabled');
    reportLoad('Rimi', null);
  } catch (err) {
    $('rimiStatus').textContent = 'Rimi status unavailable: ' + err.message;
    reportLoad('Rimi', err);
  }
}
async function loadOther() {
  try {
    const response = await fetch('/api/other-prices');
    if (!response.ok) throw Error('HTTP ' + response.status);
    const data = await response.json();
    otherRows = updateRows('other', data.rows || [], true) ?? otherRows;
    $('otherStatus').textContent = (data.stores || [])
      .map(
        (s) =>
          s.store +
          (s.city ? ' (' + s.city + ')' : '') +
          ': ' +
          s.count +
          ' records · ' +
          (s.running
            ? 'checking (' + s.saved + ' saved / ' + s.checked + ' checked)'
            : s.error
              ? 'Last attempt: ' + s.error
              : !s.enabled
                ? 'Not enabled'
                : s.updated
                  ? 'Last batch ' + new Date(s.updated).toLocaleString()
                  : 'Waiting for import')
      )
      .join('\n');
    reportLoad('Other retailers', null);
  } catch (err) {
    $('otherStatus').textContent = 'Other retailer status unavailable: ' + err.message;
    reportLoad('Other retailers', err);
  }
}
async function loadPhotos() {
  try {
    const res = await fetch('/api/photo-catalog');
    if (res.ok) {
      const next = await res.json(),
        sig = JSON.stringify(next);
      if (rowSignatures.get('photos') !== sig) {
        rowSignatures.set('photos', sig);
        offPhotos = next;
        photoChanged = true;
      }
    }
  } catch {}
}
async function refreshAll(initial = false) {
  if (refreshing) return;
  refreshing = true;
  try {
    await Promise.allSettled([
      load(),
      loadRimi(),
      loadOther(),
      loadPhotos(),
      ...(initial ? [loadCatalog()] : []),
    ]);
    if (refreshNeeded || initial) {
      refreshNeeded = false;
      photoChanged = false;
      filters();
    } else if (photoChanged) {
      photoChanged = false;
      draw();
    }
  } finally {
    refreshing = false;
  }
}

/** Register browser events once; the controller can also be loaded without a DOM in tests. */
function initialize() {
  const mobile = window.matchMedia('(max-width: 720px)');
  const syncCategories = () => {
    $('categoryPanel').open = !mobile.matches;
  };
  syncCategories();
  mobile.addEventListener('change', syncCategories);
  $('categories').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-category]');
    if (b) {
      if (category !== b.dataset.category) {
        $('size').value = '';
        $('pack').value = '';
      }
      category = b.dataset.category;
      page = 1;
      filters();
    }
  });
  let searchTimer;
  for (const k of ['q', 'store', 'size', 'pack', 'sort'])
    $(k).addEventListener(k === 'q' ? 'input' : 'change', () => {
      page = 1;
      clearTimeout(searchTimer);
      if (k === 'q') searchTimer = setTimeout(draw, 120);
      else draw();
    });
  for (const store of ['Lidl', 'Grossi']) {
    const panel = $('flyer' + store);
    panel.addEventListener('toggle', () => {
      const template = panel.querySelector('template');
      if (panel.open && template) template.replaceWith(template.content.cloneNode(true));
    });
  }
  $('prevPage').onclick = () => {
    if (page > 1) {
      page--;
      draw();
      $('resultCount').scrollIntoView({ block: 'start' });
    }
  };
  $('nextPage').onclick = () => {
    page++;
    draw();
    $('resultCount').scrollIntoView({ block: 'start' });
  };
  try {
    document.body.classList.toggle('light', localStorage.getItem('ar-private-light') === '1');
  } catch {}
  $('theme').onclick = () => {
    const on = document.body.classList.toggle('light');
    try {
      localStorage.setItem('ar-private-light', on ? '1' : '0');
    } catch {}
  };

  document.addEventListener('ar-language-change', () => {
    filters();
    if (loadingErrors.size)
      $('status').textContent =
        tr('Some price data could not load. Refresh the page to retry.') +
        ' ' +
        [...loadingErrors.keys()].join(', ');
  });
  try {
    if (typeof AlkoUI === 'undefined') throw Error('ui.js did not load');
    $('count').removeAttribute('data-i18n');
    if (typeof correctedDrinkCategory !== 'function') throw Error('drink-category.js did not load');
    filters();
    $('count').textContent = tr('Loading price records…');
    refreshAll(true);
  } catch (err) {
    reportLoad('Website', err);
  }

  setInterval(() => {
    if (!document.hidden) refreshAll();
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshAll();
  });
}

if (typeof document !== 'undefined') {
  initialize();
}
