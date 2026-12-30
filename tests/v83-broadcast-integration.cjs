/* V83: same real browser session crosses intro -> actual point -> replay ->
 * hydration -> replay -> next serve. Fixed-step scheduling only; the sole
 * fixture is reducing stamina so the real hydration button is eligible.
 * The match state, shots, score and contact are never injected. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v83-broadcast-integration';
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
  try{let data=fs.readFileSync(f);if(route==='/game.js'){const s=data.toString();data=s.replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.v83Step=()=>{if(!paused){const dt=cinematicDelta(1/60,1/60);if(dt>0)advanceSimulation(dt);}updateCamera(1/60);paintMotionHud(performance.now());}; window.v83Render=()=>{if(renderer){paintTrail();paintTrickCues();paintAthleteShadows(performance.now());renderer.render(scene,camera);}else drawSoftware();}; window.v83Energy=()=>changeLocalEnergy(human,-55);';}res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}
 });await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try {
  const mobile=process.env.ARENA_MOBILE==='1',lite=process.env.ARENA_LITE==='1',context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:960,height:640},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile}),p=await context.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('arena.shot-input-mode.v1','buttons')); // legacy-button regression, not the default
  const variant=process.env.ARENA_VARIANT;if(variant&&!lite)await p.addInitScript(model=>localStorage.setItem('arena.athleteModel',model),variant);
  await p.goto('http://127.0.0.1:'+srv.address().port+'/?'+(lite?'lite=1':'quality=low')+'&profile=1');
  await p.waitForFunction(()=>window.ArenaReplay&&window.ArenaCareer&&window.v83Step&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});
  assert.equal(await p.evaluate(()=>Arena.getGraphics().webgl),!lite);if(variant&&!lite)assert.equal(await p.evaluate(()=>Arena.getAthleteModel()),variant);
  const snap=()=>p.evaluate(()=>Arena.getSnapshot());
  const stepUntil=async(test,max=1600)=>p.evaluate(({test,max})=>{const fn=new Function('return '+test);for(let i=0;i<max;i++){if(fn())return i;v83Step();}return -1;},{test,max});
  const verifyCoachBench=async(label)=>{if(!await p.evaluate(()=>!!Arena.getWalkoutCoaches))return;const coaches=await p.evaluate(()=>Arena.getWalkoutCoaches());assert.equal(coaches.length,2,label+' both team coaches');assert.ok(coaches.every(c=>c.seated&&c.dropped&&Math.abs(c.bag[0])>3.05),label+' seated coaches and off-court kit bags');return coaches.map(c=>({side:c.side,bag:c.bag,seated:c.seated}));};
  const same=(a,b,label)=>{assert.deepEqual(a.points,b.points,label+' score');assert.equal(a.gameNumber,b.gameNumber,label+' game');assert.equal(a.serverSlot,b.serverSlot,label+' server');assert.equal(a.tick,b.tick,label+' simulation tick');assert.equal(a.elapsedGame,b.elapsedGame,label+' clock');assert.equal(a.mode,b.mode,label+' match mode');assert.deepEqual(a.shuttle,b.shuttle,label+' authoritative shuttle');assert.deepEqual(a.actors.map(x=>[x.x,x.z]),b.actors.map(x=>[x.x,x.z]),label+' authoritative court positions');};
  await p.evaluate(()=>{window.broadcastEvents=[];for(const name of ['presentation','shot','point','booster','boosterComplete'])Arena.on(name,e=>broadcastEvents.push({name,...e}));});
  await p.locator('#arena-career [data-pref=mode]').selectOption('singles');await p.locator('#arena-career [data-pref=target]').selectOption('7');
  // Observe the real modal opening and activate its actual Skip button in
  // the same browser task. This avoids a headless software renderer's
  // wall-clock delays racing the deliberately short compatibility intro.
  await p.evaluate(()=>{const modal=document.querySelector('.arena-broadcast');new MutationObserver((_,observer)=>{if(!modal.open)return;observer.disconnect();const button=modal.querySelector('[data-bc-skip]'),rect=button.getBoundingClientRect();window.v83IntroObserved={snapshot:Arena.getSnapshot(),lock:Arena.getBroadcastLock(),label:button.textContent,bounds:{width:rect.width,height:rect.height}};button.click();}).observe(modal,{attributes:true,attributeFilter:['open']});});
  await p.locator('#arena-career [data-action=start]').click();
  await p.waitForFunction(()=>window.v83IntroObserved&&!document.querySelector('.arena-broadcast').open,null,{timeout:30000});
  const observed=await p.evaluate(()=>window.v83IntroObserved),introStart=observed.snapshot;
  assert.match(observed.label,/SKIP INTRO/i);assert.equal(observed.lock?.kind,'intro');assert.ok(observed.bounds.width>=90&&observed.bounds.height>=38,'visible skip target');
  let live=await snap();assert.equal(live.phase,'ready');same(introStart,live,'skip');assert.equal(await p.evaluate(()=>Arena.isPaused()),false);
  assert.equal(await p.evaluate(()=>broadcastEvents.filter(e=>e.name==='shot').length),0,'skip does not serve');
  const benches=await verifyCoachBench('intro skip');console.log('BROADCAST INTRO SKIP',JSON.stringify({mobile,lite,phase:live.phase,tick:live.tick,benches}));
  await p.evaluate(()=>v83Energy());
  if(mobile)await p.locator('[data-mobile-shot=forehand]').tap();else await p.keyboard.press('Space');
  assert.ok(await stepUntil("Arena.getStats().completedPoints>=1&&!Arena.getBroadcastLock()&&Arena.canReviewLastPoint()")>=0,'completed a real point');
  await p.waitForFunction(()=>ArenaReplay.getInfo().frames>=2&&!document.querySelector('[data-last-point-replay]').hidden,null,{timeout:20000});
  const before=await snap(),button=p.locator('[data-last-point-replay]'),dialog=p.locator('.arena-replay');
  await p.evaluate(()=>{const modal=document.querySelector('.arena-replay');new MutationObserver((_,observer)=>{if(!modal.open)return;observer.disconnect();if(ArenaReplay.getInfo().playback?.playing)modal.querySelector('[data-rp-play]').click();}).observe(modal,{attributes:true,attributeFilter:['open']});});
  await button.click();await dialog.waitFor({state:'visible',timeout:20000});
  assert.equal(await p.evaluate(()=>Arena.getBroadcastLock()?.kind),'replay');assert.equal(await dialog.getAttribute('data-mode'),null,'replay modal must not match gameplay mode selectors');
  const replayInfo=await p.evaluate(()=>ArenaReplay.getInfo());console.log('V83 REPLAY CAPTURE',JSON.stringify(replayInfo));assert.ok(replayInfo.frames>=2);assert.equal(replayInfo.visualFrames>0,!lite);
  if(await p.evaluate(()=>ArenaReplay.getInfo().playback?.playing))await dialog.locator('[data-rp-play]').click();
  const speed=dialog.locator('select').first(),opts=await speed.locator('option').evaluateAll(o=>o.map(e=>[e.value,e.textContent]));
  for(const n of [.25,.5,1])assert.ok(opts.some(x=>Number(x[0])===n),'speed selector '+n);
  if(!lite){const views=await dialog.locator('[data-rp-view]').all();assert.ok(views.length>=3,'camera controls');for(const b of views){const disabled=await b.isDisabled();if(!disabled)await b.click();}}
  const range=dialog.locator('input[type=range]');await range.evaluate(el=>{el.value=String(Number(el.max)*.51);el.dispatchEvent(new Event('input',{bubbles:true}));});
  await speed.selectOption(opts.find(x=>Number(x[0])===.25)[0]);assert.ok(await p.evaluate(()=>ArenaReplay.getInfo().playback.timeMs>0),'timeline seek');await p.screenshot({path:path.join(out,'replay.png')});
  same(before,await snap(),'replay controls leave engine untouched');
  await dialog.locator('[data-rp-close]').click();await dialog.waitFor({state:'hidden'});assert.equal(await p.evaluate(()=>Arena.isPaused()),false);
  same(before,await snap(),'exit replay');
  await p.waitForFunction(()=>{const e=document.querySelector('#energyDrink');return e&&!e.disabled&&!document.querySelector('#energyDrinkPanel').hidden;},null,{timeout:20000});
  const energyBefore=before.actors[0].energy;
  await p.locator('#energyDrink').click();assert.equal((await snap()).phase,'recovery');
  assert.equal(await p.evaluate(()=>ArenaReplay.open()),false,'cannot replay during hydration');
  let peak;for(let i=0;i<4;i++){await p.evaluate(()=>{for(let n=0;n<45;n++)v83Step();});peak=await snap();assert.deepEqual(peak.points,before.points);assert.equal(peak.serverSlot,before.serverSlot);assert.equal(peak.phase,'recovery');if(i===2){await p.evaluate(()=>v83Render());await p.screenshot({path:path.join(out,'hydration-drink.png')});}}
  assert.ok(Math.abs(peak.actors[0].energy-energyBefore)<1e-6,'energy still unchanged before 3.5s');
  await p.evaluate(()=>v83Render());await p.screenshot({path:path.join(out,'hydration.png')});
  assert.ok(await stepUntil("Arena.getStats().phase!=='recovery'",60)>=0,'recovery exits');
  const after=await snap();console.log('V83 HYDRATION',JSON.stringify({energyBefore,energyAfter:after.actors[0].energy,phase:after.phase}));assert.deepEqual(after.points,before.points);assert.equal(after.serverSlot,before.serverSlot);assert.ok(Math.abs(after.actors[0].energy-Math.min(100,energyBefore+37.5))<.01,'exact existing energy award');
  const ev=await p.evaluate(()=>broadcastEvents),started=ev.filter(x=>x.name==='booster'&&x.slot===0),ended=ev.filter(x=>x.name==='boosterComplete'&&x.slot===0);assert.equal(started.length,1);assert.equal(ended.length,1);
  assert.ok(await p.evaluate(()=>ArenaReplay.getInfo().frames)>=2,'hydration preserves last rally');
  assert.equal(await p.evaluate(()=>ArenaReplay.open()),true);await dialog.waitFor({state:'visible'});await dialog.locator('[data-rp-close]').click();
  assert.ok(await stepUntil("['ready','flight'].includes(Arena.getSnapshot().phase)",300)>=0,'next serve resumes');
  const resumed=await snap();assert.deepEqual(resumed.points,before.points);assert.equal(resumed.serverSlot,before.serverSlot);await verifyCoachBench('after recovery and replay');assert.deepEqual(errors,[]);
  console.log('V83 INTEGRATED REAL BROWSER PASS',JSON.stringify({mobile,lite,frames:replayInfo.frames,visualFrames:replayInfo.visualFrames,score:before.points,energyBefore,energyAfter:after.actors[0].energy,server:before.serverSlot,resumed:resumed.phase,errors}));
  await context.close();
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
