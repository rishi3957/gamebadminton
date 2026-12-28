-- STAGED ONLY. Verify actual trusted hosted transport and account identity
-- before enabling. Direct signup auto-confirms Auth.email_confirmed_at; it is
-- NOT proof of mailbox ownership. An independent server-only identity
-- attestation is mandatory. No rating from consensus or casual play.
-- Policy rows default false; only the project operator can enable. Authenticated
-- players must explicitly consent to a rated pilot before the referee starts.
create table if not exists public.arena_ranked_policy(
 mode text primary key check(mode in('singles','doubles')),enabled boolean not null default false
);
insert into public.arena_ranked_policy(mode,enabled) values('singles',false),('doubles',false) on conflict do nothing;
create table if not exists public.arena_ranked_identities(
 user_id uuid primary key references auth.users(id) on delete cascade,
 verified_email text not null,method text not null check(method in('mailbox_challenge','operator_verified')),
 verified_at timestamptz not null default now(),revoked_at timestamptz
);
create table if not exists public.arena_ranked_consents(
 code text not null references public.arena_rooms(code) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,slot integer not null,
 consented_at timestamptz not null default now(),primary key(code,user_id)
);
create table if not exists public.arena_ranked_admissions(
 code text primary key references public.arena_rooms(code) on delete cascade,mode text not null,
 roster jsonb not null,admitted_at timestamptz not null default now()
);
create table if not exists public.arena_ranked_ratings(
 mode text not null check(mode in('singles','doubles')),user_id uuid not null references auth.users(id) on delete cascade,
 alias text not null,rating integer not null default 1000,played integer not null default 0,wins integer not null default 0,
 updated_at timestamptz not null default now(),primary key(mode,user_id)
);
create table if not exists public.arena_ranked_applied(
 code text primary key references public.arena_rooms(code) on delete cascade,mode text not null,
 digest text not null,game_scores jsonb not null,winning_side integer not null,changes jsonb not null,
 applied_at timestamptz not null default now()
);
alter table public.arena_ranked_policy enable row level security;
alter table public.arena_ranked_identities enable row level security;
alter table public.arena_ranked_consents enable row level security;
alter table public.arena_ranked_admissions enable row level security;
alter table public.arena_ranked_ratings enable row level security;
alter table public.arena_ranked_applied enable row level security;
revoke all on public.arena_ranked_policy,public.arena_ranked_identities,public.arena_ranked_consents,public.arena_ranked_admissions,public.arena_ranked_ratings,public.arena_ranked_applied from public,anon,authenticated;
-- A service operator may attest only AFTER separately verifying ownership of
-- this exact current mailbox (e.g. a genuine challenge). The Auth confirmation
-- timestamp is auto-populated with confirmation disabled and is not sufficient.
-- No user-accessible endpoint can grant this attestation.
create or replace function public.arena_ranked_attest_identity(p_user uuid,p_email text,p_method text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_method not in('mailbox_challenge','operator_verified') or p_method is null or p_email is null or nullif(trim(p_email),'') is null then return false;end if;
 if not exists(select 1 from auth.users u where u.id=p_user and coalesce(u.is_anonymous,true)=false and u.email_confirmed_at is not null and lower(trim(u.email))=lower(trim(p_email))) then return false;end if;
 insert into public.arena_ranked_identities(user_id,verified_email,method) values(p_user,lower(trim(p_email)),p_method)
 on conflict(user_id) do update set verified_email=excluded.verified_email,method=excluded.method,verified_at=now(),revoked_at=null;
 return true;
end $$;
create or replace function public.arena_ranked_revoke_identity(p_user uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update public.arena_ranked_identities set revoked_at=now() where user_id=p_user and revoked_at is null;
 return found;
end $$;
create or replace function public.arena_ranked_identity(p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u join public.arena_ranked_identities i on i.user_id=u.id
 where u.id=p_user and coalesce(u.is_anonymous,true)=false and u.email_confirmed_at is not null
 and i.revoked_at is null and i.verified_email=lower(trim(u.email)))
$$;
create or replace function public.arena_ranked_consent(p_code text,p_accept boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare member_slot integer; r public.arena_rooms;u uuid:=auth.uid();
begin
 if u is null then return false;end if;
 select * into r from public.arena_rooms where code=p_code and status in('lobby','playing') for update;
 if not found or r.options->>'rankedPilot' is distinct from 'true' or not exists(select 1 from public.arena_ranked_policy p where p.mode=r.mode and enabled) then return false;end if;
 select slot into member_slot from public.arena_members where code=p_code and user_id=u;
 if not found or not public.arena_ranked_identity(u) or exists(select 1 from public.arena_ranked_admissions where code=p_code) or exists(select 1 from public.arena_referee_sessions where code=p_code) then return false;end if;
 if p_accept is true then
  insert into public.arena_ranked_consents(code,user_id,slot) values(p_code,u,member_slot) on conflict(code,user_id) do update set slot=excluded.slot,consented_at=now();
 else delete from public.arena_ranked_consents where code=p_code and user_id=u;end if;
 return true;
end $$;
-- Service operator admits a fully consenting exact roster before simulation.
create or replace function public.arena_ranked_admit(p_code text) returns boolean
language plpgsql security definer set search_path='' as $$
declare r public.arena_rooms;roster jsonb;
begin
 select * into r from public.arena_rooms where code=p_code and status='playing' for update;
 if not found or r.options->>'rankedPilot' is distinct from 'true' or not exists(select 1 from public.arena_ranked_policy where mode=r.mode and enabled)
 or not public.arena_referee_permitted(p_code,'push') or exists(select 1 from public.arena_referee_sessions where code=p_code) then return false;end if;
 roster:=public.arena_referee_roster(p_code);
 if jsonb_array_length(roster)<>(case when r.mode='doubles' then 4 else 2 end) then return false;end if;
 if exists(select 1 from public.arena_members m left join public.arena_ranked_consents c on c.code=m.code and c.user_id=m.user_id and c.slot=m.slot where m.code=p_code and (c.user_id is null or not public.arena_ranked_identity(m.user_id))) then return false;end if;
 insert into public.arena_ranked_admissions(code,mode,roster) values(p_code,r.mode,roster) on conflict(code) do nothing;
 return found;
end $$;
-- Independent trusted push result only. Atomic once-per-match Elo update
-- with separate singles/doubles ratings. Equal initial teams give ±16.
create or replace function public.arena_ranked_apply(p_code text,p_digest text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.arena_ranked_admissions;v public.arena_referee_verified;old public.arena_ranked_applied;
 home double precision;away double precision;expected double precision;delta integer;change_set jsonb;
begin
 select * into a from public.arena_ranked_admissions where code=p_code for update;
 if not found then return null;end if;
 select * into old from public.arena_ranked_applied where code=p_code;
 if found then
  if old.digest=p_digest then return old.changes;else return null;end if;
 end if;
 if not exists(select 1 from public.arena_ranked_policy where mode=a.mode and enabled)
 or not public.arena_referee_permitted(p_code,'push') or a.roster is distinct from public.arena_referee_roster(p_code)
 or not exists(select 1 from public.arena_referee_workers where code=p_code) then return null;end if;
 select * into v from public.arena_referee_verified where code=p_code and digest=p_digest;
 if not found or not exists(select 1 from public.arena_referee_sessions where code=p_code and status='verified') then return null;end if;
 if exists(select 1 from public.arena_members m where m.code=p_code and not public.arena_ranked_identity(m.user_id)) then return null;end if;
 -- Insert and lock in canonical ID order so concurrent ratings across rooms
 -- cannot independently overwrite a player's rating.
 insert into public.arena_ranked_ratings(mode,user_id,alias)
 select a.mode,m.user_id,left(coalesce(nullif(trim(m.display_name),''),'Player'),30)
 from public.arena_members m where m.code=p_code order by m.user_id on conflict(mode,user_id) do nothing;
 perform 1 from public.arena_ranked_ratings t join public.arena_members m on m.user_id=t.user_id
 where m.code=p_code and t.mode=a.mode order by t.user_id for update of t;
 select avg(t.rating) filter(where m.slot%2=0),avg(t.rating) filter(where m.slot%2=1) into home,away
 from public.arena_ranked_ratings t join public.arena_members m on m.user_id=t.user_id where m.code=p_code and t.mode=a.mode;
 if home is null or away is null then return null;end if;
 expected:=1/(1+power(10.0,(away-home)/400.0));
 delta:=round(32*((case when v.winning_side=0 then 1 else 0 end)-expected));
 select jsonb_agg(jsonb_build_object('slot',m.slot,'before',t.rating,'after',t.rating+(case when m.slot%2=0 then delta else -delta end),'delta',case when m.slot%2=0 then delta else -delta end) order by m.slot)
 into change_set from public.arena_ranked_ratings t join public.arena_members m on m.user_id=t.user_id where m.code=p_code and t.mode=a.mode;
 update public.arena_ranked_ratings t set
 rating=t.rating+case when m.slot%2=0 then delta else -delta end,
 played=t.played+1,wins=t.wins+case when m.slot%2=v.winning_side then 1 else 0 end,
 alias=left(coalesce(nullif(trim(m.display_name),''),'Player'),30),updated_at=now()
 from public.arena_members m where m.code=p_code and m.user_id=t.user_id and t.mode=a.mode;
 insert into public.arena_ranked_applied(code,mode,digest,game_scores,winning_side,changes) values(p_code,a.mode,p_digest,v.game_scores,v.winning_side,change_set);
 return change_set;
end $$;
-- Privacy conscious public-facing read: authenticated players only, alias
-- intentionally chosen in consented room, no emails or account identifiers.
create or replace function public.arena_ranked_leaderboard(p_mode text,p_limit integer default 50) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when auth.uid() is null or not exists(select 1 from public.arena_ranked_policy where mode=p_mode and enabled) then '[]'::jsonb else
 coalesce((select jsonb_agg(jsonb_build_object('alias',r.alias,'rating',r.rating,'wins',r.wins,'played',r.played) order by r.rating desc,r.wins desc,r.alias)
 from(select alias,rating,wins,played from public.arena_ranked_ratings where mode=p_mode order by rating desc,wins desc,alias limit greatest(1,least(100,coalesce(p_limit,50)))) r),'[]'::jsonb) end
$$;
create or replace function public.arena_ranked_mine(p_mode text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('mode',r.mode,'rating',r.rating,'played',r.played,'wins',r.wins)
 from public.arena_ranked_ratings r where r.user_id=auth.uid() and r.mode=p_mode
 and exists(select 1 from public.arena_ranked_policy p where p.mode=p_mode and p.enabled)
$$;
revoke execute on function public.arena_ranked_attest_identity(uuid,text,text),public.arena_ranked_revoke_identity(uuid),public.arena_ranked_identity(uuid),public.arena_ranked_consent(text,boolean),public.arena_ranked_admit(text),public.arena_ranked_apply(text,text),public.arena_ranked_leaderboard(text,integer),public.arena_ranked_mine(text) from public,anon,authenticated;
grant execute on function public.arena_ranked_consent(text,boolean),public.arena_ranked_leaderboard(text,integer),public.arena_ranked_mine(text) to authenticated;
grant execute on function public.arena_ranked_attest_identity(uuid,text,text),public.arena_ranked_revoke_identity(uuid),public.arena_ranked_admit(text),public.arena_ranked_apply(text,text) to service_role;
