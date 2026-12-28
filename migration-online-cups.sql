-- Eight real participants; casual single-elimination. Only unanimously agreed
-- match receipts advance the bracket. No simulated opponents, ranking or prizes.
create table if not exists public.arena_cups(
 code text primary key check(code ~ '^[0-9]{6}$'), owner_id uuid not null references auth.users(id) on delete cascade,
 target integer not null check(target in(7,15,21)), status text not null default 'lobby' check(status in('lobby','playing','finished','cancelled')),
 winner_id uuid references auth.users(id) on delete set null, created_at timestamptz not null default now()
);
create table if not exists public.arena_cup_entries(
 code text not null references public.arena_cups(code) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,
 seed integer not null check(seed between 1 and 8),display_name text not null check(length(display_name) between 1 and 30),primary key(code,user_id),unique(code,seed)
);
create table if not exists public.arena_cup_matches(
 code text not null references public.arena_cups(code) on delete cascade,round integer not null check(round between 1 and 3),
 slot integer not null check(slot between 1 and 4),
 a uuid references auth.users(id) on delete set null,b uuid references auth.users(id) on delete set null,
 winner uuid references auth.users(id) on delete set null,room_code text unique references public.arena_rooms(code) on delete set null,
 game_scores jsonb,primary key(code,round,slot)
);
alter table public.arena_cups enable row level security;
alter table public.arena_cup_entries enable row level security;
alter table public.arena_cup_matches enable row level security;
revoke all on public.arena_cups,public.arena_cup_entries,public.arena_cup_matches from anon,authenticated;

create or replace function public.arena_cup_sync(p_code text) returns void
language plpgsql security definer set search_path='' as $$
declare m record; win uuid; side0 uuid; side1 uuid;
begin
 perform 1 from public.arena_cups where code=p_code and status='playing' for update;
 if not found then return;end if;
 for m in select cm.*,r.winning_side,r.game_scores as receipt_scores from public.arena_cup_matches cm
 join public.arena_match_receipts r on r.code=cm.room_code where cm.code=p_code and cm.winner is null and cm.a is not null and cm.b is not null order by cm.round,cm.slot loop
  select user_id into side0 from public.arena_members where code=m.room_code and slot=0;
  select user_id into side1 from public.arena_members where code=m.room_code and slot=1;
  if side0 is null or side1 is null or not ((side0=m.a and side1=m.b) or (side0=m.b and side1=m.a)) then continue;end if;
  win:=case when m.winning_side=0 then side0 else side1 end;
  update public.arena_cup_matches set winner=win,game_scores=case when side0=m.a then m.receipt_scores else
   (select jsonb_agg(jsonb_build_array(value->1,value->0) order by ord) from jsonb_array_elements(m.receipt_scores) with ordinality x(value,ord)) end
   where code=p_code and round=m.round and slot=m.slot and winner is null;
  update public.arena_rooms set status='closed' where code=m.room_code and status<>'closed';
  if m.round=3 then update public.arena_cups set status='finished',winner_id=win where code=p_code;
  elsif m.slot%2=1 then update public.arena_cup_matches set a=win where code=p_code and round=m.round+1 and slot=(m.slot+1)/2;
  else update public.arena_cup_matches set b=win where code=p_code and round=m.round+1 and slot=(m.slot+1)/2;end if;
 end loop;
end $$;
revoke execute on function public.arena_cup_sync(text) from public,anon,authenticated;

create or replace function public.arena_cup_state(p_code text) returns jsonb
language sql stable security definer set search_path='' as $$
select jsonb_build_object('code',c.code,'owner',c.owner_id,'target',c.target,'status',c.status,'winner',c.winner_id,'you',auth.uid(),
'entries',(select coalesce(jsonb_agg(jsonb_build_object('id',e.user_id,'seed',e.seed,'name',e.display_name) order by e.seed),'[]'::jsonb) from public.arena_cup_entries e where e.code=c.code),
'matches',(select coalesce(jsonb_agg(jsonb_build_object('round',m.round,'slot',m.slot,'a',m.a,'b',m.b,'winner',m.winner,'scores',m.game_scores,
'room',case when auth.uid() in(m.a,m.b) then m.room_code else null end,'roomActive',m.room_code is not null and exists(select 1 from public.arena_rooms r where r.code=m.room_code and r.status<>'closed')) order by m.round,m.slot),'[]'::jsonb) from public.arena_cup_matches m where m.code=c.code),'ranked',false)
from public.arena_cups c where c.code=p_code and exists(select 1 from public.arena_cup_entries e where e.code=c.code and e.user_id=auth.uid())
$$;
revoke execute on function public.arena_cup_state(text) from public,anon,authenticated;

create or replace function public.arena_cup_action(p_action text,p_code text default null,p_name text default 'Guest',p_target integer default 21) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();c public.arena_cups;m public.arena_cup_matches;code_ text:=p_code;free_seed int;attempts int:=0;i int;room_ text;person uuid;old_room text;
begin
 if uid is null then raise exception 'Sign in first';end if;
 if p_action not in('create','join','get','start','open','leave','cancel') then raise exception 'Invalid cup action';end if;
 -- Expire old stalled cups without removing records.
 update public.arena_cups set status='cancelled' where status in('lobby','playing') and created_at<now()-interval '24 hours';
 if p_action in('create','join') then
  perform pg_advisory_xact_lock(hashtext('cup:'||uid::text)::bigint);
  if exists(select 1 from public.arena_cup_entries e join public.arena_cups cc on cc.code=e.code where e.user_id=uid and cc.status in('lobby','playing') and (p_action='create' or cc.code<>p_code)) then raise exception 'Leave or finish your existing cup first';end if;
 end if;
 if p_action='create' then
  if p_target not in(7,15,21) then raise exception 'Invalid points target';end if;
  loop
   attempts:=attempts+1;if attempts>20 then raise exception 'Cup code unavailable';end if;
   code_:=lpad(floor(random()*1000000)::int::text,6,'0');
   insert into public.arena_cups(code,owner_id,target) values(code_,uid,p_target) on conflict do nothing;exit when found;
  end loop;
  insert into public.arena_cup_entries values(code_,uid,1,left(coalesce(nullif(trim(p_name),''),'Guest'),30));
  return public.arena_cup_state(code_);
 end if;
 select * into c from public.arena_cups where code=code_ for update;
 if not found then raise exception 'Cup unavailable';end if;
 if p_action='join' then
  if exists(select 1 from public.arena_cup_entries where code=code_ and user_id=uid) then return public.arena_cup_state(code_);end if;
  if c.status<>'lobby' then raise exception 'Cup registration closed';end if;
  select min(s) into free_seed from generate_series(1,8) s where not exists(select 1 from public.arena_cup_entries where code=code_ and seed=s);
  if free_seed is null then raise exception 'Cup is full';end if;
  insert into public.arena_cup_entries values(code_,uid,free_seed,left(coalesce(nullif(trim(p_name),''),'Guest'),30));
  return public.arena_cup_state(code_);
 end if;
 if not exists(select 1 from public.arena_cup_entries where code=code_ and user_id=uid) then raise exception 'Not a cup participant';end if;
 if p_action='leave' then
  if c.status<>'lobby' or c.owner_id=uid then raise exception 'Only non-organizers can leave the registration lobby';end if;
  delete from public.arena_cup_entries where code=code_ and user_id=uid;return null;
 elsif p_action='cancel' then
  if c.owner_id<>uid or c.status not in('lobby','playing') then raise exception 'Only organizer can cancel an active cup';end if;
  update public.arena_cups set status='cancelled' where code=code_;return public.arena_cup_state(code_);
 elsif p_action='start' then
  if c.owner_id<>uid or c.status<>'lobby' then raise exception 'Only organizer can start the lobby';end if;
  if (select count(*) from public.arena_cup_entries where code=code_)<>8 then raise exception 'Exactly eight participants required';end if;
  insert into public.arena_cup_matches(code,round,slot,a,b)
  select code_,1,seed_pair.slot,ea.user_id,eb.user_id from (values(1,1,8),(2,4,5),(3,2,7),(4,3,6)) seed_pair(slot,a,b)
  join public.arena_cup_entries ea on ea.code=code_ and ea.seed=seed_pair.a join public.arena_cup_entries eb on eb.code=code_ and eb.seed=seed_pair.b;
  insert into public.arena_cup_matches(code,round,slot) values(code_,2,1),(code_,2,2),(code_,3,1);
  update public.arena_cups set status='playing' where code=code_;return public.arena_cup_state(code_);
 end if;
 perform public.arena_cup_sync(code_);
 if p_action='get' then return public.arena_cup_state(code_);end if;
 select * into c from public.arena_cups where code=code_;
 if c.status<>'playing' then raise exception 'Cup is not playing';end if;
 select * into m from public.arena_cup_matches where code=code_ and uid in(a,b) and a is not null and b is not null and winner is null order by round limit 1 for update;
 if not found then raise exception 'No playable match assigned';end if;
 if m.room_code is not null then
  perform public.arena_expire_room(m.room_code);
  if exists(select 1 from public.arena_rooms where code=m.room_code and status<>'closed') then return public.arena_cup_state(code_);end if;
 end if;
 -- Serialize room ownership with the same per-user lock used by casual joins.
 for person in select x from unnest(array[m.a,m.b]) x order by x loop
  perform pg_advisory_xact_lock(hashtext(person::text)::bigint);
  for old_room in select am.code from public.arena_members am join public.arena_rooms ar on ar.code=am.code where am.user_id=person and ar.status<>'closed' order by am.code loop perform public.arena_expire_room(old_room);end loop;
  if exists(select 1 from public.arena_members am join public.arena_rooms ar on ar.code=am.code where am.user_id=person and ar.status<>'closed') then raise exception 'Both players must leave other active rooms first';end if;
 end loop;
 attempts:=0;
 loop
  attempts:=attempts+1;if attempts>20 then raise exception 'Room code unavailable';end if;
  room_:=lpad(floor(random()*1000000)::int::text,6,'0');
  insert into public.arena_rooms(code,host_id,mode,options,is_public) values(room_,uid,'singles',jsonb_build_object('target',c.target,'games',1,'difficulty',1,'footwork','manual','cupCode',code_),false) on conflict do nothing;exit when found;
 end loop;
 insert into public.arena_members(code,user_id,slot,display_name,ready,last_seen)
 select room_,e.user_id,case when e.user_id=uid then 0 else 1 end,e.display_name,false,now() from public.arena_cup_entries e where e.code=code_ and e.user_id in(m.a,m.b);
 update public.arena_cup_matches set room_code=room_ where code=code_ and round=m.round and slot=m.slot;
 return public.arena_cup_state(code_);
end $$;
revoke execute on function public.arena_cup_action(text,text,text,integer) from public,anon;
grant execute on function public.arena_cup_action(text,text,text,integer) to authenticated;
