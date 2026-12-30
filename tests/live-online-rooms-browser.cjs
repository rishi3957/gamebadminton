/* Explicit live QA using two isolated browser contexts and the checked-in
   public client config; this creates ONE temporary private room and leaves
   it in finally. Not part of offline npm test or a load test. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
if(process.env.ARENA_LIVE_TEST!=='1')throw Error('Set ARENA_LIVE_TEST=1 to run live Supabase room QA.');
(async()=>{
 let srv=null,url=process.env.ARENA_URL;
 if(!url){
  srv=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');let body=fs.readFileSync(f);if(u.pathname==='/game.js'){
    // Test-only clock scheduling: invoke the actual production tick with
    // 100ms advances (six fixed 60Hz substeps), real network heartbeat and
    // real snapshot queue. Skip only Lite framebuffer drawing to prevent
    // headless background rendering from starving the host's physics.
    body=body.toString().replaceAll('requestAnimationFrame(tick)','void 0').replace('else if(!broadcastLock)drawSoftware();','else if(!broadcastLock){}')+'\nwindow.qaNetworkStep=()=>tick(last+100);';
   }res.end(body);}catch{res.writeHead(404).end();}});
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+srv.address().port+'/';
 }
 const opts={headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']};
 if(process.env.HTTPS_PROXY)opts.proxy={server:process.env.HTTPS_PROXY,bypass:'127.0.0.1,localhost'};
 const browser=await chromium.launch(opts),contexts=[],pages=[],errors=[];
 const locator=(p,q)=>p.locator('.arena-online '+q),status=p=>locator(p,'.arena-online-status').textContent();
 const wait=(p,fn,arg=null,timeout=35000)=>p.waitForFunction(fn,arg,{timeout,polling:100});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 async function pumpUntil(check,timeout=30000){const end=Date.now()+timeout;while(Date.now()<end){await Promise.all(pages.map(p=>p.evaluate(()=>window.qaNetworkStep?.())));if(await check())return;await sleep(110);}throw Error('Live stepped gameplay condition timed out');}
 async function pumpSteps(n){for(let i=0;i<n;i++){await Promise.all(pages.map(p=>p.evaluate(()=>window.qaNetworkStep?.())));await sleep(110);}}
 async function peer(name,href){
  const context=await browser.newContext({viewport:{width:900,height:650},ignoreHTTPSErrors:!!process.env.HTTPS_PROXY});contexts.push(context);
  await context.grantPermissions(['clipboard-read','clipboard-write']).catch(()=>{});
  const page=await context.newPage();pages.push(page);
  page.on('pageerror',e=>errors.push(name+': '+e.message));page.on('console',m=>{if(['error','warning'].includes(m.type())&&/arena online|realtime/i.test(m.text()))console.log(name+' transport:',m.text().slice(0,150));});
  const dest=new URL(href);dest.searchParams.set('lite','1');await page.goto(dest.href,{timeout:45000});
  await wait(page,()=>window.Arena&&window.ArenaMultiplayer,null,45000);
  return page;
 }
 try{
  const host=await peer('Host',url);await host.evaluate(()=>ArenaMultiplayer.open({mode:'singles',target:7,games:1,difficulty:0,footwork:'auto'}));
  await locator(host,'[name=displayName]').fill('HostQA Arena');await locator(host,'[data-action=create]').click();
  await wait(host,()=>ArenaMultiplayer.network?.readyTransport||document.querySelector('.arena-online-status')?.dataset.state==='error');
  assert.ok(await host.evaluate(()=>ArenaMultiplayer.network?.readyTransport),await status(host));
  const invite=await locator(host,'.arena-online-invite-link').inputValue(),code=new URL(invite).searchParams.get('room');assert.match(code,/^\d{6}$/);assert.equal(new URL(invite).searchParams.has('lite'),false);
  await locator(host,'[data-invite-action=copy-link]').click();await wait(host,()=>document.querySelector('.arena-online-share-feedback').textContent.length>0);
  const copied=await host.evaluate(async()=>{try{return await navigator.clipboard.readText();}catch{return null;}});if(copied!==null)assert.equal(copied,invite);
  const guest=await peer('Guest',invite);await guest.locator('.arena-online').waitFor({state:'visible'});assert.equal(await locator(guest,'[name=code]').inputValue(),code);
  assert.equal(await guest.evaluate(()=>ArenaMultiplayer.network),null,'invite never signs in or joins until requested');
  await locator(guest,'[name=displayName]').fill('GuestQA Arena');await locator(guest,'[data-action=join]').click();
  await wait(guest,()=>ArenaMultiplayer.network?.readyTransport||document.querySelector('.arena-online-status')?.dataset.state==='error');
  assert.ok(await guest.evaluate(()=>ArenaMultiplayer.network?.readyTransport),await status(guest));
  const ids=await Promise.all([host,guest].map(p=>p.evaluate(()=>ArenaMultiplayer.network.user.id)));assert.notEqual(ids[0],ids[1],'distinct guest sessions');
  await wait(host,()=>ArenaMultiplayer.network.room.members.length===2);
  assert.match(await locator(host,'.arena-online-occupancy').textContent(),/2 \/ 2 connected/);
  console.log('LIVE private room created and joined via invite; both independent authenticated transport channels subscribed');
  // Passive observations only: wrap actual outgoing queue and actual
  // authoritative snapshot application; do not inject or modify frames.
  await host.evaluate(()=>{window.qaOnline={sent:[]};const q=ArenaMultiplayer.network.snapshotQueue,send=q.send;q.send=async s=>{const o={seq:s.seq,tick:s.tick,phase:s.phase,points:s.points,at:Date.now()};qaOnline.sent.push(o);if(qaOnline.sent.length>250)qaOnline.sent.shift();o.ok=await send(s);return o.ok;};});
  await guest.evaluate(()=>{window.qaOnline={received:[]};const apply=Arena.applySnapshot;Arena.applySnapshot=s=>{const o={seq:s.seq,tick:s.tick,phase:s.phase,points:s.points,id:s.matchId,at:Date.now()};qaOnline.received.push(o);if(qaOnline.received.length>250)qaOnline.received.shift();o.ok=apply(s);return o.ok;};});
  await locator(host,'[data-action=ready]').click();await locator(guest,'[data-action=ready]').click();
  await wait(host,()=>!document.querySelector('.arena-online [data-action=start]').disabled);
  await locator(host,'[data-action=start]').click();
  await pumpUntil(async()=>{const v=await Promise.all([host,guest].map(p=>p.evaluate(()=>ArenaMultiplayer.network?.active&&Arena.getStats().phase==='ready')));return v.every(Boolean);});
  const matchId=await host.evaluate(()=>Arena.getStats().matchId);
  await pumpUntil(()=>guest.evaluate(id=>Arena.getStats().matchId===id&&qaOnline.received.some(x=>x.ok),matchId),20000);
  assert.deepEqual(await host.evaluate(()=>Arena.getSnapshot().actors.slice(0,2).map(p=>p.displayName)),['YOU','GuestQA']);
  assert.deepEqual(await guest.evaluate(()=>Arena.getSnapshot().actors.slice(0,2).map(p=>p.displayName)),['YOU','HostQA']);
  console.log('LIVE authoritative initial snapshot synced to guest match ID and first names');
  await pumpUntil(()=>guest.evaluate(()=>Arena.getSnapshot().actors[0].visible),10000);
  const initial=await host.evaluate(()=>Arena.getSnapshot().actors[1].x);
  await guest.keyboard.down('ArrowLeft');await pumpSteps(8);await guest.keyboard.up('ArrowLeft');
  await pumpUntil(()=>host.evaluate(x=>Math.abs(Arena.getSnapshot().actors[1].x-x)>.1,initial),10000);
  const moved=await host.evaluate(()=>Arena.getSnapshot().actors[1].x);console.log('LIVE guest movement applied on host',Math.abs(moved-initial).toFixed(2)+'m');
  await pumpSteps(6);
  await host.keyboard.press('Space');
  await pumpUntil(()=>guest.evaluate(()=>qaOnline.received.some(s=>s.phase==='flight'&&s.ok)),20000);
  assert.ok(await host.evaluate(()=>qaOnline.sent.some(s=>s.phase==='flight')),'host sent authoritative flight snapshot');
  console.log('LIVE guest received host flight snapshot',await guest.evaluate(()=>Arena.getStats().phase));
  await guest.keyboard.press('4'); // real guest return input queued by host
  await pumpUntil(()=>host.evaluate(()=>Arena.getSnapshot().actors[1].hits>0||Arena.getStats().points.some(n=>n>0)),30000);
  const returned=await host.evaluate(()=>Arena.getSnapshot().actors[1].hits>0);assert.ok(returned,'guest return was a real authoritative hit');
  console.log('LIVE host serve mirrored, guest return accepted by host physics');
  await pumpUntil(async()=>{const scores=await Promise.all([host,guest].map(p=>p.evaluate(()=>Arena.getStats().points)));return scores.every(s=>s.some(n=>n>0));},35000);
  const [home,away]=await Promise.all([host,guest].map(p=>p.evaluate(()=>Arena.getStats().points)));assert.deepEqual(home,away.slice().reverse());console.log('LIVE scores mirrored',JSON.stringify([home,away]));
  await host.locator('#pause').click();await host.locator('#pauseOverlay').waitFor({state:'visible'});assert.equal(await host.evaluate(()=>Arena.isPaused()),false);assert.equal(await host.locator('.arena-online').isVisible(),false);
  await host.locator('#roomOptions').click();await host.locator('.arena-online').waitFor({state:'visible'});assert.equal(await locator(host,'.arena-online-invite-link').inputValue(),invite);
  // Close the room panel and restart through the normal options, not another room.
  await host.keyboard.press('Escape');await host.locator('.arena-online').waitFor({state:'hidden'});assert.ok(await host.locator('#pauseOverlay').isVisible());
  await host.locator('#restart').click();
  await pumpUntil(async()=>{const a=await host.evaluate(()=>Arena.getSnapshot()),b=await guest.evaluate(()=>Arena.getSnapshot());return a.matchId!==matchId&&a.matchId===b.matchId&&a.phase==='ready'&&b.phase==='ready'&&a.points.every(n=>n===0)&&b.points.every(n=>n===0);},20000);
  assert.deepEqual(await Promise.all([host,guest].map(p=>p.evaluate(()=>({id:ArenaMultiplayer.network.user.id,code:ArenaMultiplayer.network.room.code,active:ArenaMultiplayer.network.active})))),ids.map(id=>({id,code,active:true})));
  await host.keyboard.press('Space');await pumpUntil(()=>guest.evaluate(()=>Arena.getStats().phase==='flight'),20000);
  console.log('LIVE SAME ROOM RESTART PASS: existing two identities, room, new match, zero score and new flight');
  assert.deepEqual(errors,[]);console.log('LIVE TWO ISOLATED BROWSER ONLINE PASS');
 }catch(e){
  for(const [i,p] of pages.entries())try{const d=await p.evaluate(()=>{const n=ArenaMultiplayer?.network,s=Arena?.getSnapshot();return {role:n?.role,active:n?.active,ready:n?.readyTransport,state:n?.state,failures:n?.sendFailures,lastSnapshotAge:n?.lastSnapshotAt?Date.now()-n.lastSnapshotAt:null,queue:n?.snapshotQueue?{inFlight:n.snapshotQueue.inFlight,pending:!!n.snapshotQueue.latest}:null,phase:s?.phase,tick:s?.tick,points:s?.points,probe:window.qaOnline?{sent:qaOnline.sent?.slice(-20),received:qaOnline.received?.slice(-20)}:null};});console.log('LIVE DIAGNOSTIC '+i,JSON.stringify(d));}catch{}
  throw e;
 }finally{
  for(const p of pages.reverse())try{await p.evaluate(async()=>{await ArenaMultiplayer?.leave?.();});}catch(e){console.log('Temporary room leave cleanup',e.message);}
  for(const c of contexts)await c.close().catch(()=>{});await browser.close();if(srv)srv.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
