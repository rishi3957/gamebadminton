/* Real GPU context-loss injection in a local ordinary WebGL match.
 * ARENA_BASELINE=1 records the unpatched behaviour instead of asserting the fix. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.ARENA_SOURCE_ROOT||path.resolve(__dirname,'..'), evidence=process.env.ARENA_ARTIFACTS||path.join(root,'tests/evidence/webgl-recovery');
const baseline=process.env.ARENA_BASELINE==='1';
(async()=>{
 const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.html':'text/html','.glb':'model/gltf-binary','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--in-process-gpu');}
 const browser=await chromium.launch(launch);
 try{
 const page=await browser.newPage({viewport:{width:960,height:640}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/?profile=1');
 await page.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready',null,{timeout:45000});
 await page.evaluate(()=>{Arena.setGraphicsQuality('low');Arena.startMatch({mode:'singles',target:7,footwork:'manual',difficulty:0,seed:5});window.qaLost=window.qaRestored=0;const c=document.querySelector('#court');const gl=c.getContext('webgl2');window.qaExtension=gl.getExtension('WEBGL_lose_context');if(!qaExtension)throw Error('WEBGL_lose_context unavailable');c.addEventListener('webglcontextlost',()=>qaLost++);c.addEventListener('webglcontextrestored',()=>qaRestored++);});
 await page.keyboard.press('Space');
 await page.evaluate(()=>{window.qaSample=()=>{const s=Arena.getSnapshot(),g=Arena.getGraphics(),p=Arena.getCameraProfile();return {tick:s.tick,points:s.points,phase:s.phase,matchId:s.matchId,elapsed:s.elapsedGame,shuttle:s.shuttle,marker:s.marker,actors:s.actors.map(a=>[a.x,a.z,a.stroke,a.swing,a.vx,a.vz]),paused:Arena.isPaused(),graphics:g,athlete:p.head,projectedMarker:p.marker,charge:!document.querySelector('#chargeGauge').hidden,loss:qaLost,restored:qaRestored};};});
 const snapshot=()=>page.evaluate(()=>qaSample());
 fs.mkdirSync(evidence,{recursive:true});const shot=n=>page.screenshot({path:path.join(evidence,(baseline?'baseline-':'fixed-')+n+'.png')});
 await shot('before');
 await page.waitForFunction(()=>{const s=Arena.getSnapshot();return s.phase==='flight'&&s.flightFrom===1&&s.marker.visible&&s.shuttle.position[1]>1.15},null,{timeout:20000});
 await page.keyboard.down('d');await page.keyboard.down('k');
 // Inject on a frame with the actual incoming marker visible. Capture the event
 // synchronously so score changes before dispatch cannot be attributed to loss time.
 const {before,lost}=await page.evaluate(async()=>{let start=performance.now();while(performance.now()-start<18000){const s=Arena.getSnapshot();if(s.phase==='flight'&&s.flightFrom===1&&s.marker.visible&&s.shuttle.position[1]>1.15&&qaSample().charge){
  const before=qaSample(),lost=await new Promise(resolve=>{document.querySelector('#court').addEventListener('webglcontextlost',()=>resolve(qaSample()),{once:true});qaExtension.loseContext();});return {before,lost};
 }await new Promise(requestAnimationFrame);}throw Error('no incoming marker');});
 assert.equal(before.charge,true,'real held charge before loss');
 if(!baseline){assert.equal(await page.locator('#resume').isDisabled(),true);await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>Arena.isPaused()),true);}
 await page.waitForTimeout(2500);const during=await snapshot();await shot('lost');
 await page.keyboard.up('k'); // cancellation must not fire the held shot

 await page.evaluate(()=>{window.qaAutoResume=null;Arena.on('pause',e=>{if(!e.paused&&qaRestored===1&&!qaAutoResume)qaAutoResume=qaSample()});qaExtension.restoreContext()});await page.waitForFunction(()=>qaRestored===1,null,{timeout:30000});
 let restored;if(!baseline){await page.waitForFunction(()=>qaAutoResume!==null,null,{timeout:30000});restored=await page.evaluate(()=>qaAutoResume);}else{await page.waitForTimeout(700);restored=await snapshot();}await shot('restored');
 let resumedSnapshot=null;
 if(!baseline){
  assert.equal(lost.paused,true);assert.equal(lost.tick,before.tick);assert.deepEqual(lost.points,before.points);assert.equal(during.tick,lost.tick);assert.deepEqual(during.points,lost.points);assert.deepEqual(during.shuttle,lost.shuttle);assert.deepEqual(during.actors,lost.actors);assert.equal(during.charge,false);
  assert.equal(restored.tick,lost.tick);assert.deepEqual(restored.shuttle,lost.shuttle);assert.deepEqual(restored.actors,lost.actors);assert.equal(restored.elapsed,lost.elapsed);assert.equal(restored.marker.visible,true);assert.ok(restored.projectedMarker&&restored.athlete);assert.deepEqual(restored.points,lost.points);assert.deepEqual(restored.marker,lost.marker);assert.equal(restored.paused,false);assert.equal(restored.graphics.modelStatus,'ready');assert.equal(restored.graphics.webgl,true);
  assert.equal(await page.locator('#resume').isEnabled(),true);
  assert.ok(await page.locator('#pauseOverlay').evaluate(e=>e.classList.contains('hidden')),'automatic return to the court');await page.keyboard.down('d'); // repeat from the old hold
  await page.waitForFunction(t=>Arena.getSnapshot().tick>t+10,lost.tick);
  await page.keyboard.up('d');const resumed=resumedSnapshot=await snapshot();assert.equal(resumed.paused,false);assert.equal(resumed.actors[0][2],lost.actors[0][2],'held shot must not fire');assert.ok(resumed.actors[0][4]<=lost.actors[0][4]+1e-8,'repeated old movement key must not accelerate');assert.equal(resumed.matchId,lost.matchId);assert.equal(resumed.charge,false);await shot('resumed');
 }else{await page.keyboard.up('d');
 }
 const after=await snapshot();
 let localNetworkGuard=null;
 if(!baseline){
  await page.evaluate(()=>{Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[],sendSnapshot:()=>{}});Arena.startMatch({mode:'singles',target:7,footwork:'manual',difficulty:0,seed:5,multiplayer:true});});
  await page.keyboard.press('Space');await page.waitForFunction(()=>Arena.getSnapshot().phase==='flight');
  await page.evaluate(()=>{qaExtension=document.querySelector('#court').getContext('webgl2').getExtension('WEBGL_lose_context');qaExtension.loseContext();});
  await page.waitForFunction(()=>qaLost===2);const networkLost=await snapshot();await page.waitForTimeout(800);const networkDuring=await snapshot();console.log('ONLINE GRAPHICS LOSS CHECK',JSON.stringify({lostTick:networkLost.tick,duringTick:networkDuring.tick,paused:networkDuring.paused,errors}));
  assert.equal(networkLost.paused,false);assert.equal(networkDuring.paused,false);assert.ok(networkDuring.tick>networkLost.tick);
  await page.evaluate(()=>qaExtension.restoreContext());await page.waitForFunction(()=>qaRestored===2);
  localNetworkGuard={lostTick:networkLost.tick,duringTick:networkDuring.tick,paused:networkDuring.paused};await page.evaluate(()=>Arena.disconnectNetwork());
 }
 const report={before,lost,during,restored,resumed:resumedSnapshot,after,localNetworkGuard,errors};fs.writeFileSync(path.join(evidence,(baseline?'baseline':'fixed')+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
