/* Real mobile and desktop replay button, local 60Hz fixed-step match clock;
   no injected shuttle contacts, score or replay frames. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v83-replay';
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');let body=fs.readFileSync(f);if(route==='/game.js'){const js=body.toString();body=js.replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.v83Step=()=>advanceSimulation(1/60);window.v83ReplayPose=()=>replayCamera?{position:replayCamera.position.toArray(),direction:replayCamera.getWorldDirection(v()).toArray(),fov:replayCamera.fov}:null;';}res.end(body);}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const mobile=process.env.REPLAY_MOBILE!=='0',lite=process.env.REPLAY_LITE==='1';
  const ctx=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:960,height:640},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+srv.address().port+'/?'+(lite?'lite=1':'quality=low'));
  await page.waitForFunction(()=>window.v83Step&&window.ArenaReplay&&window.ArenaCareer&&(Arena.getGraphics().webgl===false||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});
  await page.evaluate(()=>{window.pointEvents=0;Arena.on('point',()=>pointEvents++);Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,broadcastIntro:'off',broadcastReplay:'on',footwork:'auto',graphics:'low'});});
  assert.equal(await page.evaluate(()=>Arena.getStats().phase),'ready');
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(()=>Arena.getStats().phase),'flight');
  await page.evaluate(()=>{for(let i=0;i<600&&Arena.getStats().phase==='flight';i++)v83Step();});
  const before=await page.evaluate(()=>({snapshot:Arena.getSnapshot(),info:ArenaReplay.getInfo(),pointEvents,visual:JSON.stringify(Arena.getReplayVisual())}));
  console.log('CAPTURE',JSON.stringify(before.info));assert.equal(before.pointEvents,1);assert.ok(before.info.frames>30&&before.info.terminal);assert.ok(before.info.maxFrameGapMs<17,'actual fixed-step frame gap');assert.ok(before.info.anchors>=1);
  assert.equal(before.info.visualFrames,lite?0:before.info.frames);
  // Observe the native dialog opening before the real user click. On
  // a shared software GPU one framebuffer copy can take several seconds;
  // pause via the actual restart control before playback begins to race.
  await page.evaluate(()=>{const d=document.querySelector('.arena-replay'),obs=new MutationObserver(()=>{if(d.open){obs.disconnect();d.querySelector('[data-rp-restart]').click();}});obs.observe(d,{attributes:true,attributeFilter:['open']});});
  await page.locator('[data-last-point-replay]').click();const dlg=page.locator('.arena-replay');await dlg.waitFor({state:'visible'});
  await page.waitForFunction(()=>ArenaReplay.getInfo().playback&&!ArenaReplay.getInfo().playback.playing);
  assert.equal(await page.evaluate(()=>Arena.getBroadcastLock().kind),'replay');
  assert.match(await dlg.locator('.rp-badge').textContent(),/REPLAY/);
  assert.equal(await page.evaluate(()=>ArenaReplay.getInfo().mode),'REPLAY');
  const dur=before.info.durationMs;
  const seek=async ms=>dlg.locator('input[type=range]').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},ms);
  await seek(Math.floor(dur*.37));
  const seekInfo=await page.evaluate(()=>ArenaReplay.getInfo().playback);assert.ok(Math.abs(seekInfo.timeMs-dur*.37)<2);assert.equal(seekInfo.playing,false);
  assert.equal(await dlg.locator('[data-rp-view]:visible').count(),lite?1:14);const digests=[],poses={};
  for(const angle of lite?['tactical']:['behind','cinematic','follow','overhead','baseline','impact','reverse','umpire','tape','player-pov','opponent-pov','corner','cable','tactical']){
   await dlg.locator('[data-rp-view="'+angle+'"]').click();assert.equal(await page.evaluate(()=>ArenaReplay.getInfo().view),angle);const visual=await page.evaluate(()=>{const c=document.querySelector(ArenaReplay.getInfo().view==='tactical'?'[data-rp-tactical]':'[data-rp-cinema]'),px=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let green=0;for(let i=0;i<px.length;i+=4)if(px[i+1]>px[i]*1.3&&px[i+1]>px[i+2]*1.08&&px[i+1]>65)green++;return {green,data:c.toDataURL()};});
   if(angle!=='tactical')assert.ok(visual.green>10000,angle+' in-frame actual playing court, not obstructed shell');const data=visual.data;digests.push(data);if(angle!=='tactical')poses[angle]=await page.evaluate(()=>v83ReplayPose());fs.writeFileSync(path.join(out,(lite?'lite':'native')+'-'+angle+'.png'),Buffer.from(data.split(',')[1],'base64'));
  }
  assert.equal(new Set(digests).size,digests.length,'thirteen distinct native camera images + tactical');
  if(!lite){
   const near=(a,b)=>Math.hypot(...poses[a].position.map((n,i)=>n-poses[b].position[i]));
   assert.ok(poses.behind.position[0]<-7&&poses.reverse.position[0]>7,'opposite TV cameras');
   assert.ok(poses.overhead.direction[1]<-.99&&poses.cable.direction[1]<-.65,'roof and cable views');
   assert.ok(poses.baseline.position[1]<3.5&&Math.abs(poses.baseline.position[2])>8,'low baseline');
   assert.ok(poses.cinematic.position[0]>3&&poses.tape.position[0]<-2,'opposite net-side lenses');
   assert.ok(near('follow','impact')>3&&near('follow','umpire')>3,'distinct chase, impact and official lenses');
   assert.ok(near('player-pov','opponent-pov')>2&&poses['player-pov'].direction[2]*poses['opponent-pov'].direction[2]<0,'opposite player POVs');
   console.log('V150 REPLAY CAMERA TRANSFORMS',JSON.stringify(poses));
  }
  await page.screenshot({path:path.join(out,(lite?'lite':'native')+'-hud.png')});
  const frozen=await page.evaluate(()=>({snapshot:Arena.getSnapshot(),visual:JSON.stringify(Arena.getReplayVisual()),pointEvents}));assert.equal(frozen.snapshot.tick,before.snapshot.tick);assert.deepEqual(frozen.snapshot.points,before.snapshot.points);assert.equal(frozen.snapshot.elapsedGame,before.snapshot.elapsedGame);assert.equal(frozen.snapshot.mode,before.snapshot.mode,'replay controls cannot select another game mode');assert.deepEqual(frozen.snapshot.shuttle,before.snapshot.shuttle,'live shuttle remains frozen');const compare=(a,b,path='pose')=>{if(typeof a==='number'&&typeof b==='number')return assert.ok(Math.abs(a-b)<1e-7,path+' numerical restore');if(Array.isArray(a)&&Array.isArray(b)){assert.equal(a.length,b.length);if(a.length===4&&path.endsWith('.q')&&a.every(Number.isFinite)&&b.every(Number.isFinite)&&a.reduce((v,n,j)=>v+n*b[j],0)<0)b=b.map(n=>-n);for(let j=0;j<a.length;j++)compare(a[j],b[j],path+'.'+j);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(a))compare(a[k],b[k],path+'.'+k);return;}assert.equal(a,b,path);};compare(JSON.parse(frozen.visual),JSON.parse(before.visual));assert.equal(frozen.pointEvents,before.pointEvents);
  const speed=dlg.locator('select');await speed.selectOption('.25');await seek(0);await dlg.locator('[data-rp-play]').click();await page.waitForFunction(()=>ArenaReplay.getInfo().playback.timeMs>20);
  let a=await page.evaluate(()=>ArenaReplay.getInfo().playback);await page.waitForFunction(last=>ArenaReplay.getInfo().playback.sampledAtMs>last+30,a.sampledAtMs);let b=await page.evaluate(()=>ArenaReplay.getInfo().playback);assert.ok(Math.abs((b.timeMs-a.timeMs)/(b.sampledAtMs-a.sampledAtMs)-.25)<.03,'actual quarter-speed playback');
  await seek(Math.ceil(dur)-55);await speed.selectOption('1');await dlg.locator('[data-rp-play]').click();await page.waitForFunction(()=>ArenaReplay.getInfo().playback?.ended&&!ArenaReplay.getInfo().playback.playing,null,{timeout:12000});
  await page.waitForTimeout(1500);assert.ok(await dlg.isVisible(),'replay remains held after playback');assert.match(await dlg.locator('[data-rp-state]').textContent(),/POINT COMPLETE/);assert.equal(await page.evaluate(()=>Arena.getBroadcastLock()?.kind),'replay');assert.equal(await page.evaluate(()=>Arena.isPaused()),true);
  assert.equal(await dlg.locator('input[type=range]').inputValue(),await dlg.locator('input[type=range]').getAttribute('max'));await dlg.locator('[data-rp-play]').click();await page.waitForFunction(()=>ArenaReplay.getInfo().playback?.playing&&ArenaReplay.getInfo().playback.timeMs<1000);await dlg.locator('[data-rp-restart]').click();assert.equal(await page.evaluate(()=>ArenaReplay.getInfo().playback.timeMs),0);
  await seek(Math.ceil(dur));assert.equal(await page.evaluate(()=>ArenaReplay.getInfo().playback.ended),true);await speed.selectOption('.5');assert.equal(await page.evaluate(()=>ArenaReplay.getInfo().playback.speed),.5);assert.ok(await dlg.isVisible());await dlg.locator('[data-rp-close]').click();await dlg.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>Arena.isPaused()),false);assert.equal(await page.evaluate(()=>Arena.getBroadcastLock()),null);
  const after=await page.evaluate(()=>Arena.getSnapshot());assert.equal(after.tick,before.snapshot.tick);assert.deepEqual(after.points,before.snapshot.points);assert.equal(after.mode,before.snapshot.mode);assert.deepEqual(after.shuttle,before.snapshot.shuttle);
  // Explicit Exit restores prior pause state rather than unpausing a paused point.
  await page.locator('#pause').click();await page.locator('#pauseOverlay [data-arena-replay]').click();await dlg.locator('[data-rp-restart]').click();await dlg.locator('[data-rp-close]').click();assert.equal(await page.evaluate(()=>Arena.isPaused()),true);
  await page.locator('#resume').click();await page.evaluate(()=>{for(let i=0;i<240&&Arena.getStats().phase!=='ready'&&Arena.getStats().phase!=='flight';i++)v83Step();});assert.ok(['ready','flight'].includes(await page.evaluate(()=>Arena.getStats().phase)));
  assert.deepEqual(errors,[]);console.log('V83 NATIVE REPLAY PASS',JSON.stringify({mobile,lite,frames:before.info.frames,maxGapMs:before.info.maxFrameGapMs,anchors:before.info.anchors,ribbonFrames:before.info.ribbonFrames,point:before.snapshot.points,speed:.25,restored:true,holdAtEnd:true,restart:true,cameras:digests.length,errors}));
  await ctx.close();
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
