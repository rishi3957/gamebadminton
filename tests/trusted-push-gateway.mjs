import {PGlite} from '@electric-sql/pglite';
import {WebSocket} from 'ws';
import {createTrustedPushGateway} from '../server/trusted-push-gateway.mjs';
import fs from 'node:fs/promises';import assert from 'node:assert/strict';
const db=new PGlite(),u0='00000000-0000-0000-0000-000000000001',u1='00000000-0000-0000-0000-000000000002',other='00000000-0000-0000-0000-000000000003';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
await db.exec("create role anon;create role authenticated;create role service_role;create table arena_rooms(code text primary key,mode text,options jsonb,status text);create table arena_members(code text references arena_rooms(code),user_id uuid,slot int,primary key(code,user_id));insert into arena_rooms values('123456','singles','{\"target\":7,\"games\":1,\"refereeExperimental\":true,\"refereeTransport\":\"push\"}','playing');");
await db.query('insert into arena_members values($1,$2,0),($1,$3,1)',['123456',u0,u1]);
for(const file of ['migration-referee-storage.sql','migration-referee-push.sql'])await db.exec(await fs.readFile(new URL('../'+file,import.meta.url),'utf8'));
const rpc=async(name,params)=>{const vs=Object.values(params).map(v=>v!==null&&typeof v==='object'?JSON.stringify(v):v);return (await db.query('select '+name+'('+vs.map((_,i)=>'$'+(i+1)).join(',')+') as v',vs)).rows[0].v;};
await db.exec('set role authenticated');await assert.rejects(()=>rpc('arena_referee_claim_worker',{p_code:'123456',p_owner:other}),/permission denied/);
await db.exec('reset role;set role service_role');
const runtime={authenticate:async token=>({first:u0,second:u1,outsider:other})[token]||null,rpc,code:'123456',bootstrapToken:'first',seed:823,intervalMs:5,disconnectMs:5000};
await assert.rejects(()=>createTrustedPushGateway(runtime),/unavailable/);
assert.equal(await rpc("arena_referee_admit",{p_code:"123456",p_transport:"push",p_minutes:5}),true);
const service=await createTrustedPushGateway(runtime);
const clients=Array.from({length:2},(_,slot)=>({slot,seq:0,serve:'',shot:'',paused:0,resumed:0,rejected:0,last:null}));
try{
 await assert.rejects(()=>createTrustedPushGateway(runtime),/unavailable|owns/);
 assert.equal(await rpc('arena_referee_claim_worker',{p_code:'123456',p_owner:other}),false);
 const bad=new WebSocket(service.url);await new Promise(r=>bad.once('open',r));bad.send(JSON.stringify({kind:'join',token:'outsider'}));assert.equal(await new Promise(r=>bad.once('close',r)),1008);
 async function connect(c){
  const ws=new WebSocket(service.url);c.ws=ws;
  const emit=input=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({kind:'input',input:{...input,seq:++c.seq,slot:99,tick:999999}}));};
  ws.on('message',raw=>{
   const m=JSON.parse(raw.toString());
   if(m.kind==='joined'){assert.equal(m.slot,c.slot);c.seq=Math.max(c.seq,m.lastSeq);c.joined=true;return;}
   if(m.kind==='paused'){c.paused++;return;}if(m.kind==='resumed'){c.resumed++;return;}
   if(m.kind==='rejected'){c.rejected++;return;}if(m.kind==='verified'){c.verified=m;return;}
   if(m.kind!=='snapshot'&&m.kind!=='started')return;
   const s=m.snapshot;c.last=s;if(s.phase==='result'){c.result=s;return;}
   const sum=s.points[0]+s.points[1],token=s.gameNumber+':'+sum+':'+s.rally,a=s.actors[c.slot],sign=c.slot===0?1:-1;
   if(s.phase==='ready'&&s.serverSlot===c.slot&&c.serve!==token){c.serve=token;emit({action:'shot',shot:sum%2?'drop':'clear',power:.58});}
   let dx=0,dz=0;if(s.phase==='flight'&&s.receiverSlot===c.slot&&s.marker.visible){dx=s.marker.x-a.x;dz=s.marker.z-a.z;const d=Math.hypot(dx,dz);if(d<.20)dx=dz=0;else{dx/=d;dz/=d;}}
   emit({moveX:dx*sign,moveZ:dz*sign});
   if(s.phase==='flight'&&s.receiverSlot===c.slot&&s.rally<3+sum%3&&c.shot!==token){c.shot=token;emit({action:'shot',shot:'clear',power:.63});}
  });
  await new Promise(r=>ws.once('open',r));ws.send(JSON.stringify({kind:'join',token:c.slot===0?'first':'second'}));
 }
 await connect(clients[0]);await connect(clients[1]);
 while(!clients[0].last||clients[0].last.tick<240)await wait(10);
 clients[1].ws.close();await wait(220);const pausedTick=clients[0].last.tick;assert(clients[0].paused>0);await wait(80);assert.equal(clients[0].last.tick,pausedTick);
 await connect(clients[1]);while(clients[0].resumed===0)await wait(10);
 let timer;const result=await Promise.race([service.result,new Promise(r=>{timer=setTimeout(()=>r({status:'timeout'}),65000);})]);clearTimeout(timer);
 assert.equal(result.status,'verified_push');assert.equal(result.ranked,false);
 for(let i=0;i<30&&!clients.every(c=>c.verified&&c.result);i++)await wait(30);
 for(const c of clients){assert.equal(c.verified.digest,result.digest);assert.deepEqual(c.result.gameScores,result.gameScores);}
 const state=await rpc('arena_referee_access',{p_code:'123456',p_user:u1});assert.equal(state.session.status,'verified');assert.equal(state.verifiedResult.digest,result.digest);
 console.log('TRUSTED PUSH POSTGRES MATCH PASS',{score:result.gameScores,events:result.events,casVersions:state.session.version,reconnect:clients[0].resumed,rejected:clients.reduce((n,c)=>n+c.rejected,0),digest:result.digest.slice(0,12)});
}finally{await service.close();await db.close();}
