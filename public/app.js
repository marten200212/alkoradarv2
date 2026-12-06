'use strict';
// Interface translations only; product names and retailer-supplied descriptions stay original.
(function(root){
if(root.AlkoUI)return;
const entries={
 'Official retailer catalogue':['Kaupluse ametlik kliendileht','Официальный каталог магазина'],
 'Language':['Keel','Язык'],'Theme':['Teema','Тема'],'ESTONIA · ALCOHOL PRICE COMPARISON':['EESTI · ALKOHOLIHINDADE VÕRDLUS','ЭСТОНИЯ · СРАВНЕНИЕ ЦЕН НА АЛКОГОЛЬ'],
 'Alcohol price comparison':['Alkoholi hindade võrdlus','Сравнение цен на алкоголь'],'across Estonia.':['kogu Eestis.','по всей Эстонии.'],
 'AlkoRadar is an independent alcohol price comparison website. Browse recorded prices from Estonian retailers by drink category or store, with product photos and price update dates.':['AlkoRadar on sõltumatu alkoholi hinnavõrdlusveeb. Vaata Eesti kauplustes registreeritud hindu joogi liigi või kaupluse järgi koos tootefotode ja hinnavaatlustega.','AlkoRadar — независимый сайт сравнения цен на алкоголь. Просматривайте зафиксированные цены эстонских магазинов по категории напитка или магазину, с фотографиями и датами проверки.'],
 'Categories':['Kategooriad','Категории'],'Price records':['Hinnavaatlused','Ценовые записи'],'Search':['Otsi','Поиск'],'Name, store or barcode':['Nimi, kauplus või triipkood','Название, магазин или штрихкод'],'Store':['Kauplus','Магазин'],'Size per bottle / can':['Pudeli või purgi maht','Объём бутылки / банки'],'Pack size':['Pakendi suurus','Количество в упаковке'],'Sort':['Sorteeri','Сортировка'],'Product name':['Toote nimi','Название товара'],'Price ascending':['Hind kasvavalt','Цена по возрастанию'],'Price descending':['Hind kahanevalt','Цена по убыванию'],'Previous':['Eelmine','Назад'],'Next':['Järgmine','Далее'],'Results pages':['Tulemuste lehed','Страницы результатов'],'Loading price records…':['Hinnavaatluste laadimine…','Загрузка цен…'],
 'All drinks':['Kõik joogid','Все напитки'],'Beer':['Õlu','Пиво'],'Wine':['Vein','Вино'],'Cider':['Siider','Сидр'],'Vodka':['Viin','Водка'],'Whisky & bourbon':['Viski ja burboon','Виски и бурбон'],'Rum':['Rumm','Ром'],'Gin':['Džinn','Джин'],'Tequila':['Tekiila','Текила'],'Brandy & cognac':['Brändi ja konjak','Бренди и коньяк'],'Liqueurs':['Liköörid','Ликёры'],'Sparkling wine':['Vahuvein','Игристое вино'],'Cocktails & long drinks':['Kokteilid ja long drink’id','Коктейли и лонг-дринки'],'Alcohol-free':['Alkoholivaba','Безалкогольные'],'Other alcoholic drinks':['Muud alkohoolsed joogid','Другие алкогольные напитки'],
 'All stores':['Kõik kauplused','Все магазины'],'All sizes':['Kõik mahud','Все объёмы'],'All packs':['Kõik pakendid','Все упаковки'],'Unknown size':['Maht teadmata','Объём неизвестен'],'Single bottle / can':['Üks pudel / purk','Одна бутылка / банка'],'All multipacks / cases':['Kõik mitmikpakid / kastid','Все наборы / ящики'],'Unknown pack count':['Kogus teadmata','Количество неизвестно'],'{n} pack':['{n} tk pakis','Упаковка: {n} шт.'],'{n} ml':['{n} ml','{n} мл'],'{l} L ({n} ml)':['{l} l ({n} ml)','{l} л ({n} мл)'],'{n} × {size}':['{n} × {size}','{n} × {size}'],'Multipack / case · count unknown':['Mitmikpakk / kast · kogus teadmata','Набор / ящик · количество неизвестно'],'each':['ühiku kohta','за единицу'],'Size unknown':['Maht teadmata','Объём неизвестен'],
 '{n} price records':['{n} hinnavaatlust','Ценовых записей: {n}'],'{n} listings':['{n} toodet','Товаров: {n}'],'{n} product listings · {m} price records':['{n} toodet · {m} hinnavaatlust','Товаров: {n} · ценовых записей: {m}'],'Page {p} of {n}':['Leht {p}/{n}','Страница {p} из {n}'],'Recorded prices, not live stock.':['Hinnavaatlused, mitte reaalajas laoseis.','Зафиксированные цены, не остатки в реальном времени.'],
 'No photo available':['Foto puudub','Нет фотографии'],'Open Prices':['Open Prices','Open Prices'],'Automatically checked':['Automaatselt kontrollitud','Автоматическая проверка'],'Manually checked online':['Veebis käsitsi kontrollitud','Проверено вручную'],'Historical Selver snapshot':['Selveri varasem vaatlus','Архивная запись Selver'],'Retailer snapshot':['Kaupluse hinnavaatlus','Запись магазина'],'Historical price':['Varasem hind','Архивная цена'],'Older price':['Vanem hind','Устаревшая цена'],'Historical snapshot · original observation age unverified':['Varasem vaatlus · algne kuupäev kinnitamata','Архивная запись · дата наблюдения не подтверждена'],'Checked or observed within 24 hours':['Kontrollitud või vaadeldud viimase 24 tunni jooksul','Проверено или зафиксировано за последние 24 часа'],'Checked or observed {n}d ago':['Kontrollitud või vaadeldud {n} p tagasi','Проверено или зафиксировано {n} дн. назад'],'Older observation · {n}d ago':['Vanem vaatlus · {n} p tagasi','Старая запись · {n} дн. назад'],
 'Compare {n} recorded offers':['Võrdle {n} hinnavaatlust','Сравнить {n} ценовых записей'],'Same barcode and package size. Dates and deposits may differ.':['Sama triipkood ja pakendimaht. Kuupäevad ja pant võivad erineda.','Одинаковый штрихкод и объём упаковки. Даты и залог могут отличаться.'],'Matched by product name and package size. Check variants, dates and deposits.':['Sobitatud tootenime ja pakendimahu järgi. Kontrolli variante, kuupäevi ja panti.','Совпадение по названию и объёму упаковки. Проверьте варианты, даты и залог.'],'Shown offer':['Kuvatud hind','Показанная цена'],'Price details':['Hinna üksikasjad','Сведения о цене'],'Reviewed {date}':['Vaadatud {date}','Проверено {date}'],'Observed {date}':['Vaadeldud {date}','Зафиксировано {date}'],'Deposit {price}':['Pant {price}','Залог {price}'],'Deposit unknown':['Pant teadmata','Залог неизвестен'],'Current price and stock not verified':['Praegune hind ja laoseis kinnitamata','Текущая цена и наличие не подтверждены'],'Price source':['Hinna allikas','Источник цены'],'Source':['Allikas','Источник'],'Product / photo source':['Toote / foto allikas','Источник товара / фото'],'Original product photo':['Algne tootefoto','Оригинальное фото товара'],'Matching barcode photo · {store}':['Sama triipkoodiga foto · {store}','Фото по штрихкоду · {store}'],'Photo: Open Food Facts · CC BY-SA':['Foto: Open Food Facts · CC BY-SA','Фото: Open Food Facts · CC BY-SA'],'{price} / l (calculated)':['{price} / l (arvutatud)','{price} / л (расчёт)'],'No matching price records. No invented prices are displayed.':['Sobivaid hinnavaatlusi ei leitud. Väljamõeldud hindu ei kuvata.','Подходящие записи не найдены. Вымышленные цены не отображаются.'],'Some price data could not load. Refresh the page to retry.':['Osa hinnaandmeid ei laaditud. Proovi lehte värskendada.','Не удалось загрузить часть цен. Обновите страницу.'],
 'Data sources & credits':['Andmeallikad ja viited','Источники данных и авторство'],'Data credits':['Open Prices: Open Food Facts (ODbL 1.0). Open Food Factsi fotod: CC BY-SA. Kaupluste hinnad on salvestatud vaatlused, mitte reaalajas hinnad. Kaupluste fotod laaditakse algsetest allikatest, nende kättesaadavus võib muutuda. Taaskasutusõigust ei kinnitata.','Open Prices: Open Food Facts (ODbL 1.0). Фото Open Food Facts: CC BY-SA. Цены магазинов — зафиксированные наблюдения, не цены в реальном времени. Фото загружаются из исходных источников и могут стать недоступными. Разрешение на повторное использование не утверждается.'],
 'Additional retailer references (not integrated price feeds)':['Täiendavad kaupluste viited (hinnavoog ühendamata)','Дополнительные ссылки на магазины (цены не подключены)'],'Lidl catalogues':['Lidli kliendilehed','Каталоги Lidl'],'Grossi catalogues':['Grossi kliendilehed','Каталоги Grossi'],'Coop observations are specific to Haapsalu; Selver snapshots may be historical.':['Coopi vaatlused pärinevad Haapsalust; Selveri hinnad võivad olla varasemad.','Данные Coop относятся к Хаапсалу; записи Selver могут быть архивными.'],
 'Are you 18 or older?':['Kas oled vähemalt 18-aastane?','Вам уже исполнилось 18 лет?'],'AlkoRadar is intended for adults. Please confirm your age to view the price records.':['AlkoRadar on mõeldud täiskasvanutele. Hinnavaatluste nägemiseks kinnita oma vanus.','AlkoRadar предназначен для взрослых. Подтвердите возраст для просмотра цен.'],'Yes, I am 18 or older':['Jah, olen vähemalt 18-aastane','Да, мне 18 лет или больше'],'No, I am under 18':['Ei, olen alla 18-aastane','Нет, мне меньше 18 лет'],'This is a self-declaration, not identity verification. An essential cookie remembers your confirmation for 24 hours.':['See on enesekinnitus, mitte isikutuvastus. Vajalik küpsis mäletab kinnitust 24 tundi.','Это самостоятельное подтверждение, не проверка личности. Необходимый cookie сохраняет подтверждение на 24 часа.'],'Access restricted':['Ligipääs piiratud','Доступ ограничен'],'The price dashboard is for adults aged 18 and over. No product information is displayed.':['Hinnavaatlused on vähemalt 18-aastastele. Tooteandmeid ei kuvata.','Цены доступны только лицам от 18 лет. Информация о товарах не отображается.'],'Return to confirmation':['Tagasi vanuse kinnitamise juurde','Вернуться к подтверждению возраста'],'Private dashboard':['Privaatne hinnavaade','Закрытая панель'],'The price catalog is not publicly available while regulatory and data-use requirements are under review.':['Hinnakataloog ei ole avalik, kuni õigus- ja andmekasutuse nõuded on üle vaadatud.','Каталог цен закрыт на время проверки правовых требований и условий использования данных.'],'No products or price records are published on this page.':['Sellel lehel ei kuvata tooteid ega hindu.','На этой странице товары и цены не публикуются.']
};
let language='et';
try{const saved=root.localStorage?.getItem('ar-language');
  if(['en','et','ru'].includes(saved))language=saved}catch{}
function t(key,params={}){const pair=entries[key],s=language==='et'&&pair?pair[0]:language==='ru'&&pair?pair[1]:key;return s.replace(/\{(\w+)\}/g,(_,k)=>String(params[k]??''))}
function apply(){if(!root.document)return;
  document.documentElement.lang=language;
  const heading=document.querySelector('.age-card h1');
  document.title=heading?t(heading.dataset.i18n||heading.textContent)+' | AlkoRadar': 'AlkoRadar · '+t('Alcohol price comparison')+' '+t('across Estonia.');
  document.querySelectorAll('[data-i18n]').forEach(n=>n.textContent=t(n.dataset.i18n));
  document.querySelectorAll('[data-i18n-placeholder]').forEach(n=>n.placeholder=t(n.dataset.i18nPlaceholder));
  document.querySelectorAll('[data-i18n-label]').forEach(n=>n.setAttribute('aria-label',t(n.dataset.i18nLabel)));
  document.querySelectorAll('[data-language]').forEach(n=>n.value=language);
  }
function setLanguage(value){if(!['en','et','ru'].includes(value))return;
  language=value;
  try{root.localStorage?.setItem('ar-language',language)}catch{}apply();
  if(root.document)document.dispatchEvent(new Event('ar-language-change'))}
function normalize(v){return String(v??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/(\d+(?:[.,]\d+)?)\s*(ml|cl|l)(?!\p{L})/gu,(_,n,u)=>String(Math.round(Number(n.replace(',','.'))*({ml:1,cl:10,l:1000}[u])))+'ml').replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
function oneEdit(a,b){if(Math.abs(a.length-b.length)>1)return false;
  if(a.length===b.length){let d=[];
    for(let i=0;i<a.length;i++)if(a[i]!==b[i])d.push(i);
    return d.length<=1||d.length===2&&d[1]===d[0]+1&&a[d[0]]===b[d[1]]&&a[d[1]]===b[d[0]]}if(a.length>b.length)[a,b]=[b,a];
  let i=0,j=0,d=0;
  while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;
      j++}else if(++d>1)return false;
    else j++}return true}
function searchMatches(query,record,categoryLabel=''){const q=normalize(query);if(!q)return true;const hay=normalize([record.name,record.brand,record.store,record.barcode,record.quantity,categoryLabel].join(' '));const words=hay.split(' ');return q.split(' ').every(token=>/^\d+ml$/u.test(token)?words.includes(token):hay.includes(token)||token.length>=5&&!/\d/u.test(token)&&words.some(w=>w.length>=4&&!/\d/u.test(w)&&oneEdit(token,w)))}
root.AlkoUI={t,apply,setLanguage,get language(){return language},normalize,searchMatches};
if(root.document){const init=()=>{apply();
    document.addEventListener('change',ev=>{const el=ev.target;if(el?.matches?.('[data-language]'))setLanguage(el.value)})};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init()}
if(typeof module!=='undefined')module.exports=root.AlkoUI;
})(globalThis);

'use strict';
const $=id=>document.getElementById(id), cats={beer:'Beer',wine:'Wine',cider:'Cider',vodka:'Vodka',whisky:'Whisky & bourbon',rum:'Rum',gin:'Gin',tequila:'Tequila',brandy:'Brandy & cognac',liqueur:'Liqueurs',sparkling:'Sparkling wine',rtd:'Cocktails & long drinks',free:'Alcohol-free',other:'Other alcoholic drinks'};
const tr=(key,params={})=>typeof AlkoUI==='undefined'?key.replace(/\{(\w+)\}/g,(_,k)=>String(params[k]??'')):AlkoUI.t(key,params);
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validLink=v=>{try{const u=new URL(v);
    return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
const image=v=>{if(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v||''))return v;const url=validLink(v);return url&&new URL(url).hostname==='images.openfoodfacts.org'?url:''};
const estonianDateFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Tallinn',year:'numeric',month:'2-digit',day:'2-digit'});
const today=()=>{const parts=Object.fromEntries(estonianDateFormat.formatToParts(new Date()).map(p=>[p.type,p.value]));return `${parts.year}-${parts.month}-${parts.day}`}; const moneyFormats=new Map(), collators=new Map();
const currentLang=()=>typeof AlkoUI==='undefined'?'et':AlkoUI.language;
function money(n){const l=currentLang();
  if(!moneyFormats.has(l))moneyFormats.set(l,new Intl.NumberFormat(({en:'en-IE',et:'et-EE',ru:'ru-RU'}[l]||'en-IE'),{style:'currency',currency:'EUR'}));
  return moneyFormats.get(l).format(n)}
const retailerHosts={'Rimi':['www.rimi.ee'],'Barbora (Maxima)':['barbora.ee'],'SuperAlko':['superalko.ee','www.superalko.ee'],'CityAlko':['cityalko.ee','www.cityalko.ee'],'Coop':['coophaapsalu.ee'],'Selver':['www.selver.ee','selver.ee']};
const photoHosts=['rimibaltic-res.cloudinary.com','cdn.barbora.ee','www.superalko.ee','superalko.ee','www.cityalko.ee','cityalko.ee','coophaapsalu.ee'];
const sourceHost=(url,hosts)=>{const u=validLink(url);
  return u&&hosts.includes(new URL(u).hostname)?u:''};
function cleanChecked(r){if(!r||r.country!=='EE'||r.currency!=='EUR'||!Object.hasOwn(retailerHosts,r.store)||!Object.hasOwn(cats,r.category)||typeof r.name!=='string'||!r.name.trim()||r.name.length>160||!Number.isFinite(r.price)||r.price<=0||r.price>100000||!/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')||!Number.isFinite(Date.parse(r.date))||r.date>today()||!sourceHost(r.link,retailerHosts[r.store]))throw Error('Invalid Estonian retailer record.');return {id:String(r.id||[r.store,r.name,r.quantity].join('|')).slice(0,200),name:r.name,category:r.category,store:r.store,city:r.store==='Coop'?'Haapsalu':'Estonian online catalog (city unspecified)',country:'EE',currency:'EUR',price:r.price,date:r.date,quantity:String(r.quantity||'').slice(0,80),sourceAge:String(r.sourceAge||'not known').slice(0,80),checkedAt:typeof r.checkedAt==='string'&&Number.isFinite(Date.parse(r.checkedAt))?r.checkedAt:'',link:sourceHost(r.link,retailerHosts[r.store]),photoUrl:sourceHost(r.photoUrl,photoHosts)||'',barcode:String(r.barcode||'').slice(0,14),barcodeVerified:r.barcodeVerified===true,photoNote:String(r.photoNote||'').slice(0,200),deposit:Number.isFinite(r.deposit)&&r.deposit>=0?r.deposit:null};}
// Keep individual source failures from silently appearing as an empty catalog.
const loadingErrors=new Map();
function reportLoad(source,error){
 if(error){loadingErrors.set(source,String(error.message||error));
   console.warn('[AlkoRadar] '+source,error)}else loadingErrors.delete(source);
 const status=$('status');if(!status)return;
 status.hidden=loadingErrors.size===0;status.setAttribute('aria-hidden',String(status.hidden));
 if(loadingErrors.size)status.textContent=tr('Some price data could not load. Refresh the page to retry.')+' '+[...loadingErrors.keys()].join(', ');
}
if(typeof window!=='undefined')window.addEventListener('error',ev=>{if(ev.error)reportLoad('Website',ev.error)});
const expectedStores=['Rimi','Barbora (Maxima)','Selver','Coop','Lidl','Grossi','SuperAlko','CityAlko'];
const catalogLinks={Lidl:'https://www.lidl.ee/c/kliendilehed/s10019751',Grossi:'https://grossitoidukaubad.ee/sooduspakkumised/kliendileht/',Selver:'https://www.selver.ee/'};
let open=[],bundled=[],rimiRows=[],otherRows=[],offPhotos={},category='',state={},page=1;
const pageSize=48;
const rowSignatures=new Map();let refreshNeeded=false, refreshing=false, photoChanged=false;
function updateRows(key,rows,clean){const sig=JSON.stringify(rows);
  if(rowSignatures.get(key)===sig)return null;
  rowSignatures.set(key,sig);
  refreshNeeded=true;
  return clean?rows.flatMap(r=>{try{return [cleanChecked(r)]}catch{return []}}):rows}
let visibleInputs=[],visibleCache=[],catalogMatches=new Map(),catalogGroups=null,categoryCounts=new Map();
const packageCache=new WeakMap(),identityCache=new WeakMap();
async function loadCatalog(){try{const res=await fetch('/catalog.json');
    if(!res.ok)throw Error('Catalog returned '+res.status);
    const rows=await res.json();
    if(!Array.isArray(rows))throw Error('Invalid catalog');
    const valid=updateRows('catalog',rows,true)??bundled;
    if(rows.length&&!valid.length)throw Error('No valid catalog records');
    bundled=valid;
    $('catalogStatus').textContent=bundled.length+' built-in retailer observations loaded automatically · '+bundled.filter(r=>r.photoUrl).length+' photo references · dated snapshots, not live prices.';
    reportLoad('Starter catalog',null)}catch(err){$('catalogStatus').textContent='Built-in catalog could not load: '+err.message;
    reportLoad('Starter catalog',err)}}
// Retailer observation validation and deduplication.
function normalizedName(r){return String(r.name||'').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim()}
function newer(a,b){const rank=r=>r.sourceAge==='automatically checked'?2:r.sourceAge==='manually checked online'?1:0;
  return rank(a)>rank(b)||rank(a)===rank(b)&&String(a.checkedAt||a.date||'')>String(b.checkedAt||b.date||'')}
function verifiedCode(r){const b=String(r.barcode||'');if(r.barcodeVerified!==true||!/^(?:\d{8}|\d{12,14})$/.test(b)||/^0+$/.test(b))return '';let sum=0;for(let i=b.length-2,n=0;i>=0;i--,n++)sum+=Number(b[i])*(n%2===0?3:1);return (10-sum%10)%10===Number(b.at(-1))?b.padStart(14,'0'):''}
function samePackage(a,b){const x=packageInfo(a),y=packageInfo(b);
  return Boolean(x.unitMl&&x.count&&x.unitMl===y.unitMl&&x.count===y.count)}
function mergeObservation(a,b){const chosen=newer(a,b)?a:b,older=chosen===a?b:a;
  const ac=verifiedCode(chosen),bc=verifiedCode(older);
  const compatible=samePackage(chosen,older)&&(!ac||!bc||ac===bc)&&(ac&&bc?ac===bc:normalizedName(chosen)===normalizedName(older));
  if(!compatible)return chosen;
  const photo=sourceHost(older.photoUrl,photoHosts);
  return !sourceHost(chosen.photoUrl,photoHosts)&&photo?{...chosen,photoUrl:photo}:chosen}
function dedupeRetailerRows(rows){
 const paths=new Map(), ids=new Map();
 for(const row of rows){
  let key;
  const prefix=[row.store,row.city].join('|');
  const pack=packageInfo(row);
  const suffix=[normalizedName(row),pack.unitMl,pack.count,row.quantity].join('|');
  try{const u=new URL(row.link);const path=u.pathname.replace(/^\/index\.php\//,'/').replace(/\/$/,'');const sku=row.store==='Rimi'?path.match(/\/p\/(\d+)$/)?.[1]:'';const product=/^\/(?:p|product-detail|toode)\/[^/]+$/i.test(path)||row.store==='Selver'&&/^\/[^/]+$/.test(path);key=prefix+'|'+(sku?'sku|'+sku:u.hostname.replace(/^www\./,'')+path+(product?'|'+pack.unitMl+'|'+pack.count:'|'+suffix))}catch{key=prefix+'|'+row.id+'|'+suffix}
  const old=paths.get(key);
  if(old&&verifiedCode(old)&&verifiedCode(row)&&verifiedCode(old)!==verifiedCode(row)){key+='|'+verifiedCode(row);
    const variant=paths.get(key);
    paths.set(key,variant?mergeObservation(row,variant):row)}else paths.set(key,old?mergeObservation(row,old):row);
 }
 const out=[];
 for(const row of paths.values()){const id=identity(row);
   if(!id){out.push(row);
     continue}const key=[row.store,row.city,id].join('|');
   const old=ids.get(key);
   ids.set(key,old?mergeObservation(row,old):row)}return [...out,...ids.values()];
}
function visible(){const inputs=[rimiRows,otherRows,bundled,open];if(inputs.every((r,i)=>r===visibleInputs[i]))return visibleCache;visibleInputs=inputs;visibleCache=[...dedupeRetailerRows([...rimiRows,...otherRows,...bundled]).map(r=>({...r,kind:'checked'})),...open.map(r=>({...r,kind:'open'}))].map(r=>({...r,category:correctedDrinkCategory(r.name,r.category)})).filter(r=>r&&r.name&&r.store&&!/\bprisma\b/i.test(r.store)&&cats[r.category]&&Number.isFinite(r.price)&&r.price>0);catalogMatches=matchesByIdentity(visibleCache);catalogGroups=buildProductGroups(visibleCache);categoryCounts=new Map();for(const group of catalogGroups.groups.values()){const c=group[0].category;categoryCounts.set('',(categoryCounts.get('')||0)+1);categoryCounts.set(c,(categoryCounts.get(c)||0)+1)}return visibleCache;}

function identity(r){if(identityCache.has(r))return identityCache.get(r);
  const value=computeIdentity(r);
  identityCache.set(r,value);
  return value}
function computeIdentity(r){const b=String(r.barcode||''),p=packageInfo(r);if(!r.barcodeVerified||!/^(?:\d{8}|\d{12,14})$/.test(b)||!p.unitMl||!p.count)return '';let sum=0;for(let i=b.length-2,n=0;i>=0;i--,n++)sum+=Number(b[i])*(n%2===0?3:1);return !/^0+$/.test(b)&&(10-sum%10)%10===Number(b.at(-1))?b.padStart(14,'0')+'|'+p.unitMl+'|'+p.count:''}
function groupOffers(rows){const map=new Map(),out=[];
  for(const r of rows){const id=identity(r);
    if(!id){out.push(r);
      continue}const key=r.category+'|'+id;
    const old=map.get(key);
    if(!old||newer(r,old))map.set(key,r)}return [...out,...map.values()]}
function matchesByIdentity(rows){const groups=new Map();
  for(const r of rows){const id=identity(r);
    if(!id)continue;
    const key=r.category+'|'+id;
    if(!groups.has(key))groups.set(key,new Map());
    const group=groups.get(key),storeKey=[r.store,String(r.city||'').trim().toLowerCase()].join('|');
    const old=group.get(storeKey);
    group.set(storeKey,old?mergeObservation(r,old):r)}const map=new Map();
  for(const [key,group] of groups)map.set(key,[...group.values()]);
  return map}
function comparisonOffers(r,matches){const key=identity(r);
  if(!key)return [];
  const group=matches.get(r.category+'|'+key)||[];
  const peers=group.filter(x=>x.store!==r.store||String(x.city||'').trim().toLowerCase()!==String(r.city||'').trim().toLowerCase());
  return peers.length?[r,...peers].sort((a,b)=>a.price-b.price||String(a.store).localeCompare(String(b.store))):[]}


// Display-only matching. Keep GTIN-based photo attribution and source deduplication separate.
const comparisonTypeWords={vodka:['viin','vodka'],beer:['õlu','beer'],wine:['vein','wine'],cider:['siider','cider'],whisky:['viski','whisky','whiskey'],rum:['rumm','rum'],gin:['džinn','gin'],tequila:['tekiila','tequila'],brandy:['brändi','brandy'],liqueur:['liköör','liqueur'],sparkling:['vahuvein'],rtd:['kokteil','cocktail']};
function exactProductNameKey(r){
 const p=packageInfo(r),types=comparisonTypeWords[r.category];
 // Never infer multipack or unknown sizes from similar names.
 if(!types||p.count!==1||!p.unitMl)return '';
 let name=normalizedName(r);
 const strengths=[...name.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map(m=>Number(m[1].replace(',','.')));
 if(new Set(strengths).size>1||strengths.some(n=>n<0||n>100))return '';
 name=name.replace(/\d+(?:[.,]\d+)?\s*%/g,' ').replace(/\d+(?:[.,]\d+)?\s*(?:ml|cl|l)(?!\p{L})/gu,' ').replace(/[\s,]+/g,' ').trim();
 // A leading or trailing category word is descriptive, not part of the brand.
 const tokens=name.split(' ');
 if(types.includes(tokens[0]))tokens.shift();
 else if(types.includes(tokens.at(-1)))tokens.pop();
 if(!tokens.length||!tokens.some(t=>/^\p{L}{3,}$/u.test(t)&&!['bottle','pudel','purk','can','alkohol','alcohol','dry','sweet','white','red','valge','punane','classic','original','premium'].includes(t)))return '';
 // Keep meaningful punctuation, style, flavour and container terms. Do not use fuzzy search.
 return JSON.stringify([r.category,p.unitMl,p.count,strengths[0]??null,tokens.join(' ')]);
}
function buildProductGroups(rows){
 const buckets=new Map(),byRow=new WeakMap(),groups=new Map();
 const codeKey=r=>identity(r)?'gtin|'+r.category+'|'+identity(r):'';
 for(const r of rows){const key=exactProductNameKey(r);
   if(key){if(!buckets.has(key))buckets.set(key,[]);
     buckets.get(key).push(r)}}
 for(const [key,bucket] of buckets){
  const codes=new Set(bucket.map(codeKey).filter(Boolean));
  if(codes.size>1)continue; // An ambiguous name must not bridge different verified barcodes.
  const resolved=[...codes][0]||'name|'+key;
  for(const r of bucket)byRow.set(r,resolved);
 }
 let n=0;
 for(const r of rows){
  const key=byRow.get(r)||codeKey(r)||'single|'+(++n);
  byRow.set(r,key);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(r);
 }
 // Keep one latest/preferred price per retailer and location; do not choose a cheaper old snapshot.
 for(const [key,group] of groups){
  const stores=new Map();
  for(const r of group){
   const city=String(r.city||'').trim().toLowerCase();
   const location=!city||/city unspecified/i.test(city)?'':city;
   const sk=JSON.stringify([r.store,location]);
   const old=stores.get(sk);
   if(!old||newer(r,old))stores.set(sk,r);
  }
  groups.set(key,[...stores.values()].sort((a,b)=>a.price-b.price||String(a.store).localeCompare(String(b.store))));
 }
 return {byRow,groups};
}
function productGroupKey(r,g){return g?.byRow.get(r)||''}
function productGroupOffers(r,g){const list=g?.groups.get(productGroupKey(r,g))||[];
  return list.length>1?list:[]}
function groupedDisplayRows(rows,g,store=''){
 const seen=new Set(),out=[];
 for(const r of rows){const key=productGroupKey(r,g);
   if(!key){out.push(r);
     continue}if(seen.has(key))continue;
   seen.add(key);
   const offers=g.groups.get(key)||[r];
   out.push(offers.find(x=>!store||x.store===store)||r)}
 return out;
}
function comparisonDescription(r,offers){const id=identity(r);
  return id&&offers.every(x=>identity(x)===id)?'Same barcode and package size. Dates and deposits may differ.':'Matched by product name and package size. Check variants, dates and deposits.'}

// Price freshness and image provenance.
function ageDays(r,now=new Date()){if(r.store==='Selver'||(r.kind==='checked'&&!['automatically checked','manually checked online'].includes(r.sourceAge)))return null;const date=Date.parse(r.checkedAt||r.date||'');if(!Number.isFinite(date)||date>now.getTime())return null;return (now.getTime()-date)/86400000}
function freshnessLabel(r,now=new Date()){const days=ageDays(r,now);
  return days===null?tr('Historical snapshot · original observation age unverified'):days<1?tr('Checked or observed within 24 hours'):days<=7?tr('Checked or observed {n}d ago',{n:Math.floor(days)}):tr('Older observation · {n}d ago',{n:Math.floor(days)})}
function freshnessMatches(r,filter,now=new Date()){const d=ageDays(r,now);
  return !filter||filter==='recent'&&d!==null&&d<=7||filter==='older'&&(d===null||d>7)}
function photoChoices(r,peers){const result=[];
  const add=(url,store)=>{if(url&&!result.some(x=>x.url===url))result.push({url,store})};
  add(sourceHost(r.photoUrl,photoHosts),r.store);
  const key=identity(r);
  if(key){for(const peer of peers){if(peer.country==='EE'&&peer.currency==='EUR'&&identity(peer)===key){add(sourceHost(peer.photoUrl,photoHosts),peer.store);
        if(peer.kind==='open')add(image(peer.image),'Open Food Facts')}}add(image(offPhotos[key.split('|')[0]]),'Open Food Facts')}return result}
function retailerPhoto(r,peers){return photoChoices(r,peers)[0]||{url:'',store:''}}
function sortRows(rows,sort){const l=currentLang();
  if(!collators.has(l))collators.set(l,new Intl.Collator(l,{numeric:true,sensitivity:'base'}));
  const byName=(a,b)=>collators.get(l).compare(a.name,b.name);
  return rows.sort((a,b)=>sort==='price'?a.price-b.price:sort==='price-desc'?b.price-a.price:byName(a,b));
  }
// Pack metadata is derived conservatively from explicit retailer descriptions.
function packageInfo(row){if(packageCache.has(row))return packageCache.get(row);
  const info=computePackageInfo(row);
  packageCache.set(row,info);
  return info}
function computePackageInfo(row){
 const name=String(row.name||'').normalize('NFKC').toLowerCase();
 const unitRe=/(\d+(?:[.,]\d+)?)\s*(ml|cl|l)(?![a-z])/gi;
 const toMl=(v,u)=>{const n=Number(String(v).replace(',','.'))*({ml:1,cl:10,l:1000}[u.toLowerCase()]||0);
   return Number.isFinite(n)&&n>=10&&n<=50000?Math.round(n):null};
 const namedVolumes=[...name.matchAll(unitRe)].map(m=>toMl(m[1],m[2])).filter(Boolean);
 const uniqueVolumes=[...new Set(namedVolumes)];
 const counts=[];
 const add=(n)=>{n=Number(n);if(Number.isInteger(n)&&n>=2&&n<=100)counts.push(n)};
 for(const m of name.matchAll(/(?:^|[^\d.,])([1-9]\d?)\s*[x×*]\s*\d+(?:[.,]\d+)?\s*(?:ml|cl|l)(?![a-z])/gi))add(m[1]);
 for(const m of name.matchAll(/\d+(?:[.,]\d+)?\s*(?:ml|cl|l)\s*[x×*]\s*([1-9]\d?)(?![\d.,])/gi))add(m[1]);
 for(const m of name.matchAll(/(?:^|[^\d.,])([1-9]\d?)\s*(?:[-–]\s*)?(?:pack\b|pakk\b|tk\b|pcs\b|purki\b|pudelit\b|bottles?\b|cans?\b)/gi))add(m[1]);
 for(const m of name.matchAll(/\b(?:pack\s+of|case\s+of|multipack\s+of)\s*([1-9]\d?)\b/gi))add(m[1]);
 const distinct=[...new Set(counts)];
 const packHint=distinct.length>0||/\b(?:multipack|multi[- ]pack|multi[- ]pakk|case|crate|kast|kohver|komplekt|pakk|pack|pakend|bundle)\b/i.test(name);
 const q=String(row.quantity||'').trim().match(/^(\d+(?:[.,]\d+)?)\s*(ml|cl|l)$/i);
 const stored=q?toMl(q[1],q[2]):null;
 const count=distinct.length===1?distinct[0]:packHint?null:1;
 let unitMl=uniqueVolumes.length===1?uniqueVolumes[0]:null;
 if(count===1&&!unitMl&&uniqueVolumes.length===0)unitMl=stored;
 // A known multipack volume must be explicit, not inferred from a potentially total quantity.
 if(count===1&&unitMl&&stored&&unitMl!==stored)unitMl=null;
 if(distinct.length>1||count>1&&unitMl&&stored&&stored!==unitMl&&stored!==count*unitMl)unitMl=null;
 return {count,unitMl,isPack:packHint,totalMl:count&&unitMl?count*unitMl:null};
}
function packageMatches(info,size,pack){
 const sizeOK=!size||(size==='unknown'?info.unitMl===null:info.unitMl===Number(size));
 const packOK=!pack||(pack==='single'?info.count===1:pack==='multi'?info.isPack:pack==='unknown'?info.count===null:info.count===Number(pack));
 return sizeOK&&packOK;
}
function sizeLabel(ml){return ml>=1000?tr('{l} L ({n} ml)',{l:Number((ml/1000).toFixed(3)),n:ml}):tr('{n} ml',{n:ml})}
function packageLabel(info){return info.count>1?tr('{n} × {size}',{n:info.count,size:info.unitMl?sizeLabel(info.unitMl):tr('Size unknown')}):info.isPack?tr('Multipack / case · count unknown')+(info.unitMl?' · '+sizeLabel(info.unitMl)+' '+tr('each'):''):info.unitMl?sizeLabel(info.unitMl):tr('Size unknown')}
function packageOptions(all){
 const active=Boolean(category);
 const infos=active?all.filter(r=>r.category===category).map(packageInfo):[];
 const sizes=[...new Set(infos.map(x=>x.unitMl).filter(Boolean))].sort((a,b)=>a-b);
 const counts=[...new Set(infos.map(x=>x.count).filter(n=>n>1))].sort((a,b)=>a-b);
 const sizeOptions=[['','All sizes'],...sizes.map(n=>[String(n),sizeLabel(n)])];
 const packOptions=[['','All packs']];
 if(infos.some(x=>x.unitMl===null))sizeOptions.push(['unknown','Unknown size']);
 if(infos.some(x=>x.count===1))packOptions.push(['single','Single bottle / can']);
 if(infos.some(x=>x.isPack))packOptions.push(['multi','All multipacks / cases']);
 packOptions.push(...counts.map(n=>[String(n),tr('{n} pack',{n})]));
 if(infos.some(x=>x.count===null))packOptions.push(['unknown','Unknown pack count']);
 for(const [id,options] of [['size',sizeOptions],['pack',packOptions]]){
  const el=$(id),prev=el.value;
  $(id+'Filter').hidden=!active;el.disabled=!active;
  el.innerHTML=options.map(([v,n])=>opt(v,tr(n))).join('');
  el.value=active&&options.some(([v])=>v===prev)?prev:'';
 }
}
// Browser-only rendering and event wiring.
const opt=(v,n)=>`<option value="${e(v)}">${e(n)}</option>`;
function filters(){const all=visible();for(const k of ['store']){const el=$(k),prev=el.value;el.innerHTML=opt('',tr('All stores'))+[...new Set([...all.map(r=>r[k]),...(k==='store'?expectedStores:[])])].sort().map(v=>opt(v,v==='Coop'?'Coop':v)).join('');el.value=[...el.options].some(o=>o.value===prev)?prev:''} packageOptions(all); $('count').textContent=tr('{n} price records',{n:all.length}); $('categories').innerHTML=[['','All drinks'],...Object.entries(cats)].map(([k,v])=>`<button class="cat" data-category="${e(k)}" aria-pressed="${k===category}"><strong>${e(tr(v))}</strong><small>${e(tr('{n} listings',{n:categoryCounts.get(k)||0}))}</small></button>`).join('');draw()}

/** Render a single retailer observation without changing the displayed price. */
function renderOfferRow(x, r, pack) {
  return `<div class="offer-row"><span class="offer-name">${e(x.store)}${x.city&&!/city unspecified/i.test(x.city)?' · '+e(x.city):''}${x===r?' · '+e(tr('Shown offer')):''}</span><strong>${money(x.price)}</strong><small>${pack.totalMl?e(tr('{price} / l (calculated)',{price:money(x.price/(pack.totalMl/1000))}))+' · ':''}${e(freshnessLabel(x))} · ${e(tr('Observed {date}',{date:x.date}))} · ${e(x.deposit!=null?tr('Deposit {price}',{price:money(x.deposit)}):tr('Deposit unknown'))} ${validLink(x.link)?`<a href="${e(validLink(x.link))}" target="_blank" rel="noopener noreferrer">${e(tr('Source'))}</a>`:''}</small></div>`;
}

/** Render the expandable, ascending-price comparison. */
function renderComparison(r, offers, pack) {
  return offers.length ? `<details class="comparison"><summary>${e(tr('Compare {n} recorded offers',{n:offers.length}))}</summary><p class="offer-intro">${e(tr(comparisonDescription(r,offers)))}</p>${offers.map(x => renderOfferRow(x, r, pack)).join('')}</details>`:''; 
}

/** Render a card. Escaping and source attribution stay identical to the existing UI. */
function renderProductCard(r, matches) {
  const pack=packageInfo(r);
  const related=(matches.get(r.category+'|'+identity(r))||[]).filter(x=>x!==r);
  const offers=productGroupOffers(r,catalogGroups);
  const age=ageDays(r);
  const stale=age===null||age>7;
  const choices=r.kind==='checked'?photoChoices(r,related):[{url:image(r.image),store:'Open Food Facts'}].filter(x=>x.url);
  const photo=choices[0]||{url:'',store:''};
  const img=photo.url,link=r.kind==='open'&&/^\d{8,14}$/.test(r.barcode||'')?'https://world.openfoodfacts.org/product/'+r.barcode:validLink(r.link);
  return [
    `<article class="product" data-record="${e(productGroupKey(r,catalogGroups)||[r.store,r.id,r.name].join('|'))}"><div class="productart">${img?`<img loading="lazy" src="${e(img)}" alt="${e(r.name)}" referrerpolicy="no-referrer" data-photos="${e(JSON.stringify(choices))}" data-photo-index="0" data-photo-store="${e(r.store)}">`:''}<span class="fallback" ${img?'hidden':''}>${e(tr('No photo available'))}</span></div>`,
    `<div class="productbody">${stale?`<span class="tag stale">${e(tr(age===null?'Historical price':'Older price'))}</span>`:''}<h3>${e(r.name)}</h3><div class="meta">${e(packageLabel(pack))} · ${e(tr(cats[r.category]))}</div><div class="price">${money(r.price)}</div>${pack.totalMl?`<p class="muted">${e(tr('{price} / l (calculated)',{price:money(r.price/(pack.totalMl/1000))}))}</p>`:''}${renderComparison(r, offers, pack)}<p>${e(r.store)}${r.city&&!/city unspecified/i.test(r.city)?' · '+e(r.city):''}</p>`,
    `<div class="productfooter"><details class="comparison price-details"><summary>${e(tr('Price details'))}</summary>${r.city&&/city unspecified/i.test(r.city)?`<p class="muted">${e(r.city)}</p>`:''}<p class="muted">${e(freshnessLabel(r))}</p><p class="muted">${e(tr(r.kind==='checked'?'Reviewed {date}':'Observed {date}',{date:r.date}))}</p>${r.kind==='checked'?`<p class="muted">${e(r.deposit!=null?tr('Deposit {price}',{price:money(r.deposit)}):tr('Deposit unknown'))} · ${e(tr('Current price and stock not verified'))}</p>`:''}${r.photoNote?`<p class="muted">${e(r.photoNote)}</p>`:''}${r.kind==='checked'&&photo.url?`<a class="photo-credit" ${photo.store===r.store?'hidden':''} href="${e(photo.url)}" target="_blank" rel="noopener noreferrer">${e(tr(photo.store==='Open Food Facts'?'Photo: Open Food Facts · CC BY-SA':photo.store===r.store?'Original product photo':'Matching barcode photo · {store}',{store:photo.store}))}</a>`:''}</details>`,
    `<div class="buttonrow">${link?`<a class="secondary small" href="${e(link)}" target="_blank" rel="noopener noreferrer">${e(tr(r.kind==='open'?'Product / photo source':'Price source'))}</a>`:''}</div></div></div></article>`
  ].join('');
}

function renderEmptyResults(catalogueLink) {
  return `<div class="empty">${e(tr('No matching price records. No invented prices are displayed.'))}${catalogueLink?`<p><a class="secondary small" href="${e(catalogueLink)}" target="_blank" rel="noopener noreferrer">${e(tr('Official retailer catalogue'))}</a></p>`:''}</div>`;
}

function expandedDetailsKey(details) {
  return details.closest('article')?.dataset.record + '|' +
    (details.classList.contains('price-details') ? 'price' : 'compare');
}

/** Restore open details and try alternate verified photos on load failure. */
function bindProductCards(out, expanded) {
  out.querySelectorAll('details').forEach(details => {
    details.open = expanded.has(expandedDetailsKey(details));
  });

  out.querySelectorAll('img').forEach(im => {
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
          credit.textContent = tr(options[next].store === 'Open Food Facts'
            ? 'Photo: Open Food Facts · CC BY-SA'
            : 'Matching barcode photo · {store}', {store: options[next].store});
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
  const rows = all.filter(record =>
    (!category || record.category === category) &&
    (!selectedStore || record.store === selectedStore) &&
    (!category || packageMatches(packageInfo(record), $('size').value, $('pack').value)) &&
    (!query || AlkoUI.searchMatches(query, record, tr(cats[record.category]) + ' ' + cats[record.category]))
  );

  const grouped = groupedDisplayRows(rows, catalogGroups, selectedStore);
  sortRows(grouped, $('sort').value);

  const total = grouped.length;
  const last = Math.max(1, Math.ceil(total / pageSize));
  page = Math.min(page, last);
  const start = (page - 1) * pageSize;

  $('resultCount').textContent = tr('{n} product listings · {m} price records', {n: total, m: rows.length});
  $('pageLabel').textContent = tr('Page {p} of {n}', {p: page, n: last});
  $('prevPage').disabled = page === 1;
  $('nextPage').disabled = page === last;

  const out = $('results');
  const catalogueLink = !all.some(r => r.store === selectedStore) && Object.hasOwn(catalogLinks, selectedStore)
    ? catalogLinks[selectedStore] : '';
  const expanded = new Set([...out.querySelectorAll('details[open]')].map(expandedDetailsKey));

  out.innerHTML = grouped.length
    ? grouped.slice(start, start + pageSize).map(r => renderProductCard(r, catalogMatches)).join('')
    : renderEmptyResults(catalogueLink);
  bindProductCards(out, expanded);
}

// Browser data loading and event handlers.
async function load(){try{const r=await fetch('/api/open-prices');
    if(!r.ok)throw Error('Local server returned '+r.status);
    state=await r.json();
    open=updateRows('open',state.rows||[],false)??open;
    $('status').textContent=state.running?'Sync in progress…':state.error?'Sync failed: '+state.error:state.updated?'Last successful sync: '+new Date(state.updated).toLocaleString()+(state.partial?' · Partial dataset':'')+(Number.isInteger(state.eligibleLocations)?' · '+state.eligibleLocations+' Estonian locations; '+state.scanned+' local product observations scanned; '+state.withPhotos+' records with photos':'')+(!state.rows?.length?' · No eligible Open Prices alcohol records in the last 90 days. Retailer snapshots are separate.':''):'No successful sync yet.';
    reportLoad('Open Prices',null)}catch(err){reportLoad('Open Prices',err)}}
$('categories').addEventListener('click',ev=>{const b=ev.target.closest('[data-category]');if(b){if(category!==b.dataset.category){$('size').value='';$('pack').value='';}category=b.dataset.category;page=1;filters()}});
let searchTimer;
for(const k of ['q','store','size','pack','sort'])$(k).addEventListener(k==='q'?'input':'change',()=>{page=1;clearTimeout(searchTimer);if(k==='q')searchTimer=setTimeout(draw,120);else draw()});
$('prevPage').onclick=()=>{if(page>1){page--;
    draw();
    $('resultCount').scrollIntoView({block:'start'})}};
$('nextPage').onclick=()=>{page++;
  draw();
  $('resultCount').scrollIntoView({block:'start'})};
try{document.body.classList.toggle('light',localStorage.getItem('ar-private-light')==='1')}catch{}$('theme').onclick=()=>{const on=document.body.classList.toggle('light');
  try{localStorage.setItem('ar-private-light',on?'1':'0')}catch{}};
async function loadRimi(){try{const response=await fetch('/api/rimi-prices');
    if(!response.ok)throw Error('HTTP '+response.status);
    const data=await response.json();
    rimiRows=updateRows('rimi',data.rows||[],true)??rimiRows;
    $('rimiStatus').textContent=rimiRows.length+' automatically collected Rimi records · '+(data.running?'Import running: '+data.saved+' saved / '+data.checked+' checked':data.error?'Last attempt: '+data.error:data.updated?'Last completed: '+new Date(data.updated).toLocaleString():data.enabled?'Waiting for first import':'Automatic import not enabled');
    reportLoad('Rimi',null)}catch(err){$('rimiStatus').textContent='Rimi status unavailable: '+err.message;
    reportLoad('Rimi',err)}}
async function loadOther(){try{const response=await fetch('/api/other-prices');
    if(!response.ok)throw Error('HTTP '+response.status);
    const data=await response.json();
    otherRows=updateRows('other',data.rows||[],true)??otherRows;
    $('otherStatus').textContent=(data.stores||[]).map(s=>s.store+(s.city?' ('+s.city+')':'')+': '+s.count+' records · '+(s.running?'checking ('+s.saved+' saved / '+s.checked+' checked)':s.error?'Last attempt: '+s.error:!s.enabled?'Not enabled':s.updated?'Last batch '+new Date(s.updated).toLocaleString():'Waiting for import')).join('\n');
    reportLoad('Other retailers',null)}catch(err){$('otherStatus').textContent='Other retailer status unavailable: '+err.message;
    reportLoad('Other retailers',err)}}
async function loadPhotos(){try{const res=await fetch('/api/photo-catalog');
    if(res.ok){const next=await res.json(),sig=JSON.stringify(next);
      if(rowSignatures.get('photos')!==sig){rowSignatures.set('photos',sig);
        offPhotos=next;
        photoChanged=true}}}catch{}}
document.addEventListener('ar-language-change',()=>{filters();if(loadingErrors.size)$('status').textContent=tr('Some price data could not load. Refresh the page to retry.')+' '+[...loadingErrors.keys()].join(', ')});
try{
 if(typeof AlkoUI==='undefined')throw Error('ui.js did not load');
 $('count').removeAttribute('data-i18n');
 if(typeof correctedDrinkCategory!=='function')throw Error('drink-category.js did not load');
 filters();$('count').textContent=tr('Loading price records…');
 refreshAll(true);
}catch(err){reportLoad('Website',err)}
async function refreshAll(initial=false){if(refreshing)return;
  refreshing=true;
  try{await Promise.allSettled([load(),loadRimi(),loadOther(),loadPhotos(),...(initial?[loadCatalog()]:[])]);
    if(refreshNeeded||initial){refreshNeeded=false;
      photoChanged=false;
      filters()}else if(photoChanged){photoChanged=false;
      draw()}}finally{refreshing=false}}
setInterval(()=>{if(!document.hidden)refreshAll()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAll()});
