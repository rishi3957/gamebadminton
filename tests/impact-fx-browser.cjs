/* Actual native WebAudio, synthetic Arena event contract until core exposes
 * real shot/land events. No fake claims about physical speaker audibility. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),real=process.env.ARENA_REAL==='1';
const fixture=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="career.css"></head><body>
<script>const callbacks=new Map();let n=0,paused=false,stats={phase:'menu'};window.fxFixture={emit(k,v){for(const fn of callbacks.get(k)||[])fn(v);},getStats:()=>stats,setPaused:v=>paused=v};
window.Arena={getGraphics:()=>({mode:'auto',webgl:false,modelStatus:'ready'}),setGraphicsQuality(){},setCosmetics(){},getStats:()=>stats,isPaused:()=>paused,startMatch(o){stats={...o,matchId:'fx-'+(++n),phase:'ready'};fxFixture.emit('matchStart',stats);},on(k,f){if(!callbacks.has(k))callbacks.set(k,[]);callbacks.get(k).push(f);},openMenu(){stats.phase='menu';fxFixture.emit('menu',stats);}};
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
   window.fxStarts=[];window.cueStarts=[];window.contexts=0;const Native=window.AudioContext||window.webkitAudioContext;
   if(!Native)return;
   const origBuffer=Native.prototype.createBufferSource,origOsc=Native.prototype.createOscillator,origGain=Native.prototype.createGain;
   Native.prototype.createGain=function(){const g=origGain.call(this),set=g.gain.setValueAtTime.bind(g.gain);g.gain.setValueAtTime=(v,t)=>{g.scheduledGain=v;return set(v,t)};return g;};
   Native.prototype.createBufferSource=function(){const o=origBuffer.call(this),start=o.start.bind(o),ctx=this;let filter=null,gainValue=null;
    const connect=o.connect.bind(o);o.connect=function(node){filter=node;const next=node.connect.bind(node);node.connect=function(g){gainValue=g;return next(g)};return connect(node);};
    o.start=function(...args){const data=o.buffer.getChannelData(0),peak=data.reduce((m,v)=>Math.max(m,Math.abs(v)),0);fxStarts.push({state:ctx.state,duration:o.buffer.duration,peak,filter:filter?.type,gain:gainValue?.scheduledGain,samples:data.length});return start(...args);};return o;};
   Native.prototype.createOscillator=function(){const o=origOsc.call(this),start=o.start.bind(o);o.start=function(...args){cueStarts.push(true);return start(...args);};return o;};
   const Wrapped=function(...args){contexts++;return new Native(...args);};Wrapped.prototype=Native.prototype;window.AudioContext=Wrapped;
  });
  await page.goto('http://127.0.0.1:'+server.address().port+(real?'/?lite=1':'/fx-fixture'));await page.waitForSelector('#arena-career');
  const events=()=>page.evaluate(()=>{const id=fxFixture.getStats().matchId;fxFixture.emit('shot',{matchId:id,stroke:'smash',speed:340,side:0,serve:false});fxFixture.emit('shot',{matchId:id,stroke:'net',speed:55,side:1,serve:false});fxFixture.emit('shuttleLand',{matchId:id,reason:'IN',side:1});});
  const settings=()=>page.getByRole('button',{name:'Settings',exact:true}).tap();
  const pref=(k,v)=>page.locator('[data-pref="'+k+'"]').selectOption(String(v));
  const start=()=>page.locator('#arena-career [data-action=start]').tap();
  const home=()=>page.locator('.ac-nav [data-view=home]').tap();
  if(real){
   await page.evaluate(()=>{window.realFXEvents=[];Arena.on('shot',r=>realFXEvents.push({event:'shot',...r}));Arena.on('shuttleLand',r=>realFXEvents.push({event:'land',...r}));});
   assert.equal(await page.evaluate(()=>contexts),0);
   await settings();await pref('cueSound','on');await pref('cueVolume',100);
   await page.locator('[data-action=preview-cue]').tap();await page.waitForFunction(()=>cueStarts.length>=1);
   await home();await pref('mode','singles');await pref('target',7);await start();await page.waitForFunction(()=>Arena.getStats().phase==='ready');
   await page.waitForTimeout(150);await page.locator('[data-mobile-shot=forehand]').tap();
   await page.waitForFunction(()=>realFXEvents.some(e=>e.event==='shot')&&realFXEvents.some(e=>e.event==='land')&&fxStarts.some(x=>x.filter==='bandpass')&&fxStarts.some(x=>x.filter==='lowpass'),{},{timeout:45000});
   const live=await page.evaluate(()=>({events:realFXEvents,noise:fxStarts,stats:Arena.getStats()}));console.log('REAL CORE EVENT FX PASS',JSON.stringify(live));
   await page.locator('#pause').tap();await page.locator('#quit').tap();
   const prior=await page.evaluate(()=>fxStarts.length);await settings();await pref('cueSound','off');await home();await start();await page.waitForFunction(()=>Arena.getStats().phase==='ready');
   const previousLand=await page.evaluate(()=>realFXEvents.filter(e=>e.event==='land').length);
   await page.locator('[data-mobile-shot=forehand]').tap();await page.waitForFunction(n=>realFXEvents.filter(e=>e.event==='land').length>n,previousLand,{timeout:45000});
   assert.equal(await page.evaluate(()=>fxStarts.length),prior);assert.deepEqual(errors,[]);
   console.log('REAL CORE MUTE PASS; no added noise while opted out.');return;
  }
  // No autoplay, preview or game events while opt-in is off.
  await events();await start();await events();assert.equal(await page.evaluate(()=>contexts),0);assert.equal(await page.evaluate(()=>fxStarts.length),0);
  await page.evaluate(()=>Arena.openMenu());await settings();await pref('cueSound','on');await pref('cueVolume',100);
  await page.locator('[data-action=preview-cue]').tap();await page.waitForFunction(()=>cueStarts.length>=1);
  await home();await start();await page.waitForTimeout(150);await events();
  await page.waitForFunction(()=>fxStarts.length===3);
  let r=await page.evaluate(()=>fxStarts);assert.deepEqual(r.map(x=>x.filter),['bandpass','bandpass','lowpass']);
  assert.ok(r.every(x=>x.state==='running'&&x.peak>.1&&x.peak<=.9&&x.duration<.06));
  assert.ok(r[0].duration>r[1].duration);
  assert.ok(r[0].gain>r[1].gain&&r[1].gain>r[2].gain&&r.every(x=>x.gain<.17));
  await page.evaluate(()=>Arena.openMenu());await settings();await pref('cueVolume',25);await home();await start();await page.waitForTimeout(150);await events();
  await page.waitForFunction(()=>fxStarts.length===6);const quarter=await page.evaluate(()=>fxStarts.slice(3));
  for(let i=0;i<3;i++)assert.ok(Math.abs(quarter[i].gain-r[i].gain*.25)<1e-8);
  r=r.concat(quarter);
  const beforeMute=r.length,created=await page.evaluate(()=>contexts);await page.evaluate(()=>fxFixture.setPaused(true));await events();assert.equal(await page.evaluate(()=>fxStarts.length),beforeMute);await page.evaluate(()=>fxFixture.setPaused(false));
  // Bad/stale and post-menu events don't render.
  await page.evaluate(()=>{fxFixture.emit('shot',{matchId:'old',stroke:'smash',speed:300});fxFixture.emit('shot',{stroke:'smash',speed:NaN});Arena.openMenu();});
  await events();assert.equal(await page.evaluate(()=>fxStarts.length),beforeMute);
  await settings();await pref('cueSound','off');await home();await start();await events();
  assert.equal(await page.evaluate(()=>fxStarts.length),beforeMute);assert.equal(await page.evaluate(()=>contexts),created);
  await page.evaluate(()=>Arena.openMenu());await settings();await pref('cueSound','on');await pref('cueVolume',0);await home();await start();await events();
  assert.equal(await page.evaluate(()=>fxStarts.length),beforeMute);assert.equal(await page.evaluate(()=>contexts),created);
  assert.deepEqual(errors,[]);
  console.log('NATIVE WEB AUDIO CONTRACT PASS',JSON.stringify(r),'No context created while off; mute, zero volume, stale/post-menu events silent.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
