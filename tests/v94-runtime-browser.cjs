/* Real Chromium/WebGL reproduction of a lost frame callback and a
 * transient renderer exception; deliberately labelled QA fault injection.
 * No score, flight, or contact is fabricated. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v94-runtime';fs.mkdirSync(out,{recursive:true});
const baseline=process.env.ARENA_BASELINE==='1';
const inject=`
window.v94InjectRenderFault=(n=1)=>{const orig=renderer.render;renderer.render=function(s,c){if(s===scene&&c===camera&&n-->0){if(n===0)renderer.render=orig;throw new Error('V94 controlled renderer fault');}return orig.apply(renderer,arguments);};};
window.v94Frame=()=>({tick:simulationTick,phase,paused,frames:window.Arena.getRuntimeStatus?.()?.frames,rt:window.Arena.getRuntimeStatus?.()??null,draws:renderer?.info.render.frame});
window.v94Step=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);return Arena.getSnapshot();};
window.v94Draw=()=>{if(renderer){paintAthleteShadows(performance.now());renderer.render(scene,camera);}else drawSoftware();};
window.v94InjectSimulationFault=()=>{const orig=update;update=function(){update=orig;throw Error('V94 controlled simulation fault');};};
`;
(async()=>{const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,file=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(file);if(route==='/game.js'){if(baseline)data=cp.execFileSync('git',['show','d6cc2af:game.js'],{cwd:root});data=data.toString()+inject;}res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.json':'application/json','.wav':'audio/wav'})[path.extname(file)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
try{
 const page=await browser.newPage({viewport:{width:640,height:420},deviceScaleFactor:1}),errors=[],warnings=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='warning'&&e.text().includes('Arena runtime'))warnings.push(e.text());});
 await page.addInitScript(()=>{const orig=requestAnimationFrame.bind(window);let hold=false,pending=null;window.v94RAFHold=flag=>{hold=flag;if(!flag&&pending){const cb=pending;pending=null;orig(cb);}};window.requestAnimationFrame=cb=>{if(hold&&cb.name==='tick'){pending=cb;return 0;}return orig(cb);};});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?quality=low&profile=1');await page.waitForFunction(()=>window.ArenaCareer&&window.ArenaReplay&&window.v94Frame&&Arena.getGraphics().modelStatus==='ready',null,{timeout:90000});
 const start=async online=>page.evaluate(o=>{Arena.openMenu();window.sent=0;if(o)Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1],sendSnapshot:()=>sent++});Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,graphics:'low',broadcastIntro:'off',footwork:'auto',multiplayer:o});ArenaCareer.hide();},online);
 // First test loss of RAF scheduling while the JS event loop still runs.
 await start(true);await page.waitForFunction(()=>Arena.getSnapshot().tick>5,null,{timeout:45000});
 await page.evaluate(()=>v94RAFHold(true));await page.waitForTimeout(600);
 const hostStart=await page.evaluate(()=>({f:v94Frame(),sent}));await page.waitForTimeout(1400);const hostEnd=await page.evaluate(()=>({f:v94Frame(),sent}));
 console.log('HOST RAF SUSPENSION',JSON.stringify({baseline,hostStart,hostEnd}));
 if(baseline){assert.ok(hostEnd.f.tick-hostStart.f.tick<=6,'baseline host scheduler stalls');assert.equal(hostEnd.sent,hostStart.sent);}
 else{assert.ok(hostEnd.f.tick-hostStart.f.tick>=24,'host watchdog advances bounded physics');assert.ok(hostEnd.sent>hostStart.sent);assert.ok(hostEnd.f.rt.watchdogFrames>hostStart.f.rt.watchdogFrames);assert.equal(hostEnd.f.paused,false);}
 await page.evaluate(()=>{Arena.disconnectNetwork();v94RAFHold(false);}); 
 // Runtime renderer fault during a real offline point. Baseline loses its
 // only rAF callback; fixed code continues rendering/ticking after recovery.
 await start(false);await page.keyboard.press('Space');await page.waitForFunction(()=>Arena.getSnapshot().tick>8&&Arena.getSnapshot().phase==='flight',null,{timeout:45000});
 await page.evaluate(()=>v94InjectRenderFault(1));
 if(baseline){await page.waitForFunction(()=>true);await page.waitForTimeout(900);const a=await page.evaluate(()=>v94Frame());await page.waitForTimeout(1200);const b=await page.evaluate(()=>v94Frame());assert.equal(b.tick,a.tick);assert.ok(errors.some(e=>e.includes('V94 controlled renderer fault')));console.log('BASELINE RENDER STALL',JSON.stringify({a,b,errors}));}
 else{
  await page.waitForFunction(()=>Arena.getRuntimeStatus().lastError?.stage==='render',null,{timeout:45000});const fault=await page.evaluate(()=>v94Frame());
  assert.ok(fault.rt.recovering||fault.rt.renderFailures===0);
  await page.waitForFunction(t=>Arena.getSnapshot().tick>t+8&&!Arena.getRuntimeStatus().recovering,fault.tick,{timeout:45000});
  const recovered=await page.evaluate(()=>v94Frame());assert.ok(recovered.rt.frames>fault.rt.frames);assert.ok(recovered.tick>fault.tick);assert.equal(recovered.rt.renderFailures,0);
  console.log('NATIVE TRANSIENT RECOVERY',JSON.stringify({fault,recovered,errors,warnings}));
  // Repeated errors back off and preserve the existing input surface; no
  // infinite exception loop, no reload or reset.
  await start(true);await page.evaluate(()=>v94InjectRenderFault(3));
  await page.waitForFunction(()=>Arena.getRuntimeStatus().renderFailures>=2,null,{timeout:45000});const repeat=await page.evaluate(()=>({f:v94Frame(),sent,visible:!!document.querySelector('.arena-render-recovery:not([hidden])'),pointer:getComputedStyle(document.querySelector('.arena-render-recovery')).pointerEvents,hasLiteOverlay:!!document.querySelector('.arena-runtime-fallback')}));
  assert.ok(repeat.visible&&!repeat.hasLiteOverlay);assert.equal(repeat.pointer,'none');await page.screenshot({path:path.join(out,'recovery-view.png')});
  await page.waitForFunction(()=>!Arena.getRuntimeStatus().recovering&&Arena.getRuntimeStatus().renderFailures===0,null,{timeout:60000});const recoveredHost=await page.evaluate(()=>({f:v94Frame(),sent}));assert.ok(recoveredHost.f.tick>repeat.f.tick&&recoveredHost.sent>repeat.sent);
  console.log('NATIVE REPEATED RECOVERY',JSON.stringify({repeat,recoveredHost}));
  // A simulation exception is different: fail safe, no extra points,
  // visible restart/quit, healthy scheduler.
  await page.evaluate(()=>Arena.disconnectNetwork());await start(false);const original=await page.evaluate(()=>Arena.getSnapshot());await page.evaluate(()=>v94InjectSimulationFault());await page.waitForFunction(()=>Arena.getRuntimeStatus().simulationBlocked,null,{timeout:45000});const blocked=await page.evaluate(()=>v94Frame());await page.waitForTimeout(650);const still=await page.evaluate(()=>v94Frame());assert.equal(still.tick,blocked.tick);assert.ok(still.rt.frames>blocked.rt.frames);assert.equal(await page.locator('#resume').isDisabled(),true);assert.equal(await page.locator('#restart').isEnabled(),true);assert.deepEqual(await page.evaluate(()=>Arena.getSnapshot().points),original.points);
  await page.locator('#restart').click();await page.waitForFunction(()=>!Arena.getRuntimeStatus().simulationBlocked&&!Arena.isPaused());assert.notEqual(await page.evaluate(()=>Arena.getSnapshot().matchId),original.matchId);assert.deepEqual(errors,[]);console.log('RUNTIME SAFE RESTART PASS');
 }
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
