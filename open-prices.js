'use strict';
const DATASET='https://huggingface.co/datasets/openfoodfacts/open-prices';
const API='https://datasets-server.huggingface.co/filter';
const LICENSE='https://opendatacommons.org/licenses/odbl/1-0/';
const clean=(v,n=160)=>typeof v==='string'?v.trim().slice(0,n):'';
const imageURL=v=>{try{const u=new URL(v);return u.protocol==='https:'&&u.hostname==='images.openfoodfacts.org'&&!u.username&&!u.password?u.href:''}catch{return ''}};
const categories=[['free',/non-alcoholic|alcohol-free|de-alcoholi[sz]ed/],['sparkling',/sparkling-wines|champagnes|proseccos/],['beer',/\bbeers?\b|lagers|stouts|ales|porters/],['cider',/\bciders\b/],['vodka',/\bvodkas?\b/],['whisky',/\bwhisk(?:y|ies|ey|eys)\b|bourbons/],['rum',/\brums?\b/],['gin',/\bgins?\b/],['tequila',/\btequilas?\b/],['brandy',/brandies|brandys|cognacs/],['liqueur',/liqueurs/],['rtd',/ready-to-drink|alcoholic-cocktails|alcopops|long-drinks|hard-seltzers/],['wine',/\bwines?\b/],['other',/alcoholic-beverages|spirits|sake|meads|vermouths/]];
function normalize(r,today=new Date()){
 if(!r||String(r.location_osm_address_country_code).toLowerCase()!=='ee'||r.currency!=='EUR'||r.duplicate_of!=null||r.price_is_discounted!==false||r.type!=='PRODUCT'||(r.price_per!=null&&r.price_per!=='UNIT'))return null;
 const tags=Array.isArray(r.product_categories_tags)?r.product_categories_tags.join(' ').toLowerCase():'';
 const category=categories.find(([k,re])=>re.test(tags))?.[0];
 const barcode=clean(r.product_code,14), name=clean(r.product_product_name||r.product_name), store=clean(r.location_osm_brand||r.location_osm_name), city=clean(r.location_osm_address_city), location=String(r.location_id??'');
 const price=typeof r.price==='number'||typeof r.price==='string'&&r.price.trim()?Number(r.price):NaN;
 const date=clean(r.date,30).slice(0,10), stamp=Date.parse(date+'T00:00:00Z');
 if(!category||!name||!store||/\bprisma\b/i.test(store)||!city||!/^\d+$/.test(location)||!/^\d{8,14}$/.test(barcode)||!Number.isFinite(price)||price<=0||price>100000||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(stamp)||stamp>today.getTime()||today.getTime()-stamp>90*86400000||!Number.isSafeInteger(r.id))return null;
 return {id:r.id,barcode,name,category,store,city,location,price,date,quantity:clean(r.product_quantity,80),brand:clean(r.product_brands),image:imageURL(r.product_image_url),source:DATASET};
}
function latest(rows,today){let map=new Map();for(const raw of rows){let r=normalize(raw,today);if(!r)continue;let key=r.barcode+'|'+r.location,prev=map.get(key);if(!prev||r.date>prev.date||r.date===prev.date&&r.id>prev.id)map.set(key,r)}return [...map.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.name.localeCompare(b.name));}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function request(url,fetcher,wait){
 const delays=[2000,5000];
 for(let attempt=0;;attempt++){
  const res=await fetcher(url,{signal:AbortSignal.timeout(30000),redirect:'error',headers:{'User-Agent':'AlkoRadar/0.3 (open data price observations)'}});
  if(res.ok)return res;
  if(![429,502,503,504].includes(res.status)||attempt>=delays.length)throw Error('Open data endpoint HTTP '+res.status);
  const hint=res.headers?.get?.('retry-after');
  const seconds=hint==null?NaN:Number(hint);
  const retryMs=Number.isFinite(seconds)?seconds*1000:Date.parse(hint||'')-Date.now();
  // Long provider-requested pauses are handled by the next scheduled sync.
  if(Number.isFinite(retryMs)&&retryMs>60000)throw Error('Open data endpoint HTTP '+res.status+'; provider requested a longer pause');
  await wait(Math.max(delays[attempt],Number.isFinite(retryMs)?retryMs:0));
 }
}
async function collect({fetcher=fetch,today=new Date(),maxPages=50,wait=sleep}={}){
 const raw=[];let total=0,partial=false,done=false;
 for(let page=0;page<maxPages;page++){
  const url=new URL(API);url.search=new URLSearchParams({dataset:'openfoodfacts/open-prices',config:'default',split:'prices',where:`("location_osm_address_country_code"='ee' OR "location_osm_address_country_code"='EE') AND "currency"='EUR'`,orderby:'"date" DESC',offset:String(page*100),length:'100'});
  const res=await request(url,fetcher,wait);
  const d=await res.json();if(!Array.isArray(d.rows)||!Number.isSafeInteger(d.num_rows_total))throw Error('Unexpected open data response');
  total=d.num_rows_total;partial=partial||d.partial===true;raw.push(...d.rows.map(x=>x.row));
  if(raw.length>=total||d.rows.length===0||d.rows.length<100){done=true;break} if(page+1<maxPages)await new Promise(r=>setTimeout(r,500));
 }
 return {rows:latest(raw,today),scanned:raw.length,total,partial:partial||!done,updated:today.toISOString(),source:DATASET,license:LICENSE};
}
function createCollector(db){
 db.exec('CREATE TABLE IF NOT EXISTS open_price_snapshot (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);');
 const blank={rows:[],updated:null,scanned:0,total:null,partial:false,source:DATASET,license:LICENSE};let running=false,lastAttempt=null,error=null,retryTimer=null,failures=0;
 const get=()=>{const s=db.prepare('SELECT data FROM open_price_snapshot WHERE id=1').get();let data=s?JSON.parse(s.data):blank;return {...data,rows:data.rows.filter(r=>! /\bprisma\b/i.test(r.store)&&Date.now()-Date.parse(r.date+'T00:00:00Z')<=90*86400000),running,lastAttempt,error};};
 async function refresh(){if(running)return get();if(retryTimer){clearTimeout(retryTimer);retryTimer=null;}running=true;lastAttempt=new Date().toISOString();try{const data=await collect();db.prepare('INSERT INTO open_price_snapshot VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(JSON.stringify(data));error=null;failures=0;console.log('Open Prices:',data.rows.length,'eligible observations from',data.scanned,'rows');}catch(e){error=e.message;failures++;const delay=Math.min(60,15*2**Math.min(failures-1,2))*60000;error+='; automatic retry in '+delay/60000+' min';console.error('Open Prices sync failed:',error);retryTimer=setTimeout(()=>{retryTimer=null;refresh()},delay);retryTimer.unref()}finally{running=false}return get();}
 return {get,refresh};
}
module.exports={normalize,latest,collect,createCollector};
