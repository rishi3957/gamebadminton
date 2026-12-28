/* Run actual Postgres migrations in PGlite with synthetic auth and completed
 * score claims. No production network or invented real tournament results. */
import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs/promises';import assert from 'node:assert/strict';
const db=new PGlite();const ids=Array.from({length:10},(_,i)=>'00000000-0000-0000-0000-'+String(i+1).padStart(12,'0'));
await db.exec(`
create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create table arena_rooms(code text primary key,host_id uuid references auth.users(id),mode text,options jsonb,is_public boolean,status text default 'lobby',created_at timestamptz default now());
create table arena_members(code text references arena_rooms(code),user_id uuid references auth.users(id),slot int,display_name text,ready boolean,last_seen timestamptz default now(),primary key(code,user_id),unique(code,slot));
create function arena_expire_room(p_code text) returns void language sql as $$update public.arena_rooms set status='closed' where code=p_code and (created_at<now()-interval '6 hours' or exists(select 1 from public.arena_members where code=p_code and last_seen<now()-interval '120 seconds'))$$;
`);
for(const id of ids)await db.query('insert into auth.users values($1)',[id]);
for(const migration of ['migration-match-receipts.sql','migration-online-cups.sql'])await db.exec(await fs.readFile(new URL('../'+migration,import.meta.url),'utf8'));
const act=async id=>db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
const cup=async(id,action,code=null,target=7)=>{await act(id);return (await db.query('select arena_cup_action($1,$2,$3,$4) as r',[action,code,'QA '+ids.indexOf(id),target])).rows[0].r;};
const submit=async(id,room,match,scores)=>{await act(id);return (await db.query('select arena_submit_match_receipt($1,$2,$3) as r',[room,match,JSON.stringify(scores)])).rows[0].r;};
let state=await cup(ids[0],'create');const code=state.code;assert.equal(state.entries.length,1);
await assert.rejects(()=>cup(ids[0],'start',code),/Exactly eight/);
await assert.rejects(()=>cup(ids[8],'get',code),/Not a cup participant/);
for(let i=1;i<8;i++)state=await cup(ids[i],'join',code);
assert.equal(state.entries.length,8);
await assert.rejects(()=>cup(ids[8],'join',code),/full/);
await assert.rejects(()=>cup(ids[1],'start',code),/organizer/);
state=await cup(ids[0],'start',code);assert.equal(state.status,'playing');assert.equal(state.matches.length,7);
assert.equal(state.matches.filter(x=>x.a&&x.b).length,4);
let completed=0;
for(let round=1;round<=3;round++){
 state=await cup(ids[0],'get',code);
 for(const fixture of state.matches.filter(m=>m.round===round)){
   assert.ok(fixture.a&&fixture.b);
   // In alternating matches second bracket slot hosts; receipt scores are
   // canonical room sides then converted back to the bracket order.
   const host=fixture.slot%2?fixture.b:fixture.a,guest=host===fixture.a?fixture.b:fixture.a;
   let view=await cup(host,'open',code),match=view.matches.find(m=>m.round===round&&m.slot===fixture.slot),room=match.room;
   assert.match(room,/^\d{6}$/);
   assert.equal((await cup(guest,'open',code)).matches.find(m=>m.round===round&&m.slot===fixture.slot).room,room);
   const spectator=ids.find(id=>id!==host&&id!==guest&&ids.indexOf(id)<8);
   assert.equal((await cup(spectator,'get',code)).matches.find(m=>m.round===round&&m.slot===fixture.slot).room,null);
   const roster=(await db.query('select user_id,slot from arena_members where code=$1 order by slot',[room])).rows;
   assert.deepEqual(roster,[{user_id:host,slot:0},{user_id:guest,slot:1}]);
   await db.query("update arena_rooms set status='playing' where code=$1",[room]);
   const matchId='qa-'+round+'-'+fixture.slot;
   assert.equal((await submit(host,room,matchId,[[7,4]])).status,'pending');
   assert.equal((await cup(host,'get',code)).matches.find(m=>m.round===round&&m.slot===fixture.slot).winner,null);
   assert.equal((await submit(guest,room,matchId,[[7,4]])).status,'agreed');
   const advanced=await cup(host,'get',code),won=advanced.matches.find(m=>m.round===round&&m.slot===fixture.slot);
   assert.equal(won.winner,host);assert.deepEqual(won.scores,host===fixture.a?[[7,4]]:[[4,7]]);
   assert.equal((await db.query('select status from arena_rooms where code=$1',[room])).rows[0].status,'closed');
   completed++;
 }
}
state=await cup(ids[0],'get',code);assert.equal(state.status,'finished');assert.ok(state.winner);assert.equal(state.matches.filter(m=>m.winner).length,7);
assert.equal(completed,7);assert.equal(state.ranked,false);
// Distinct second cup can be created after a finished cup. Organizer-only cancel.
const other=await cup(ids[0],'create');assert.notEqual(other.code,code);
await cup(ids[1],'join',other.code);await assert.rejects(()=>cup(ids[1],'cancel',other.code),/organizer/);
await cup(ids[1],'leave',other.code);assert.equal((await cup(ids[0],'get',other.code)).entries.length,1);
assert.equal((await cup(ids[0],'cancel',other.code)).status,'cancelled');
await db.exec("set role authenticated");await assert.rejects(()=>db.exec("select * from arena_cup_matches"),/permission denied/);await db.exec("reset role");
console.log('ONLINE CUP POSTGRES PASS: 8 distinct participants, 7 real bracket slots, room isolation, consensus-only advancement, both host side orders, finished champion, lobby leave/cancel, RLS.');
await db.close();
