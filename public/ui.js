'use strict';
// Interface translations only; product names and retailer-supplied descriptions stay original.
(function (root) {
  if (root.AlkoUI) return;
  const entries = {
    '1 recorded offer': ['1 hinnavaatlus', '1 ценовое наблюдение'],
    'Price per litre ascending': ['Liitrihind kasvavalt', 'По возрастанию цены за литр'],
    'Retailer coverage': ['Kaupluste andmete ulatus', 'Охват магазинов'],
    'Lowest recorded offers': [
      'Madalaimad registreeritud hinnad',
      'Самые низкие зафиксированные цены',
    ],
    'Search Estonian retailers by product name or barcode.': [
      'Otsi Eesti kaupluste hindu toote nime või triipkoodi järgi.',
      'Ищите цены в магазинах Эстонии по названию или штрихкоду.',
    ],
    '{store} · {n} alcoholic products': [
      '{store} · {n} alkohoolset toodet',
      '{store} · алкогольных товаров: {n}',
    ],
    'Latest dated price: {date}': [
      'Viimane teadaoleva kuupäevaga hind: {date}',
      'Последняя цена с известной датой: {date}',
    ],
    'Observation date unknown': ['Hinnavaatluse kuupäev teadmata', 'Дата наблюдения неизвестна'],
    'Coop import: Haapsalu': ['Coopi impordi piirkond: Haapsalu', 'Импорт цен Coop: Хаапсалу'],
    'Lidl and Grossi appear at 100 distinct alcoholic products each.': [
      'Lidl ja Grossi kuvatakse, kui kummalgi on vähemalt 100 erinevat alkohoolset toodet.',
      'Lidl и Grossi отображаются, когда у соответствующего магазина есть цены на 100 разных алкогольных товаров.',
    ],
    'Alcohol assortment photos · 30.11–06.12.2026': [
      'Alkoholivaliku fotod · 30.11–06.12.2026',
      'Фотографии алкоголя · 30.11–06.12.2026',
    ],
    'Open original flyer': ['Ava algne kliendileht', 'Открыть оригинальный каталог'],
    'Flyer: {from} – {through}': ['Kliendileht: {from} – {through}', 'Каталог: {from} – {through}'],
    'Hind24 survey: {date}': ['Hind24 hinnavaatlus: {date}', 'Цены по данным Hind24: {date}'],
    'Official retailer catalogue': ['Kaupluse ametlik kliendileht', 'Официальный каталог магазина'],
    Language: ['Keel', 'Язык'],
    Theme: ['Teema', 'Тема'],
    'ESTONIA · ALCOHOL PRICE COMPARISON': [
      'EESTI · ALKOHOLIHINDADE VÕRDLUS',
      'ЭСТОНИЯ · СРАВНЕНИЕ ЦЕН НА АЛКОГОЛЬ',
    ],
    'Alcohol price comparison': ['Alkoholi hindade võrdlus', 'Сравнение цен на алкоголь'],
    'across Estonia.': ['kogu Eestis.', 'по всей Эстонии.'],
    'AlkoRadar is an independent alcohol price comparison website. Browse recorded prices from Estonian retailers by drink category or store, with product photos and price update dates.':
      [
        'AlkoRadar on sõltumatu alkoholi hinnavõrdlusveeb. Vaata Eesti kauplustes registreeritud hindu joogi liigi või kaupluse järgi koos tootefotode ja hinnavaatlustega.',
        'AlkoRadar — независимый сайт сравнения цен на алкоголь. Просматривайте зафиксированные цены эстонских магазинов по категории напитка или магазину, с фотографиями и датами проверки.',
      ],
    Categories: ['Kategooriad', 'Категории'],
    'Price records': ['Hinnavaatlused', 'Ценовые записи'],
    Search: ['Otsi', 'Поиск'],
    'Name, store or barcode': ['Nimi, kauplus või triipkood', 'Название, магазин или штрихкод'],
    Store: ['Kauplus', 'Магазин'],
    'Size per bottle / can': ['Pudeli või purgi maht', 'Объём бутылки / банки'],
    'Pack size': ['Pakendi suurus', 'Количество в упаковке'],
    Sort: ['Sorteeri', 'Сортировка'],
    'Product name': ['Toote nimi', 'Название товара'],
    'Price ascending': ['Hind kasvavalt', 'Цена по возрастанию'],
    'Price descending': ['Hind kahanevalt', 'Цена по убыванию'],
    Previous: ['Eelmine', 'Назад'],
    Next: ['Järgmine', 'Далее'],
    'Results pages': ['Tulemuste lehed', 'Страницы результатов'],
    'Loading price records…': ['Hinnavaatluste laadimine…', 'Загрузка цен…'],
    'All drinks': ['Kõik joogid', 'Все напитки'],
    Beer: ['Õlu', 'Пиво'],
    Wine: ['Vein', 'Вино'],
    Cider: ['Siider', 'Сидр'],
    Vodka: ['Viin', 'Водка'],
    'Whisky & bourbon': ['Viski ja burboon', 'Виски и бурбон'],
    Rum: ['Rumm', 'Ром'],
    Gin: ['Džinn', 'Джин'],
    Tequila: ['Tekiila', 'Текила'],
    'Brandy & cognac': ['Brändi ja konjak', 'Бренди и коньяк'],
    Liqueurs: ['Liköörid', 'Ликёры'],
    'Sparkling wine': ['Vahuvein', 'Игристое вино'],
    'Cocktails & long drinks': ['Kokteilid ja long drink’id', 'Коктейли и лонг-дринки'],
    'Alcohol-free': ['Alkoholivaba', 'Безалкогольные'],
    'Other alcoholic drinks': ['Muud alkohoolsed joogid', 'Другие алкогольные напитки'],
    'All stores': ['Kõik kauplused', 'Все магазины'],
    'All sizes': ['Kõik mahud', 'Все объёмы'],
    'All packs': ['Kõik pakendid', 'Все упаковки'],
    'Unknown size': ['Maht teadmata', 'Объём неизвестен'],
    'Single bottle / can': ['Üks pudel / purk', 'Одна бутылка / банка'],
    'All multipacks / cases': ['Kõik mitmikpakid / kastid', 'Все наборы / ящики'],
    'Unknown pack count': ['Kogus teadmata', 'Количество неизвестно'],
    '{n} pack': ['{n} tk pakis', 'Упаковка: {n} шт.'],
    '{n} ml': ['{n} ml', '{n} мл'],
    '{l} L ({n} ml)': ['{l} l ({n} ml)', '{l} л ({n} мл)'],
    '{n} × {size}': ['{n} × {size}', '{n} × {size}'],
    'Multipack / case · count unknown': [
      'Mitmikpakk / kast · kogus teadmata',
      'Набор / ящик · количество неизвестно',
    ],
    each: ['ühiku kohta', 'за единицу'],
    'Size unknown': ['Maht teadmata', 'Объём неизвестен'],
    '{n} price records': ['{n} hinnavaatlust', 'Ценовых записей: {n}'],
    '{n} listings': ['{n} toodet', 'Товаров: {n}'],
    '{n} product listings · {m} price records': [
      '{n} toodet · {m} hinnavaatlust',
      'Товаров: {n} · ценовых записей: {m}',
    ],
    'Page {p} of {n}': ['Leht {p}/{n}', 'Страница {p} из {n}'],
    'Recorded prices, not live stock.': [
      'Hinnavaatlused, mitte reaalajas laoseis.',
      'Зафиксированные цены, не остатки в реальном времени.',
    ],
    'No photo available': ['Foto puudub', 'Нет фотографии'],
    'Open Prices': ['Open Prices', 'Open Prices'],
    'Automatically checked': ['Automaatselt kontrollitud', 'Автоматическая проверка'],
    'Manually checked online': ['Veebis käsitsi kontrollitud', 'Проверено вручную'],
    'Historical Selver snapshot': ['Selveri varasem vaatlus', 'Архивная запись Selver'],
    'Retailer snapshot': ['Kaupluse hinnavaatlus', 'Запись магазина'],
    'Historical price': ['Varasem hind', 'Архивная цена'],
    'Older price': ['Vanem hind', 'Устаревшая цена'],
    'Historical snapshot · original observation age unverified': [
      'Varasem vaatlus · algne kuupäev kinnitamata',
      'Архивная запись · дата наблюдения не подтверждена',
    ],
    'Checked or observed within 24 hours': [
      'Kontrollitud või vaadeldud viimase 24 tunni jooksul',
      'Проверено или зафиксировано за последние 24 часа',
    ],
    'Checked or observed {n}d ago': [
      'Kontrollitud või vaadeldud {n} p tagasi',
      'Проверено или зафиксировано {n} дн. назад',
    ],
    'Older observation · {n}d ago': [
      'Vanem vaatlus · {n} p tagasi',
      'Старая запись · {n} дн. назад',
    ],
    'Compare {n} recorded offers': ['Võrdle {n} hinnavaatlust', 'Сравнить {n} ценовых записей'],
    'Same barcode and package size. Dates and deposits may differ.': [
      'Sama triipkood ja pakendimaht. Kuupäevad ja pant võivad erineda.',
      'Одинаковый штрихкод и объём упаковки. Даты и залог могут отличаться.',
    ],
    'Matched by product name and package size. Check variants, dates and deposits.': [
      'Sobitatud tootenime ja pakendimahu järgi. Kontrolli variante, kuupäevi ja panti.',
      'Совпадение по названию и объёму упаковки. Проверьте варианты, даты и залог.',
    ],
    'Shown offer': ['Kuvatud hind', 'Показанная цена'],
    'Price details': ['Hinna üksikasjad', 'Сведения о цене'],
    'Reviewed {date}': ['Vaadatud {date}', 'Проверено {date}'],
    'Observed {date}': ['Vaadeldud {date}', 'Зафиксировано {date}'],
    'Deposit {price}': ['Pant {price}', 'Залог {price}'],
    'Deposit unknown': ['Pant teadmata', 'Залог неизвестен'],
    'Current price and stock not verified': [
      'Praegune hind ja laoseis kinnitamata',
      'Текущая цена и наличие не подтверждены',
    ],
    'Price source': ['Hinna allikas', 'Источник цены'],
    Source: ['Allikas', 'Источник'],
    'Product / photo source': ['Toote / foto allikas', 'Источник товара / фото'],
    'Original product photo': ['Algne tootefoto', 'Оригинальное фото товара'],
    'Matching barcode photo · {store}': [
      'Sama triipkoodiga foto · {store}',
      'Фото по штрихкоду · {store}',
    ],
    'Photo: Open Food Facts · CC BY-SA': [
      'Foto: Open Food Facts · CC BY-SA',
      'Фото: Open Food Facts · CC BY-SA',
    ],
    '{price} / l (calculated)': ['{price} / l (arvutatud)', '{price} / л (расчёт)'],
    'No matching price records. No invented prices are displayed.': [
      'Sobivaid hinnavaatlusi ei leitud. Väljamõeldud hindu ei kuvata.',
      'Подходящие записи не найдены. Вымышленные цены не отображаются.',
    ],
    'Some price data could not load. Refresh the page to retry.': [
      'Osa hinnaandmeid ei laaditud. Proovi lehte värskendada.',
      'Не удалось загрузить часть цен. Обновите страницу.',
    ],
    'Data sources & credits': ['Andmeallikad ja viited', 'Источники данных и авторство'],
    'Data credits': [
      'Open Prices: Open Food Facts (ODbL 1.0). Open Food Factsi fotod: CC BY-SA. Kaupluste hinnad on salvestatud vaatlused, mitte reaalajas hinnad. Kaupluste fotod laaditakse algsetest allikatest, nende kättesaadavus võib muutuda. Taaskasutusõigust ei kinnitata.',
      'Open Prices: Open Food Facts (ODbL 1.0). Фото Open Food Facts: CC BY-SA. Цены магазинов — зафиксированные наблюдения, не цены в реальном времени. Фото загружаются из исходных источников и могут стать недоступными. Разрешение на повторное использование не утверждается.',
    ],
    'Additional retailer references (not integrated price feeds)': [
      'Täiendavad kaupluste viited (hinnavoog ühendamata)',
      'Дополнительные ссылки на магазины (цены не подключены)',
    ],
    'Lidl catalogues': ['Lidli kliendilehed', 'Каталоги Lidl'],
    'Grossi catalogues': ['Grossi kliendilehed', 'Каталоги Grossi'],
    'Coop observations are specific to Haapsalu; Selver snapshots may be historical.': [
      'Coopi vaatlused pärinevad Haapsalust; Selveri hinnad võivad olla varasemad.',
      'Данные Coop относятся к Хаапсалу; записи Selver могут быть архивными.',
    ],
    'Are you 18 or older?': ['Kas oled vähemalt 18-aastane?', 'Вам уже исполнилось 18 лет?'],
    'AlkoRadar is intended for adults. Please confirm your age to view the price records.': [
      'AlkoRadar on mõeldud täiskasvanutele. Hinnavaatluste nägemiseks kinnita oma vanus.',
      'AlkoRadar предназначен для взрослых. Подтвердите возраст для просмотра цен.',
    ],
    'Yes, I am 18 or older': ['Jah, olen vähemalt 18-aastane', 'Да, мне 18 лет или больше'],
    'No, I am under 18': ['Ei, olen alla 18-aastane', 'Нет, мне меньше 18 лет'],
    'This is a self-declaration, not identity verification. An essential cookie remembers your confirmation for 24 hours.':
      [
        'See on enesekinnitus, mitte isikutuvastus. Vajalik küpsis mäletab kinnitust 24 tundi.',
        'Это самостоятельное подтверждение, не проверка личности. Необходимый cookie сохраняет подтверждение на 24 часа.',
      ],
    'Access restricted': ['Ligipääs piiratud', 'Доступ ограничен'],
    'The price dashboard is for adults aged 18 and over. No product information is displayed.': [
      'Hinnavaatlused on vähemalt 18-aastastele. Tooteandmeid ei kuvata.',
      'Цены доступны только лицам от 18 лет. Информация о товарах не отображается.',
    ],
    'Return to confirmation': [
      'Tagasi vanuse kinnitamise juurde',
      'Вернуться к подтверждению возраста',
    ],
    'Private dashboard': ['Privaatne hinnavaade', 'Закрытая панель'],
    'The price catalog is not publicly available while regulatory and data-use requirements are under review.':
      [
        'Hinnakataloog ei ole avalik, kuni õigus- ja andmekasutuse nõuded on üle vaadatud.',
        'Каталог цен закрыт на время проверки правовых требований и условий использования данных.',
      ],
    'No products or price records are published on this page.': [
      'Sellel lehel ei kuvata tooteid ega hindu.',
      'На этой странице товары и цены не публикуются.',
    ],
  };
  let language = 'et';
  try {
    const saved = root.localStorage?.getItem('ar-language');
    if (['en', 'et', 'ru'].includes(saved)) language = saved;
  } catch {}
  function t(key, params = {}) {
    const pair = entries[key],
      s = language === 'et' && pair ? pair[0] : language === 'ru' && pair ? pair[1] : key;
    return s.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ''));
  }
  function apply() {
    if (!root.document) return;
    document.documentElement.lang = language;
    const heading = document.querySelector('.age-card h1');
    document.title = heading
      ? t(heading.dataset.i18n || heading.textContent) + ' | AlkoRadar'
      : 'AlkoRadar · ' + t('Alcohol price comparison') + ' ' + t('across Estonia.');
    document.querySelectorAll('[data-i18n]').forEach((n) => (n.textContent = t(n.dataset.i18n)));
    document
      .querySelectorAll('[data-i18n-placeholder]')
      .forEach((n) => (n.placeholder = t(n.dataset.i18nPlaceholder)));
    document
      .querySelectorAll('[data-i18n-label]')
      .forEach((n) => n.setAttribute('aria-label', t(n.dataset.i18nLabel)));
    document.querySelectorAll('[data-language]').forEach((n) => (n.value = language));
  }
  function setLanguage(value) {
    if (!['en', 'et', 'ru'].includes(value)) return;
    language = value;
    try {
      root.localStorage?.setItem('ar-language', language);
    } catch {}
    apply();
    if (root.document) document.dispatchEvent(new Event('ar-language-change'));
  }
  function normalize(v) {
    return String(v ?? '')
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(
        /(\d+(?:[.,]\d+)?)\s*(ml|cl|l)(?!\p{L})/gu,
        (_, n, u) =>
          String(Math.round(Number(n.replace(',', '.')) * { ml: 1, cl: 10, l: 1000 }[u])) + 'ml'
      )
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }
  function oneEdit(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    if (a.length === b.length) {
      let d = [];
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d.push(i);
      return (
        d.length <= 1 ||
        (d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]])
      );
    }
    if (a.length > b.length) [a, b] = [b, a];
    let i = 0,
      j = 0,
      d = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        i++;
        j++;
      } else if (++d > 1) return false;
      else j++;
    }
    return true;
  }
  function searchMatches(query, record, categoryLabel = '') {
    const q = normalize(query);
    if (!q) return true;
    const hay = normalize(
      [
        record.name,
        record.brand,
        record.store,
        record.barcode,
        record.quantity,
        categoryLabel,
      ].join(' ')
    );
    const words = hay.split(' ');
    return q
      .split(' ')
      .every((token) =>
        /^\d+ml$/u.test(token)
          ? words.includes(token)
          : hay.includes(token) ||
            (token.length >= 5 &&
              !/\d/u.test(token) &&
              words.some((w) => w.length >= 4 && !/\d/u.test(w) && oneEdit(token, w)))
      );
  }
  root.AlkoUI = {
    t,
    apply,
    setLanguage,
    get language() {
      return language;
    },
    normalize,
    searchMatches,
  };
  if (root.document) {
    const init = () => {
      apply();
      document.addEventListener('change', (ev) => {
        const el = ev.target;
        if (el?.matches?.('[data-language]')) setLanguage(el.value);
      });
    };
    if (document.readyState === 'loading')
      document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
  }
  if (typeof module !== 'undefined') module.exports = root.AlkoUI;
})(globalThis);
