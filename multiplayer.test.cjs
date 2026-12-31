const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ArenaNetwork,LatestQueue,sanitizeArenaInput}=require('./multiplayer.js');
function makeServer(){
 let room=null, chans=[];
 const clone=x=>JSON.parse(JSON.stringify(x));
 function client(id){
  return {
   auth:{getSession:async()=>({data:{session:{access_token:'mock:'+id,user:{id}}}})},realtime:{setAuth:async()=>{}},
   rpc:async(name,args)=>{
    const m=()=>room.members.find(m=>m.id===id);
    switch(name){
     case 'arena_create_room': room={code:'123456',mode:args.p_mode,options:args.p_options,status:'lobby',members:[{id,slot:0,name:args.p_display_name,ready:false}]};break;
     case 'arena_join_room': if(room.status!=='lobby')return {error:{message:'Match already started'}}; {const slot=[1,2,3].find(s=>!room.members.some(m=>m.slot===s));if(!slot||slot>=(room.mode==='singles'?2:4))return {error:{message:'Room full'}};room.members.push({id,slot,name:args.p_display_name,ready:false});}break;
     case 'arena_set_ready':m().ready=args.p_ready;break;
     case 'arena_start_room':if(m().slot!==0||room.members.length!==(room.mode==='singles'?2:4)||!room.members.every(m=>m.ready))return {error:{message:'Not ready'}};room.status='playing';break;
     case 'arena_leave_room':room.status='closed';break;
     case 'arena_room_json':case 'arena_heartbeat':break;
    }return {data:clone(room)};
   },
   channel(topic,config){
    assert.equal(config.config.private,true);
    let fn,event;
    const ch={topic,id,
      on(_kind,opts,handler){fn=handler;event=opts.event;return ch;},
      subscribe(cb){ch.cb=cb;queueMicrotask(()=>cb('SUBSCRIBED'));return ch;},
      async send(msg){for(const target of chans)if(target!==ch&&target.topic===topic)target.recv(msg);return 'ok';},
      recv(msg){if(event===msg.event)fn({payload:clone(msg.payload)});}
    }; chans.push(ch);return ch;
   },
   async removeChannel(c){chans=chans.filter(ch=>ch!==c);}
  };
 }return {client,channels:()=>chans};
}
function game(){let g={connects:[],starts:[],inputs:[],snapshots:[],disconnects:0,connection:[]};return Object.assign(g,{connectNetwork(c){g.connects.push(c);},startMatch(o){g.starts.push(o);},receiveInput(slot,payload){g.inputs.push([slot,payload]);},applySnapshot(snapshot){g.snapshots.push(snapshot);},disconnectNetwork(){g.disconnects++;},setNetworkConnected(c){g.connection.push(c);}});}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(fn){for(let i=0;i<50;i++){if(fn())return;await delay(10);}throw Error('Timed out');}
for(const mode of ['singles','doubles']) test(mode+' two-way live transport and authoritative slot routing',async()=>{
 const server=makeServer(), players=Array.from({length:mode==='singles'?2:4},(_,i)=>{
  const arena=game();return {arena,net:new ArenaNetwork({client:server.client('p'+i),arena,pollMs:10})};
 });
 try{
  const host=players[0];await host.net.enter('create',{name:'Host',mode,options:{target:15}});
  for(const guest of players.slice(1))await guest.net.enter('join',{code:host.net.room.code,name:'Guest'});
  await assert.rejects(()=>host.net.start(),/Not ready/);
  for(const player of players)await player.net.ready();
  await host.net.start();
  await waitFor(()=>players.every(p=>p.arena.starts.length===1));
  assert.equal(host.arena.starts[0].target,15);
  assert.deepEqual(host.arena.connects[0].remoteSlots,players.slice(1).map((_,i)=>i+1));
  for(let i=1;i<players.length;i++)await players[i].arena.connects[0].sendInput({slot:99,seq:i,moveX:.5,moveZ:0});
  assert.deepEqual(host.arena.inputs.map(([slot,p])=>[slot,p.moveX,p.moveZ,Object.hasOwn(p,'slot')]),players.slice(1).map((_,i)=>[i+1,.5,0,false]));
  const first=host.arena.inputs[0][1];
  assert.equal(host.net.acceptInput(1,{...first,moveX:1}),false,'duplicate sequence rejected');
  assert.equal(host.net.acceptInput(1,{seq:first.seq+1,moveX:1,moveZ:0,sentAt:Date.now()-5000}),false,'stale timed input rejected');
  assert.equal(host.net.acceptInput(0,{seq:first.seq+2,moveX:1,moveZ:0}),false);
  assert.equal(host.net.acceptInput(42,{seq:first.seq+2,moveX:1,moveZ:0}),false,'unoccupied slot rejected');
  await host.arena.connects[0].sendSnapshot({seq:1,score:[0,0]});
  for(const p of players.slice(1))assert.deepEqual(p.arena.snapshots,[{seq:1,score:[0,0]}]);
  await players[1].net.leave();
  await waitFor(()=>!host.net.room);
  assert.equal(host.arena.disconnects,1);
 }finally{for(const player of players)if(player.net.room)await player.net.leave(false);}
});
test('unconfigured deployment cannot fake a live match',async()=>{
 const {createArenaNetwork}=require('./multiplayer.js');
 await assert.rejects(()=>createArenaNetwork(),/not been configured/);
});

test('snapshot backlog coalesces to newest; clearing resolves every pending job',async()=>{
 let release;const sent=[];const q=new LatestQueue(async p=>{sent.push(p);if(p===1)await new Promise(r=>release=r);return true;});
 const first=q.enqueue(1), jobs=[];for(let n=2;n<=100;n++)jobs.push(q.enqueue(n));
 assert.deepEqual(sent,[1]);assert.equal(q.latest.payload,100);assert.equal(q.actions.length,0);
 release();assert.equal(await first,true);const result=await Promise.all(jobs);assert.equal(result.filter(Boolean).length,1);assert.deepEqual(sent,[1,100]);
});
test('action queue bounded, expired action dropped, no queue leak',async()=>{
 let release, now=0;const sent=[];const q=new LatestQueue(async p=>{sent.push(p);if(p===1)await new Promise(r=>release=r);return true;},{maxActions:4,maxAge:100,now:()=>now});
 const first=q.enqueue(1), jobs=[];for(let n=2;n<=15;n++)jobs.push(q.enqueue(n,true));jobs.push(q.enqueue(100));
 assert.equal(q.actions.length,4);assert.equal(q.latest.payload,100);
 now=500;release();assert.equal(await first,true);assert.equal((await Promise.all(jobs)).filter(Boolean).length,0);
 assert.deepEqual(sent,[1]);assert.equal(q.latest,null);assert.equal(q.actions.length,0);q.clear();
});
test('sanitizes malformed, forged slot and out-of-range controls',()=>{
 assert.equal(sanitizeArenaInput({action:'steal',moveX:Infinity,moveZ:0}),null);
 assert.equal(sanitizeArenaInput({action:'shot',shot:'clear',power:1,seq:-1},true),null);
 assert.deepEqual(sanitizeArenaInput({action:'shot',shot:'smash',power:100,technique:'<script>',moveX:3,moveZ:-4,slot:2}),{action:'shot',shot:'smash',power:1,moveX:1,moveZ:-1});
 assert.deepEqual(sanitizeArenaInput({action:'split'}),{action:'split'});
 assert.deepEqual(sanitizeArenaInput({moveX:0,moveZ:0,assist:true,autoReach:false}),{moveX:0,moveZ:0,assist:true,autoReach:false});
 assert.deepEqual(sanitizeArenaInput({action:'sprint'}),{action:'sprint'});
 assert.deepEqual(sanitizeArenaInput({action:'shot',shot:'clear',power:.72,swipe:{type:'forehand',velocity:20,aim:-2,serve:true,elevation:3}}),{action:'shot',shot:'clear',power:.72,swipe:{type:'forehand',velocity:8,aim:-1,backhand:false,downward:false,serve:true,elevation:1}});
 assert.equal(sanitizeArenaInput({action:'shot',shot:'drop',power:.4,swipe:{type:'drop',velocity:1,aim:0,serve:true,elevation:NaN}}).swipe.serve,undefined);

});
test('automatic reconnect rebuilds subscriptions without restarting active engine',async()=>{
 const server=makeServer(), hgame=game(),ggame=game();
 const h=new ArenaNetwork({client:server.client('h'),arena:hgame,pollMs:10});const g=new ArenaNetwork({client:server.client('g'),arena:ggame,pollMs:10});
 try{
  await h.enter('create');await g.enter('join',{code:h.room.code});
  await h.ready();await g.ready();await h.start();await waitFor(()=>g.active);
  g.repairDelay=10;
  const prior=server.channels().filter(c=>c.id==='g');
  prior[0].cb('CHANNEL_ERROR');assert.equal(g.readyTransport,false);assert.equal(ggame.connection.at(-1),false);
  await waitFor(()=>g.readyTransport&&server.channels().filter(c=>c.id==='g').every(c=>!prior.includes(c)));
  assert.equal(ggame.starts.length,1);assert.equal(ggame.connection.at(-1),true);
  await hgame.connects[0].sendSnapshot({seq:3,score:[1,1]});assert.equal(ggame.snapshots.at(-1).seq,3);
  await ggame.connects[0].sendInput({action:'sprint'});assert.equal(hgame.inputs.at(-1)[1].action,'sprint');
 }finally{if(g.room)await g.leave(false);if(h.room)await h.leave(false);}
});

test('disconnect clears queued controls instead of replaying stale taps',async()=>{
 let release;const sent=[];const q=new LatestQueue(async p=>{sent.push(p);if(p===1)await new Promise(r=>release=r);return true;},{maxActions:4});
 const a=q.enqueue(1), b=q.enqueue(2,true),c=q.enqueue(3);
 q.clear();assert.equal(await b,false);assert.equal(await c,false);assert.equal(q.inFlight,true);release();
 await a;assert.deepEqual(sent,[1]);assert.equal(q.actions.length,0);assert.equal(q.latest,null);
});

test('casual receipt converts guest score to canonical side and never awards rating',async()=>{
 const calls=[],updates=[];
 const net=new ArenaNetwork({client:{},arena:{},resultReceipts:true,onResult:r=>updates.push(r)});
 net.room={code:'123456'};net.member={slot:1};net.active=true;
 net.rpc=async(name,p)=>{calls.push([name,p]);if(name==='arena_submit_match_receipt')return {status:'pending',count:1,expected:2,ranked:false};return {status:'agreed',count:2,expected:2,submitted:true,ranked:false,gameScores:[[21,19],[18,21],[22,20]]};};
 await net.submitResult({phase:'result',matchId:'fixture',gameScores:[[19,21],[21,18],[20,22]]});
 assert.deepEqual(calls[0],['arena_submit_match_receipt',{p_code:'123456',p_match_id:'fixture',p_game_scores:[[21,19],[18,21],[22,20]]}]);
 assert.equal(updates.at(-1).status,'pending');await net.checkResult();
 assert.equal(updates.at(-1).status,'agreed');assert.equal(updates.at(-1).ranked,false);
});
test('private room invitation links are code-only and validate pasted invite',()=>{
 const {parseArenaRoomCode,arenaRoomInviteLink}=require('./multiplayer.js');
 const base='https://rishi3957.github.io/gamebadminton/?lite=1&debug=yes#locker';
 assert.equal(arenaRoomInviteLink('001234',base),'https://rishi3957.github.io/gamebadminton/?room=001234');
 assert.equal(parseArenaRoomCode(' 001234 ',base),'001234');
 assert.equal(parseArenaRoomCode('https://game.onlybadminton.com/?room=001234',base),'001234');
 assert.equal(parseArenaRoomCode('',base),null);
 assert.equal(parseArenaRoomCode('12345',base),null);
 assert.equal(parseArenaRoomCode('?room=1234567',base),null);
 assert.equal(parseArenaRoomCode('javascript:alert(1)?room=123456',base),null);
 assert.equal(arenaRoomInviteLink('12x456',base),null);
});
test('player cannot claim ready or start while the native athlete is still loading',async()=>{
 const server=makeServer(),arena=game();let modelStatus='loading';arena.getGraphics=()=>({webgl:true,modelStatus});
 const player=new ArenaNetwork({client:server.client('host'),arena,pollMs:10});
 try{
  await player.enter('create');await assert.rejects(()=>player.ready(),/still loading/);
  await assert.rejects(()=>player.start(),/still loading/);assert.equal(player.active,false);
  modelStatus='ready';await player.ready();assert.equal(player.member.ready,true);
 }finally{if(player.room)await player.leave(false);}
});
test('failed native start never announces a live engine and disconnects partial setup',()=>{
 const arena=game(),net=new ArenaNetwork({client:{},arena});arena.startMatch=()=>false;
 net.room={mode:'singles',options:{},members:[{id:'h',slot:0}]};net.member=net.room.members[0];net.role='host';net.readyTransport=true;
 assert.throws(()=>net.activate(),/could not start/);assert.equal(net.active,false);assert.equal(arena.disconnects,1);assert.equal(net.state,'error');
});

test('same-room restart keeps channels, input high water and immutable first receipt',async()=>{
 const server=makeServer(), hgame=game(),ggame=game(),records=[];
 const h=new ArenaNetwork({client:server.client('h'),arena:hgame,pollMs:10,resultReceipts:true,onResult:r=>records.push(r)}),g=new ArenaNetwork({client:server.client('g'),arena:ggame,pollMs:10});
 let id='round-one',phase='ready',seq=1;
 hgame.getStats=()=>({phase,matchId:id});
 hgame.restartOnlineMatch=()=>{id='round-two';phase='ready';hgame.connects[0].sendSnapshot({seq:++seq,matchId:id,points:[0,0]});return true;};
 try{
  await h.enter('create');await g.enter('join',{code:h.room.code});await h.ready();await g.ready();await h.start();await waitFor(()=>g.active);
  const channels=server.channels().slice(),code=h.room.code;
  await hgame.connects[0].sendSnapshot({seq,matchId:id,points:[2,1]});assert.equal(g.activeMatchId,id);
  await ggame.connects[0].sendInput({matchId:id,action:'shot',shot:'clear',power:.6});
  const old=hgame.inputs.at(-1)[1];assert.equal(g.restart(),false,'guest cannot restart');
  // Simulate a previously completed, immutable receipt. The transport must
  // not rewrite DB claims for an in-room casual rematch.
  h.resultPayload={p_code:code,p_match_id:id,p_game_scores:[[21,15]]};h.resultState={status:'agreed'};phase='result';
  assert.equal(h.restart(),true);await waitFor(()=>ggame.snapshots.at(-1)?.matchId==='round-two');
  assert.equal(g.room.code,code);assert.equal(h.room.code,code);assert.deepEqual(server.channels(),channels);assert.equal(hgame.disconnects,0);assert.equal(ggame.disconnects,0);
  assert.equal(ggame.snapshots.at(-1).receiptEligible,false);assert.equal(g.receiptRoundClosed,true);
  assert.equal(h.acceptInput(1,{...old,seq:old.seq+1}),false,'old round input rejected even with new packet seq');
  await ggame.connects[0].sendInput({matchId:'round-two',action:'shot',shot:'clear',power:.6});
  assert.equal(hgame.inputs.at(-1)[1].matchId,'round-two');
  await h.submitResult({phase:'result',matchId:'round-two',gameScores:[[21,4]]});
  assert.equal(records.at(-1).status,'rematch_casual');assert.equal(h.resultPayload.p_match_id,'round-one');
 }finally{if(g.room)await g.leave(false);if(h.room)await h.leave(false);}
});

test('ambiguous room poll recovers without leaving, changing score authority, or disconnecting',async()=>{
 const server=makeServer(),hgame=game(),ggame=game(),states=[],client=server.client('h');
 hgame.getStats=()=>({phase:'flight',matchId:'live'});
 const rpc=client.rpc;let faults=[],leaveCalls=0;
 client.rpc=async(name,args)=>{if(name==='arena_leave_room')leaveCalls++;if(['arena_room_json','arena_heartbeat'].includes(name)&&faults.length)return {data:faults.shift()};return rpc(name,args);};
 const h=new ArenaNetwork({client,arena:hgame,pollMs:15,onStatus:state=>states.push(state)}),g=new ArenaNetwork({client:server.client('g'),arena:ggame,pollMs:15});
 try{
  await h.enter('create');await g.enter('join',{code:h.room.code});await h.ready();await g.ready();await h.start();await waitFor(()=>g.active);
  const code=h.room.code,channels=server.channels().slice();
  faults=[null,{code,status:'playing',members:[]}];
  await waitFor(()=>states.includes('checking'));await waitFor(()=>h.state==='playing'&&faults.length===0);
  assert.equal(h.room.code,code);assert.equal(h.active,true);assert.equal(h.readyTransport,true);assert.equal(hgame.disconnects,0);assert.equal(leaveCalls,0);assert.deepEqual(server.channels(),channels);assert.equal(hgame.starts.length,1);
  // A verified server closure freezes the actual live engine, then clears
  // transport only; it cannot silently convert into an offline AI match.
  await g.leave();await waitFor(()=>h.state==='closed');assert.equal(h.room,null);assert.equal(hgame.connection.at(-1),false);assert.equal(hgame.disconnects,0);assert.equal(leaveCalls,0);
 }finally{if(g.room)await g.leave(false);if(h.room)await h.leave(false);}
});

test('missing auth in an active room never creates a fresh anonymous identity',async()=>{
 let created=0;const net=new ArenaNetwork({client:{auth:{getSession:async()=>({data:{session:null}}),signInAnonymously:async()=>{created++;throw Error('new identity');}},realtime:{}},arena:{}});
 net.room={code:'123456'};net.user={id:'original'};
 await assert.rejects(()=>net.auth(),/temporarily unavailable/);assert.equal(created,0);assert.equal(net.user.id,'original');assert.equal(net.room.code,'123456');
});

test('old or rejected snapshots never replace a new round input epoch or watchdog timestamp',()=>{
 const accepted=[],net=new ArenaNetwork({client:{},arena:{applySnapshot(p){if(p.reject)return false;accepted.push(p);}}});
 assert.equal(net.applyLiveSnapshot({seq:10,matchId:'new'}),true);
 const time=net.lastSnapshotAt;
 assert.equal(net.applyLiveSnapshot({seq:9,matchId:'old',receiptEligible:false}),false);
 assert.equal(net.applyLiveSnapshot({seq:11,matchId:'invalid',reject:true}),false);
 assert.equal(net.activeMatchId,'new');assert.equal(net.lastAcceptedSnapshotSeq,10);assert.equal(net.lastSnapshotAt,time);assert.equal(net.receiptRoundClosed,false);assert.equal(accepted.length,1);
 assert.equal(net.applyLiveSnapshot({seq:12,matchId:'new'}),true);assert.equal(net.lastAcceptedSnapshotSeq,12);
});

test('repeated null polls require verified auth before confirming missing membership',async()=>{
 const server=makeServer(),hgame=game(),ggame=game(),client=server.client('h');let mode='good',authChecks=0;
 hgame.getStats=()=>({phase:'flight'});
 const original=client.rpc;
 client.rpc=async(name,args)=>mode!=='good'&&['arena_room_json','arena_heartbeat'].includes(name)?{data:null}:original(name,args);
 client.auth.getUser=async()=>{authChecks++;return mode==='bad-auth'?{data:null,error:{message:'temporary Auth failure'}}:{data:{user:{id:'h'}}};};
 const h=new ArenaNetwork({client,arena:hgame,pollMs:15,autoReconnect:false}),g=new ArenaNetwork({client:server.client('g'),arena:ggame,pollMs:15});
 try{
  await h.enter('create');await g.enter('join',{code:h.room.code});await h.ready();await g.ready();await h.start();await waitFor(()=>g.active);
  mode='bad-auth';await waitFor(()=>h.state==='reconnecting'&&authChecks>0);
  assert.equal(h.room.code,'123456');assert.equal(h.active,true);assert.equal(hgame.disconnects,0);
  mode='good';await h.ensureTransport(true);await waitFor(()=>h.roomPollMisses===0);assert.equal(h.active,true);
  const checks=authChecks;mode='absent';await waitFor(()=>h.state==='closed');assert(authChecks>checks);
  assert.equal(h.room,null);assert.equal(hgame.connection.at(-1),false);assert.equal(hgame.disconnects,0);
 }finally{if(g.room)await g.leave(false);if(h.room)await h.leave(false);}
});
