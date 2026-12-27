-- Additive migration for V17+ casual online matches.
-- Deploy the heartbeat-aware frontend first, then run this migration once.
-- Existing old tabs must reload. No cron required; cleanup occurs on RPC.
alter table public.arena_members add column if not exists last_seen timestamptz not null default now();
create index if not exists arena_members_last_seen_idx on public.arena_members(last_seen);
create index if not exists arena_active_rooms_idx on public.arena_rooms(host_id) where status<>'closed';

-- Keep slot mapping immutable for active rooms. Inactive members are un-readied
-- rather than replacing their slot immediately (Realtime authorisation can be
-- cached on a socket). Close expired rooms and create a fresh topic instead.
create or replace function public.arena_expire_room(p_code text) returns void
language plpgsql security definer set search_path='' as $$
declare r public.arena_rooms;
begin
 select * into r from public.arena_rooms where code=p_code and status<>'closed' for update;
 if not found then return; end if;
 if r.created_at<now()-interval '6 hours'
 or exists(select 1 from public.arena_members m where m.code=p_code and m.last_seen<now()-interval '120 seconds') then
  update public.arena_rooms set status='closed' where code=p_code;
 elsif r.status='lobby' then
  update public.arena_members set ready=false where code=p_code and last_seen<now()-interval '35 seconds' and ready;
 end if;
end $$;
revoke execute on function public.arena_expire_room(text) from public,anon,authenticated;

create function public.arena_heartbeat(p_code text,p_connected boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.arena_rooms;
begin
 if not exists(select 1 from public.arena_members m where m.code=p_code and m.user_id=auth.uid()) then return null; end if;
 perform public.arena_expire_room(p_code);
 select * into r from public.arena_rooms where code=p_code for update;
 if r.status<>'closed' then
  if p_connected then
   update public.arena_members set last_seen=now() where code=p_code and user_id=auth.uid();
  elsif r.status='lobby' then
   update public.arena_members set ready=false where code=p_code and user_id=auth.uid();
  end if;
 end if;
 return public.arena_room_json(p_code);
end $$;
revoke execute on function public.arena_heartbeat(text,boolean) from public,anon;
grant execute on function public.arena_heartbeat(text,boolean) to authenticated;

-- Expose only non-sensitive age-derived liveness for room members.
create or replace function public.arena_room_json(p_code text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('code',r.code,'mode',r.mode,'options',r.options,'status',r.status,
 'isPublic',r.is_public,'host',r.host_id,'members',
 (select coalesce(jsonb_agg(jsonb_build_object('id',m.user_id,'slot',m.slot,'name',m.display_name,'ready',m.ready and m.last_seen>=now()-interval '35 seconds',
 'connected',m.last_seen>=now()-interval '35 seconds') order by m.slot),'[]'::jsonb)
 from public.arena_members m where m.code=r.code))
 from public.arena_rooms r where r.code=p_code
 and exists(select 1 from public.arena_members m where m.code=r.code and m.user_id=auth.uid())
$$;

-- A new create/join by the same player cleans up expired existing rooms.
-- Serialize operations per anonymous identity.
create or replace function public.arena_check_existing(p_allowed text default null) returns void
language plpgsql security definer set search_path='' as $$
declare c text;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 perform pg_advisory_xact_lock(hashtext(auth.uid()::text)::bigint);
 for c in select m.code from public.arena_members m join public.arena_rooms r on r.code=m.code where m.user_id=auth.uid() and r.status<>'closed' order by m.code loop
  perform public.arena_expire_room(c);
 end loop;
 if exists(select 1 from public.arena_members m join public.arena_rooms r on r.code=m.code where m.user_id=auth.uid() and r.status<>'closed' and (p_allowed is null or r.code<>p_allowed)) then
  raise exception 'Leave existing room first';
 end if;
end $$;
revoke execute on function public.arena_check_existing(text) from public,anon,authenticated;

create or replace function public.arena_create_room(p_mode text,p_options jsonb,p_display_name text,p_public boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c text; attempts int:=0;
begin
 perform public.arena_check_existing(null);
 if p_mode not in ('singles','doubles') then raise exception 'Invalid mode'; end if;
 if octet_length(p_options::text)>2048 or jsonb_typeof(coalesce(p_options,'{}'))<>'object' then raise exception 'Invalid match options'; end if;
 loop
 attempts:=attempts+1;if attempts>20 then raise exception 'Room code unavailable; try again'; end if;
 c:=lpad(floor(random()*1000000)::int::text,6,'0');
 insert into public.arena_rooms(code,host_id,mode,options,is_public) values(c,auth.uid(),p_mode,coalesce(p_options,'{}'),p_public) on conflict do nothing;
 exit when found;
 end loop;
 insert into public.arena_members(code,user_id,slot,display_name,ready,last_seen)
 values(c,auth.uid(),0,left(coalesce(nullif(trim(p_display_name),''),'Guest'),30),false,now());
 return public.arena_room_json(c);
end $$;

create or replace function public.arena_join_room(p_code text,p_display_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.arena_rooms; s int;
begin
 perform public.arena_check_existing(p_code);
 perform public.arena_expire_room(p_code);
 select * into r from public.arena_rooms where code=p_code for update;
 if not found or r.status='closed' then raise exception 'Room not available'; end if;
 if exists(select 1 from public.arena_members where code=p_code and user_id=auth.uid()) then
  update public.arena_members set last_seen=now() where code=p_code and user_id=auth.uid();
  return public.arena_room_json(p_code);
 end if;
 if r.status<>'lobby' then raise exception 'Match already started'; end if;
 select min(i) into s from generate_series(1,case when r.mode='singles' then 1 else 3 end) i where not exists(select 1 from public.arena_members where code=p_code and slot=i);
 if s is null then raise exception 'Room is full'; end if;
 insert into public.arena_members(code,user_id,slot,display_name,ready,last_seen)
 values(p_code,auth.uid(),s,left(coalesce(nullif(trim(p_display_name),''),'Guest'),30),false,now());
 return public.arena_room_json(p_code);
end $$;

create or replace function public.arena_set_ready(p_code text,p_ready boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.arena_members m where m.code=p_code and m.user_id=auth.uid()) then raise exception 'Not in room'; end if;
 perform public.arena_expire_room(p_code);
 perform 1 from public.arena_rooms where code=p_code and status='lobby' for update;
 if not found then raise exception 'Lobby unavailable'; end if;
 update public.arena_members set ready=p_ready,last_seen=now() where code=p_code and user_id=auth.uid();
 if not found then raise exception 'Not in room'; end if;
 return public.arena_room_json(p_code);
end $$;

create or replace function public.arena_start_room(p_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.arena_rooms; n int;
begin
 perform public.arena_expire_room(p_code);
 select * into r from public.arena_rooms where code=p_code and host_id=auth.uid() and status='lobby' for update;
 if not found then raise exception 'Only host can start lobby'; end if;
 select count(*) into n from public.arena_members where code=p_code and ready and last_seen>=now()-interval '35 seconds';
 if n<>(case when r.mode='singles' then 2 else 4 end) then raise exception 'Every player must be connected and ready'; end if;
 update public.arena_rooms set status='playing' where code=p_code;
 return public.arena_room_json(p_code);
end $$;

create or replace function public.arena_matchmake(p_mode text,p_options jsonb,p_display_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.arena_rooms;
begin
 perform public.arena_check_existing(null);
 select * into r from public.arena_rooms a where a.status='lobby' and a.mode=p_mode and a.options=coalesce(p_options,'{}') and a.is_public and a.host_id<>auth.uid()
  and a.created_at>now()-interval '30 minutes'
  and (select count(*) from public.arena_members m where m.code=a.code)<case when a.mode='singles' then 2 else 4 end
  and not exists(select 1 from public.arena_members m where m.code=a.code and m.last_seen<now()-interval '35 seconds')
 order by a.created_at limit 1 for update skip locked;
 if found then return public.arena_join_room(r.code,p_display_name); end if;
 return public.arena_create_room(p_mode,p_options,p_display_name,true);
end $$;

-- Deliberate guest departures in lobby close the room rather than recycle slot.
-- This avoids a former slot-holder sending as its replacement on a stale socket.
create or replace function public.arena_leave_room(p_code text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.arena_members where code=p_code and user_id=auth.uid()) then
  update public.arena_rooms set status='closed' where code=p_code;
 end if;
end $$;
