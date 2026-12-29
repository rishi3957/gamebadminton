/* Real browser through Quick Play guest entry. Use BROADCAST_LITE=1 to test
   software fallback, BROADCAST_MOBILE=1 for mobile doubles, otherwise desktop.
   Browser WebGL is actual software GPU rendering, not a physical-device benchmark. */
const {chromium}=require('playwright');
const fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v54-match-broadcast';
const lite=process.env.BROADCAST_LITE==='1',mobile=process.env.BROADCAST_MOBILE==='1',female=process.env.BROADCAST_FEMALE==='1'&&!lite;
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.mjs':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
try{
 const viewport=mobile?{width:844,height:390}:{width:960,height:640},page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const shot=async()=>mobile?page.locator('[data-mobile-shot=forehand]').tap():page.keyboard.press('Space');
 const mode=mobile?'doubles':'singles',prefix=(lite?'lite':'native')+'-'+mode+(female?'-female':'');
 if(female)await page.addInitScript(()=>localStorage.setItem('arena.athleteModel','female'));
 await page.goto('http://127.0.0.1:'+server.address().port+'/?'+(lite?'lite=1':'quality='+(process.env.BROADCAST_QUALITY||'low')));
 await page.waitForFunction(()=>window.ArenaCareer&&(Arena.getGraphics().webgl===false||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});
 assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),!lite);if(female)assert.equal(await page.evaluate(()=>Arena.getAthleteModel()),'female');
 await page.locator('#arena-career [data-pref=mode]').selectOption(mode);
 await page.locator('#arena-career [data-pref=target]').selectOption('7');
 await page.evaluate(lite=>{
  window.presentationEvents=[];window.presentationChecks={};
  for(const name of ['matchStart','point','shot','presentation'])Arena.on(name,r=>presentationEvents.push({name,r}));
  Arena.on('presentation',r=>{
   if(!r.active)return;
   const a=Arena.getSnapshot(),live=JSON.stringify(Arena.getReplayVisual());
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    // Sample and skip through the real presentation control in a single
    // animation-frame callback, before its short wall-clock auto-close.
    const b=Arena.getSnapshot(),d=document.querySelector('.arena-broadcast'),c=d.querySelector(r.kind==='intro'?'.bc-home canvas':'[data-bc-highlight]'),away=d.querySelector('.bc-away canvas');
    const pix=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<pix.length;i+=100)colors.add((pix[i]>>3)*1024+(pix[i+1]>>3)*32+(pix[i+2]>>3));
    const skip=d.querySelector('[data-bc-skip]');
    presentationChecks[r.kind]={a,b,colors:colors.size,visible:d.open,skip:skip.textContent,home:d.querySelector('[data-bc-home]').textContent,label:d.querySelector('[data-bc-label]').textContent,detail:d.querySelector('[data-bc-detail]').textContent,visualPreserved:live===JSON.stringify(Arena.getReplayVisual()),info:ArenaReplay.getInfo(),data:c.toDataURL(),away:r.kind==='intro'&&!lite?away.toDataURL():null,pointsEmitted:presentationEvents.filter(e=>e.name==='point').length};
    if(window.skipPresentation!==false)skip.click();
   }));
  });
 },lite);
 await page.locator('#arena-career [data-action=start]').click();
 await page.waitForFunction(()=>presentationChecks.intro&&Arena.getBroadcastLock()===null,null,{timeout:30000});
 const introCheck=await page.evaluate(()=>presentationChecks.intro);
 assert.equal(introCheck.visible,true);assert.match(introCheck.skip,/SKIP INTRO/);assert.match(introCheck.home,mobile?/YOU \+ PARTNER/:/YOU/);assert.ok(introCheck.colors>30);assert.equal(introCheck.a.tick,introCheck.b.tick);assert.equal(introCheck.a.elapsedGame,introCheck.b.elapsedGame);assert.equal(introCheck.visualPreserved,true);assert.deepEqual(introCheck.a.points,introCheck.b.points);assert.equal(await page.evaluate(()=>Arena.isPaused()),false);
 const write=(name,data)=>fs.writeFileSync(out+'/'+prefix+'-'+name+'.png',Buffer.from(data.split(',')[1],'base64'));
 write('intro-home',introCheck.data);if(introCheck.away)write('intro-away',introCheck.away);
 await shot();await page.waitForFunction(()=>presentationChecks.replay&&Arena.getBroadcastLock()===null,null,{timeout:60000});
 const replayCheck=await page.evaluate(()=>presentationChecks.replay),info=replayCheck.info,frozen=replayCheck.a,continued=await page.evaluate(()=>Arena.getSnapshot());
 assert.equal(replayCheck.visible,true);assert.match(replayCheck.skip,/SKIP REPLAY/);assert.equal(replayCheck.label,'REPLAY');assert.equal(replayCheck.detail,lite?'RECORDED TACTICAL':'RECORDED COURTSIDE');assert.equal(replayCheck.visualPreserved,true);assert.ok(info.frames>=2);assert.equal(info.visualFrames>0,!lite);assert.ok(replayCheck.colors>20);assert.equal(frozen.tick,replayCheck.b.tick);assert.equal(frozen.elapsedGame,replayCheck.b.elapsedGame);assert.deepEqual(frozen.points,replayCheck.b.points);assert.equal(replayCheck.pointsEmitted,1);assert.deepEqual(continued.points,frozen.points);assert.equal(continued.matchId,frozen.matchId);write('replay',replayCheck.data);
 const broadcast=page.locator('.arena-broadcast');
 await page.locator('#pause').click();await page.locator('#pauseOverlay [data-arena-replay]').click();assert.equal(await page.locator('.arena-replay').isVisible(),true);await page.locator('[data-rp-close]').click();
 await page.locator('#restart').click();assert.equal(await broadcast.isVisible(),false);assert.equal(await page.evaluate(()=>Arena.getStats().points.join(',')),'0,0');
 await page.locator('#pause').click();await page.locator('#quit').click();
 await page.getByRole('button',{name:'Settings',exact:true}).click();await page.locator('[data-pref=broadcastIntro]').selectOption('off');await page.locator('[data-pref=broadcastReplay]').selectOption('off');
 await page.locator('.ac-nav [data-view=home]').click();await page.locator('#arena-career [data-action=start]').click();assert.equal(await broadcast.isVisible(),false);
 await shot();await page.waitForFunction(()=>Arena.getStats().points.some(x=>x>0),null,{timeout:60000});assert.equal(await broadcast.isVisible(),false);
 // Verify the actual wall-clock auto-close without a synthetic skip.
 if(lite){
  await page.locator('#pause').click();await page.locator('#quit').click();await page.getByRole('button',{name:'Settings',exact:true}).click();
  await page.locator('[data-pref=broadcastIntro]').selectOption('on');await page.locator('[data-pref=broadcastReplay]').selectOption('on');
  await page.locator('.ac-nav [data-view=home]').click();await page.evaluate(()=>{window.skipPresentation=false;window.presentationChecks={};window.presentationEnded={};Arena.on('presentation',e=>{if(!e.active)presentationEnded[e.kind]=Arena.getSnapshot();});});await page.locator('#arena-career [data-action=start]').click();
  await page.waitForFunction(()=>presentationEnded.intro&&!Arena.isPaused(),null,{timeout:12000});
  assert.equal(await page.evaluate(()=>presentationEnded.intro.tick),0);
  await shot();await page.waitForFunction(()=>presentationEnded.replay&&!Arena.isPaused(),null,{timeout:60000});
  const timed=await page.evaluate(()=>({from:presentationChecks.replay.a,to:presentationEnded.replay}));
  assert.equal(timed.from.tick,timed.to.tick);assert.deepEqual(timed.from.points,timed.to.points);
  // Finish the same real 7-point match, skipping only presentation. The AI's
  // honest rally outcomes (including missed returns) produce the result.
  await page.evaluate(()=>{window.skipPresentation=true;window.matchEnds=[];Arena.on('matchEnd',r=>matchEnds.push(r));});
  const deadline=Date.now()+120000;
  while(Date.now()<deadline){const state=await page.evaluate(()=>({p:Arena.getSnapshot(),paused:Arena.isPaused()}));if(state.p.phase==='result')break;if(state.p.phase==='ready'&&state.p.server===0&&!state.paused)await shot();else await page.waitForTimeout(160);}
  const result=await page.evaluate(()=>({stats:Arena.getStats(),ends:matchEnds,points:presentationEvents.filter(e=>e.name==='point'&&e.r.matchId===Arena.getStats().matchId).length,lock:Arena.getBroadcastLock()}));
  assert.equal(result.stats.phase,'result');assert.equal(result.ends.length,1);assert.equal(result.points,result.stats.points.reduce((a,b)=>a+b,0));assert.equal(result.lock,null);
 }
 assert.deepEqual(errors,[]);console.log('MATCH BROADCAST PASS',JSON.stringify({mode,lite,female,colors:introCheck.colors,frames:info.frames,visualFrames:info.visualFrames,frozenTick:frozen.tick,points:continued.points,replayColors:replayCheck.colors,replayDraws:info.broadcast.draws,replayDetail:replayCheck.detail,errors}));
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
