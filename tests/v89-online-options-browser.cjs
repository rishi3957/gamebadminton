// Real isolated browser engines + actual ArenaNetwork/UI, deterministic
// local Supabase-shaped RPC + private-channel relay. No score/position injection.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.qaStep=async n=>{for(let i=0;i<n;i++)if(!paused&&network?.role!==\'guest\')advanceSimulation(1/60);if(network?.role===\'host\')await network.sendSnapshot(arenaSnapshot());};window.qaGuestTick=()=>{lastNetSent=-Infinity;guestTick(1/60);};';res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--single-process','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 try{
 const errors=[],pages={},calls=[],channels=new Map();let room;
 const url='http://127.0.0.1:'+srv.address().port+'/?lite=1';
 const clone=r=>JSON.parse(JSON.stringify(r));
 for(const id of ['host','guest']){
  const ctx=await browser.newContext({viewport:{width:960,height:640}}),p=pages[id]=await ctx.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
  await p.exposeFunction('qaRpc',(name,args)=>{
   calls.push([id,name]);const member=()=>room.members.find(m=>m.id===id);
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
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.Arena&&window.ArenaMultiplayer&&window.ArenaNetwork&&window.qaStep);
  await p.evaluate(id=>{
   window.qaReceivers={};const create=window.ArenaNetwork.createArenaNetwork;
   const client={
    auth:{getSession:async()=>({data:{session:{access_token:'mock:'+id,user:{id}}}})},realtime:{setAuth:async()=>{}},
    rpc:(name,args)=>qaRpc(name,args),
    channel(topic){let handler,event;const ch={topic,on(_kind,o,fn){event=o.event;handler=fn;return ch;},subscribe(cb){window.qaReceivers[topic]=msg=>{if(msg.event===event)handler({payload:msg.payload});};qaSubscribe(topic).then(()=>cb('SUBSCRIBED'));return ch;},send:msg=>qaSend(topic,msg)};return ch;},
    removeChannel:ch=>qaRemove(ch.topic)
   };
   window.ArenaNetwork.createArenaNetwork=o=>create({...o,client,resultReceipts:false,pollMs:20});
  },id);console.log('QA browser ready',id);
 }
 const h=pages.host,g=pages.guest,snap=p=>p.evaluate(()=>Arena.getSnapshot()),step=n=>h.evaluate(n=>qaStep(n),n);
 await h.evaluate(()=>ArenaMultiplayer.open({mode:'singles'}));await h.locator('.arena-online [data-action=create]').click();
 await h.locator('.arena-online-code strong').waitFor({state:'visible'});console.log('QA host created');
 await g.evaluate(()=>ArenaMultiplayer.open());await g.locator('.arena-online [name=code]').fill('246810');await g.locator('.arena-online [data-action=join]').click();await g.locator('.arena-online-code strong').waitFor({state:'visible'});console.log('QA guest joined');
 for(const p of [h,g])await p.locator('.arena-online [data-action=ready]').click();
 await h.locator('.arena-online [data-action=start]').click();await h.waitForFunction(()=>ArenaMultiplayer.network?.active);await g.waitForFunction(()=>ArenaMultiplayer.network?.active);
 console.log('QA active');await step(1);const first=await snap(h);await g.waitForFunction(id=>Arena.getSnapshot().matchId===id,first.matchId);
 assert.equal((await snap(g)).matchId,first.matchId);const initialChannels=[...channels.keys()].sort();
 await h.keyboard.down('ArrowRight');await step(8);await h.locator('#pause').click();await h.keyboard.up('ArrowRight');
 assert.equal(await h.evaluate(()=>Arena.isOnlineOptionsOpen()&&!Arena.isPaused()),true);assert.equal(await h.locator('.arena-online').evaluate(e=>e.open),false);assert.match(await h.locator('#pauseTag').textContent(),/MATCH CONTINUES/);
 console.log('QA pause open');const stopped=await snap(h);await h.keyboard.down('ArrowRight');await h.keyboard.press('Space');await step(310);await h.keyboard.up('ArrowRight');
 let q=await snap(h);assert.equal(q.phase,'ready');assert.equal(q.actors[0].x,stopped.actors[0].x);assert.equal(q.serviceCountdown,10);assert.ok(q.tick>stopped.tick);
 await h.locator('#roomOptions').click();await h.locator('.arena-online').waitFor({state:'visible'});assert.equal(await h.locator('.arena-online-code strong').textContent(),'246810');await h.locator('.arena-online-close').click();assert.equal(await h.evaluate(()=>Arena.isOnlineOptionsOpen()),true);
 await g.locator('#pause').click();assert.equal(await g.locator('#restart').isDisabled(),true);assert.equal(await g.evaluate(()=>!Arena.isPaused()&&Arena.isOnlineOptionsOpen()),true);
 await g.keyboard.press('Space');await step(581);q=await snap(h);assert.deepEqual(q.points,[0,1]);assert.equal(q.phase,'point');assert.deepEqual((await snap(g)).points,[1,0]);
 console.log('QA timed out');const oldId=q.matchId;await h.locator('#restart').click();await h.waitForFunction(id=>Arena.getSnapshot().matchId!==id,oldId);const reset=await snap(h);await g.waitForFunction(id=>Arena.getSnapshot().matchId===id,reset.matchId);
 const mirror=await snap(g);assert.equal(reset.phase,'ready');assert.equal(mirror.phase,'ready');assert.deepEqual(reset.points,[0,0]);assert.deepEqual(mirror.points,[0,0]);assert.equal(reset.serviceCountdown,null);assert.equal(mirror.serviceCountdown,null);assert.equal(await g.evaluate(()=>Arena.isOnlineOptionsOpen()),false);assert.equal(await h.evaluate(()=>Arena.isOnlineOptionsOpen()),false);
 for(const p of [h,g])assert.equal(await p.evaluate(()=>ArenaMultiplayer.network.active&&ArenaMultiplayer.network.readyTransport&&ArenaMultiplayer.network.room.code==='246810'),true);
 assert.deepEqual([...channels.keys()].sort(),initialChannels);assert.equal(calls.filter(x=>x[1]==='arena_start_room').length,1);assert.equal(calls.filter(x=>x[1]==='arena_leave_room').length,0);
 assert.equal(await h.evaluate(id=>Arena.receiveInput(1,{seq:999999999,matchId:id,action:'shot',shot:'clear',power:.6}),oldId),false);
 await h.keyboard.press('Space');await step(1);assert.equal((await snap(g)).phase,'flight');assert.deepEqual(errors,[]);
 console.log('ACTUAL ONLINE OPTIONS + SAME ROOM RESET PASS',JSON.stringify({room:room.code,oldId,newId:reset.matchId,channels:initialChannels.length}));
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
