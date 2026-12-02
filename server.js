'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {createCollector}=require('./open-prices');
const db=new DatabaseSync(path.join(__dirname,'private-prices.sqlite')); const collector=createCollector(db);
const port=Number(process.env.PORT||3000), host='127.0.0.1';
const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css'};
const server=http.createServer((req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: https://images.openfoodfacts.org; style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))};
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))return send(403,{error:'Local access only'});
 if(req.url==='/api/open-prices'&&req.method==='GET')return send(200,collector.get());
 if(req.url==='/api/refresh'&&req.method==='POST'){
  if(req.headers.origin!==`http://${req.headers.host}`||req.headers['sec-fetch-site']==='cross-site')return send(403,{error:'Local origin required'});
  collector.refresh();return send(202,{ok:true});
 }
 const file=files[req.url];if(!file||req.method!=='GET')return send(404,{error:'Not found'});
 res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8'});res.end(fs.readFileSync(path.join(__dirname,'public',file)));
});
server.listen(port,host,()=>{console.log(`Private AlkoRadar: http://${host}:${port}`);if(process.env.NO_AUTO_SYNC!=='1'){collector.refresh();setInterval(()=>collector.refresh(),86400000).unref()}});
