const {createClient}=require('@supabase/supabase-js');
const {ArenaNetwork}=require('../multiplayer.js');
const cfg=require('node:fs').readFileSync(require('node:path').join(__dirname,'../arena-network-config.js'),'utf8');
const url=process.env.ARENA_SUPABASE_URL||cfg.match(/url:"([^"]+)"/)[1],key=process.env.ARENA_SUPABASE_PUBLISHABLE_KEY||cfg.match(/anonKey:"([^"]+)"/)[1];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const wait=async f=>{for(let i=0;i<80;i++){if(f())return;await sleep(150);}throw Error('condition not met');};
let peers=Array.from({length:4},(_,i)=>{
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},realtime:{params:{eventsPerSecond:10}}});
 const engine={started:false,inputs:[],snapshots:[],connectNetwork(c){this.c=c},startMatch(){this.started=true},receiveInput(slot,p){this.inputs.push([slot,p])},applySnapshot(s){this.snapshots.push(s)},disconnectNetwork(){}};
 return {client,engine,net:new ArenaNetwork({client,arena:engine,onStatus:(s,m)=>{if(['error','playing'].includes(s))console.log(i,s,m)},pollMs:1000})};
});
(async()=>{
 try{
  let h=peers[0];await h.net.enter('create',{name:'Doubles host QA',mode:'doubles',options:{target:7}});
  for(let i=1;i<4;i++)await peers[i].net.enter('join',{name:'Doubles QA '+i,code:h.net.room.code});
  for(let p of peers)await p.net.ready();await h.net.start();await wait(()=>peers.every(p=>p.engine.started));
  for(let i=1;i<4;i++)await peers[i].engine.c.sendInput({action:'shot',shot:'clear',power:.6});
  await h.engine.c.sendSnapshot({seq:1,points:[1,0]});
  await wait(()=>h.engine.inputs.length===3&&peers.slice(1).every(p=>p.engine.snapshots.length===1));
  console.log('FOUR REAL SESSIONS PASS',JSON.stringify({slots:h.engine.inputs.map(([s])=>s),received:peers.slice(1).map(p=>p.engine.snapshots[0])}));
 }finally{for(let p of peers.reverse()){await p.net.leave().catch(()=>{});p.client.realtime.disconnect();}}
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>setTimeout(()=>process.exit(process.exitCode||0),100));
