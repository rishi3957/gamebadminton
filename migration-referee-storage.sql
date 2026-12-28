-- STAGED ONLY: server-owned referee state and append-only canonical inputs.
-- Do not enable ranked until a trusted authenticated gateway is deployed.
-- Service-role RPCs are intentionally inaccessible to browser roles.
-- A player-controlled room JSON flag is not permission to use the trusted
-- infrastructure. A service operator must separately admit a specific full
-- roster and transport for a short test window. Never grant browser roles.
create table if not exists public.arena_referee_allowlist(
 code text primary key references public.arena_rooms(code) on delete cascade,
 transport text not null check(transport in('http','push')),
 roster jsonb not null,expires_at timestamptz not null,
 revoked boolean not null default false,created_at timestamptz not null default now()
);
alter table public.arena_referee_allowlist enable row level security;
revoke all on public.arena_referee_allowlist from public,anon,authenticated;
create or replace function public.arena_referee_roster(p_code text) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_array(slot,user_id) order by slot),'[]'::jsonb)
 from public.arena_members where code=p_code
$$;
create or replace function public.arena_referee_admit(p_code text,p_transport text,p_minutes integer) returns boolean
language plpgsql security definer set search_path='' as $$
declare r public.arena_rooms;roster jsonb;
begin
 if p_transport not in('http','push') or p_minutes is null or p_minutes not between 1 and 30 then return false;end if;
 select * into r from public.arena_rooms where code=p_code and status='playing' for update;
 if not found then return false;end if;
 if r.options->>'refereeExperimental' is distinct from 'true' or coalesce(r.options->>'refereeTransport','http')<>p_transport then return false;end if;
 roster:=public.arena_referee_roster(p_code);
 if jsonb_array_length(roster)<>(case when r.mode='doubles' then 4 else 2 end) then return false;end if;
 insert into public.arena_referee_allowlist(code,transport,roster,expires_at) values(p_code,p_transport,roster,clock_timestamp()+make_interval(mins=>p_minutes)) on conflict(code) do nothing;
 return found;
end $$;
create or replace function public.arena_referee_permitted(p_code text,p_transport text default null) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.arena_referee_allowlist g join public.arena_rooms r on r.code=g.code
 where g.code=p_code and not g.revoked and g.expires_at>clock_timestamp() and r.status='playing'
 and (p_transport is null or g.transport=p_transport) and g.roster=public.arena_referee_roster(p_code))
$$;
create or replace function public.arena_referee_revoke(p_code text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update public.arena_referee_allowlist set revoked=true where code=p_code and not revoked;
 return found;
end $$;
revoke execute on function public.arena_referee_roster(text),public.arena_referee_admit(text,text,integer),public.arena_referee_permitted(text,text),public.arena_referee_revoke(text) from public,anon,authenticated;
grant execute on function public.arena_referee_admit(text,text,integer),public.arena_referee_permitted(text,text),public.arena_referee_revoke(text) to service_role;
create table if not exists public.arena_referee_sessions(
 code text primary key references public.arena_rooms(code) on delete cascade,
 version bigint not null default 0, tick integer not null default 0,
 checkpoint jsonb not null, event_count integer not null default 0,
 status text not null default 'active' check(status in('active','finished','verified','aborted')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table if not exists public.arena_referee_events(
 code text not null references public.arena_referee_sessions(code) on delete cascade,
 ordinal integer not null,tick integer not null check(tick>=0),slot integer not null check(slot between 0 and 3),
 seq bigint not null check(seq>0),event jsonb not null,primary key(code,ordinal),unique(code,slot,seq)
);
create table if not exists public.arena_referee_verified(
 code text primary key references public.arena_referee_sessions(code) on delete cascade,
 digest text not null check(digest ~ '^[0-9a-f]{64}$'),game_scores jsonb not null,winning_side integer not null check(winning_side in(0,1)),
 verified_at timestamptz not null default now(),ranked boolean not null default false check(not ranked)
);
alter table public.arena_referee_sessions enable row level security;
alter table public.arena_referee_events enable row level security;
alter table public.arena_referee_verified enable row level security;
revoke all on public.arena_referee_sessions,public.arena_referee_events,public.arena_referee_verified from public,anon,authenticated;
-- Trusted gateway verifies Supabase JWT before passing its user ID.
create or replace function public.arena_referee_access(p_code text,p_user uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('code',r.code,'slot',m.slot,'mode',r.mode,'options',r.options,'roomStatus',r.status,'serverTime',clock_timestamp(),'admitted',public.arena_referee_permitted(r.code,coalesce(r.options->>'refereeTransport','http')),
 'verifiedResult',case when v.code is null or not public.arena_referee_permitted(r.code) then null else jsonb_build_object('digest',v.digest,'gameScores',v.game_scores,'winningSide',v.winning_side,'ranked',v.ranked) end,
 'session',case when s.code is null or not public.arena_referee_permitted(r.code) then null else jsonb_build_object('version',s.version,'tick',s.tick,'checkpoint',s.checkpoint,'eventCount',s.event_count,'status',s.status,'createdAt',s.created_at,'updatedAt',s.updated_at) end)
 from public.arena_rooms r join public.arena_members m on m.code=r.code and m.user_id=p_user left join public.arena_referee_sessions s on s.code=r.code left join public.arena_referee_verified v on v.code=r.code where r.code=p_code
$$;
create or replace function public.arena_referee_init(p_code text,p_checkpoint jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare r public.arena_rooms;v bigint; header jsonb;
begin
 select * into r from public.arena_rooms where code=p_code and status='playing' for update;
 if not found or not public.arena_referee_permitted(p_code,coalesce(r.options->>'refereeTransport','http')) then raise exception 'Room not admitted';end if;
 if (select count(*) from public.arena_members where code=p_code)<>(case when r.mode='doubles' then 4 else 2 end) then raise exception 'Roster incomplete';end if;
 header:=p_checkpoint->'header';
 if p_checkpoint->>'version' is distinct from '1' or p_checkpoint->>'tick' is distinct from '0' or p_checkpoint->>'phase' is distinct from 'ready'
 or p_checkpoint->'ledger'->>'eventCount' is distinct from '0' or header->>'mode' is distinct from r.mode
 or header->>'target' is distinct from (case when r.options->>'target' in('7','15','21') then r.options->>'target' else '21' end)
 or header->>'games' is distinct from (case when r.options->>'games'='3' then '3' else '1' end)
 or header->>'physicsVersion' is distinct from 'arena-fixed-60-v1' or octet_length(p_checkpoint::text)>200000 then raise exception 'Invalid referee initialization';end if;
 insert into public.arena_referee_sessions(code,checkpoint) values(p_code,p_checkpoint) on conflict(code) do nothing;
 select version into v from public.arena_referee_sessions where code=p_code;return v;
end $$;
-- Compare-and-swap. The gateway computes deterministic physics independently
-- from the previous checkpoint. Concurrent clients cannot overwrite newer state.
create or replace function public.arena_referee_commit(p_code text,p_version bigint,p_checkpoint jsonb,p_events jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare s public.arena_referee_sessions;e jsonb;new_tick int;n int;i int:=0;max_slot int;new_status text;
begin
 select * into s from public.arena_referee_sessions where code=p_code for update;
 if not found or s.version is distinct from p_version or s.status<>'active' or not public.arena_referee_permitted(p_code) then return null;end if;
 if p_checkpoint->>'version' is distinct from '1' or p_checkpoint->'header' is distinct from s.checkpoint->'header'
 or p_checkpoint->>'matchId' is distinct from s.checkpoint->>'matchId'
 or coalesce(p_checkpoint->>'tick','')!~'^[0-9]{1,6}$' or jsonb_typeof(p_events) is distinct from 'array' or octet_length(p_checkpoint::text)>200000 or octet_length(p_events::text)>65000 then raise exception 'Invalid checkpoint';end if;
 new_tick:=(p_checkpoint->>'tick')::int;n:=jsonb_array_length(p_events);max_slot:=case when s.checkpoint->'header'->>'mode'='doubles' then 3 else 1 end;
 if new_tick<s.tick or new_tick>72000 or new_tick-s.tick>600 or n>128 or s.event_count+n>48000 or p_checkpoint->'ledger'->>'eventCount' is distinct from (s.event_count+n)::text then raise exception 'Invalid transition bounds';end if;
 for e in select value from jsonb_array_elements(p_events) loop
  if (e->>'tick')!~'^[0-9]{1,6}$' or (e->>'slot')!~'^[0-3]$' or (e->>'seq')!~'^[0-9]{1,15}$' or (e->>'tick')::int not between s.tick and new_tick or (e->>'slot')::int>max_slot then raise exception 'Invalid canonical input';end if;
  i:=i+1;insert into public.arena_referee_events values(p_code,s.event_count+i,(e->>'tick')::int,(e->>'slot')::int,(e->>'seq')::bigint,e);
 end loop;
 new_status:=case when p_checkpoint->>'phase'='result' then 'finished' else 'active' end;
 update public.arena_referee_sessions set checkpoint=p_checkpoint,tick=new_tick,event_count=s.event_count+n,version=s.version+1,status=new_status,updated_at=now() where code=p_code;return s.version+1;
end $$;
create or replace function public.arena_referee_read_events(p_code text) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(event order by ordinal),'[]'::jsonb) from public.arena_referee_events where code=p_code
$$;
-- After independent replay of the trusted input stream only. Ranked remains
-- false even for verified development results until gateway/identity rollout.
create or replace function public.arena_referee_verify(p_code text,p_version bigint,p_digest text,p_scores jsonb,p_winner integer) returns boolean
language plpgsql security definer set search_path='' as $$
declare s public.arena_referee_sessions;w int;
begin
 select * into s from public.arena_referee_sessions where code=p_code for update;
 if not found or s.version is distinct from p_version or s.status<>'finished' or not public.arena_referee_permitted(p_code) then return false;end if;
 w:=case when (s.checkpoint->'gamesWon'->>0)::int>(s.checkpoint->'gamesWon'->>1)::int then 0 else 1 end;
 if p_winner<>w or p_scores is distinct from s.checkpoint->'gameScores' or p_digest!~'^[0-9a-f]{64}$' then raise exception 'Verified result mismatch';end if;
 insert into public.arena_referee_verified(code,digest,game_scores,winning_side) values(p_code,p_digest,p_scores,p_winner);
 update public.arena_referee_sessions set status='verified',updated_at=now() where code=p_code;return true;
end $$;
revoke execute on function public.arena_referee_access(text,uuid),public.arena_referee_init(text,jsonb),public.arena_referee_commit(text,bigint,jsonb,jsonb),public.arena_referee_read_events(text),public.arena_referee_verify(text,bigint,text,jsonb,integer) from public,anon,authenticated;
grant execute on function public.arena_referee_access(text,uuid),public.arena_referee_init(text,jsonb),public.arena_referee_commit(text,bigint,jsonb,jsonb),public.arena_referee_read_events(text),public.arena_referee_verify(text,bigint,text,jsonb,integer) to service_role;
