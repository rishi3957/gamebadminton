import {PGlite} from '@electric-sql/pglite';
import {AuthoritativeMatch,replayAuthoritativeMatch} from '../server/authoritative-match.mjs';
import fs from 'node:fs/promises';import assert from 'node:assert/strict';
const db=new PGlite();const u0='00000000-0000-0000-0000-000000000001',u1='00000000-0000-0000-0000-000000000002',other='00000000-0000-0000-0000-000000000003';
await db.exec("create role anon;create role authenticated;create role service_role;create table arena_rooms(code text primary key,mode text,options jsonb,status text);create table arena_members(code text references arena_rooms(code),user_id uuid,slot int,primary key(code,user_id));insert into arena_rooms values('123456','singles','{\"target\":7,\"games\":1,\"refereeExperimental\":true}','playing');");
await db.query('insert into arena_members values($1,$2,0),($1,$3,1)',['123456',u0,u1]);
await db.exec(await fs.readFile(new URL('../migration-referee-storage.sql',import.meta.url),'utf8'));
const rpc=async(name,params)=>{const args=params.map((_,i)=>'$'+(i+1)).join(',');return (await db.query('select '+name+'('+args+') as v',params)).rows[0].v;};
const match=new AuthoritativeMatch({seed:823,target:7,matchId:'trusted-fixture'});
await db.exec('set role authenticated');
await assert.rejects(()=>rpc('arena_referee_access',['123456',u0]),/permission denied/);await assert.rejects(()=>db.exec('select * from arena_referee_sessions'),/permission denied/);
await assert.rejects(()=>rpc('arena_referee_admit',['123456','http',5]),/permission denied/);
await db.exec('reset role;set role service_role');
assert.equal((await rpc('arena_referee_access',['123456',u0])).admitted,false);
await assert.rejects(()=>rpc('arena_referee_init',['123456',JSON.stringify(match.checkpoint())]),/not admitted/);
assert.equal(await rpc('arena_referee_admit',['123456','push',5]),false);
assert.equal(await rpc('arena_referee_admit',['123456','http',5]),true);
assert.equal(await rpc('arena_referee_access',['123456',other]),null);assert.equal((await rpc('arena_referee_access',['123456',u0])).slot,0);
let version=Number(await rpc('arena_referee_init',['123456',JSON.stringify(match.checkpoint())]));assert.equal(version,0);
let lastCount=0,seq=[0,0],served='',shot='';
async function commit(){
 const events=match.ledger.events.slice(lastCount),old=version,checkpoint=JSON.stringify(match.checkpoint());
 const result=await rpc('arena_referee_commit',['123456',version,checkpoint,JSON.stringify(events)]);
 assert.equal(Number(result),version+1);version=Number(result);lastCount=match.ledger.events.length;
 assert.equal(await rpc('arena_referee_commit',['123456',old,checkpoint,JSON.stringify(events)]),null,'stale writer rejected');
}
for(let i=0;i<30000&&match.phase!=='result';i++){
 const s=match.snapshot(),sum=s.points[0]+s.points[1],token=s.gameNumber+':'+sum+':'+s.rally;
 if(s.phase==='ready'&&served!==token){served=token;match.accept(s.serverSlot,{seq:++seq[s.serverSlot],action:'shot',shot:sum%2?'drop':'clear',power:.58});}
 if(i%6===0)for(let slot=0;slot<2;slot++){
  const a=s.actors[slot],side=slot%2===0?1:-1;let dx=0,dz=0;
  if(s.phase==='flight'&&s.receiverSlot===slot&&s.marker.visible){dx=s.marker.x-a.x;dz=s.marker.z-a.z;const d=Math.hypot(dx,dz);if(d<.20)dx=dz=0;else{dx/=d;dz/=d;}}
  match.accept(slot,{seq:++seq[slot],moveX:dx*side,moveZ:dz*side});
  if(s.phase==='flight'&&s.receiverSlot===slot&&s.marker.visible&&s.rally<3+sum%3&&shot!==token){shot=token;match.accept(slot,{seq:++seq[slot],action:'shot',shot:'clear',power:.63});}
 }
 match.step();if(match.tick%120===0&&match.phase!=='result')await commit();
}
assert.equal(match.phase,'result');await commit();
const access=await rpc('arena_referee_access',['123456',u1]);assert.equal(access.session.status,'finished');assert.equal(access.slot,1);assert.equal(access.session.version,version);
const events=await rpc('arena_referee_read_events',['123456']);
const restored=AuthoritativeMatch.restore(access.session.checkpoint),result=await restored.finalize(events),replayed=await replayAuthoritativeMatch(result.replay);assert.equal(result.digest,replayed.digest);
assert.equal(await rpc('arena_referee_verify',['123456',version,result.digest,JSON.stringify(result.gameScores),result.winningSide]),true);
assert.equal(await rpc('arena_referee_verify',['123456',version,result.digest,JSON.stringify(result.gameScores),result.winningSide]),false);
assert.equal((await rpc('arena_referee_access',['123456',u0])).session.status,'verified');
console.log('REFEREE STORAGE POSTGRES PASS: service-role isolation, authenticated member slot, CAS, append-only inputs, full independent replay and verified non-ranked result',{versions:version,events:events.length,score:result.gameScores});
await db.close();
