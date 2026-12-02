'use strict';
const $=id=>document.getElementById(id), cats={beer:'Beer',wine:'Wine',cider:'Cider',vodka:'Vodka',whisky:'Whisky & bourbon',rum:'Rum',gin:'Gin',tequila:'Tequila',brandy:'Brandy & cognac',liqueur:'Liqueurs',sparkling:'Sparkling wine',rtd:'Cocktails & long drinks',free:'Alcohol-free',other:'Other alcoholic drinks'};
const tr=(key,params={})=>typeof AlkoUI==='undefined'?key.replace(/\{(\w+)\}/g,(_,k)=>String(params[k]??'')):AlkoUI.t(key,params);
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validLink=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
const image=v=>{if(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v||''))return v;const url=validLink(v);return url&&new URL(url).hostname==='images.openfoodfacts.org'?url:''};
const today=()=>new Date().toISOString().slice(0,10), money=n=>new Intl.NumberFormat(typeof AlkoUI==='undefined'?'en-IE':({en:'en-IE',et:'et-EE',ru:'ru-RU'}[AlkoUI.language]||'en-IE'),{style:'currency',currency:'EUR'}).format(n);
const retailerHosts={'Rimi':['www.rimi.ee'],'Barbora (Maxima)':['barbora.ee'],'SuperAlko':['superalko.ee','www.superalko.ee'],'CityAlko':['cityalko.ee','www.cityalko.ee'],'Coop':['coophaapsalu.ee'],'Selver':['www.selver.ee','selver.ee']};
const photoHosts=['rimibaltic-res.cloudinary.com','cdn.barbora.ee','www.superalko.ee','superalko.ee','www.cityalko.ee','cityalko.ee','coophaapsalu.ee'];
const sourceHost=(url,hosts)=>{const u=validLink(url);return u&&hosts.includes(new URL(u).hostname)?u:''};
function cleanChecked(r){if(!r||r.country!=='EE'||r.currency!=='EUR'||!Object.hasOwn(retailerHosts,r.store)||!Object.hasOwn(cats,r.category)||typeof r.name!=='string'||!r.name.trim()||r.name.length>160||!Number.isFinite(r.price)||r.price<=0||r.price>100000||!/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')||!Number.isFinite(Date.parse(r.date))||r.date>today()||!sourceHost(r.link,retailerHosts[r.store]))throw Error('Invalid Estonian retailer record.');return {id:String(r.id||[r.store,r.name,r.quantity].join('|')).slice(0,200),name:r.name,category:r.category,store:r.store,city:r.store==='Coop'?'Haapsalu':'Estonian online catalog (city unspecified)',country:'EE',currency:'EUR',price:r.price,date:r.date,quantity:String(r.quantity||'').slice(0,80),sourceAge:String(r.sourceAge||'not known').slice(0,80),checkedAt:typeof r.checkedAt==='string'&&Number.isFinite(Date.parse(r.checkedAt))?r.checkedAt:'',link:sourceHost(r.link,retailerHosts[r.store]),photoUrl:sourceHost(r.photoUrl,photoHosts)||'',barcode:String(r.barcode||'').slice(0,14),barcodeVerified:r.barcodeVerified===true,photoNote:String(r.photoNote||'').slice(0,200),deposit:Number.isFinite(r.deposit)&&r.deposit>=0?r.deposit:null};}
// Keep individual source failures from silently appearing as an empty catalog.
const loadingErrors=new Map();
function reportLoad(source,error){
 if(error){loadingErrors.set(source,String(error.message||error));console.warn('[AlkoRadar] '+source,error)}else loadingErrors.delete(source);
 const status=$('status');if(!status)return;
 status.hidden=loadingErrors.size===0;status.setAttribute('aria-hidden',String(status.hidden));
 if(loadingErrors.size)status.textContent=tr('Some price data could not load. Refresh the page to retry.')+' '+[...loadingErrors.keys()].join(', ');
}
if(typeof window!=='undefined')window.addEventListener('error',ev=>{if(ev.error)reportLoad('Website',ev.error)});
const expectedStores=['Rimi','Barbora (Maxima)','Selver','Coop','Lidl','Grossi','SuperAlko','CityAlko'];
let open=[],bundled=[],rimiRows=[],otherRows=[],offPhotos={},category='',state={},page=1;const pageSize=48;
async function loadCatalog(){try{const res=await fetch('/catalog.json');if(!res.ok)throw Error('Catalog returned '+res.status);const rows=await res.json();if(!Array.isArray(rows))throw Error('Invalid catalog');const valid=rows.flatMap(r=>{try{return [cleanChecked(r)]}catch{return []}});if(rows.length&&!valid.length)throw Error('No valid catalog records');bundled=valid;$('catalogStatus').textContent=bundled.length+' built-in retailer observations loaded automatically · '+bundled.filter(r=>r.photoUrl).length+' photo references · dated snapshots, not live prices.';filters();reportLoad('Starter catalog',null)}catch(err){$('catalogStatus').textContent='Built-in catalog could not load: '+err.message;reportLoad('Starter catalog',err)}}
function normalizedName(r){return String(r.name||'').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim()}
function newer(a,b){const rank=r=>r.sourceAge==='automatically checked'?2:r.sourceAge==='manually checked online'?1:0;return rank(a)>rank(b)||rank(a)===rank(b)&&String(a.checkedAt||a.date||'')>String(b.checkedAt||b.date||'')}
function dedupeRetailerRows(rows){
 const paths=new Map(), ids=new Map();
 for(const row of rows){
  let key;const prefix=[row.store,row.city].join('|');const pack=packageInfo(row);const suffix=[normalizedName(row),pack.unitMl,pack.count,row.quantity].join('|');
  try{const u=new URL(row.link);const path=u.pathname.replace(/^\/index\.php\//,'/').replace(/\/$/,'');const sku=row.store==='Rimi'?path.match(/\/p\/(\d+)$/)?.[1]:'';const product=/^\/(?:p|product-detail|toode)\/[^/]+$/i.test(path)||row.store==='Selver'&&/^\/[^/]+$/.test(path);key=prefix+'|'+(sku?'sku|'+sku:u.hostname.replace(/^www\./,'')+path+(product?'|'+pack.unitMl+'|'+pack.count:'|'+suffix))}catch{key=prefix+'|'+row.id+'|'+suffix}
  const old=paths.get(key);if(!old||newer(row,old))paths.set(key,row);
 }
 const out=[];for(const row of paths.values()){const id=identity(row);if(!id){out.push(row);continue}const key=[row.store,row.city,id].join('|');const old=ids.get(key);if(!old||newer(row,old))ids.set(key,row)}return [...out,...ids.values()];
}
const visible=()=>[...dedupeRetailerRows([...rimiRows,...otherRows,...bundled]).map(r=>({...r,kind:'checked'})),...open.map(r=>({...r,kind:'open'}))].map(r=>({...r,category:correctedDrinkCategory(r.name,r.category)})).filter(r=>r&&r.name&&r.store&&!/\bprisma\b/i.test(r.store)&&cats[r.category]&&Number.isFinite(r.price)&&r.price>0);
function identity(r){const b=String(r.barcode||''),p=packageInfo(r);if(!r.barcodeVerified||!/^(?:\d{8}|\d{12,14})$/.test(b)||!p.unitMl||!p.count)return '';let sum=0;for(let i=b.length-2,n=0;i>=0;i--,n++)sum+=Number(b[i])*(n%2===0?3:1);return !/^0+$/.test(b)&&(10-sum%10)%10===Number(b.at(-1))?b.padStart(14,'0')+'|'+p.unitMl+'|'+p.count:''}
function groupOffers(rows){const map=new Map(),out=[];for(const r of rows){const id=identity(r);if(!id){out.push(r);continue}const key=r.category+'|'+id;const old=map.get(key);if(!old||newer(r,old))map.set(key,r)}return [...out,...map.values()]}
function matchesByIdentity(rows){const map=new Map();for(const r of rows){const key=identity(r);if(key){if(!map.has(key))map.set(key,[]);map.get(key).push(r)}}return map}
function ageDays(r,now=new Date()){if(r.store==='Selver'||(r.kind==='checked'&&!['automatically checked','manually checked online'].includes(r.sourceAge)))return null;const date=Date.parse(r.checkedAt||r.date||'');if(!Number.isFinite(date)||date>now.getTime())return null;return (now.getTime()-date)/86400000}
function freshnessLabel(r,now=new Date()){const days=ageDays(r,now);return days===null?tr('Historical snapshot · original observation age unverified'):days<1?tr('Checked or observed within 24 hours'):days<=7?tr('Checked or observed {n}d ago',{n:Math.floor(days)}):tr('Older observation · {n}d ago',{n:Math.floor(days)})}
function freshnessMatches(r,filter,now=new Date()){const d=ageDays(r,now);return !filter||filter==='recent'&&d!==null&&d<=7||filter==='older'&&(d===null||d>7)}
function photoChoices(r,peers){const result=[];const add=(url,store)=>{if(url&&!result.some(x=>x.url===url))result.push({url,store})};add(sourceHost(r.photoUrl,photoHosts),r.store);const key=identity(r);if(key){for(const peer of peers){if(peer.country==='EE'&&peer.currency==='EUR'&&identity(peer)===key)add(sourceHost(peer.photoUrl,photoHosts),peer.store)}add(image(offPhotos[key.split('|')[0]]),'Open Food Facts')}return result}
function retailerPhoto(r,peers){return photoChoices(r,peers)[0]||{url:'',store:''}}
function sortRows(rows,sort){const byName=(a,b)=>a.name.localeCompare(b.name,typeof AlkoUI==='undefined'?'en':AlkoUI.language,{numeric:true,sensitivity:'base'});return rows.sort((a,b)=>sort==='price'?a.price-b.price:sort==='price-desc'?b.price-a.price:byName(a,b));}
// Pack metadata is derived conservatively from explicit retailer descriptions.
function packageInfo(row){
 const name=String(row.name||'').normalize('NFKC').toLowerCase();
 const unitRe=/(\d+(?:[.,]\d+)?)\s*(ml|cl|l)(?![a-z])/gi;
 const toMl=(v,u)=>{const n=Number(String(v).replace(',','.'))*({ml:1,cl:10,l:1000}[u.toLowerCase()]||0);return Number.isFinite(n)&&n>=10&&n<=50000?Math.round(n):null};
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
const opt=(v,n)=>`<option value="${e(v)}">${e(n)}</option>`;
function filters(){const all=visible();for(const k of ['store']){const el=$(k),prev=el.value;el.innerHTML=opt('',tr('All stores'))+[...new Set([...all.map(r=>r[k]),...(k==='store'?expectedStores:[])])].sort().map(v=>opt(v,v==='Coop'?'Coop':v)).join('');el.value=[...el.options].some(o=>o.value===prev)?prev:''} packageOptions(all); $('count').textContent=tr('{n} price records',{n:all.length}); $('categories').innerHTML=[['','All drinks'],...Object.entries(cats)].map(([k,v])=>`<button class="cat" data-category="${e(k)}" aria-pressed="${k===category}"><strong>${e(tr(v))}</strong><small>${e(tr('{n} listings',{n:groupOffers(all.filter(r=>!k||r.category===k)).length}))}</small></button>`).join('');draw()}
function draw(){const q=$('q').value.trim();const all=visible(),matches=matchesByIdentity(all);const rows=all.filter(r=>(!category||r.category===category)&&(!$('store').value||r.store===$('store').value)&&(!category||packageMatches(packageInfo(r),$('size').value,$('pack').value))&&(!q||AlkoUI.searchMatches(q,r,tr(cats[r.category])+' '+cats[r.category])));const grouped=groupOffers(rows);sortRows(grouped,$('sort').value);const total=grouped.length,last=Math.max(1,Math.ceil(total/pageSize));page=Math.min(page,last);const start=(page-1)*pageSize; $('resultCount').textContent=tr('{n} product listings · {m} price records',{n:total,m:rows.length}); $('pageLabel').textContent=tr('Page {p} of {n}',{p:page,n:last}); $('prevPage').disabled=page===1; $('nextPage').disabled=page===last; const out=$('results');const expanded=new Set([...out.querySelectorAll('details[open]')].map(d=>d.closest('article')?.dataset.record+'|'+(d.classList.contains('price-details')?'price':'compare')));out.innerHTML=grouped.length?grouped.slice(start,start+pageSize).map(r=>{const pack=packageInfo(r);const related=(matches.get(identity(r))||[]).filter(x=>x!==r&&x.category===r.category);const peers=related.filter(x=>x.store!==r.store||x.city!==r.city).sort((a,b)=>a.price-b.price);const offers=peers.length?[r,...peers].sort((a,b)=>a.price-b.price):[];const age=ageDays(r);const stale=age===null||age>7;const choices=r.kind==='checked'?photoChoices(r,related):[{url:image(r.image),store:'Open Food Facts'}].filter(x=>x.url);const photo=choices[0]||{url:'',store:''};const img=photo.url,link=r.kind==='open'&&/^\d{8,14}$/.test(r.barcode||'')?'https://world.openfoodfacts.org/product/'+r.barcode:validLink(r.link);return `<article class="product" data-record="${e(identity(r)||[r.store,r.id,r.name].join('|'))}"><div class="productart">${img?`<img loading="lazy" src="${e(img)}" alt="${e(r.name)}" referrerpolicy="no-referrer" data-photos="${e(JSON.stringify(choices))}" data-photo-index="0">`:''}<span class="fallback" ${img?'hidden':''}>${e(tr('No photo available'))}</span></div><div class="productbody">${stale?`<span class="tag stale">${e(tr(age===null?'Historical price':'Older price'))}</span>`:''}<h3>${e(r.name)}</h3><div class="meta">${e(packageLabel(pack))} · ${e(tr(cats[r.category]))}</div><div class="price">${money(r.price)}</div>${pack.totalMl?`<p class="muted">${e(tr('{price} / l (calculated)',{price:money(r.price/(pack.totalMl/1000))}))}</p>`:''}${offers.length?`<details class="comparison"><summary>${e(tr('Compare {n} recorded offers',{n:offers.length}))}</summary><p class="offer-intro">${e(tr('Same barcode and package size. Dates and deposits may differ.'))}</p>${offers.map(x=>`<div class="offer-row"><span class="offer-name">${e(x.store)}${x.city&&!/city unspecified/i.test(x.city)?' · '+e(x.city):''}${x===r?' · '+e(tr('Shown offer')):''}</span><strong>${money(x.price)}</strong><small>${e(freshnessLabel(x))} · ${e(tr('Observed {date}',{date:x.date}))} · ${e(x.deposit!=null?tr('Deposit {price}',{price:money(x.deposit)}):tr('Deposit unknown'))} ${validLink(x.link)?`<a href="${e(validLink(x.link))}" target="_blank" rel="noopener noreferrer">${e(tr('Source'))}</a>`:''}</small></div>`).join('')}</details>`:''}<p>${e(r.store)}${r.city&&!/city unspecified/i.test(r.city)?' · '+e(r.city):''}</p><details class="comparison price-details"><summary>${e(tr('Price details'))}</summary>${r.city&&/city unspecified/i.test(r.city)?`<p class="muted">${e(r.city)}</p>`:''}<p class="muted">${e(freshnessLabel(r))}</p><p class="muted">${e(tr(r.kind==='checked'?'Reviewed {date}':'Observed {date}',{date:r.date}))}</p>${r.kind==='checked'?`<p class="muted">${e(r.deposit!=null?tr('Deposit {price}',{price:money(r.deposit)}):tr('Deposit unknown'))} · ${e(tr('Current price and stock not verified'))}</p>`:''}${r.photoNote?`<p class="muted">${e(r.photoNote)}</p>`:''}</details><div class="buttonrow">${link?`<a class="secondary small" href="${e(link)}" target="_blank" rel="noopener noreferrer">${e(tr(r.kind==='open'?'Product / photo source':'Price source'))}</a>`:''}${r.kind==='checked'&&photo.url?`<a class="secondary small photo-credit" href="${e(photo.url)}" target="_blank" rel="noopener noreferrer">${e(tr(photo.store==='Open Food Facts'?'Photo: Open Food Facts · CC BY-SA':photo.store===r.store?'Original product photo':'Matching barcode photo · {store}',{store:photo.store}))}</a>`:''}</div></div></article>`}).join(''):`<div class="empty">${e(tr('No matching price records. No invented prices are displayed.'))}</div>`;out.querySelectorAll('details').forEach(d=>{d.open=expanded.has(d.closest('article')?.dataset.record+'|'+(d.classList.contains('price-details')?'price':'compare'))});out.querySelectorAll('img').forEach(im=>{const failed=()=>{const options=JSON.parse(im.dataset.photos||'[]'),next=Number(im.dataset.photoIndex||0)+1;const credit=im.closest('.product').querySelector('.photo-credit');if(options[next]){im.dataset.photoIndex=String(next);im.src=options[next].url;if(credit){credit.href=options[next].url;credit.textContent=tr(options[next].store==='Open Food Facts'?'Photo: Open Food Facts · CC BY-SA':'Matching barcode photo · {store}',{store:options[next].store})}}else{im.hidden=true;im.nextElementSibling.hidden=false;if(credit)credit.hidden=true}};im.addEventListener('error',failed);if(im.complete&&!im.naturalWidth)failed()});}
async function load(){try{const r=await fetch('/api/open-prices');if(!r.ok)throw Error('Local server returned '+r.status);state=await r.json();open=state.rows||[];$('status').textContent=state.running?'Sync in progress…':state.error?'Sync failed: '+state.error:state.updated?'Last successful sync: '+new Date(state.updated).toLocaleString()+(state.partial?' · Partial dataset':'')+(Number.isInteger(state.eligibleLocations)?' · '+state.eligibleLocations+' Estonian locations; '+state.scanned+' local product observations scanned; '+state.withPhotos+' records with photos':'')+(!state.rows?.length?' · No eligible Open Prices alcohol records in the last 90 days. Retailer snapshots are separate.':''):'No successful sync yet.';filters();reportLoad('Open Prices',null)}catch(err){reportLoad('Open Prices',err)}}
$('categories').addEventListener('click',ev=>{const b=ev.target.closest('[data-category]');if(b){if(category!==b.dataset.category){$('size').value='';$('pack').value='';}category=b.dataset.category;page=1;filters()}});for(const k of ['q','store','size','pack','sort'])$(k).addEventListener(k==='q'?'input':'change',()=>{page=1;draw()});
$('prevPage').onclick=()=>{if(page>1){page--;draw();$('resultCount').scrollIntoView({block:'start'})}};$('nextPage').onclick=()=>{page++;draw();$('resultCount').scrollIntoView({block:'start'})};
try{document.body.classList.toggle('light',localStorage.getItem('ar-private-light')==='1')}catch{}$('theme').onclick=()=>{const on=document.body.classList.toggle('light');try{localStorage.setItem('ar-private-light',on?'1':'0')}catch{}};
async function loadRimi(){try{const response=await fetch('/api/rimi-prices');if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();rimiRows=(data.rows||[]).flatMap(r=>{try{return [cleanChecked(r)]}catch{return []}});$('rimiStatus').textContent=rimiRows.length+' automatically collected Rimi records · '+(data.running?'Import running: '+data.saved+' saved / '+data.checked+' checked':data.error?'Last attempt: '+data.error:data.updated?'Last completed: '+new Date(data.updated).toLocaleString():data.enabled?'Waiting for first import':'Automatic import not enabled');filters();reportLoad('Rimi',null)}catch(err){$('rimiStatus').textContent='Rimi status unavailable: '+err.message;reportLoad('Rimi',err)}}
async function loadOther(){try{const response=await fetch('/api/other-prices');if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();otherRows=(data.rows||[]).flatMap(r=>{try{return [cleanChecked(r)]}catch{return []}});$('otherStatus').textContent=(data.stores||[]).map(s=>s.store+(s.city?' ('+s.city+')':'')+': '+s.count+' records · '+(s.running?'checking ('+s.saved+' saved / '+s.checked+' checked)':s.error?'Last attempt: '+s.error:!s.enabled?'Not enabled':s.updated?'Last batch '+new Date(s.updated).toLocaleString():'Waiting for import')).join('\n');filters();reportLoad('Other retailers',null)}catch(err){$('otherStatus').textContent='Other retailer status unavailable: '+err.message;reportLoad('Other retailers',err)}}
async function loadPhotos(){try{const res=await fetch('/api/photo-catalog');if(res.ok){offPhotos=await res.json();draw()}}catch{}}
document.addEventListener('ar-language-change',()=>{filters();if(loadingErrors.size)$('status').textContent=tr('Some price data could not load. Refresh the page to retry.')+' '+[...loadingErrors.keys()].join(', ')});
try{
 if(typeof AlkoUI==='undefined')throw Error('ui.js did not load');$('count').removeAttribute('data-i18n');
 if(typeof correctedDrinkCategory!=='function')throw Error('drink-category.js did not load');
 filters();$('count').textContent=tr('Loading price records…');
 loadCatalog();load();loadRimi();loadOther();loadPhotos();
}catch(err){reportLoad('Website',err)}setInterval(loadPhotos,60000);setInterval(load,15000);setInterval(loadRimi,15000);setInterval(loadOther,15000);
