/* Real desktop WebGL at the reported Mac viewport. CSS geometry/touch safe:
   both immersive and clickable keyboard controls, no simulation modifications. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS;
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'}).end(d));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{const page=await browser.newPage({viewport:{width:1067,height:720},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>ArenaCareer&&Arena.getGraphics().modelStatus==='ready',null,{timeout:60000});
 await page.evaluate(()=>Arena.startMatch({mode:'doubles',target:21,difficulty:1,footwork:'manual',graphics:'low'}));await page.waitForFunction(()=>Arena.getStats().phase==='ready');
 const report={};
 const sample=async name=>{
  const result=await page.evaluate(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,r:r.right,b:r.bottom}};const get=s=>rect(document.querySelector(s));const visible=e=>!!(e.offsetWidth&&e.offsetHeight&&getComputedStyle(e).visibility!=='hidden');const btns=[...document.querySelectorAll('.app button')].filter(e=>visible(e)&&!e.closest('.overlay')).map(e=>{const b=rect(e),hit=document.elementFromPoint(b.x+b.w/2,b.y+b.h/2);return {name:e.id||e.dataset.shot||e.dataset.move,rect:b,hit:hit===e||e.contains(hit)};});const legend=[...document.querySelectorAll('.desktop-key-legend b')].filter(visible).map(rect);return {viewport:[innerWidth,innerHeight],stage:get('#stage'),footer:get('footer'),score:get('.scoreboard'),telemetry:get('.telemetry'),callout:get('.callout'),meter:get('.shot-meter'),formation:get('.formation-hud'),legend,btns,immersive:document.body.classList.contains('desktop-immersive'),stats:Arena.getStats()};});
  const overlap=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.y,b.y));const within=(a,b)=>a.x>=b.x-.5&&a.y>=b.y-.5&&a.r<=b.r+.5&&a.b<=b.b+.5;
  result.scoreTelemetryOverlap=overlap(result.score,result.telemetry);assert.equal(result.scoreTelemetryOverlap,0,'scoreboard must not occlude telemetry');
  for(const n of ['score','telemetry','callout','meter','formation'])assert.ok(within(result[n],result.stage),n+' clipped by stage');
  for(const r of result.legend)assert.ok(within(r,result.footer),'legend badge clipped by footer');
  const viewport={x:0,y:0,r:result.viewport[0],b:result.viewport[1]};
  for(const b of result.btns){assert.ok(within(b.rect,viewport),b.name+' off screen');assert.ok(b.hit,b.name+' obstructed');}
  if(out){fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,name+'.png')});}report[name]=result;return result;
 };
 const a=await sample('desktop-immersive-ready');assert.equal(a.immersive,true);await page.locator('#desktopControlToggle').click();const b=await sample('desktop-keys-ready');assert.equal(b.immersive,false);assert.ok(b.btns.length>a.btns.length);
 await page.locator('#serve').click();await page.waitForFunction(()=>Arena.getStats().phase==='flight');const f=await sample('desktop-keys-flight');assert.equal(f.immersive,false);
 await page.locator('#desktopControlToggle').click();await sample('desktop-immersive-flight');
 assert.deepEqual(errors,[]);console.log('REAL DESKTOP HUD PASS',JSON.stringify(Object.fromEntries(Object.entries(report).map(([k,v])=>[k,{score:v.score,telemetry:v.telemetry,scoreTelemetryOverlap:v.scoreTelemetryOverlap,stage:v.stage,buttons:v.btns.length,legend:v.legend.length}]))));if(out)fs.writeFileSync(path.join(out,'desktop-hud.json'),JSON.stringify(report,null,2));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
