'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createHash,timingSafeEqual}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {batchHours}=require('./catalog-coverage');
const {createCollector}=require('./open-prices');
const port=Number(process.env.PORT||3000);
const hosted=Boolean(process.env.RAILWAY_ENVIRONMENT_ID||process.env.RAILWAY_PROJECT_ID||process.env.HOST==='0.0.0.0'||process.env.PRIVATE_PASSWORD);
const host=hosted?'0.0.0.0':'127.0.0.1';
const domain=(process.env.PRIVATE_DOMAIN||process.env.RAILWAY_PUBLIC_DOMAIN||'').trim().toLowerCase();
const password=process.env.PRIVATE_PASSWORD||'';
const validDomain=v=>/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(v);
const extraDomains=(process.env.EXTRA_DOMAINS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
if(extraDomains.some(x=>!validDomain(x)))throw Error('EXTRA_DOMAINS must be comma-separated domain names without URL schemes or paths.');
const allowedDomains=new Set([domain,...extraDomains]);
if(hosted&&!validDomain(domain))throw Error('Hosted mode requires a valid PRIVATE_DOMAIN (or RAILWAY_PUBLIC_DOMAIN).');
if(hosted&&password&&password.length<16)throw Error('Optional PRIVATE_PASSWORD must be at least 16 characters, or remove it to disable login.');
const file=process.env.PRIVATE_DB_FILE||(process.env.RAILWAY_VOLUME_MOUNT_PATH?path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH,'private-prices.sqlite'):path.join(__dirname,'private-prices.sqlite'));
if(hosted&&process.env.RAILWAY_VOLUME_MOUNT_PATH&&path.dirname(path.resolve(file))!==path.resolve(process.env.RAILWAY_VOLUME_MOUNT_PATH))throw Error('PRIVATE_DB_FILE must be inside the attached volume.');
const db=new DatabaseSync(file);const collector=createCollector(db);
const rimi=require('./rimi-import').createRimiImporter(db);
const other=require('./other-import').createOtherImporter(db);
const photos=require('./photo-enrichment').createPhotoCache(db,()=>[...rimi.get().rows,...other.get().rows,...JSON.parse(fs.readFileSync(path.join(__dirname,'public','catalog.json'),'utf8'))]);
const digest=s=>createHash('sha256').update(s).digest();
const expected=digest('alkoradar:'+password);
function authenticated(req){const h=req.headers.authorization||'';if(!/^Basic [A-Za-z0-9+/=]+$/i.test(h))return false;return timingSafeEqual(digest(Buffer.from(h.slice(6),'base64').toString('utf8')),expected)}
const files={'/':'index.html','/app.js':'app.js','/drink-category.js':'drink-category.js','/style.css':'style.css','/catalog.json':'catalog.json'};
const ageCookie='alkoradar_adult';
function isAdult(req){return (req.headers.cookie||'').split(';').some(c=>c.trim()===ageCookie+'=yes')}
function ageSet(res,yes){res.setHeader('Set-Cookie',ageCookie+'='+(yes?'yes':'')+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(yes?'86400':'0')+(hosted?'; Secure':''))}
function serve(res,asset){let content;try{content=fs.readFileSync(path.join(__dirname,'public',asset))}catch(err){res.writeHead(err.code==='ENOENT'?404:500,{'Content-Type':'text/plain; charset=utf-8'});return res.end('File unavailable')};res.writeHead(200,{'Content-Type':asset.endsWith('.json')?'application/json; charset=utf-8':asset.endsWith('.html')?'text/html; charset=utf-8':asset.endsWith('.css')?'text/css; charset=utf-8':asset.endsWith('.svg')?'image/svg+xml':'application/javascript; charset=utf-8'});return res.end(content)}
const server=http.createServer((req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','same-origin');res.setHeader('X-Frame-Options','DENY');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: https://images.openfoodfacts.org https://rimibaltic-res.cloudinary.com https://cdn.barbora.ee https://superalko.ee https://www.superalko.ee https://cityalko.ee https://www.cityalko.ee https://coophaapsalu.ee; style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))};
 if(req.url==='/health'&&req.method==='GET')return send(200,{ok:true});
 const incoming=(req.headers.host||'').toLowerCase();
 if(hosted){
  if(!allowedDomains.has(incoming))return send(403,{error:'Unrecognized host'});
  if(req.headers['x-forwarded-proto']!=='https'){res.writeHead(308,{Location:'https://'+incoming+'/'});return res.end()}
  res.setHeader('Strict-Transport-Security','max-age=31536000');
  if(password&&!authenticated(req)){res.setHeader('WWW-Authenticate','Basic realm="AlkoRadar Private", charset="UTF-8"');return send(401,{error:'Authentication required'})}
 }else if(!['127.0.0.1:'+port,'localhost:'+port].includes(incoming))return send(403,{error:'Local access only'});
 // Allow stylesheet for the age confirmation page.
 if(req.method==='GET'&&['/style.css','/ui.js','/favicon.svg'].includes(req.url))return serve(res,req.url.slice(1));
 // Optional private-review mode; no-login mode still requires adult self-confirmation.
 if(hosted&&!password&&process.env.PRIVATE_REVIEW==='1'){if(req.url==='/'&&req.method==='GET')return serve(res,'public-notice.html');return send(403,{error:'Price dashboard is private; administrator must configure access.'})}
 if(req.method==='POST'&&['/age/confirm','/age/decline'].includes(req.url)){
  const origin=(hosted?'https://':'http://')+incoming;
  if((req.headers.origin&&req.headers.origin!==origin)||req.headers['sec-fetch-site']==='cross-site')return send(403,{error:'Invalid request origin'});
  const yes=req.url==='/age/confirm';ageSet(res,yes);res.writeHead(303,{Location:yes?'/':'/age/denied'});return res.end();
 }
 if(req.url==='/age/denied'&&req.method==='GET')return serve(res,'age-denied.html');
 if(req.url==='/'&&req.method==='GET'&&!isAdult(req))return serve(res,'age.html');
 if(!isAdult(req))return send(403,{error:'18+ confirmation required'});
 if(req.url==='/api/photo-catalog'&&req.method==='GET'){try{return send(200,photos.get())}catch{return send(500,{error:'Photo cache unavailable'})}}
 if(req.url==='/api/other-prices'&&req.method==='GET'){try{return send(200,other.get())}catch(err){return send(500,{error:'Retailer database unavailable'})}}
 if(req.url==='/api/rimi-prices'&&req.method==='GET'){try{return send(200,rimi.get())}catch(err){return send(500,{error:'Retailer database unavailable'})}}
 if(req.url==='/api/open-prices'&&req.method==='GET'){try{return send(200,collector.get())}catch(err){console.error('Price read failed:',err.message);return send(500,{error:'Price database unavailable'});}}
 const asset=Object.hasOwn(files,req.url)?files[req.url]:null;if(!asset||req.method!=='GET')return send(404,{error:'Not found'});
 let content;try{content=fs.readFileSync(path.join(__dirname,'public',asset))}catch(err){console.error('Static asset unavailable:',asset,err.code);return send(err.code==='ENOENT'?404:500,{error:'Static asset unavailable'});}
 res.writeHead(200,{'Content-Type':asset.endsWith('.json')?'application/json; charset=utf-8':asset.endsWith('.html')?'text/html; charset=utf-8':asset.endsWith('.css')?'text/css; charset=utf-8':asset.endsWith('.svg')?'image/svg+xml':'application/javascript; charset=utf-8'});res.end(content);
});
server.listen(port,host,()=>{console.log(`AlkoRadar ${hosted?(password?'password-protected hosted':'public hosted (no login)'):'local'} mode listening on port ${port}`);if(process.env.RETAILER_CHECK==='1'||process.env.RIMI_PROBE==='1'){require('./retailer-check').run().catch(err=>console.error('[RETAILER TEST] FAIL:',err.message));}if(process.env.RIMI_IMPORT==='1'){rimi.refresh();setInterval(()=>rimi.refresh(),batchHours()*3600000).unref()}if(process.env.OTHER_IMPORT){other.refresh().catch(e=>console.error('[OTHER IMPORT]',e.message));setInterval(()=>other.refresh().catch(e=>console.error('[OTHER IMPORT]',e.message)),batchHours()*3600000).unref()}if(process.env.NO_AUTO_SYNC!=='1'){setTimeout(()=>photos.refresh().catch(e=>console.warn('[PHOTO CACHE]',e.message)),10000).unref();setInterval(()=>photos.refresh().catch(e=>console.warn('[PHOTO CACHE]',e.message)),86400000).unref();collector.refresh();setInterval(()=>collector.refresh(),86400000).unref()}});
