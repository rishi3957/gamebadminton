/* Controlled WebGL draw failures through a real Quick Match. V132 reproduces
 * the visible recovery notice + stalled simulation, and retains stale Three
 * render-list stack depth after an exception. V133 must keep the same tier,
 * preserve the score/flight and recover *actual* context loss automatically.
 * This test intentionally injects failures; it does not claim the underlying
 * physical GPU/driver problem has been reproduced. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),cp=require('child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),baseline=process.env.ARENA_BASELINE==='1';
const fixture=`
window.qaState=()=>({rt:Arena.getRuntimeStatus(),g:Arena.getGraphics(),lighting:Arena.getLightingProfile(),id:matchId,tick:simulationTick,points:points.slice(),phase,paused,shuttle:shuttle.position.toArray(),notice:!!document.querySelector('.arena-render-recovery:not([hidden])'),pause:!$('pauseOverlay').classList.contains('hidden'),charge:!!activeCharge,depth:window.qaDepth.slice(),ctxLost:renderer.getContext().isContextLost()});
window.qaDepth=[];const originalGet=renderer.renderLists.get;renderer.renderLists.get=function(scene,depth){window.qaDepth.push(depth);return originalGet.apply(this,arguments)};
window.qaRender=()=>{renderFrame(Math.max(performance.now(),runtimeStatus.retryAt+1),.016);return qaState()};
window.qaFrame=()=>{last=performance.now()-18;tick(performance.now());return qaState()};
window.qaClearDepth=()=>{window.qaDepth.length=0;};
window.qaOfficials=()=>{const old=originalCourtside.update;originalCourtside.update=()=>{throw Error('Controlled courtside animation failure')};window.qaRestoreOfficials=()=>{originalCourtside.update=old;};};
window.qaOnce=()=>{let calls=0;const old=scene.onAfterRender;scene.onAfterRender=function(){if(++calls===1){throw Error('Controlled exception INSIDE WebGL render stack');}return old.apply(this,arguments)};window.qaRestoreRender=()=>{scene.onAfterRender=old;};};
window.qaImpact=()=>{const a={t:0,visual:getReplayVisual(),cam:{fov:camera.fov,position:camera.position.toArray(),quaternion:camera.quaternion.toArray()}};decisiveHighlight={frames:[a,{...a,t:.15}],elapsed:0};const old=scene.onBeforeRender;scene.onBeforeRender=function(r,s,c){if(c===impactCamera)throw Error('Controlled impact camera fault');return old.apply(this,arguments)};window.qaRestoreRender=()=>{scene.onBeforeRender=old;};};
window.qaPersistent=()=>{const old=scene.onAfterRender;scene.onAfterRender=()=>{throw Error('Controlled invalid GPU resources until context rebuild')};const c=renderer.domElement;c.addEventListener('webglcontextrestored',()=>{scene.onAfterRender=old;},{once:true});};
window.qaLose=()=>{window.qaExtension=renderer.getContext().getExtension('WEBGL_lose_context');qaExtension.loseContext()};
window.qaRestore=()=>qaExtension.restoreContext();
window.qaPause=()=>togglePause();window.qaFps=()=>{const old=nextPresentationAt;nextPresentationAt=0;let due=0;for(let i=0;i<120;i++)if(presentationDue(10000+i*1000/120))due++;nextPresentationAt=old;return due;};
`;
(async()=>{
 const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{
 let d=baseline&&['/game.js','/three.module.min.js','/index.html','/'].includes(route)?cp.execFileSync('git',['show','3e73f7a:'+(route==='/'?'index.html':route.slice(1))],{cwd:root}):fs.readFileSync(f);
 if(route==='/game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')+fixture;
 res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(d);
 }catch{res.writeHead(404).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|WebGLProgram/i.test(m.text()))errors.push(m.text());});
 await p.addInitScript(()=>localStorage.setItem('onlybadminton.preferences.v1',JSON.stringify({matchDefaultsVersion:60,broadcastIntro:'off',cueSound:'off',graphics:'high',target:7,difficulty:0,stadium:'centre'})));
 await p.goto('http://127.0.0.1:'+server.address().port+'/?profile=1&quality=high');await p.waitForFunction(()=>window.ArenaCareer&&window.qaState&&Arena.getGraphics().modelStatus==='ready',null,{timeout:90000});
 await p.locator('#arena-career [data-action="start"]').click();await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready');
 const ready=await p.evaluate(()=>qaRender());assert.ok(ready.g.locked&&ready.g.webgl&&ready.lighting.physical);
 await p.keyboard.press('Space');assert.equal(await p.evaluate(()=>Arena.getSnapshot().phase),'flight');
 const stable=await p.evaluate(()=>qaRender());
 await p.evaluate(()=>qaOfficials());
 const broken=await p.evaluate(()=>qaRender()),next=await p.evaluate(()=>qaFrame());
 if(baseline){assert.ok(broken.notice&&broken.rt.recovering);assert.equal(next.tick,broken.tick);console.log('V132 OPTIONAL FAILURE REPRO',JSON.stringify({notice:broken.notice,tick:broken.tick,next:next.tick}));}
 else{assert.ok(!broken.notice&&!broken.rt.recovering);assert.equal(broken.rt.visualFailures,1);assert.ok(next.tick>broken.tick);assert.equal(broken.rt.lastGraphicsError.stage,'courtside animation');console.log('OPTIONAL FAILURE ISOLATED',JSON.stringify({notice:broken.notice,tick:broken.tick,next:next.tick}));}
 await p.evaluate(()=>{qaRestoreOfficials();qaRender();qaClearDepth();qaOnce()});
 const once=await p.evaluate(()=>qaRender());
 const restored=await p.evaluate(()=>{qaRestoreRender();return qaRender()});
 if(baseline){assert.ok(once.notice&&restored.depth.includes(1));console.log('V132 STALE WEBGL RENDER DEPTH REPRO',restored.depth);return;}
 assert.ok(!once.notice&&!once.rt.recovering);assert.ok(once.rt.graphicsRetries>0);assert.ok(once.depth.every(x=>x===0),JSON.stringify(once.depth));assert.ok(restored.depth.every(x=>x===0));
 assert.equal(once.g.mode,stable.g.mode);assert.equal(once.g.scale,stable.g.scale);assert.equal(once.id,stable.id);assert.deepEqual(once.points,stable.points);
 console.log('SAME-FRAME CORE RETRY / UNWOUND THREE STACK',once.depth,restored.depth);
 await p.evaluate(()=>{qaClearDepth();qaImpact()});
 const cinematic=await p.evaluate(()=>qaRender());assert.ok(!cinematic.notice&&!cinematic.rt.recovering);assert.equal(cinematic.rt.lastGraphicsError.stage,'winning highlight');assert.ok(cinematic.depth.every(x=>x===0));await p.evaluate(()=>qaRestoreRender());
 assert.equal(await p.evaluate(()=>qaFps()),60);
 const moduleURLs=await p.evaluate(()=>performance.getEntriesByType('resource').map(x=>x.name).filter(x=>x.includes('three.module.min.js')));
 assert.equal(moduleURLs.length,1);assert.ok(moduleURLs[0].includes('?v=133'));console.log('ONE THREE MODULE + 60Hz BOUNDED DRAW SUBMISSIONS');
 // Real context loss in a running match. Nothing may score or advance
 // while the context is absent; on the first healthy frame, resume itself.
 const before=await p.evaluate(()=>qaState());await p.evaluate(()=>qaLose());
 await p.waitForFunction(()=>qaState().rt.webglContextLost);
 const lost=await p.evaluate(()=>qaFrame());assert.ok(lost.paused&&lost.ctxLost);assert.equal(lost.tick,before.tick);assert.deepEqual(lost.points,before.points);assert.equal(lost.id,before.id);
 await p.evaluate(()=>qaRestore());await p.waitForFunction(()=>!qaState().rt.webglContextLost,null,{timeout:30000});
 const recovered=await p.evaluate(()=>qaRender());assert.ok(!recovered.paused&&!recovered.pause&&!recovered.notice);assert.equal(recovered.tick,lost.tick);assert.deepEqual(recovered.points,lost.points);assert.deepEqual(recovered.shuttle,lost.shuttle);assert.equal(recovered.g.mode,stable.g.mode);assert.equal(recovered.g.scale,stable.g.scale);
 const nextLive=await p.evaluate(()=>qaFrame());assert.ok(nextLive.tick>recovered.tick);
 console.log('ACTUAL CONTEXT RESTORE AUTO RESUMED',JSON.stringify({lost:lost.tick,recovered:recovered.tick,next:nextLive.tick,mode:recovered.g.mode,scale:recovered.g.scale}));
 // A user pause is not a graphics pause. Never auto-resume it.
 await p.evaluate(()=>qaPause());await p.evaluate(()=>qaLose());await p.waitForFunction(()=>qaState().rt.webglContextLost);
 await p.evaluate(()=>qaRestore());await p.waitForFunction(()=>!qaState().rt.webglContextLost,null,{timeout:30000});
 const userPause=await p.evaluate(()=>qaRender());assert.ok(userPause.paused&&userPause.pause);await p.evaluate(()=>qaPause());
 // Force a persistent main-render exception; one same-context rebuild,
 // only after five full primary+retry failures, then resumes the match.
 await p.evaluate(()=>qaPersistent());const rebuildBefore=await p.evaluate(()=>qaState());
 for(let i=0;i<5;i++){const r=await p.evaluate(()=>qaRender());assert.equal(r.rt.renderFailures,i+1);assert.equal(r.g.scale,stable.g.scale);}
 await p.waitForFunction(()=>qaState().rt.contextRestores>=3,null,{timeout:30000});
 const rebuilt=await p.evaluate(()=>qaRender());assert.ok(!rebuilt.paused&&!rebuilt.notice);assert.equal(rebuilt.rt.contextRebuilds,1);assert.equal(rebuilt.id,rebuildBefore.id);assert.equal(rebuilt.tick,rebuildBefore.tick);assert.deepEqual(rebuilt.points,rebuildBefore.points);assert.equal(rebuilt.g.scale,stable.g.scale);assert.equal(rebuilt.g.mode,'high');
 const resumed=await p.evaluate(()=>qaFrame());assert.ok(resumed.tick>rebuilt.tick);
 console.log('PERSISTENT RESOURCE FAULT, ONE CONTEXT REBUILD',JSON.stringify({rebuilds:rebuilt.rt.contextRebuilds,tick:rebuilt.tick,next:resumed.tick}));
 assert.deepEqual(errors,[]);console.log('V133 RENDER RECOVERY PASS');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
