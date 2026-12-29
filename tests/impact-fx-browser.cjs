/* Native WebAudio and synthetic event-contract checks, plus actual local
 * gameplay shot/land/footstep events. No physical speaker-audibility claim. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),real=process.env.ARENA_REAL==='1',real3D=process.env.ARENA_AUDIO_3D==='1';
const fixture=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="career.css"></head><body>
<script>const callbacks=new Map();let n=0,paused=false,stats={phase:'menu'};window.fxFixture={emit(k,v){for(const fn of callbacks.get(k)||[])fn(v);},getStats:()=>stats,setPaused(v){paused=v;fxFixture.emit('pause',{paused:v,matchId:stats.matchId});}};
window.Arena={getGraphics:()=>({mode:'auto',webgl:false,modelStatus:'ready'}),setGraphicsQuality(){},setCosmetics(){},getStats:()=>stats,isPaused:()=>paused,startMatch(o){stats={...o,matchId:'fx-'+(++n),phase:'ready'};fxFixture.emit('matchStart',stats);},on(k,f){if(!callbacks.has(k))callbacks.set(k,[]);callbacks.get(k).push(f);return ()=>{const a=callbacks.get(k),i=a.indexOf(f);if(i>=0)a.splice(i,1);};},openMenu(){stats.phase='menu';fxFixture.emit('menu',stats);}};
</script><script src="career.js?v=fx-test"></script></body></html>`;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/fx-fixture')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(fixture);
 const f=path.resolve(root,'.'+u.pathname.replace(/\/$/,'/index.html'));
 if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
 fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.fxStarts=[];window.cueStarts=[];window.contexts=0;window.createdOnGesture=[];window.resumes=[];window.loopStops=[];window.breathStops=[];window.boosterStops=[];window.haptics=[];Object.defineProperty(navigator,'vibrate',{value:n=>{haptics.push(n);return true},configurable:true});const Native=window.AudioContext||window.webkitAudioContext;
   if(!Native)return;
   const origBuffer=Native.prototype.createBufferSource,origOsc=Native.prototype.createOscillator,origGain=Native.prototype.createGain,origResume=Native.prototype.resume;
   Native.prototype.resume=function(){resumes.push({active:navigator.userActivation.isActive,state:this.state});return origResume.call(this)};
   Native.prototype.createGain=function(){const g=origGain.call(this),set=g.gain.setValueAtTime.bind(g.gain);g.gain.setValueAtTime=(v,t)=>{g.scheduledGain=v;return set(v,t)};return g;};
   Native.prototype.createBufferSource=function(){const o=origBuffer.call(this),start=o.start.bind(o),stop=o.stop.bind(o),ctx=this;let filter=null,gainValue=null;
    const connect=o.connect.bind(o);o.connect=function(node){filter=node;const next=node.connect.bind(node);node.connect=function(g){gainValue=g;return next(g)};return connect(node);};
    o.start=function(...args){const data=o.buffer.getChannelData(0),peak=data.reduce((m,v)=>Math.max(m,Math.abs(v)),0);fxStarts.push({state:ctx.state,duration:o.buffer.duration,peak,filter:filter?.type,gain:gainValue?.scheduledGain,samples:data.length,loop:o.loop});return start(...args);};o.stop=function(...args){if(o.loop)loopStops.push(ctx.currentTime);if(o.buffer.duration>.7&&o.buffer.duration<1)breathStops.push({at:ctx.currentTime,when:args[0]});if(o.buffer.duration>.63&&o.buffer.duration<.65)boosterStops.push({at:ctx.currentTime,when:args[0]});return stop(...args);};return o;};
   Native.prototype.createOscillator=function(){const o=origOsc.call(this),start=o.start.bind(o);o.start=function(...args){cueStarts.push(true);return start(...args);};return o;};
   const Wrapped=function(...args){contexts++;createdOnGesture.push(navigator.userActivation.isActive);return new Native(...args);};Wrapped.prototype=Native.prototype;window.AudioContext=Wrapped;
  });
  await page.goto('http://127.0.0.1:'+server.address().port+(real3D?'/?v=audio3D':real?'/?lite=1':'/fx-fixture'));await page.waitForSelector('#arena-career');
  const events=()=>page.evaluate(()=>{const id=fxFixture.getStats().matchId;fxFixture.emit('shot',{matchId:id,slot:0,stroke:'smash',speed:340,side:0,serve:false});fxFixture.emit('shot',{matchId:id,stroke:'net',speed:55,side:1,serve:false});fxFixture.emit('shuttleLand',{matchId:id,reason:'IN',side:1});fxFixture.emit('footstep',{matchId:id,kind:'lunge',speed:4,side:0});});
  const settings=()=>page.getByRole('button',{name:'Settings',exact:true}).tap();
  const pref=(k,v)=>page.locator('[data-pref="'+k+'"]').selectOption(String(v));
  const start=()=>page.locator('#arena-career [data-action=start]').tap();
  const home=()=>page.locator('.ac-nav [data-view=home]').tap();
  if(real||real3D){
   await page.evaluate(()=>{window.realFXEvents=[];Arena.on('shot',r=>realFXEvents.push({event:'shot',...r}));Arena.on('shuttleLand',r=>realFXEvents.push({event:'land',...r}));Arena.on('footstep',r=>realFXEvents.push({event:'step',...r}));});
   assert.equal(await page.evaluate(()=>contexts),0);
   await settings();assert.equal(await page.locator('[data-pref=cueSound]').inputValue(),'on');await pref('cueVolume',100);
   if(real3D)await page.waitForFunction(()=>Arena.getGraphics().modelStatus==='ready',{},{timeout:60000});
   assert.equal(await page.evaluate(()=>contexts),0);
   await home();await pref('mode','singles');await pref('target',7);await start();await page.waitForFunction(()=>Arena.getStats().phase==='ready');
   await page.waitForFunction(()=>fxStarts.some(x=>x.loop)&&cueStarts.length>=1);assert.equal(await page.evaluate(()=>contexts),1);assert.deepEqual(await page.evaluate(()=>createdOnGesture),[true]);
   // A real jump and movement are enough to produce stance contacts, without injecting events.
   if(real3D){await page.keyboard.down('a');await page.waitForTimeout(550);await page.keyboard.up('a');await page.keyboard.down('d');await page.waitForTimeout(600);await page.keyboard.up('d');}
   await page.locator('[data-mobile-shot=forehand]').tap();
   await page.waitForFunction(()=>realFXEvents.some(e=>e.event==='shot')&&realFXEvents.some(e=>e.event==='land')&&fxStarts.some(x=>!x.loop&&x.filter==='bandpass')&&fxStarts.some(x=>x.filter==='lowpass'),{},{timeout:45000});
   if(real3D)await page.waitForFunction(()=>realFXEvents.some(e=>e.event==='step')&&fxStarts.some(x=>!x.loop&&x.duration>=.064),{},{timeout:45000});const live=await page.evaluate(()=>({events:realFXEvents,noise:fxStarts,stats:Arena.getStats(),resumes}));assert.ok(live.resumes.every(x=>x.active));console.log('REAL CORE EVENT FX PASS',JSON.stringify(live));
   await page.locator('#pause').tap();await page.waitForFunction(()=>loopStops.length>=1);const paused=await page.evaluate(()=>fxStarts.length);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>fxStarts.length),paused);await page.locator('#quit').tap();
   const prior=await page.evaluate(()=>fxStarts.length);await settings();await pref('cueSound','off');await home();await start();await page.waitForFunction(()=>Arena.getStats().phase==='ready');
   const previousLand=await page.evaluate(()=>realFXEvents.filter(e=>e.event==='land').length);
   await page.locator('[data-mobile-shot=forehand]').tap();await page.waitForFunction(n=>realFXEvents.filter(e=>e.event==='land').length>n,previousLand,{timeout:45000});
   assert.equal(await page.evaluate(()=>fxStarts.length),prior);assert.deepEqual(errors,[]);
   console.log('REAL CORE MUTE PASS; no added noise while opted out.');return;
  }
  const nonLoop=()=>page.evaluate(()=>fxStarts.filter(x=>!x.loop));
  // New sessions default to court audio ON, but synthetic match start and
  // impact events cannot unlock audio or schedule anything before a gesture.
  assert.equal(await page.locator('[data-pref=cueSound]').inputValue(),'on');
  await page.evaluate(()=>document.querySelector('#arena-career [data-action=start]').click());await events();assert.equal(await page.evaluate(()=>contexts),0);assert.equal(await page.evaluate(()=>fxStarts.length),0);
  await page.evaluate(()=>Arena.openMenu());await settings();await pref('cueVolume',100);await home();await start();
  await page.waitForFunction(()=>fxStarts.some(x=>x.loop)&&cueStarts.length>=1);assert.equal(await page.evaluate(()=>contexts),1);assert.deepEqual(await page.evaluate(()=>createdOnGesture),[true]);
  await events();await page.waitForFunction(()=>fxStarts.filter(x=>!x.loop).length===4);
  let r=await nonLoop();assert.deepEqual(r.map(x=>x.filter),['highpass','bandpass','lowpass','bandpass']);
  assert.ok(r.every(x=>x.state==='running'&&x.peak>.1&&x.peak<=.9&&x.duration<.13));
  assert.ok(r[0].duration>r[1].duration&&r[0].gain>r[1].gain&&r[1].gain>r[2].gain&&r.every(x=>x.gain<.27));
  assert.ok((await page.evaluate(()=>resumes)).every(x=>x.active));
  await page.evaluate(()=>Arena.openMenu());await settings();await pref('cueVolume',25);await home();await start();await page.waitForFunction(()=>fxStarts.filter(x=>x.loop).length===2);await events();
  await page.waitForFunction(()=>fxStarts.filter(x=>!x.loop).length===8);const quarter=(await nonLoop()).slice(4);
  for(let i=0;i<4;i++)assert.ok(Math.abs(quarter[i].gain-r[i].gain*.25)<1e-8);
  r=r.concat(quarter);
  const beforePause=r.length;await page.evaluate(()=>fxFixture.setPaused(true));await page.waitForFunction(()=>loopStops.length===2);await events();assert.equal((await nonLoop()).length,beforePause);
  await page.evaluate(()=>fxFixture.setPaused(false));await page.waitForFunction(()=>fxStarts.filter(x=>x.loop).length===3);
  // Simulate visibility loss via the real document event, not an audio mock.
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await page.waitForFunction(()=>loopStops.length===3);await events();assert.equal((await nonLoop()).length,beforePause);
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});await events();assert.equal((await nonLoop()).length,beforePause+3); // impacts can resume from already unlocked context, but no stale ambient or footsteps
  await page.evaluate(()=>{fxFixture.emit('shot',{matchId:'old',stroke:'smash',speed:300});fxFixture.emit('shot',{stroke:'smash',speed:NaN});Arena.openMenu();});
  const beforeMute=await page.evaluate(()=>fxStarts.length),created=await page.evaluate(()=>contexts);await events();assert.equal(await page.evaluate(()=>fxStarts.length),beforeMute);
  await settings();await pref('cueSound','off');await home();await start();await events();assert.equal(await page.evaluate(()=>fxStarts.length),beforeMute);assert.equal(await page.evaluate(()=>contexts),created);
  await page.evaluate(()=>Arena.openMenu());await settings();await pref('cueSound','on');await pref('cueVolume',0);await home();await start();await events();assert.equal(await page.evaluate(()=>fxStarts.length),beforeMute);assert.equal(await page.evaluate(()=>contexts),created);
  // Actual OfflineAudioContext mixed signal: simultaneous smash, footstep,
  // floor landing and air bed have a comfortable peak margin; not speakers.
  const levels=await page.evaluate(async()=>{
   const fx=await import('/arena-impact-fx.mjs'),sr=48000,duration=.16;const ctx=new OfflineAudioContext(1,Math.round(sr*duration),sr);
   const samples=[['shot',{stroke:'smash',speed:400,side:0}],['step',{kind:'lunge',speed:6,side:0}],['land',{reason:'IN',side:1}]];
   for(const [kind,payload] of samples){const spec=fx.impactSpec(kind,payload,100),data=fx.renderImpactNoise(spec,sr,9),buffer=ctx.createBuffer(1,data.length,sr);buffer.copyToChannel(data,0);const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=buffer;filter.type=spec.filter;filter.frequency.value=spec.frequency;filter.Q.value=spec.q;gain.gain.value=spec.gain;source.connect(filter);filter.connect(gain);gain.connect(ctx.destination);source.start(0);}
   const air=fx.renderArenaAir(sr),b=ctx.createBuffer(1,air.length,sr);b.copyToChannel(air,0);const n=ctx.createBufferSource(),g=ctx.createGain();n.buffer=b;g.gain.value=.031;n.connect(g);g.connect(ctx.destination);n.start(0);
   const raw=(await ctx.startRendering()).getChannelData(0);return{peak:raw.reduce((m,v)=>Math.max(m,Math.abs(v)),0),rms:Math.sqrt(raw.reduce((m,v)=>m+v*v,0)/raw.length)};
  });assert.ok(levels.peak>.025&&levels.peak<.80&&levels.rms>.004&&levels.rms<.2);
  // Real native WebAudio breath subscriber contract; simulation event coverage
  // is verified separately by the engine's stamina integration.
  await page.evaluate(()=>Arena.openMenu());await settings();await pref('cueVolume',100);await home();await start();
  await page.waitForFunction(()=>fxStarts.filter(x=>x.loop).length===4);
  const breath=(side=0,exhausted=false,intensity=.5,old=false)=>page.evaluate(({side,exhausted,intensity,old})=>fxFixture.emit('breath',{slot:side,side,exhausted,intensity,matchId:old?'stale':fxFixture.getStats().matchId}),{side,exhausted,intensity,old});
  const breaths=()=>page.evaluate(()=>fxStarts.filter(x=>x.duration>.7&&x.duration<1));
  await breath();await breath(1,true,1);await page.waitForFunction(()=>fxStarts.filter(x=>x.duration>.7&&x.duration<1).length===2);
  const heartRows=()=>page.evaluate(()=>fxStarts.filter(x=>x.duration>.42&&x.duration<.44));assert.equal((await heartRows()).length,1);assert.equal((await heartRows())[0].filter,'lowpass');const br=await breaths();assert.ok(br.every(x=>x.state==='running'&&x.peak>.1&&x.peak<=.9&&x.filter==='bandpass'));
  assert.ok(br[1].duration>br[0].duration);await breath(0,false,.5,true);assert.equal((await breaths()).length,2);
  // stop() gets a future deadline for each cue; pause must stop both now.
  const scheduled=await page.evaluate(()=>breathStops.length);await page.evaluate(()=>fxFixture.setPaused(true));assert.ok(await page.evaluate(n=>breathStops.length>=n+2,scheduled));await breath();assert.equal((await breaths()).length,2);
  await page.evaluate(()=>fxFixture.setPaused(false));await page.evaluate(()=>Arena.openMenu());await settings();await pref('cueVolume',25);await home();await start();await breath();await page.waitForFunction(()=>fxStarts.filter(x=>x.duration>.7&&x.duration<1).length===3);
  assert.ok(Math.abs((await breaths())[2].gain-br[0].gain*.25)<1e-8);
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await breath();assert.equal((await breaths()).length,3);
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));Arena.openMenu();});await settings();await pref('cueSound','off');await home();await start();await breath();assert.equal((await breaths()).length,3);
  console.log('NATIVE BREATH FX PASS',JSON.stringify(await breaths()));
  const booster=(side=0,stale=false)=>page.evaluate(({side,stale})=>fxFixture.emit('booster',{slot:side,side,matchId:stale?'stale':fxFixture.getStats().matchId}),{side,stale});
  const boostRows=()=>page.evaluate(()=>fxStarts.filter(x=>x.duration>.63&&x.duration<.65));
  await booster();assert.equal((await boostRows()).length,0); // muted
  await page.evaluate(()=>Arena.openMenu());await settings();await pref('cueSound','on');await pref('cueVolume',100);await home();await start();await booster();await booster(1);
  await page.waitForFunction(()=>fxStarts.filter(x=>x.duration>.63&&x.duration<.65).length===2);
  const boost=await boostRows();assert.ok(boost.every(x=>x.state==='running'&&x.peak>.1&&x.peak<=.9&&x.filter==='lowpass'));assert.equal(boost[0].gain,.21);assert.ok(Math.abs(boost[1].gain-.21*.72)<1e-8);
  await booster(0,true);assert.equal((await boostRows()).length,2);const beforeStop=await page.evaluate(()=>boosterStops.length);
  await page.evaluate(()=>fxFixture.setPaused(true));assert.ok(await page.evaluate(n=>boosterStops.length>=n+2,beforeStop));await booster();assert.equal((await boostRows()).length,2);
  await page.evaluate(()=>fxFixture.setPaused(false));await page.evaluate(()=>Arena.openMenu());await settings();await pref('cueVolume',25);await home();await start();await booster();assert.equal((await boostRows()).length,3);assert.ok(Math.abs((await boostRows())[2].gain-.21*.25)<1e-8);
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));});await booster();assert.equal((await boostRows()).length,3);
  console.log('NATIVE BOOSTER FX PASS',JSON.stringify(await boostRows()));
  assert.equal((await heartRows()).length,2);assert.ok(Math.abs((await heartRows())[1].gain-(await heartRows())[0].gain*.25)<1e-8);
  assert.ok((await page.evaluate(()=>haptics)).length>=2&&await page.evaluate(()=>haptics.every(n=>n===40)));
  console.log('NATIVE HEARTBEAT/HAPTIC PASS',JSON.stringify({heartbeat:await heartRows(),haptics:await page.evaluate(()=>haptics)}));
  assert.deepEqual(errors,[]);console.log('NATIVE WEB AUDIO CONTRACT PASS',JSON.stringify({effects:r,levels}),'Gesture-only unlock, 25% volume, pause/background loop stop, invalid/stale/menu/mute/zero-volume guards.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
