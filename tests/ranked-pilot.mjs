import {PGlite} from '@electric-sql/pglite';import fs from 'node:fs/promises';import assert from 'node:assert/strict';
import {AuthoritativeMatch,replayAuthoritativeMatch} from '../server/authoritative-match.mjs';
const db=new PGlite(),uid=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'),users=[1,2,3,4,5,6,7].map(uid);
await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;grant usage on schema auth to authenticated;create table auth.users(id uuid primary key,is_anonymous boolean,email_confirmed_at timestamptz,email text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create table arena_rooms(code text primary key,mode text,options jsonb,status text);create table arena_members(code text references arena_rooms(code),user_id uuid,slot int,display_name text,primary key(code,user_id),unique(code,slot));");
const email=i=>`qa${i}@example.invalid`;for(let i=0;i<7;i++)await db.query("insert into auth.users values($1,$2,$3,$4)",[users[i],i===4,i===5?null:new Date().toISOString(),email(i)]);
for(const [code,mode,roster] of [['111111','singles',users.slice(0,2)],['222222','doubles',users.slice(0,4)],['333333','singles',[users[4],users[5]]],['444444','singles',users.slice(0,2)],['555555','singles',[users[6],users[0]]]]){
 await db.query("insert into arena_rooms values($1,$2,$3,'playing')",[code,mode,JSON.stringify({target:7,games:1,refereeExperimental:true,refereeTransport:'push',rankedPilot:true})]);
 for(const [slot,id] of roster.entries())await db.query('insert into arena_members values($1,$2,$3,$4)',[code,id,slot,'QA '+id.slice(-1)]);
}
for(const f of ['migration-referee-storage.sql','migration-referee-push.sql','migration-ranked-pilot.sql'])await db.exec(await fs.readFile(new URL('../'+f,import.meta.url),'utf8'));
const rpc=async(name,params)=>{const vs=Object.values(params).map(v=>v!==null&&typeof v==='object'?JSON.stringify(v):v);return (await db.query('select '+name+'('+vs.map((_,i)=>'$'+(i+1)).join(',')+') as v',vs)).rows[0].v;};
async function identity(id){await db.exec('reset role;set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);}
const consent=(code,accept=true)=>rpc('arena_ranked_consent',{p_code:code,p_accept:accept});
await identity(users[0]);assert.equal(await consent('111111'),false,'disabled policy');await assert.rejects(()=>db.exec('select * from arena_ranked_ratings'),/permission denied/);
await db.exec("reset role;update arena_ranked_policy set enabled=true"); // operator-only test enable; migration remains false by default
await identity(users[4]);assert.equal(await consent('333333'),false);await identity(users[5]);assert.equal(await consent('333333'),false);
// New direct signup auto-populates email_confirmed_at but never grants independent identity.
await identity(users[6]);assert.equal(await consent('555555'),false,'auto-confirmation is not proof');
const attest=(i,mail=email(i),method='mailbox_challenge')=>rpc('arena_ranked_attest_identity',{p_user:users[i],p_email:mail,p_method:method});
await assert.rejects(()=>attest(6),/permission denied/);await assert.rejects(()=>db.exec('select * from arena_ranked_identities'),/permission denied/);
await db.exec('reset role;set role service_role');assert.equal(await attest(4),false,'anonymous');assert.equal(await attest(5),false,'unconfirmed');assert.equal(await attest(0,'wrong@example.invalid'),false,'wrong current email');assert.equal(await attest(0,email(0),'auto_confirm'),false,'auto-confirm not an attestation');
for(let i=0;i<4;i++)assert.equal(await attest(i),true,'service fixture attestation');
assert.equal(await attest(6),true);assert.equal(await rpc('arena_ranked_revoke_identity',{p_user:users[6]}),true);await identity(users[6]);assert.equal(await consent('555555'),false,'revoked attestation');
await db.exec('reset role;set role service_role');assert.equal(await attest(6),true);await db.exec("reset role;update auth.users set email='changed@example.invalid' where id='00000000-0000-0000-0000-000000000007'");await identity(users[6]);assert.equal(await consent('555555'),false,'changed address invalidates attestation');
await identity(users[0]);assert.equal(await consent('111111'),true);assert.equal(await consent('111111',false),true);assert.equal(await consent('111111'),true);
await db.exec('reset role;set role service_role');assert.equal(await rpc('arena_referee_admit',{p_code:'111111',p_transport:'push',p_minutes:5}),true);
assert.equal(await rpc('arena_ranked_admit',{p_code:'111111'}),false,'one consent insufficient');
await identity(users[1]);assert.equal(await consent('111111'),true);await assert.rejects(()=>rpc('arena_ranked_admit',{p_code:'111111'}),/permission denied/);
await db.exec('reset role;set role service_role');assert.equal(await rpc('arena_ranked_admit',{p_code:'111111'}),true);
await identity(users[0]);assert.equal(await consent('111111',false),false,'locked admission cannot be revoked mid-match');
await db.exec('reset role;set role service_role');assert.equal(await rpc('arena_ranked_apply',{p_code:'111111',p_digest:'0'.repeat(64)}),null,'no verified result cannot credit');
async function run(code,mode,alreadyAdmitted=false){
 if(!alreadyAdmitted){const n=mode==='doubles'?4:2;for(let i=0;i<n;i++){await identity(users[i]);assert.equal(await consent(code),true);}await db.exec('reset role;set role service_role');assert.equal(await rpc('arena_referee_admit',{p_code:code,p_transport:'push',p_minutes:5}),true);assert.equal(await rpc('arena_ranked_admit',{p_code:code}),true);}
 assert.equal(await rpc('arena_referee_claim_worker',{p_code:code,p_owner:uid(20)}),true);
 const match=new AuthoritativeMatch({mode,target:7,games:1,seed:823,matchId:'rating-fixture-'+code});
 let ver=await rpc('arena_referee_init',{p_code:code,p_checkpoint:match.checkpoint()}),saved=0,seq=[0,0,0,0],tag='';
 async function save(){ver=await rpc('arena_referee_commit',{p_code:code,p_version:ver,p_checkpoint:match.checkpoint(),p_events:match.ledger.events.slice(saved)});assert(ver!==null);saved=match.ledger.events.length;}
 for(let i=0;i<10000&&match.phase!=='result';i++){
  const s=match.snapshot(),next=s.gameNumber+':'+s.points.reduce((a,b)=>a+b,0);
  if(s.phase==='ready'&&tag!==next){tag=next;match.accept(s.serverSlot,{seq:++seq[s.serverSlot],action:'shot',shot:'clear',power:.58});}
  match.step();if(match.tick%120===0&&match.phase!=='result')await save();
 }
 assert.equal(match.phase,'result');await save();
 const result=await match.finalize(),events=await rpc('arena_referee_read_events',{p_code:code}),check=await replayAuthoritativeMatch({...result.replay,events});
 assert.equal(check.digest,result.digest);assert.equal(await rpc('arena_referee_verify',{p_code:code,p_version:ver,p_digest:result.digest,p_scores:result.gameScores,p_winner:result.winningSide}),true);
 assert.equal(await rpc('arena_ranked_apply',{p_code:code,p_digest:'0'.repeat(64)}),null,'wrong digest not credited');
 const changes=await rpc('arena_ranked_apply',{p_code:code,p_digest:result.digest});
 assert.equal(changes.length,mode==='doubles'?4:2);for(const c of changes){assert.equal(c.before,1000);assert.equal(c.after,c.slot%2===result.winningSide?1016:984);}
 assert.deepEqual(await rpc('arena_ranked_apply',{p_code:code,p_digest:result.digest}),changes,'idempotent credit');
 console.log('RANKED STAGED MATCH PASS',{mode,score:result.gameScores,changes,digest:result.digest.slice(0,10)});
 return changes;
}
await run('111111','singles',true);await run('222222','doubles');
await identity(users[0]);const mine=await rpc('arena_ranked_mine',{p_mode:'singles'});assert.equal(mine.played,1);const leaders=await rpc('arena_ranked_leaderboard',{p_mode:'singles',p_limit:100});assert.equal(leaders.length,2);assert(!('user_id'in leaders[0]));assert(!('email'in leaders[0]));
await db.exec('reset role;set role service_role');assert.equal(await rpc('arena_ranked_apply',{p_code:'444444',p_digest:'0'.repeat(64)}),null,'casual/unadmitted no rating');
console.log('RANKED GATES PASS: policy off by default, independently attested accounts (auto-confirm denied), all-player consent, push admission, independent replay, once-only Elo, mode isolation, alias-only leaderboard');
await db.close();
