/* Actual local WebGL before/after (baseline instrumented only with the same
 * read-only diagnostic). Real camera gestures, no geometry/pose injection. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.env.ARENA_ROOT||path.join(__dirname,'..')),out=process.env.ARENA_ARTIFACTS||'/tmp/arena-umpire-facing',baseline=process.env.ARENA_UMPIRE_BASELINE==='1';
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:Number(process.env.ARENA_UMPIRE_DPR||2)});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/?profile=1');await page.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready',null,{timeout:60000});assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),true);if(process.env.ARENA_EXPECT_NATIVE==='1')await page.waitForFunction(()=>Arena.getUmpireProfile()?.model==='native',null,{timeout:60000});
  const report={};
  async function sample(name,side=0){
   await page.waitForFunction(({side})=>{const p=Arena.getUmpireProfile();return p&&p.calls>0&&(!side||side*p.camera[0]>12);},{side},{timeout:45000});
   // Wait until a genuine render frame reflects camera state, not just input.
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const p=await page.evaluate(()=>Arena.getUmpireProfile());assert.ok(Math.abs(p.towardCourt-(baseline?-1:1))<1e-8,'seated model front faces court centre');
   if(side)assert.ok((baseline?side:-side)*p.towardCamera>.8,'same official has the expected front/back side to actual camera');
   const xs=p.corners.map(c=>c[0]),ys=p.corners.map(c=>c[1]);assert.ok(p.corners.every(c=>c[2]>=-1&&c[2]<=1));const l=Math.max(0,Math.floor(Math.min(...xs)-8)),t=Math.max(0,Math.floor(Math.min(...ys)-8)),r=Math.min(1280,Math.ceil(Math.max(...xs)+8)),b=Math.min(720,Math.ceil(Math.max(...ys)+8));assert.ok(r>l&&b>t);
   await page.screenshot({path:path.join(out,name+'-court.png'),scale:'css'});await page.screenshot({path:path.join(out,name+'-official.png'),clip:{x:l,y:t,width:r-l,height:b-t},scale:'device'});
   report[name]={...p,clip:[l,t,r-l,b-t]};console.log('UMPIRE',name,JSON.stringify({forward:p.forward,towardCourt:p.towardCourt,towardCamera:p.towardCamera,camera:p.camera,geometry:p.geometry,calls:p.calls,triangles:p.triangles}));
  }
  await page.evaluate(()=>Arena.startMatch({mode:'singles',target:21,footwork:'manual',camera:'action',graphics:'high',seed:5}));await page.waitForFunction(()=>Arena.getStats().phase==='ready');await sample('action');
  await page.evaluate(()=>Arena.startMatch({mode:'singles',target:21,footwork:'manual',camera:'free',graphics:'high',seed:5}));await page.waitForFunction(()=>Arena.getStats().phase==='ready');
  async function orbit(side){
   await page.locator('#centerCam').click();await page.mouse.move(640,340);await page.mouse.down();await page.mouse.move(640-side*224,243,{steps:8});await page.mouse.up();await page.mouse.move(640,340);await page.mouse.wheel(0,-270);
   await sample(side===-1?'court-side':'chair-back',side);
  }
  await orbit(-1);await orbit(1);
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({baseline,report},null,2));
  if(process.env.ARENA_UMPIRE_COMPARE){
   const old=JSON.parse(fs.readFileSync(process.env.ARENA_UMPIRE_COMPARE,'utf8')).report;
   for(const k of Object.keys(report)){assert.deepEqual(report[k].geometry,old[k].geometry,'geometry vertex/triangle counts, position checksum unchanged');assert.deepEqual(report[k].position,old[k].position);assert.equal(report[k].calls,old[k].calls,'draw calls unchanged at matched view');assert.equal(report[k].triangles,old[k].triangles,'rendered triangle count unchanged at matched view');}
  }
  console.log(baseline?'UMPIRE BASELINE REPRODUCED':'UMPIRE COURT-FACING PASS');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
