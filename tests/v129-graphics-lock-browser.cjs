/* Real WebGL and actual match lifecycle (deterministic step timing).
 * Controlled long-frame samples and a renderer exception reproduce the
 * V128 automatic resolution drop and 2D recovery overlay. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),baseline=process.env.ARENA_BASELINE==='1';
const fixture=`
window.lockQA=()=>{
 const g=Arena.getGraphics(),lighting=Arena.getLightingProfile();
 return {g,lighting,phase:Arena.getSnapshot().phase,tick:simulationTick,points:points.slice(),id:matchId,rt:Arena.getRuntimeStatus(),ring:Arena.getCourtPresentationQA()?.service??null,overlay:!!document.querySelector('.arena-runtime-fallback:not([hidden])'),notice:!!document.querySelector('.arena-render-recovery:not([hidden])'),ratio:renderer.getPixelRatio()};
};
window.qaSlowFrames=n=>{for(let i=0;i<n;i++)renderFrame(performance.now(),.51);return lockQA()};
window.qaRender=()=>{renderFrame(performance.now(),1/60);return lockQA()};
window.qaStep=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);return arenaSnapshot()};
window.qaFault=()=>{
 const old=renderer.render;let remaining=typeof restoreRendererState==='function'?2:1;renderer.render=function(s,c){if(s===scene&&c===camera){if(--remaining===0)renderer.render=old;throw Error('Controlled graphics QA failed primary and retry');}return old.apply(this,arguments)};
 renderFrame(performance.now(),1/60);return lockQA()
};
window.qaRecover=()=>{renderFrame(Math.max(performance.now(),runtimeStatus.retryAt+1),1/60);return lockQA()};
window.qaTick=()=>{last=performance.now()-18;tick(performance.now());return lockQA()};
`;
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{
  let data=baseline&&route==='/game.js'?cp.execFileSync('git',['show','d18a293:game.js'],{cwd:root}):fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+fixture;
  res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(data);
 }catch{res.writeHead(404).end()}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|WebGLProgram/i.test(m.text()))errors.push(m.text());});
 const url='http://127.0.0.1:'+srv.address().port+'/?profile=1&quality=auto';await p.goto(url);await p.waitForFunction(()=>window.ArenaCareer&&window.Arena?.getGraphics().modelStatus==='ready',null,{timeout:90000});
 const start=(quality,online=false)=>p.evaluate(({quality,online})=>{Arena.openMenu();if(online)Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1],sendSnapshot:()=>{}});Arena.startMatch({mode:'singles',target:7,footwork:'auto',difficulty:0,graphics:quality,seed:31,broadcastIntro:'off',multiplayer:online});ArenaCareer.hide();return qaRender()},{quality,online});
 const first=await start('auto');assert.equal(first.phase,'ready');assert.equal(first.g.mode,'auto');assert.ok(first.lighting.reflection);
 const slow=await p.evaluate(()=>qaSlowFrames(12));
 if(baseline){assert.ok(slow.g.scale<first.g.scale,'V128 automatically reduces density');console.log('BASELINE AUTO DROP',first.g.scale,slow.g.scale);}
 else{assert.equal(slow.g.scale,first.g.scale);assert.equal(slow.ratio,first.ratio);assert.equal(slow.g.detail,first.g.detail);assert.equal(slow.g.locked,true);assert.equal(slow.lighting.physical,first.lighting.physical);assert.equal(first.ring.ringSweep,Math.PI*2);console.log('LOCKED AUTO LONG FRAMES',first.g.scale,slow.g.scale,first.ring.ringSweep);}
 const fault=await p.evaluate(()=>qaFault());
 if(baseline){assert.ok(fault.overlay&&fault.rt.fallback,'V128 paints the low 2D recovery view');console.log('BASELINE FALLBACK',fault.overlay);}
 else{assert.ok(!fault.overlay&&!fault.rt.fallback&&fault.notice&&fault.rt.recovering);assert.equal(fault.g.scale,first.g.scale);assert.equal(fault.g.mode,'auto');const frozen=await p.evaluate(()=>qaTick());assert.equal(frozen.tick,fault.tick,'offline physics waits for 3D');}
 const restored=await p.evaluate(()=>qaRecover());assert.ok(!restored.overlay&&!restored.notice&&restored.rt.renderFailures===0);
 if(baseline){console.log('V128 graphics regression reproduced');return;}
 assert.equal(restored.g.scale,first.g.scale);assert.equal(restored.g.mode,'auto');
 await p.keyboard.press('Space');const live=await p.evaluate(()=>{qaStep(2);return qaRender()});assert.equal(live.phase,'flight');
 const queued=await p.evaluate(()=>{Arena.setGraphicsQuality('low');return qaRender()});assert.equal(queued.g.mode,'auto');assert.equal(queued.g.nextMode,'low');assert.equal(queued.g.scale,first.g.scale);
 let point=await p.evaluate(()=>{let snap=qaStep(1);for(let i=0;i<720&&snap.phase==='flight';i++)snap=qaStep(1);return qaRender()});assert.notEqual(point.phase,'flight');assert.equal(point.g.mode,'auto');assert.equal(point.g.scale,first.g.scale);assert.deepEqual(point.lighting.keySlope,first.lighting.keySlope);
 await p.evaluate(()=>{Arena.startMatch({mode:'doubles',target:7,footwork:'auto',difficulty:0,seed:31,broadcastIntro:'off'});ArenaCareer.hide()});const next=await p.evaluate(()=>qaRender());assert.equal(next.g.mode,'low');assert.equal(next.g.scale,.70);assert.ok(!next.lighting.reflection&&next.g.locked);
 const high=await start('high',true);assert.ok(high.lighting.physical&&high.lighting.reflection&&high.g.locked);
 const onlineFault=await p.evaluate(()=>qaFault());assert.ok(onlineFault.notice&&!onlineFault.overlay);const onlineTick=await p.evaluate(()=>qaTick());assert.ok(onlineTick.tick>onlineFault.tick);const onlineRestored=await p.evaluate(()=>qaRecover());assert.equal(onlineRestored.g.mode,'high');assert.equal(onlineRestored.g.scale,high.g.scale);assert.ok(onlineRestored.lighting.physical);
 const guest=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});guest.on('pageerror',e=>errors.push(e.message));await guest.goto(url);await guest.waitForFunction(()=>window.ArenaCareer&&window.Arena?.getGraphics().modelStatus==='ready',null,{timeout:90000});const snapshot=await p.evaluate(()=>Arena.getSnapshot());const guestFirst=await guest.evaluate(s=>{Arena.setGraphicsQuality('high');Arena.connectNetwork({role:'guest',localSlot:1});Arena.applySnapshot(s);ArenaCareer.hide();return qaRender()},snapshot);assert.equal(guestFirst.g.mode,'high');assert.ok(guestFirst.g.locked);const snap2=await p.evaluate(()=>qaStep(2));const guestNext=await guest.evaluate(s=>{Arena.setGraphicsQuality('low');Arena.applySnapshot(s);return qaRender()},snap2);assert.equal(guestNext.g.mode,'high');assert.equal(guestNext.g.scale,guestFirst.g.scale);assert.equal(guestNext.g.nextMode,'low');assert.equal(guestNext.id,guestFirst.id);
 assert.deepEqual(errors,[]);console.log('V129 GRAPHICS LOCK PASS: Auto, High, Low, rally-to-point, same-tier recover, host, guest, full service ring');
 }finally{await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
