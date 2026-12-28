import {PGlite} from '@electric-sql/pglite';
import {createRefereeHttp} from '../server/referee-http.mjs';
import fs from 'node:fs/promises';import assert from 'node:assert/strict';
const db=new PGlite(),u0='00000000-0000-0000-0000-000000000001',u1='00000000-0000-0000-0000-000000000002',u2='00000000-0000-0000-0000-000000000003';
await db.exec("create role anon;create role authenticated;create role service_role;create table arena_rooms(code text primary key,mode text,options jsonb,status text);create table arena_members(code text references arena_rooms(code),user_id uuid,slot int,primary key(code,user_id));insert into arena_rooms values('123456','singles','{\"target\":7,\"games\":1,\"refereeExperimental\":true}','playing'),('654321','singles','{\"target\":7,\"games\":1}','playing');");
await db.query('insert into arena_members values($1,$2,0),($1,$3,1),($4,$2,0)',['123456',u0,u1,'654321']);
await db.exec(await fs.readFile(new URL('../migration-referee-storage.sql',import.meta.url),'utf8'));
await db.exec('set role service_role');
let clock=0,forcedConflict=false,forceOne=false;
const rpc=async(name,params)=>{
 const vals=Object.values(params).map(v=>v!==null&&typeof v==='object'?JSON.stringify(v):v);
 const args=vals.map((_,i)=>'$'+(i+1)).join(',');
 if(name==='arena_referee_commit'&&forceOne){forceOne=false;forcedConflict=true;return null;}
 const value=(await db.query('select '+name+'('+args+') as v',vals)).rows[0].v;
 // Explicit fixture clock simulates server database timestamps only, never a
 // client-provided timestamp. Actual Postgres CAS and append-only state.
 if(name==='arena_referee_access'&&value?.session)value.serverTime=new Date(Date.parse(value.session.createdAt)+clock).toISOString();
 return value;
};
const handler=createRefereeHttp({authenticate:async t=>({a:u0,b:u1,c:u2})[t],rpc,randomSeed:()=>823});
async function req(slot,body={}){const r=await handler(new Request('https://localhost/referee',{method:'POST',headers:{authorization:'Bearer '+slot},body:JSON.stringify({kind:'state',code:'123456',...body})}));return {...await r.json(),status:r.status};}
assert.equal((await req('bad')).status,401);assert.equal((await req('c')).status,403);assert.equal((await req('a',{code:'654321'})).status,409);
assert.equal((await req('a')).status,409,'self-configured room is not admitted');
assert.equal(await rpc('arena_referee_admit',{p_code:'123456',p_transport:'http',p_minutes:5}),true);
let s=(await req('a')).snapshot;assert.equal(s.tick,0);assert.equal((await req('b')).slot,1);
assert.equal((await req('a',{kind:'input',input:{seq:1,assist:true}})).status,400);
const first={kind:'input',input:{seq:1,action:'shot',shot:'clear',power:.58,slot:1,tick:99999}};
forceOne=true;
let f=await req('a',first);assert.equal(f.status,200);assert.equal(f.accepted.tick,0);assert.equal(f.slot,0);assert(forcedConflict);
assert.equal((await req('a',first)).status,400);
assert.equal((await req('a',{kind:'input',input:{seq:2,moveX:9,moveZ:0}})).status,400);
let seq=[1,0],served='1:0',count=0;const started=Date.now();
for(let i=0;i<900&&s.phase!=='result';i++){
 clock+=200;const state=await req('a');assert.equal(state.status,200);s=state.snapshot;count++;
 if(s.phase==='ready'){
  const tag=s.gameNumber+':'+s.points.reduce((a,b)=>a+b,0);
  if(tag!==served){served=tag;const slot=s.serverSlot,result=await req(slot?'b':'a',{kind:'input',input:{seq:++seq[slot],action:'shot',shot:'clear',power:.58}});assert.equal(result.status,200);}
 }
}
assert.equal(s.phase,'result');
const result=await req('b');assert.equal(result.status,200);assert.equal(result.status===200&&result.ranked,false);assert.equal(result.digest.length,64);
const repeat=await req('a');assert.equal(repeat.digest,result.digest);assert.deepEqual(repeat.gameScores,result.gameScores);
const stored=await rpc('arena_referee_read_events',{p_code:'123456'});assert.equal(stored[0].slot,0);assert.equal(stored[0].tick,0);
console.log('STAGED HTTP REFEREE + POSTGRES PASS',{score:result.gameScores,requests:count,wallMs:Date.now()-started,events:stored.length,digest:result.digest.slice(0,12),forcedConflict,ranked:result.ranked});
await db.close();
