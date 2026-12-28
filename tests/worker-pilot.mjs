/* Runs the actual workerd/Miniflare Durable Object runtime locally, not a
 * Cloudflare production deployment. Supabase Auth and RPC transport is a
 * fixture backed by real embedded Postgres. No network, credentials or spend. */
import fs from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {PGlite} from '@electric-sql/pglite';import {WebSocket} from 'ws';import assert from 'node:assert/strict';
import {mintPilotTicket,verifyPilotTicket} from '../server/pilot-ticket.mjs';
const {Miniflare,convertV4MiniflareOptions}=await import(process.env.ARENA_MINIFLARE_MODULE||'miniflare');
const base=fileURLToPath(new URL('..',import.meta.url)),origin='https://rishi3957.github.io',secret='fixture-pilot-secret-not-for-production-32-bytes',code='123456';
const ticket=await mintPilotTicket(code,secret,{seconds:300});
assert.equal(await verifyPilotTicket(code,ticket,secret),true);
assert.equal(await verifyPilotTicket('654321',ticket,secret),false);
assert.equal(await verifyPilotTicket(code,ticket.slice(0,-3)+'AAA',secret),false);
const old=await mintPilotTicket(code,secret,{seconds:1,now:Date.now()-2000});assert.equal(await verifyPilotTicket(code,old,secret),false);
const db=new PGlite(),u0='00000000-0000-0000-0000-000000000001',u1='00000000-0000-0000-0000-000000000002',u2='00000000-0000-0000-0000-000000000003';
await db.exec("create role anon;create role authenticated;create role service_role;create table arena_rooms(code text primary key,mode text,options jsonb,status text);create table arena_members(code text references arena_rooms(code),user_id uuid,slot int,primary key(code,user_id),unique(code,slot));insert into arena_rooms values('123456','singles','{\"target\":7,\"games\":1,\"refereeExperimental\":true,\"refereeTransport\":\"push\"}','playing');");
await db.query('insert into arena_members values($1,$2,0),($1,$3,1)',[code,u0,u1]);
for(const f of ['migration-referee-storage.sql','migration-referee-push.sql'])await db.exec(await fs.readFile(path.join(base,f),'utf8'));
await db.exec('set role service_role');
const rpc=async(name,args)=>{const vs=Object.values(args).map(v=>v!==null&&typeof v==='object'?JSON.stringify(v):v);return (await db.query('select '+name+'('+vs.map((_,i)=>'$'+(i+1)).join(',')+') as v',vs)).rows[0].v;};
assert.equal(await rpc('arena_referee_admit',{p_code:code,p_transport:'push',p_minutes:5}),true);
let calls=0;
const backend=async request=>{
 const url=new URL(request.url);calls++;
 if(url.hostname!=='qa-referee.invalid')return new Response('Unknown fixture host',{status:404});
 const token=(request.headers.get('authorization')||'').replace(/^Bearer /,'');
 if(url.pathname==='/auth/v1/user'){
  const id={first:u0,second:u1,outsider:u2}[token];return id?Response.json({id}):new Response('Unauthorized',{status:401});
 }
 if(token!=='fixture-service-key'||request.headers.get('apikey')!=='fixture-service-key')return new Response('Unauthorized',{status:401});
 const name=url.pathname.split('/').at(-1);if(!/^arena_referee_/.test(name))return new Response('Invalid RPC',{status:400});
 try{return Response.json(await rpc(name,await request.json()));}catch(e){console.log('fixture RPC error',name,e.message);return new Response('RPC failed',{status:400});}
};
const files=['server/cloudflare/worker.mjs','server/trusted-push-session.mjs','server/supabase-referee-runtime.mjs','server/pilot-ticket.mjs','server/authoritative-match.mjs','server/match-rules.js','server/shuttle-physics.js','server/match-ledger.mjs'];
const legacyOptions={modulesRoot:base,modules:await Promise.all(files.map(async f=>({type:'ESModule',path:path.join(base,f),contents:await fs.readFile(path.join(base,f),'utf8')}))),compatibilityDate:'2026-12-17',durableObjects:{ARENA_MATCHES:{className:'ArenaMatchRoom',useSQLite:true}},bindings:{ARENA_ALLOWED_ORIGIN:origin,ARENA_PILOT_SECRET:secret,SUPABASE_URL:'https://qa-referee.invalid',SUPABASE_ANON_KEY:'fixture-anon-key',SUPABASE_SERVICE_ROLE_KEY:'fixture-service-key'},outboundService:backend};
const mf=new Miniflare(convertV4MiniflareOptions?{...convertV4MiniflareOptions(legacyOptions),telemetry:{enabled:false}}:legacyOptions);
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),clients=[];
try{
 const addr=await mf.ready;
 const http='http://'+addr.host+'/referee/'+code;
 assert.equal((await mf.dispatchFetch(http,{headers:{Upgrade:'websocket',Origin:origin}})).status,403);
 assert.equal((await mf.dispatchFetch(http+'?ticket='+ticket,{headers:{Upgrade:'websocket',Origin:'https://wrong.invalid'}})).status,403);
 assert.equal(calls,0,'ticket gate rejects before any Auth/store operation');
 const url='ws://'+addr.host+'/referee/'+code+'?ticket='+ticket;
 const bad=new WebSocket(url,{origin});await new Promise((r,j)=>{bad.once('open',r);bad.once('error',j);});bad.send(JSON.stringify({kind:'join',token:'outsider'}));assert.equal(await new Promise(r=>bad.once('close',r)),1008);
 for(const slot of [0,1]){
  const ws=new WebSocket(url,{origin}),c={slot,ws,seq:0,serve:'',shot:'',result:null,verified:null,joined:false,paused:0,rejected:0};clients.push(c);
  const emit=input=>{if(ws.readyState===1)ws.send(JSON.stringify({kind:'input',input:{...input,seq:++c.seq,slot:99,tick:999999}}));};
  ws.on('message',raw=>{
   const m=JSON.parse(raw.toString());
   if(m.kind==='joined'){assert.equal(m.slot,slot);c.joined=true;return;}
   if(m.kind==='verified'){c.verified=m;return;}if(m.kind==='aborted'){c.aborted=m;return;}if(m.kind==='rejected'){c.rejected++;return;}
   if(m.kind!=='snapshot'&&m.kind!=='started')return;
   const s=m.snapshot;if(s.phase==='result'){c.result=s;return;}const tag=s.gameNumber+':'+s.points.reduce((a,b)=>a+b,0)+':'+s.rally,a=s.actors[slot],sign=slot===0?1:-1;
   if(s.phase==='ready'&&s.serverSlot===slot&&c.serve!==tag){c.serve=tag;emit({action:'shot',shot:'clear',power:.58});}
   // Bounded actual independent returns: manual movement toward referee ring,
   // clear once per flight; intentionally avoid prolonged endless deuce.
   let dx=0,dz=0;if(s.phase==='flight'&&s.receiverSlot===slot&&s.marker.visible){dx=s.marker.x-a.x;dz=s.marker.z-a.z;const d=Math.hypot(dx,dz);if(d<.20)dx=dz=0;else{dx/=d;dz/=d;}}
   emit({moveX:dx*sign,moveZ:dz*sign});
   if(s.phase==='flight'&&s.receiverSlot===slot&&s.rally<2&&c.shot!==tag){c.shot=tag;emit({action:'shot',shot:'clear',power:.63});}
  });
  await new Promise((r,j)=>{ws.once('open',r);ws.once('error',j);});
  ws.send(JSON.stringify({kind:'join',token:slot===0?'first':'second'}));
  const deadline=Date.now()+8000;while(!c.joined&&Date.now()<deadline)await sleep(20);assert(c.joined,'authenticated socket joined');
 }
 const start=Date.now();while(!clients.every(c=>c.verified&&c.result)&&Date.now()-start<125000){if(clients.some(c=>c.aborted))throw Error('Worker aborted: '+JSON.stringify(clients.find(c=>c.aborted).aborted));await sleep(100);}
 for(const c of clients)assert(c.verified&&c.result,'complete verified worker match');
 assert.equal(clients[0].verified.digest,clients[1].verified.digest);assert.deepEqual(clients[0].result.gameScores,clients[1].result.gameScores);
 const state=await rpc('arena_referee_access',{p_code:code,p_user:u1});assert.equal(state.session.status,'verified');assert.equal(state.verifiedResult.digest,clients[0].verified.digest);assert.equal(state.verifiedResult.ranked,false);
 console.log('ACTUAL WORKERD DO PILOT PASS',{score:state.verifiedResult.gameScores,events:state.session.eventCount,casVersions:state.session.version,authRpcCalls:calls,seconds:Math.round((Date.now()-start)/1000),rejected:clients.reduce((n,c)=>n+c.rejected,0),digest:state.verifiedResult.digest.slice(0,12)});
}finally{for(const c of clients)c.ws.terminate();await mf.dispose();await db.close();}
