/* Real WebGL umpire asset, court-facing pose, bounds and native gaze.
 * No game-state injection; exact local source and actual keyboard rally. */
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),http=require('http'),{chromium}=require('playwright');
const root=path.resolve(process.env.ARENA_ROOT||path.join(__dirname,'..')),out=process.env.ARENA_ARTIFACTS||'/tmp/arena-native-umpire',blocked=process.env.ARENA_BLOCK_UMPIRE==='1';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png'};
(async()=>{fs.mkdirSync(out,{recursive:true});const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{return res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const launch={headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']};if(process.env.ARENA_CHROMIUM)launch.executablePath=process.env.ARENA_CHROMIUM;
const browser=await chromium.launch(launch);try{const p=await browser.newPage({viewport:{width:960,height:640},deviceScaleFactor:1}),errors=[];p.on('pageerror',e=>errors.push(e.message));
if(blocked)await p.route('**/court-umpire.glb*',route=>route.abort());
await p.goto('http://127.0.0.1:'+server.address().port+'/?profile=1');await p.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready',null,{timeout:90000});
if(!blocked)await p.waitForFunction(()=>Arena.getUmpireProfile()?.model==='native',null,{timeout:90000});
await p.evaluate(()=>{Arena.setGraphicsQuality('low');Arena.startMatch({mode:'singles',target:21,footwork:'manual',difficulty:0,seed:5,camera:'action'});});
await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready');const ready=await p.evaluate(()=>Arena.getUmpireProfile());assert.equal(ready.model,blocked?'fallback':'native');assert.ok(ready.towardCourt>.99999);
if(!blocked){assert.equal(ready.geometry.length,3);assert.equal(ready.geometry.reduce((s,o)=>s+o.triangles,0),7448);assert.ok(ready.bounds.max[0]<-3.05,'entire umpire outside sideline');assert.ok(Math.abs(ready.bounds.min[1]-ready.soleY)<.003,'actual shoe surface at calibrated footrest');assert.ok(ready.bounds.max[1]-ready.seatY>.75&&ready.bounds.max[1]-ready.seatY<1.1,'seated adult height');}
await p.screenshot({path:path.join(out,blocked?'fallback.png':'ready.png')});
if(!blocked){
 await p.keyboard.press('Space');await p.waitForFunction(()=>Arena.getSnapshot().phase==='flight',null,{timeout:60000});
 const rows=await p.evaluate(async()=>{const a=[],start=performance.now();let last='';while(performance.now()-start<90000){const s=Arena.getSnapshot(),q=Arena.getUmpireProfile();if(q?.headAngles){const k=q.headAngles.join(',');if(k!==last){last=k;a.push({phase:s.phase,shuttle:s.shuttle,angles:q.headAngles,bounds:q.bounds});}}if(s.phase==='point'&&a.length>4)break;await new Promise(requestAnimationFrame);}return a;});
 assert.ok(rows.length>=3,'actual flight gaze samples');assert.ok(rows.every(r=>Math.abs(r.angles[0])<=.19&&Math.abs(r.angles[1])<=.201&&r.bounds.max[0]<-3.05));assert.ok(Math.max(...rows.map(r=>Math.abs(r.angles[1])))>.01,'head tracks actual shuttle laterally');
 await p.screenshot({path:path.join(out,'rally.png')});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({ready,rows,errors},null,2));console.log('UMPIRE NATIVE PASS',JSON.stringify({ready,frames:rows.length,maxYaw:Math.max(...rows.map(r=>Math.abs(r.angles[1]))),maxPitch:Math.max(...rows.map(r=>Math.abs(r.angles[0]))),phases:[...new Set(rows.map(r=>r.phase))]}));
}else console.log('UMPIRE FALLBACK PASS',JSON.stringify(ready));
assert.deepEqual(errors,[]);
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
