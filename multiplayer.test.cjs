const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ArenaNetwork}=require('./multiplayer.js');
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
     case 'arena_room_json':break;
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
 }return {client};
}
function game(){let g={connects:[],starts:[],inputs:[],snapshots:[],disconnects:0};return Object.assign(g,{connectNetwork(c){g.connects.push(c);},startMatch(o){g.starts.push(o);},receiveInput(slot,payload){g.inputs.push([slot,payload]);},applySnapshot(snapshot){g.snapshots.push(snapshot);},disconnectNetwork(){g.disconnects++;}});}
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
  for(let i=1;i<players.length;i++)await players[i].arena.connects[0].sendInput({slot:99,seq:i});
  assert.deepEqual(host.arena.inputs,players.slice(1).map((_,i)=>[i+1,{slot:99,seq:1}]));
  await host.arena.connects[0].sendSnapshot({tick:1,score:[0,0]});
  for(const p of players.slice(1))assert.deepEqual(p.arena.snapshots,[{tick:1,score:[0,0]}]);
  await players[1].net.leave();
  await waitFor(()=>!host.net.room);
  assert.equal(host.arena.disconnects,1);
 }finally{for(const player of players)if(player.net.room)await player.net.leave(false);}
});
test('unconfigured deployment cannot fake a live match',async()=>{
 const {createArenaNetwork}=require('./multiplayer.js');
 await assert.rejects(()=>createArenaNetwork(),/not been configured/);
});
