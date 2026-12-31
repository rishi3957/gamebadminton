// Actual Lite game UI, keyboard and host/guest API, with only the RAF scheduler
// replaced by a fixed-step QA pump. No score/positions/flight injected.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.qaStep=(n)=>{for(let i=0;i<n;i++)if(!paused&&network?.role!==\'guest\')advanceSimulation(1/60);};';res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--single-process','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const url='http://127.0.0.1:'+srv.address().port+'/?lite=1';
 await p.goto(url);await p.waitForFunction(()=>window.Arena&&window.qaStep);
 const snapshot=()=>p.evaluate(()=>Arena.getSnapshot()),step=n=>p.evaluate(n=>qaStep(n),n),clock=p.locator('#serviceClock');
 const start=mode=>p.evaluate(mode=>Arena.startMatch({mode,target:21,footwork:'manual',camera:'behind',seed:419}),mode);
 for(const mode of ['singles','doubles']){
  await start(mode);let s=await snapshot();assert.equal(s.phase,'ready');assert(s.actors[0].x>0&&s.actors[1].x<0);
  await p.keyboard.down('ArrowLeft');await step(90);await p.keyboard.up('ArrowLeft');s=await snapshot();assert(s.actors[0].x>=.499);
  await p.keyboard.down('ArrowUp');await step(90);await p.keyboard.up('ArrowUp');s=await snapshot();assert(s.actors[0].z>=2.479);
  await step(239);assert.equal((await snapshot()).serviceCountdown,null);await clock.waitFor({state:'hidden'});await step(1);assert.equal((await snapshot()).serviceCountdown,5);await clock.waitFor({state:'visible'});assert.match(await clock.textContent(),/5s/);
  const rect=await clock.boundingBox();assert(rect.y>=0&&rect.y+rect.height<220&&rect.width>70);assert.equal(await clock.evaluate(el=>getComputedStyle(el.parentElement).overflow),'visible','scoreboard must not clip clock');
  await p.keyboard.press('Escape');const before=await snapshot();await step(900);assert.equal((await snapshot()).tick,before.tick);assert.equal((await snapshot()).serviceCountdown,5);await clock.waitFor({state:'hidden'});await p.keyboard.press('Escape');
  await step(300);s=await snapshot();assert.deepEqual(s.points,[0,1]);assert.equal(s.phase,'point');assert.match(s.message,/SERVICE TIMEOUT/);await clock.waitFor({state:'hidden'});
  await step(76);s=await snapshot();assert.equal(s.phase,'ready');assert.equal(s.serviceCountdown,null);assert.equal(s.server,1);assert(s.actors[s.serverSlot].x>0);
  const receive=mode==='doubles'?2:0;assert(s.actors[receive].x<0);
  await step(65);assert.equal((await snapshot()).phase,'flight');assert.equal((await snapshot()).serviceCountdown,null);
  console.log('ACTUAL BROWSER DIAGONAL / COUNTDOWN / AI SERVE',mode,s.points,s.serverSlot);
 }
 await start('singles');await step(480);assert.equal((await snapshot()).serviceCountdown,4);await p.keyboard.press('Space');assert.equal((await snapshot()).phase,'flight');await clock.waitFor({state:'hidden'});
 // Host remote movement and mirrored guest read-only countdown.
 await p.evaluate(()=>{Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1,2,3]});Arena.startMatch({mode:'doubles',target:21,footwork:'manual',multiplayer:true,seed:419});});
 await p.evaluate(()=>{for(let i=0;i<70;i++){Arena.receiveInput(1,{seq:i+1,moveX:-1,moveZ:-1});Arena.receiveInput(3,{seq:i+1,moveX:1,moveZ:-1});qaStep(6);}});
 let s=await snapshot();assert(s.actors[1].x<=-.499&&s.actors[1].z<=-2.479);assert.equal(s.serviceCountdown,5);assert.equal(s.readyReceiverSlot,1);assert(s.actors[3].x<-.1&&s.actors[3].z>-1.98&&s.actors[3].z<=-.85,'remote doubles partner can cross centre line and front service line on own half');
 const guestCtx=await browser.newContext(),g=await guestCtx.newPage();g.on('pageerror',e=>errors.push(e.message));await g.goto(url);await g.waitForFunction(()=>window.Arena&&window.qaStep);
 await g.evaluate(s=>{Arena.connectNetwork({role:'guest',localSlot:1,remoteSlots:[]});Arena.applySnapshot(s);},s);
 let q=await g.evaluate(()=>Arena.getSnapshot());assert.equal(q.serviceCountdown,5);assert.equal(q.readyReceiverSlot,0);assert.equal(q.actors[2].x,-s.actors[3].x);assert.equal(q.actors[0].x,-s.actors[1].x);assert.equal(q.actors[0].z,-s.actors[1].z);assert.match(await g.locator('#serviceClock').textContent(),/RIVAL SERVE · 5s/);
 await g.evaluate(()=>qaStep(900));assert.equal((await g.evaluate(()=>Arena.getSnapshot())).serviceCountdown,5);
 await step(300);s=await snapshot();assert.deepEqual(s.points,[0,1]);await g.evaluate(s=>Arena.applySnapshot(s),s);q=await g.evaluate(()=>Arena.getSnapshot());assert.deepEqual(q.points,[1,0]);assert.equal(q.serviceCountdown,null);assert.deepEqual(errors,[]);
 console.log('ACTUAL HOST REMOTE CLAMP + GUEST MIRROR CLOCK PASS');
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
