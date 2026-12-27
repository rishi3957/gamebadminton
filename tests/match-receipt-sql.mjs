// Execute the actual additive migration in embedded PostgreSQL (PGlite).
// Synthetic auth schema and room roster only; no production accounts or network.
import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const db=new PGlite();
const ids=Array.from({length:5},(_,i)=>'00000000-0000-0000-0000-'+String(i+1).padStart(12,'0'));
await db.exec("create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create table public.arena_rooms(code text primary key,mode text,options jsonb,status text);create table public.arena_members(code text references public.arena_rooms(code),user_id uuid references auth.users(id),slot int,primary key(code,user_id));");
for(const id of ids)await db.query('insert into auth.users values($1)',[id]);
for(const [code,mode,games] of [['111111','singles',1],['222222','doubles',3],['333333','singles',1],['444444','singles',1]]){
 await db.query('insert into arena_rooms values($1,$2,$3,$4)',[code,mode,JSON.stringify({target:21,games}),'playing']);
 for(let i=0;i<(mode==='doubles'?4:2);i++)await db.query('insert into arena_members values($1,$2,$3)',[code,ids[i],i]);
}
await db.exec(await fs.readFile(new URL('../migration-match-receipts.sql',import.meta.url),'utf8'));
const act=async i=>{await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[i]]);};
const submit=async(i,code,matchId,scores)=>{await act(i);const r=await db.query('select arena_submit_match_receipt($1,$2,$3) as receipt',[code,matchId,JSON.stringify(scores)]);return r.rows[0].receipt;};
const get=async(i,code)=>{await act(i);return (await db.query('select arena_match_receipt($1) as receipt',[code])).rows[0].receipt;};
await assert.rejects(()=>submit(4,'111111','x',[[21,19]]),/Not a room member/);
assert.equal(await get(4,'111111'),null);
for(const wrong of [[[21,20]],[[22,0]],[[30,25]],[[21,21]],[[20,19]],[[31,29]],[[21.5,19]]])await assert.rejects(()=>submit(0,'111111','x',wrong),/Invalid|legal|incomplete/);
assert.equal((await submit(0,'111111','m1',[[22,20]])).status,'pending');
assert.equal((await submit(0,'111111','m1',[[22,20]])).count,1);
await assert.rejects(()=>submit(0,'111111','m1',[[21,19]]),/already recorded/);
let agreed=await submit(1,'111111','m1',[[22,20]]);assert.equal(agreed.status,'agreed');assert.equal(agreed.winningSide,0);assert.equal(agreed.ranked,false);
assert.deepEqual((await get(0,'111111')).gameScores,[[22,20]]);
const scores=[[21,17],[29,30],[21,19]];
for(let i=0;i<4;i++){let r=await submit(i,'222222','m2',scores);assert.equal(r.status,i===3?'agreed':'pending');assert.equal(r.count,i+1);}
assert.equal((await get(0,'222222')).winningSide,0);
await submit(0,'333333','m3',[[21,19]]);assert.equal((await submit(1,'333333','m3',[[19,21]])).status,'disputed');
await submit(0,'444444','m4',[[21,19]]);await db.exec("update arena_rooms set status='closed' where code='444444'");assert.equal((await get(0,'444444')).status,'closed_unconfirmed');
await assert.rejects(()=>submit(1,'444444','m4',[[21,19]]),/not active/);
await db.exec("set role authenticated");
await assert.rejects(()=>db.exec("select * from arena_result_claims"),/permission denied/);
await db.exec('reset role');
assert.equal((await db.query('select count(*)::int as n from arena_match_receipts')).rows[0].n,2);
console.log('POSTGRES RECEIPTS PASS: membership, score rules, idempotency, 2/4 confirmations, dispute, closure, RLS');
await db.close();
