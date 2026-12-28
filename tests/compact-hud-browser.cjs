/* Actual WebGL browser regression; emulated touch, no synthetic match events. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=process.env.HUD_SCREENSHOTS||'/tmp/arena-compact-hud';
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
 if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
 fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d));
});
const intersects=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0])>.5&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>.5;
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const page=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready',{},{timeout:45000});
  assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),true,'real WebGL required');
  await page.locator('[data-pref=mode]').selectOption('doubles');
  await page.locator('#arena-career [data-action=start]').tap();
  await page.waitForFunction(()=>Arena.getStats().phase==='ready');
  const inspect=()=>page.evaluate(()=>{
   const rect=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]};
   const controls=Array.from(document.querySelectorAll('[data-mobile-shot],#joystick')).filter(e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().height&&getComputedStyle(e).display!=='none');
   return {size:[innerWidth,innerHeight],phase:Arena.getStats().phase,score:rect('.scoreboard'),telemetry:rect('.telemetry'),meter:rect('.shot-meter'),callout:rect('.callout'),heading:rect('.shot-heading'),formation:rect('.formation-hud'),controls:controls.map(e=>{const r=e.getBoundingClientRect(),o=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {name:e.dataset.mobileShot||e.id,hit:!!(o&&(o===e||e.contains(o)))}})};
  });
  function validate(r){
   assert.equal(intersects(r.score,r.telemetry),false,'scoreboard overlaps telemetry: '+JSON.stringify(r));
   assert.equal(intersects(r.meter,r.callout),false,'shot meter overlaps callout: '+JSON.stringify(r));
   assert.equal(intersects(r.meter,r.heading),false,'shot meter overlaps shot heading: '+JSON.stringify(r));
   assert.equal(intersects(r.callout,r.formation),false,'callout overlaps formation: '+JSON.stringify(r));
   assert.ok(r.controls.every(c=>c.hit),'active joystick/shot targets obscured: '+JSON.stringify(r.controls));
   if(r.phase==='flight')assert.equal(r.controls.length,7,'all six shot buttons + joystick present during rally');
   console.log(JSON.stringify(r));
  }
  validate(await inspect());await page.screenshot({path:out+'/320-serve.png'});
  await page.locator('[data-mobile-shot=forehand]').tap();await page.waitForFunction(()=>Arena.getStats().phase==='flight');
  validate(await inspect());await page.screenshot({path:out+'/320-flight.png'});
  const matchId=await page.evaluate(()=>Arena.getStats().matchId);
  await page.setViewportSize({width:568,height:320});await page.waitForTimeout(350);
  assert.equal(await page.evaluate(()=>Arena.getStats().matchId),matchId);
  validate(await inspect());await page.screenshot({path:out+'/568-flight.png'});
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(350);
  assert.equal(await page.evaluate(()=>Arena.getStats().matchId),matchId);
  validate(await inspect());await page.screenshot({path:out+'/390-control.png'});
  assert.deepEqual(errors,[]);
  console.log('ACTUAL WEBGL compact HUD bounds and active button hit-tests PASS');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
