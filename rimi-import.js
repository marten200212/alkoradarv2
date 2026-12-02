'use strict';
const {createHash}=require('node:crypto');
const {SOURCES,attrs,extract,request,readLimited,checkRobots}=require('./retailer-check');
const ROOT='https://www.rimi.ee/epood/ee/tooted/alkohol/c/SH-1';
const origin='https://www.rimi.ee';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function productURL(href){try{const u=new URL(href,ROOT);if(u.origin!==origin||u.username||u.password||!/^\/epood\/ee\/tooted\/alkohol\/(?:[^/]+\/)+p\/\d+\/?$/.test(u.pathname))return '';return origin+u.pathname.replace(/\/$/,'')}catch{return ''}}
function discover(html){const urls=new Map();for(const m of html.matchAll(/<a\b[^>]*>/gi)){const u=productURL(attrs(m[0]).href);if(u)urls.set(u.split('/').pop(),u)}return [...urls.values()]}
function categoryLinks(html){const found=new Set();for(const m of html.matchAll(/<a\b[^>]*>/gi)){try{const u=new URL(attrs(m[0]).href,ROOT);if(u.origin===origin&&/^\/epood\/ee\/tooted\/alkohol\/(?:[^/]+\/)+c\/[A-Za-z0-9_-]+\/?$/.test(u.pathname))found.add(origin+u.pathname.replace(/\/$/,''))}catch{}}return [...found]}
function classify(url,name){const t=(decodeURIComponent(url)+' '+name).toLowerCase();if(/alkoholivaba|alkoholita|alcohol.free|non.alcoholic|\b0[,.]0\s*%/.test(t))return 'free';if(/vahuvein|sparkling|champagne|prosecco|frizzante/.test(t))return 'sparkling';if(/\/olu\/|õlu|\bbeer\b/.test(t))return 'beer';if(/siider|cider/.test(t))return 'cider';if(/kokteil|segujook|long.drink|seltzer/.test(t))return 'rtd';if(/liköör|likoor|liqueur/.test(t))return 'liqueur';if(/viski|whisk[ey]|bourbon/.test(t))return 'whisky';if(/viin|vodka/.test(t))return 'vodka';if(/tequila|tekiila|mezcal/.test(t))return 'tequila';if(/rumm|\brum\b/.test(t))return 'rum';if(/džinn|dzinn|\bgin\b/.test(t))return 'gin';if(/konjak|cognac|brandy|brandi/.test(t))return 'brandy';if(/vein|wine/.test(t))return 'wine';return 'other'}
function parseProduct(html,url,now=new Date()){
 if(!productURL(url))return null;
 const data=extract(html,{...SOURCES[0],page:url,pattern:/\S/,anySize:true});if(!data)return null;
 const name=data.name.trim().replace(/\s+/g,' ');if(name.length>160)return null;
 const size=name.match(/(?:^|\s)(\d+(?:[,.]\d+)?)\s*(ml|cl|l)(?=\s|$|[,.])/i);if(!size)return null;
 const ml=Number(size[1].replace(',','.'))*({ml:1,cl:10,l:1000}[size[2].toLowerCase()]);if(!(ml>0&&ml<=20000))return null;
 const sku=url.split('/').pop();return {id:'rimi-'+sku,name,category:classify(url,name),quantity:Math.round(ml)+' ml',price:data.price,store:'Rimi',city:'Estonian online catalog (city unspecified)',country:'EE',currency:'EUR',date:now.toISOString().slice(0,10),checkedAt:now.toISOString(),sourceAge:'automatically checked',link:url,photoUrl:data.photo,barcode:'',deposit:null};
}
function createRimiImporter(db,{fetcher=fetch,wait=pause,log=console.log,maxPages=4,maxProducts=80}={}){
 db.exec('CREATE TABLE IF NOT EXISTS rimi_catalog(id TEXT PRIMARY KEY, payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS rimi_import_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL)');
 const put=db.prepare('INSERT INTO rimi_catalog(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload');const meta=db.prepare('INSERT INTO rimi_import_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');const read=db.prepare('SELECT value FROM rimi_import_meta WHERE key=?');
 let running=false,error='',checked=0,saved=0;const get=()=>({enabled:process.env.RIMI_IMPORT==='1',running,error,checked,saved,updated:read.get('updated')?.value||'',rows:db.prepare('SELECT payload FROM rimi_catalog').all().map(r=>JSON.parse(r.payload))});
 async function refresh(){if(running)return;running=true;error='';checked=0;saved=0;const cache=new Map();try{
  const fetchHtml=async url=>{if(!await checkRobots(url,fetcher,cache))throw Error('robots.txt disallows '+new URL(url).pathname);const res=await request(url,fetcher);if(!res.ok){await res.body?.cancel();throw Error('HTTP '+res.status+'; stopped without bypassing restrictions')}if(!/text\/html|application\/xhtml\+xml/i.test(res.headers.get('content-type')||'')){await res.body?.cancel();throw Error('Expected HTML response')}return readLimited(res)};
  let categories=JSON.parse(read.get('categories')?.value||'[]');let catIndex=Number(read.get('categoryIndex')?.value||0);let currentRoot=read.get('currentRoot')?.value||ROOT;if(currentRoot!==ROOT&&!categories.includes(currentRoot))currentRoot=ROOT;let page=Number(read.get('page')?.value||0);if(!Number.isInteger(page)||page<0||page>200)page=0;const links=new Map();let next=page;
  for(let n=0;n<maxPages;n++){const url=currentRoot+(next?'?currentPage='+next:'');const html=await fetchHtml(url);categories=[...new Set([...categories,...categoryLinks(html)])].slice(0,200);const discovered=discover(html);log('[RIMI IMPORT] catalog page '+next+' — '+discovered.length+' product links');if(!discovered.length||discovered.every(u=>links.has(u.split('/').pop()))){next=0;break}for(const u of discovered)links.set(u.split('/').pop(),u);next++;await wait(2500);if(links.size>=maxProducts)break}
  if(!links.size)throw Error('No product links discovered; catalog parser or pagination needs review');
  for(const url of [...links.values()].slice(0,maxProducts)){const html=await fetchHtml(url);categories=[...new Set([...categories,...categoryLinks(html)])].slice(0,200);meta.run('categories',JSON.stringify(categories));checked++;const record=parseProduct(html,url);if(record){put.run(record.id,JSON.stringify(record));saved++;if(saved===1||saved%10===0)log('[RIMI IMPORT] '+saved+' saved, '+checked+' checked')}await wait(2500)}
  if(!saved)throw Error('No unambiguous product prices parsed; prior records retained');
  if(next===0&&categories.length){if(currentRoot===ROOT)catIndex=0;else catIndex=(categories.indexOf(currentRoot)+1)%categories.length;currentRoot=categories[catIndex];meta.run('categoryIndex',String(catIndex))}meta.run('currentRoot',currentRoot);meta.run('categories',JSON.stringify(categories));meta.run('page',String(next));meta.run('updated',new Date().toISOString());log('[RIMI IMPORT] complete: '+saved+' saved, '+checked+' checked; next catalog page '+next);
 }catch(e){error=e.message;log('[RIMI IMPORT] '+error+'; previous prices retained')}finally{running=false}}
 return {get,refresh};
}
module.exports={discover,categoryLinks,parseProduct,createRimiImporter,productURL};
