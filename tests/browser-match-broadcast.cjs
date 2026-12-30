/* Real guest Quick Play: deliberate last-point replay, actual native frames,
   speed changes, ready/serve boundaries, repeated points, and local prefs. */
const {chromium}=require('playwright');
const fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v55-manual-replay';
const lite=process.env.BROADCAST_LITE==='1',mobile=process.env.BROADCAST_MOBILE==='1',portrait=process.env.BROADCAST_PORTRAIT==='1',female=process.env.BROADCAST_FEMALE==='1'&&!lite;
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
try{
 const viewport=mobile?(portrait?{width:390,height:844}:{width:844,height:390}):{width:960,height:640},page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'no-preference'});const mode=mobile?'doubles':'singles',prefix=(lite?'lite':'native')+'-'+mode+(portrait?'-portrait':'-landscape');
 if(female)await page.addInitScript(()=>localStorage.setItem('arena.athleteModel','female'));
 await page.goto('http://127.0.0.1:'+server.address().port+'/?'+(lite?'lite=1':'quality=low'));
 await page.waitForFunction(()=>window.ArenaCareer&&(Arena.getGraphics().webgl===false||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),!lite);
 if(female)assert.equal(await page.evaluate(()=>Arena.getAthleteModel()),'female');
 const button=page.locator('[data-last-point-replay]'),dialog=page.locator('.arena-replay'),speed=dialog.locator('select'),shot=async()=>mobile?page.locator('[data-mobile-shot=forehand]').tap():page.keyboard.press('Space');
 await page.locator('#arena-career [data-pref=mode]').selectOption(mode);await page.locator('#arena-career [data-pref=target]').selectOption('7');
 await page.evaluate(lite=>{window.events=[];window.pointObservations=[];for(const name of ['matchStart','point','shot','presentation'])Arena.on(name,r=>events.push({name,r}));
  Arena.on('presentation',r=>{if(r.active&&r.kind==='intro'){
   window.introFrames=[];let last=-1;
   function inspect(){const info=ArenaReplay.getInfo().broadcast;if(!info||info.kind!=='intro')return;window.introSeen=document.querySelector('.arena-broadcast').open;
    if(info.draws!==last){last=info.draws;introFrames.push({snapshot:Arena.getSnapshot(),visual:JSON.stringify(Arena.getReplayVisual()),stage:document.querySelector('.bc-stage canvas').toDataURL(),meta:document.querySelector('[data-bc-meta]').textContent,play:document.querySelector('[data-bc-skip]').textContent,caption:document.querySelector('[data-bc-caption]').textContent,draws:info.draws});}
    if(lite)document.querySelector('[data-bc-skip]').click();else requestAnimationFrame(inspect);
   }requestAnimationFrame(inspect);
  }});
  Arena.on('point',r=>queueMicrotask(()=>pointObservations.push({id:r.matchId,points:r.points,phase:Arena.getStats().phase,auto:Arena.getBroadcastLock(),modal:document.querySelector('.arena-replay').open})));
 },lite);
 await page.locator('#arena-career [data-action=start]').click();await page.waitForFunction(()=>window.introSeen===true,null,{timeout:30000});
 if(!lite){
  await page.waitForFunction(n=>introFrames.length>=n,mobile?2:3,{timeout:12000}).catch(async e=>{console.log('INTRO DIAGNOSTIC',await page.evaluate(()=>({draws:introFrames.map(a=>a.draws),phase:Arena.getStats().phase,info:ArenaReplay.getInfo()})));throw e;});
  const frames=await page.evaluate(()=>introFrames.slice(0,3)),first=frames[0],middle=frames[1],intro=frames.at(-1);
  assert.match(intro.meta,/Centre Court/i);assert.match(intro.caption,/TO 7 POINTS/);assert.match(intro.play,/SKIP INTRO/);assert.notEqual(middle.stage,first.stage,'actual native intro motion');if(!mobile)assert.notEqual(intro.stage,middle.stage,'third actual intro image');assert.equal(first.snapshot.tick,middle.snapshot.tick);assert.equal(first.snapshot.tick,intro.snapshot.tick);assert.equal(first.visual,intro.visual);
  fs.writeFileSync(out+'/'+prefix+'-intro-before.png',Buffer.from(first.stage.split(',')[1],'base64'));fs.writeFileSync(out+'/'+prefix+'-intro-middle.png',Buffer.from(middle.stage.split(',')[1],'base64'));fs.writeFileSync(out+'/'+prefix+'-intro-home.png',Buffer.from(intro.stage.split(',')[1],'base64'));
  if(await page.evaluate(()=>Arena.getBroadcastLock()?.kind==='intro'))await page.keyboard.press('Space'); // Play Match shortcut must not serve.
 }
 await page.waitForFunction(()=>!Arena.isPaused(),null,{timeout:30000});assert.equal(await page.evaluate(()=>Arena.getStats().phase),'ready');
 assert.equal(await button.isVisible(),false);await shot();await page.waitForFunction(()=>pointObservations.length>=1&&!document.querySelector('[data-last-point-replay]').hidden,null,{timeout:60000});
 const first=await page.evaluate(()=>pointObservations[0]);assert.equal(first.auto,null);assert.equal(first.modal,false);assert.equal(await dialog.isVisible(),false);assert.equal(await page.evaluate(()=>Arena.isPaused()),false);
 const beforeClick=await page.evaluate(()=>Arena.getSnapshot());
 // The control itself is usable, not just a programmatic API.
 await button.click();await dialog.waitFor({state:'visible'});assert.equal(await speed.inputValue(),'1');
 const frozen=await page.evaluate(()=>({snapshot:Arena.getSnapshot(),visual:JSON.stringify(Arena.getReplayVisual()),info:ArenaReplay.getInfo(),events:events.filter(e=>e.name==='point').length}));
 assert.deepEqual(frozen.snapshot.points,first.points);assert.equal(frozen.info.visualFrames>0,!lite);assert.equal(frozen.info.view,lite?'tactical':'behind');assert.equal(await page.evaluate(()=>Arena.getBroadcastLock().kind),'replay');
 assert.deepEqual(await speed.locator('option').allTextContents(),['0.25×','0.4×','0.5×','1×','2×']);
 await dialog.locator('[data-rp-restart]').click();await speed.selectOption('.25');await dialog.locator('[data-rp-play]').click();
 const measure=async()=>{const a=await page.evaluate(()=>ArenaReplay.getInfo().playback);await page.waitForFunction(t=>ArenaReplay.getInfo().playback.sampledAtMs>t+40||!ArenaReplay.getInfo().playback.playing,a.sampledAtMs,{timeout:12000});const b=await page.evaluate(()=>ArenaReplay.getInfo().playback);return {a,b,elapsed:b.sampledAtMs-a.sampledAtMs,delta:b.timeMs-a.timeMs};};
 const slow=await measure();assert.ok(slow.delta>0);assert.ok(Math.abs(slow.delta-Math.min(frozen.info.durationMs-slow.a.timeMs,.25*slow.elapsed))<5,'actual 0.25× timeline');
 await speed.selectOption('.4');const bglSlow=await measure();assert.ok(bglSlow.delta>0);assert.ok(Math.abs(bglSlow.delta-Math.min(frozen.info.durationMs-bglSlow.a.timeMs,.4*bglSlow.elapsed))<5,'actual 0.4× timeline');
 await speed.selectOption('2');if(await page.evaluate(()=>!ArenaReplay.getInfo().playback.playing||ArenaReplay.getInfo().durationMs-ArenaReplay.getInfo().playback.timeMs<500)){await dialog.locator('[data-rp-restart]').click();await dialog.locator('[data-rp-play]').click();}const fast=await measure();assert.ok(fast.delta>0);assert.ok(Math.abs(fast.delta-Math.min(frozen.info.durationMs-fast.a.timeMs,2*fast.elapsed))<5,'actual 2× timeline');
 const proof=await page.evaluate(()=>({snapshot:Arena.getSnapshot(),visual:JSON.stringify(Arena.getReplayVisual()),view:ArenaReplay.getInfo().view,points:events.filter(e=>e.name==='point').length,draw:document.querySelector(ArenaReplay.getInfo().view==='tactical'?'[data-rp-tactical]':'[data-rp-cinema]').toDataURL()}));
 assert.equal(proof.snapshot.tick,frozen.snapshot.tick);assert.equal(proof.snapshot.elapsedGame,frozen.snapshot.elapsedGame);assert.deepEqual(proof.snapshot.points,frozen.snapshot.points);assert.equal(proof.visual,frozen.visual);assert.equal(proof.points,frozen.events);assert.equal(proof.view,frozen.info.view);fs.writeFileSync(out+'/'+prefix+'-replay.png',Buffer.from(proof.draw.split(',')[1],'base64'));
 await page.screenshot({path:out+'/'+prefix+'-review-ui.png'});await dialog.locator('[data-rp-close]').click();await dialog.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>Arena.isPaused()),false);
 await page.waitForFunction(()=>Arena.getSnapshot().phase==='ready'||Arena.getSnapshot().phase==='flight',null,{timeout:15000});
 if(await page.evaluate(()=>Arena.getSnapshot().phase==='ready'&&Arena.getSnapshot().server===0))await shot();
 await page.waitForFunction(()=>Arena.getSnapshot().phase==='flight',null,{timeout:15000});
 assert.equal(await button.isVisible(),false);assert.equal(await page.evaluate(()=>ArenaReplay.getInfo().frames),0);assert.equal(await page.evaluate(()=>ArenaReplay.open()),false);
 await page.keyboard.press('p');assert.equal(await page.evaluate(()=>Arena.isPaused()),false);
 await page.waitForFunction(()=>pointObservations.length>=2&&!document.querySelector('[data-last-point-replay]').hidden,null,{timeout:60000});
 const repeated=await page.evaluate(()=>({point:pointObservations[1],info:ArenaReplay.getInfo()}));assert.equal(repeated.point.auto,null);assert.equal(repeated.point.modal,false);assert.ok(repeated.info.frames>=2);assert.equal(repeated.point.points.reduce((a,b)=>a+b,0),2);
 // Pause/resume retains pause through manual review when between points.
 await page.locator('#pause').click();await page.waitForFunction(()=>Arena.isPaused());if(await page.locator('#pauseOverlay [data-arena-replay]').isVisible()){await page.locator('#pauseOverlay [data-arena-replay]').click();await dialog.locator('[data-rp-close]').click();assert.equal(await page.evaluate(()=>Arena.isPaused()),true);}
 await page.locator('#restart').click();assert.equal(await button.isVisible(),false);assert.equal(await dialog.isVisible(),false);assert.equal(await page.evaluate(()=>ArenaReplay.getInfo().frames),0);
 await page.locator('#pause').click();await page.locator('#quit').click();await page.getByRole('button',{name:'Settings',exact:true}).click();await page.locator('[data-pref=broadcastIntro]').selectOption('off');await page.locator('[data-pref=broadcastReplay]').selectOption('off');await page.locator('.ac-nav [data-view=home]').click();await page.locator('#arena-career [data-action=start]').click();assert.equal(await button.isVisible(),false);
 await shot();await page.waitForFunction(()=>Arena.getStats().points.some(x=>x>0),null,{timeout:60000});assert.equal(await button.isVisible(),false);assert.equal(await page.evaluate(()=>Arena.isPaused()),false);assert.equal(await dialog.isVisible(),false);
 if(lite&&process.env.BROADCAST_RESULT==='1'){
  const deadline=Date.now()+120000;while(Date.now()<deadline){const st=await page.evaluate(()=>Arena.getSnapshot());if(st.phase==='result')break;if(st.phase==='ready'&&st.server===0)await shot();else await page.waitForTimeout(140);}
  assert.equal(await page.evaluate(()=>Arena.getStats().phase),'result');assert.equal(await button.isVisible(),false);
  const result=page.locator('#result [data-arena-replay]');assert.equal(await result.isVisible(),true);await result.click();assert.equal(await dialog.isVisible(),true);const a=await page.evaluate(()=>Arena.getSnapshot());await page.waitForTimeout(200);const b=await page.evaluate(()=>Arena.getSnapshot());assert.equal(a.tick,b.tick);assert.deepEqual(a.points,b.points);await dialog.locator('[data-rp-close]').click();assert.equal(await page.locator('#result').isVisible(),true);assert.equal(await page.evaluate(()=>Arena.isPaused()),false);
 }
 assert.deepEqual(errors,[]);console.log('V55 MANUAL REPLAY PASS',JSON.stringify({mode,lite,portrait,female,frames:frozen.info.frames,visualFrames:frozen.info.visualFrames,point:first.points,frozenTick:frozen.snapshot.tick,slowRate:slow.delta/slow.elapsed,slow04Rate:bglSlow.delta/bglSlow.elapsed,fastRate:fast.delta/fast.elapsed,second:repeated.point.points,errors}));
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
