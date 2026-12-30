// Real isolated browser engines + actual ArenaNetwork/UI, deterministic
// local Supabase-shaped RPC + private-channel relay. No score/position injection.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),baseline=process.env.V94_BASELINE==='1';
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);
 if(baseline&&['/multiplayer.js','/multiplayer-ui.js','/career.js'].includes(route))data=require('node:child_process').execFileSync('git',['show','d6cc2af:'+route.slice(1)],{cwd:root});
 if(route==='/'&&req.url.includes('latecareer=1'))data=data.toString().replace(/<script src="career.js\?v=\d+" defer><\/script>/,'');
 if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.qaStep=async n=>{for(let i=0;i<n;i++)if(!paused&&network?.role!==\'guest\')advanceSimulation(1/60);if(network?.role===\'host\')await network.sendSnapshot(arenaSnapshot());};window.qaGuestTick=()=>{lastNetSent=-Infinity;guestTick(1/60);};';res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--single-process','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 try{
 const errors=[],pages={},calls=[],channels=new Map(),faults={host:[],guest:[]};let room;
 const url='http://127.0.0.1:'+srv.address().port+'/?lite=1';
 const clone=r=>JSON.parse(JSON.stringify(r));
 for(const id of ['host','guest']){
  const ctx=await browser.newContext({viewport:{width:960,height:640}}),p=pages[id]=await ctx.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
  await p.exposeFunction('qaRpc',(name,args)=>{
   calls.push([id,name]);
   if(['arena_room_json','arena_heartbeat'].includes(name)&&faults[id].length){const fault=faults[id].shift();if(fault==='null')return {data:null};if(fault==='missing')return {data:{...clone(room),members:[]}};}
   const member=()=>room.members.find(m=>m.id===id);
   if(name==='arena_create_room')room={code:'246810',mode:'singles',status:'lobby',options:{target:7,games:1,footwork:'manual'},members:[{id,slot:0,name:'Host',ready:false}]};
   else if(name==='arena_join_room')room.members.push({id,slot:1,name:'Guest',ready:false});
   else if(name==='arena_set_ready')member().ready=args.p_ready;
   else if(name==='arena_start_room')room.status='playing';
   else if(name==='arena_leave_room')room.status='closed';
   return {data:clone(room)};
  });
  await p.exposeFunction('qaSubscribe',(topic)=>{channels.set(id+':'+topic,{id,topic});});
  await p.exposeFunction('qaRemove',(topic)=>channels.delete(id+':'+topic));
  await p.exposeFunction('qaSend',async(topic,msg)=>{for(const c of channels.values())if(c.id!==id&&c.topic===topic)await pages[c.id].evaluate(({topic,msg})=>window.qaReceivers[topic]?.(msg),{topic,msg});return 'ok';});
  await p.goto(url+(id==='guest'&&!baseline?'&latecareer=1':''),{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.Arena&&window.ArenaMultiplayer&&window.ArenaNetwork&&window.qaStep);
  await p.evaluate(id=>{
   window.qaReceivers={};window.qaChannelStatus={};const create=window.ArenaNetwork.createArenaNetwork;
   const client={
    auth:{getSession:async()=>({data:{session:{access_token:'mock:'+id,user:{id}}}})},realtime:{setAuth:async()=>{}},
    rpc:(name,args)=>qaRpc(name,args),
    channel(topic){let handler,event;const ch={topic,on(_kind,o,fn){event=o.event;handler=fn;return ch;},subscribe(cb){window.qaChannelStatus[topic]=cb;window.qaReceivers[topic]=msg=>{if(msg.event===event)handler({payload:msg.payload});};qaSubscribe(topic).then(()=>cb('SUBSCRIBED'));return ch;},send:msg=>qaSend(topic,msg)};return ch;},
    removeChannel:ch=>qaRemove(ch.topic)
   };
   window.ArenaNetwork.createArenaNetwork=o=>create({...o,client,resultReceipts:false,pollMs:70});
  },id);console.log('QA browser ready',id);
 }
 const h=pages.host,g=pages.guest,snap=p=>p.evaluate(()=>Arena.getSnapshot()),step=n=>h.evaluate(n=>qaStep(n),n);
 await h.evaluate(()=>ArenaMultiplayer.open({mode:'singles'}));await h.locator('.arena-online [data-action=create]').click();
 await h.locator('.arena-online-code strong').waitFor({state:'visible'});console.log('QA host created');
 await g.evaluate(()=>ArenaMultiplayer.open());await g.locator('.arena-online [name=code]').fill('246810');await g.locator('.arena-online [data-action=join]').click();await g.locator('.arena-online-code strong').waitFor({state:'visible'});console.log('QA guest joined');
 for(const p of [h,g])await p.locator('.arena-online [data-action=ready]').click();
 await h.locator('.arena-online [data-action=start]').click();await h.waitForFunction(()=>ArenaMultiplayer.network?.active);await g.waitForFunction(()=>ArenaMultiplayer.network?.active);
 console.log('QA active');await step(1);const first=await snap(h);await g.waitForFunction(id=>Arena.getSnapshot().matchId===id,first.matchId);
 const assertNoMenus=async p=>{
  const state=await p.evaluate(()=>({home:!!document.querySelector('#arena-career')&&!document.querySelector('#arena-career').hidden,pause:!document.querySelector('#pauseOverlay').classList.contains('hidden'),room:document.querySelector('.arena-online').open,phase:Arena.getStats().phase,menus:window.qaMenuEvents??0}));
  assert.equal(state.home,false,JSON.stringify(state));assert.equal(state.pause,false,JSON.stringify(state));assert.equal(state.room,false,JSON.stringify(state));assert.equal(state.menus,0,JSON.stringify(state));return state;
 };
 assert.equal((await snap(g)).matchId,first.matchId);
 if(!baseline){
  // Career may load after Arena and a deep-link match has already started.
  assert.equal(await g.evaluate(()=>!!window.ArenaCareer),false);
  await g.evaluate(()=>{const script=document.createElement('script');script.src='career.js?v=90';document.body.append(script);});
  await g.waitForFunction(()=>window.ArenaCareer);
  assert.equal(await g.evaluate(()=>document.body.classList.contains('arena-booting')),false);
  await assertNoMenus(g);
 }
 for(const p of [h,g])await p.evaluate(()=>{window.qaMenuEvents=0;Arena.on('menu',()=>qaMenuEvents++);window.qaStatus=[];const net=ArenaMultiplayer.network,old=net.onStatus;net.onStatus=(state,msg)=>{qaStatus.push(state);old(state,msg);};});
 await h.keyboard.press('Space');await step(1);assert.equal((await snap(g)).phase,'flight');const flight=await snap(h);
 await assertNoMenus(h);await assertNoMenus(g);
 // Reproduce the old route with one successful but null poll. It was
 // incorrectly treated as permanent closure, throwing the player home.
 faults.host.push('null');
 if(baseline){
  await h.waitForFunction(()=>Arena.getStats().phase==='menu'&&document.querySelector('.arena-online').open);
  console.log('BASELINE REPRO: a single null room poll forced Home + Room dialog during a live rally');return;
 }
 faults.guest.push('null','missing');
 for(const p of [h,g]){await p.waitForFunction(()=>qaStatus.includes('checking'));await p.waitForFunction(()=>qaStatus.lastIndexOf('playing')>qaStatus.lastIndexOf('checking'));await assertNoMenus(p);}
 assert.equal((await snap(h)).matchId,flight.matchId);assert.equal((await snap(h)).phase,'flight');assert.deepEqual((await snap(h)).points,flight.points);assert.equal(await h.evaluate(()=>ArenaMultiplayer.network.active),true);assert.equal(await g.evaluate(()=>ArenaMultiplayer.network.active),true);
 console.log('RECOVERED TRANSIENT NULL AND MISSING MEMBER WITHOUT NAVIGATION');
 // Realtime interruption: actual subscription callback, same room and
 // match, non-modal notice; automatic repair performs fresh subscriptions.
 await g.evaluate(()=>{const net=ArenaMultiplayer.network;net.repairDelay=150;qaChannelStatus['arena:246810:state']('CHANNEL_ERROR');});
 await g.locator('#onlineConnectionNotice').waitFor({state:'visible'});await assertNoMenus(g);
 await g.waitForFunction(()=>ArenaMultiplayer.network.readyTransport&&ArenaMultiplayer.network.state==='playing');
 await g.locator('#onlineConnectionNotice').waitFor({state:'hidden'});await assertNoMenus(g);
 await step(15);assert.equal((await snap(g)).matchId,flight.matchId);assert.equal((await snap(g)).phase,'flight');
 console.log('RECOVERED REALTIME CHANNEL ERROR, SAME MATCH AND NO MODAL');
 // Deliberate pause/room options remain available; restart preserves room.
 await h.locator('#pause').click();assert.equal(await h.evaluate(()=>Arena.isOnlineOptionsOpen()),true);await h.locator('#roomOptions').click();await h.locator('.arena-online').waitFor({state:'visible'});await h.locator('.arena-online-close').click();assert.equal(await h.evaluate(()=>Arena.isOnlineOptionsOpen()),true);
 await h.locator('#restart').click();await h.waitForFunction(id=>Arena.getSnapshot().matchId!==id,flight.matchId);const reset=await snap(h);await g.waitForFunction(id=>Arena.getSnapshot().matchId===id,reset.matchId);assert.deepEqual(reset.points,[0,0]);assert.deepEqual((await snap(g)).points,[0,0]);await assertNoMenus(h);await assertNoMenus(g);
 // Replay a real point via service timeout, then close the authoritative
 // room; existing competitive score stays visible, no bot/clock progress.
 await step(900);assert.deepEqual((await snap(h)).points,[0,1]);await step(76);const beforeClose=await snap(h);assert.equal(beforeClose.phase,'ready');assert.deepEqual(beforeClose.points,[0,1]);
 room.status='closed';for(const p of [h,g]){await p.waitForFunction(()=>ArenaMultiplayer.network.state==='closed');await p.locator('#onlineConnectionNotice').waitFor({state:'visible'});await assertNoMenus(p);}
 assert.equal(await h.evaluate(()=>ArenaMultiplayer.network.active),false);assert.equal(await h.evaluate(()=>ArenaMultiplayer.network.room),null);const frozen=await snap(h);assert.deepEqual(frozen.points,beforeClose.points);assert.equal(frozen.phase,beforeClose.phase);
 await h.keyboard.press('Space');await h.keyboard.down('ArrowLeft');await step(1800);await h.keyboard.up('ArrowLeft');const after=await snap(h);
 assert.equal(after.tick,frozen.tick);assert.equal(after.phase,frozen.phase);assert.deepEqual(after.points,frozen.points);assert.deepEqual(after.actors.map(a=>[a.x,a.z]),frozen.actors.map(a=>[a.x,a.z]));assert.deepEqual((await snap(g)).points,[1,0]);assert.equal(calls.filter(x=>x[1]==='arena_leave_room').length,0);
 // Only explicit navigation takes the player home.
 await h.locator('#onlineConnectionNotice [data-connection-action=exit]').click();await h.waitForFunction(()=>Arena.getStats().phase==='menu');await h.locator('#arena-career').waitFor({state:'visible'});
 assert.deepEqual(errors,[]);console.log('CONFIRMED CLOSED ROOM FREEZES COURT AND SCORE UNTIL EXPLICIT EXIT');
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
