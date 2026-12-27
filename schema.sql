-- Apply once to a dedicated Supabase project; enable anonymous sign-ins in Auth.
create table public.arena_rooms (
 code text primary key check(code ~ '^[0-9]{6}$'),
 host_id uuid not null references auth.users(id) on delete cascade,
 mode text not null check(mode in ('singles','doubles')),
 options jsonb not null default '{}',
 is_public boolean not null default false,
 status text not null default 'lobby' check(status in ('lobby','playing','closed')),
 created_at timestamptz not null default now()
);
create table public.arena_members (
 code text not null references public.arena_rooms(code) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 slot integer not null check(slot between 0 and 3),
 display_name text not null check(char_length(display_name) between 1 and 30),
 ready boolean not null default false,
 primary key(code,user_id), unique(code,slot)
);
alter table public.arena_rooms enable row level security;
alter table public.arena_members enable row level security;
revoke all on public.arena_rooms, public.arena_members from anon, authenticated;

create function public.arena_room_json(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('code',r.code,'mode',r.mode,'options',r.options,'status',r.status,
 'isPublic',r.is_public,'host',r.host_id,'members',
 (select coalesce(jsonb_agg(jsonb_build_object('id',m.user_id,'slot',m.slot,'name',m.display_name,'ready',m.ready) order by m.slot),'[]'::jsonb)
 from public.arena_members m where m.code=r.code))
 from public.arena_rooms r where r.code=p_code
 and exists(select 1 from public.arena_members m where m.code=r.code and m.user_id=auth.uid())
$$;

create function public.arena_create_room(p_mode text,p_options jsonb,p_display_name text,p_public boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 if p_mode not in ('singles','doubles') then raise exception 'Invalid mode'; end if;
 if octet_length(p_options::text)>2048 then raise exception 'Options too large'; end if;
 -- A guest can own at most one active room.
 if exists(select 1 from public.arena_rooms where host_id=auth.uid() and status<>'closed') then
   raise exception 'Leave existing room first'; end if;
 loop
 c:=lpad(floor(random()*1000000)::int::text,6,'0');
 insert into public.arena_rooms(code,host_id,mode,options,is_public) values(c,auth.uid(),p_mode,coalesce(p_options,'{}'),p_public) on conflict do nothing;
 exit when found;
 end loop;
 insert into public.arena_members values(c,auth.uid(),0,left(coalesce(nullif(trim(p_display_name),''),'Guest'),30),false);
 return public.arena_room_json(c);
end $$;

create function public.arena_join_room(p_code text,p_display_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.arena_rooms; s integer;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 select * into r from public.arena_rooms where code=p_code for update;
 if not found or r.status='closed' then raise exception 'Room not available'; end if;
 if exists(select 1 from public.arena_members where code=p_code and user_id=auth.uid()) then return public.arena_room_json(p_code); end if;
 if r.status<>'lobby' then raise exception 'Match already started'; end if;
 select min(i) into s from generate_series(1,case when r.mode='singles' then 1 else 3 end) i
 where not exists(select 1 from public.arena_members where code=p_code and slot=i);
 if s is null then raise exception 'Room is full'; end if;
 insert into public.arena_members values(p_code,auth.uid(),s,left(coalesce(nullif(trim(p_display_name),''),'Guest'),30),false);
 return public.arena_room_json(p_code);
end $$;

create function public.arena_set_ready(p_code text,p_ready boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
 perform 1 from public.arena_rooms where code=p_code and status='lobby' for update;
 if not found then raise exception 'Lobby unavailable'; end if;
 update public.arena_members set ready=p_ready where code=p_code and user_id=auth.uid();
 if not found then raise exception 'Not in room'; end if;
 return public.arena_room_json(p_code);
end $$;

create function public.arena_start_room(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.arena_rooms; n int;
begin
 select * into r from public.arena_rooms where code=p_code and host_id=auth.uid() and status='lobby' for update;
 if not found then raise exception 'Only host can start lobby'; end if;
 select count(*) into n from public.arena_members where code=p_code and ready;
 if n <> (case when r.mode='singles' then 2 else 4 end) then raise exception 'Every player must be ready'; end if;
 update public.arena_rooms set status='playing' where code=p_code;
 return public.arena_room_json(p_code);
end $$;

create function public.arena_leave_room(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.arena_rooms;
begin
 select * into r from public.arena_rooms where code=p_code for update;
 if not exists(select 1 from public.arena_members where code=p_code and user_id=auth.uid()) then return; end if;
 if r.host_id=auth.uid() or r.status='playing' then
 update public.arena_rooms set status='closed' where code=p_code;
 else
 delete from public.arena_members where code=p_code and user_id=auth.uid();
 end if;
end $$;

create function public.arena_matchmake(p_mode text,p_options jsonb,p_display_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.arena_rooms;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 select * into r from public.arena_rooms a where a.status='lobby' and a.mode=p_mode and a.options=coalesce(p_options,'{}') and a.is_public and a.host_id<>auth.uid()
 and a.created_at>now()-interval '30 minutes'
 and (select count(*) from public.arena_members m where m.code=a.code)<case when a.mode='singles' then 2 else 4 end
 and not exists(select 1 from public.arena_members m where m.code=a.code and m.user_id=auth.uid())
 order by a.created_at limit 1 for update skip locked;
 if found then return public.arena_join_room(r.code,p_display_name); end if;
 return public.arena_create_room(p_mode,p_options,p_display_name,true);
end $$;

-- Separate private topic per guest slot: a guest cannot impersonate other slots.
-- Host alone broadcasts snapshots. Guests may listen but cannot send states.
create function public.arena_realtime_allowed(p_topic text,p_write boolean) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists (
 select 1 from public.arena_members m join public.arena_rooms r on r.code=m.code
 where m.user_id=auth.uid() and r.status<>'closed'
 and (
   (p_topic='arena:'||r.code||':state' and (not p_write or m.slot=0))
   or (p_topic ~ '^arena:[0-9]{6}:input:[123]$' and split_part(p_topic,':',2)=r.code
      and (case when p_write then m.slot in (1,2,3) and split_part(p_topic,':',4)=m.slot::text else m.slot=0 or split_part(p_topic,':',4)=m.slot::text end))
 ))
$$;
create policy "arena private broadcast receive" on realtime.messages for select to authenticated
 using (extension='broadcast' and public.arena_realtime_allowed(realtime.topic(),false));
create policy "arena private broadcast send" on realtime.messages for insert to authenticated
 with check (extension='broadcast' and public.arena_realtime_allowed(realtime.topic(),true));

revoke execute on function public.arena_room_json(text),public.arena_create_room(text,jsonb,text,boolean),public.arena_join_room(text,text),public.arena_set_ready(text,boolean),public.arena_start_room(text),public.arena_leave_room(text),public.arena_matchmake(text,jsonb,text),public.arena_realtime_allowed(text,boolean) from public,anon;
grant execute on function public.arena_room_json(text),public.arena_create_room(text,jsonb,text,boolean),public.arena_join_room(text,text),public.arena_set_ready(text,boolean),public.arena_start_room(text),public.arena_leave_room(text),public.arena_matchmake(text,jsonb,text),public.arena_realtime_allowed(text,boolean) to authenticated;
