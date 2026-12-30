/* Real points and matches, no injected scores or replay frames. Fixed-step
   scheduling expedites whole matches, then the real replay dialog is used. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict'),cp=require('node:child_process');
const baseline=process.env.REPLAY_TRANSPORT_BASELINE==='1';
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v93-match-replay';
(async()=>{
 fs.mkdirSync(out,{recursive:true});const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(baseline&&route==='/replay.js')data=cp.execFileSync('git',['show','5748aaa:replay.js'],{cwd:root});if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.v93Step=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);return Arena.getSnapshot()};';res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.glb':'model/gltf-binary','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const native=process.env.REPLAY_NATIVE==='1',online=process.env.REPLAY_ONLINE==='1',mobile=process.env.REPLAY_LANDSCAPE==='1'?{width:844,height:390}:{width:390,height:844};
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:native?['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']:['--no-sandbox','--disable-webgl']});
 try{
 const errors=[],ctx=await browser.newContext({viewport:mobile,isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const url='http://127.0.0.1:'+srv.address().port+'/?'+(native?'quality=low':'lite=1');
 const page=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.waitForFunction(()=>window.ArenaCareer&&window.ArenaReplay&&window.v93Step&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});return p;};
 const h=await page(),g=online?await page():null;
 if(online){await g.evaluate(()=>{Arena.connectNetwork({role:'guest',localSlot:1});ArenaCareer.hide();});await h.evaluate(()=>Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]}));}
 await h.evaluate(({online,native})=>{window.pointLog=[];Arena.on('point',p=>pointLog.push(p));Arena.startMatch({mode:'singles',target:7,games:online||native?1:3,difficulty:0,seed:42,broadcastIntro:'off',broadcastReplay:'on',footwork:'auto',graphics:'low',multiplayer:online});ArenaCareer.hide();},{online,native});
 let s=await h.evaluate(()=>Arena.getSnapshot());
 if(g)await g.evaluate(s=>Arena.applySnapshot(s),s);
 for(let i=0;i<2000&&s.phase!=='result';i++){
  // A real player serve; let each legal point resolve naturally. For one
  // offline match, intentionally let the very first serve time out.
  if(s.phase==='ready'&&s.server===0&&!(i<16&&!native&&!online&&s.points[0]+s.points[1]===0))await h.keyboard.press('Space');
  s=await h.evaluate(n=>v93Step(n),online?12:180);
  if(g)await g.evaluate(s=>Arena.applySnapshot(s),s);
 }
 assert.equal(s.phase,'result');const history=await h.evaluate(()=>pointLog.map(p=>({number:p.completedPoints,game:p.gameNumber,points:p.points,winner:p.winner,winning:p.matchComplete,reason:p.reason})));
 console.log('MATCH FINISHED',JSON.stringify({native,online,points:history.length,score:s.points,games:s.gamesWon}));
 assert.ok(history.length>=7);
 for(const p of [h,g].filter(Boolean)){
  const info=await p.evaluate(()=>ArenaReplay.getInfo()),ar=info.archive;assert.equal(ar.points,history.length,JSON.stringify(ar.clips));assert.equal(ar.winningPoint,history.length);assert.ok(ar.frames<=ar.maxFrames);assert.ok(ar.estimatedBytes<=ar.maxBytes);assert.ok(ar.interPointFrames>0,'actual serve and between-point samples recorded');
  assert.deepEqual(ar.clips.map(({number,game,points,winner,winning,reason})=>({number,game,points,winner,winning,reason})),p===h?history:history.map(r=>({...r,points:[...r.points].reverse(),winner:1-r.winner})));
  const before=await p.evaluate(()=>Arena.getSnapshot()),dlg=p.locator('.arena-replay'),full=p.locator('#result [data-replay-kind=full]'),win=p.locator('#result [data-replay-kind=winning]'),last=p.locator('#result [data-arena-replay]');
  for(const btn of [full,win,last])assert.equal(await btn.isVisible(),true);
  const seek=async value=>dlg.locator('input[type=range]').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));},value);
  const inf=()=>p.evaluate(()=>ArenaReplay.getInfo());
  await full.click();await dlg.waitFor({state:'visible'});await dlg.locator('[data-rp-restart]').click();assert.equal((await inf()).kind,'full');assert.equal((await inf()).playback.point,1);assert.equal(await dlg.locator('[data-rp-point]').count(),history.length);
  const total=(await inf()).durationMs;assert.ok(total>=ar.clips.reduce((sum,c)=>sum+c.durationMs,0));
  assert.equal((await inf()).playback.continuous,true);assert.equal((await inf()).playback.recordedPhase,'ready');assert.deepEqual((await inf()).playback.recordedPoints,[0,0]);
  const origin=ar.clips[0].firstTimeMs,first=ar.clips[0],second=ar.clips[1];assert.ok(Math.abs(total-(ar.clips.at(-1).endTimeMs-origin))<.001,'global timeline keeps actual match time');
  assert.ok(second.rallyStartMs>first.endTimeMs+200,'real recorded point/serve break exists');
  const breakMs=Math.floor((first.endTimeMs+second.rallyStartMs)/2-origin);await seek(breakMs);
  const breakInfo=(await inf()).playback;assert.ok(['point','ready','interval','nextgame','recovery'].includes(breakInfo.recordedPhase),'actual inter-point phase');assert.deepEqual(breakInfo.recordedPoints,first.points,'actual score not future point result');
  if(native)await dlg.locator('[data-rp-view=player-pov]').click();
  const selected=(await inf()).view,start=Math.floor(first.endTimeMs-origin-100);await seek(start);await dlg.locator('select').selectOption('2');await dlg.locator('[data-rp-play]').click();
  await p.waitForFunction(cut=>{const q=ArenaReplay.getInfo().playback;return q?.playing&&q.continuous&&q.sourceTimeMs>cut;},second.firstTimeMs+200,{timeout:30000});const crossing=await inf();assert.equal(crossing.view,selected,'camera stays selected across actual chapter boundary');assert.equal(crossing.playback.point,second.number);assert.deepEqual(crossing.playback.recordedPoints,first.points);assert.equal(crossing.playback.playing,true);
  assert.equal(await dlg.locator('[data-rp-state]').textContent(),'PLAYING');assert.ok(await dlg.locator('input[type=range]').isVisible());
  // Seeking within a recorded point break while playing must not be
  // mistaken for the user's deliberate Pause command.
  await seek(breakMs);const scrubbed=await inf(),scrubStatus=await dlg.locator('[data-rp-state]').textContent();
  if(baseline){assert.equal(scrubbed.playback.playing,false);assert.equal(scrubStatus,'PAUSED');console.log('BASELINE PLAY ALL SCRUB PAUSE REPRODUCED',JSON.stringify({phase:scrubbed.playback.recordedPhase,status:scrubStatus,playing:scrubbed.playback.playing}));await dlg.locator('[data-rp-close]').click();return;}
  assert.equal(scrubbed.playback.playing,true);assert.equal(scrubStatus,'PLAYING');
  assert.ok(['point','ready','interval','nextgame','recovery'].includes(scrubbed.playback.recordedPhase));
  await p.waitForFunction(t=>ArenaReplay.getInfo().playback.playing&&ArenaReplay.getInfo().playback.timeMs>t+80,scrubbed.playback.timeMs,{timeout:30000});
  await p.screenshot({path:path.join(out,(native?'native':online?(p===h?'host':'guest'):'lite')+'-continuous-playing.png')});
  await dlg.locator('[data-rp-play]').click();assert.equal((await inf()).playback.playing,false);assert.equal(await dlg.locator('[data-rp-state]').textContent(),'PAUSED');await seek(breakMs);assert.equal((await inf()).playback.playing,false,'manual pause remains paused when seeking');
  console.log('CONTINUOUS BOUNDARY PASS',JSON.stringify({side:p===h?'host/local':'guest',total,breakPhase:breakInfo.recordedPhase,score:breakInfo.recordedPoints,from:first.endTimeMs,to:crossing.playback.sourceTimeMs,view:selected}));
  await seek(Math.ceil(total));assert.equal((await inf()).playback.point,history.length);assert.equal((await inf()).playback.ended,true);assert.equal(await dlg.locator('[data-rp-state]').textContent(),'MATCH COMPLETE');assert.equal(await dlg.locator('[data-rp-play]').getAttribute('aria-label'),'Play replay again');
  const mid=Math.min(3,history.length-1);await dlg.locator('[data-rp-point="'+mid+'"]').click();await dlg.locator('[data-rp-restart]').click();assert.equal((await inf()).kind,'point');assert.equal((await inf()).playback.point,mid+1);assert.equal((await inf()).playback.continuous,false);assert.ok(['flight','point','ending'].includes((await inf()).playback.recordedPhase),'individual clip starts at rally');
  await dlg.locator('[data-rp-next]').click();await dlg.locator('[data-rp-restart]').click();assert.equal((await inf()).playback.point,mid+2);
  await dlg.locator('[data-rp-prev]').click();assert.equal((await inf()).playback.point,mid+1);assert.equal((await inf()).playback.playing,true);
  await p.evaluate(()=>{const status=document.querySelector('[data-rp-state]');window.transportMutations=[];window.transportObserver=new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)transportMutations.push(n.textContent);});transportObserver.observe(status,{childList:true,subtree:true,characterData:true});});
  await dlg.locator('[data-rp-all]').click();assert.equal((await inf()).kind,'full');assert.equal((await inf()).playback.playing,true);
  const mutations=await p.evaluate(()=>{transportObserver.disconnect();return transportMutations;});assert.ok(!mutations.some(s=>/PAUSED/i.test(s)),'Play All never emits intermediate PAUSED state: '+JSON.stringify(mutations));
  if(native){
   await dlg.locator('[data-rp-view=player-pov]').click();
   await p.evaluate(()=>{const original=Arena.renderReplayVisual;window.v97Faults=0;Arena.renderReplayVisual=(...args)=>{Arena.renderReplayVisual=original;v97Faults++;throw Error('controlled single replay draw exception');};});
   await p.waitForFunction(()=>window.v97Faults===1&&ArenaReplay.getInfo().playback.playing&&ArenaReplay.getInfo().view==='player-pov',null,{timeout:30000});
   assert.equal(await dlg.locator('[data-rp-state]').textContent(),'PLAYING');
  }
  await dlg.locator('[data-rp-restart]').click();assert.equal((await inf()).kind,'full');
  if(native){assert.ok((await inf()).visualFrames>0);await dlg.locator('[data-rp-view="player-pov"]').click();assert.equal((await inf()).view,'player-pov');}
  await p.screenshot({path:path.join(out,(native?'native':online?(p===h?'host':'guest'):'lite')+'-full.png')});
  await dlg.locator('[data-rp-close]').click();assert.equal(await p.locator('#result').isVisible(),true);
  await win.click();await dlg.locator('[data-rp-restart]').click();assert.equal((await inf()).kind,'winning');assert.equal((await inf()).playback.point,history.length);assert.match(await dlg.locator('[data-rp-score]').textContent(),/MATCH-WINNING/);await dlg.locator('[data-rp-close]').click();
  await last.click();await dlg.locator('[data-rp-restart]').click();assert.equal((await inf()).kind,'last');await dlg.locator('[data-rp-close]').click();
  const after=await p.evaluate(()=>Arena.getSnapshot());assert.deepEqual(after.points,before.points);assert.deepEqual(after.gamesWon,before.gamesWon);assert.equal(after.tick,before.tick);assert.equal(after.matchId,before.matchId);assert.equal(await p.evaluate(()=>Arena.getBroadcastLock()),null);assert.equal(await p.evaluate(()=>Arena.isPaused()),false);
  console.log('V97 CONTINUOUS TRANSPORT PASS',JSON.stringify({side:p===h?'host/local':'guest',native,online,points:ar.points,frames:ar.frames,durationMs:total,winning:ar.winningPoint}));
 }
 assert.deepEqual(errors,[]);
 if(online){
  await g.locator('#result [data-replay-kind=full]').click();assert.equal(await g.evaluate(()=>ArenaReplay.getInfo().mode),'REPLAY');
  assert.equal(await h.evaluate(()=>Arena.restartOnlineMatch()),true);const reset=await h.evaluate(()=>Arena.getSnapshot());await g.evaluate(s=>Arena.applySnapshot(s),reset);
  assert.equal(await g.evaluate(()=>ArenaReplay.getInfo().mode),'LIVE');assert.equal(await g.evaluate(()=>ArenaReplay.getInfo().archive.points),0);assert.equal(await g.evaluate(()=>Arena.getBroadcastLock()),null);assert.equal(await g.evaluate(()=>Arena.getStats().phase),'ready');
 }
 if(!online){await h.locator('#retry').click();assert.equal(await h.evaluate(()=>ArenaReplay.getInfo().archive.points),0);}
 }finally{await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
