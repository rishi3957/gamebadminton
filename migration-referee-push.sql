-- STAGED ONLY, after migration-referee-storage.sql. One trusted push worker per
-- experimental room. A dead worker cannot be replaced by a new match using
-- an older checkpoint: abandon the match rather than roll a visible score back.
create table if not exists public.arena_referee_workers(
 code text primary key references public.arena_rooms(code) on delete cascade,
 owner uuid not null, claimed_at timestamptz not null default now(),
 heartbeat_at timestamptz not null default now()
);
alter table public.arena_referee_workers enable row level security;
revoke all on public.arena_referee_workers from public,anon,authenticated;
create or replace function public.arena_referee_claim_worker(p_code text,p_owner uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare allowed boolean;
begin
 select options->>'refereeExperimental'='true' and options->>'refereeTransport'='push' and public.arena_referee_permitted(p_code,'push') into allowed
 from public.arena_rooms where code=p_code and status='playing' for update;
 if allowed is distinct from true then return false;end if;
 insert into public.arena_referee_workers(code,owner) values(p_code,p_owner) on conflict(code) do nothing;
 return exists(select 1 from public.arena_referee_workers where code=p_code and owner=p_owner);
end $$;
create or replace function public.arena_referee_worker_heartbeat(p_code text,p_owner uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update public.arena_referee_workers w set heartbeat_at=now()
 where w.code=p_code and w.owner=p_owner and public.arena_referee_permitted(p_code,'push') and exists(select 1 from public.arena_rooms r where r.code=p_code and r.status='playing');
 return found;
end $$;
create or replace function public.arena_referee_abort_worker(p_code text,p_owner uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.arena_referee_workers w where w.code=p_code and w.owner=p_owner) then return false;end if;
 update public.arena_referee_sessions set status='aborted',updated_at=now() where code=p_code and status='active';
 return found;
end $$;
revoke execute on function public.arena_referee_claim_worker(text,uuid),public.arena_referee_worker_heartbeat(text,uuid),public.arena_referee_abort_worker(text,uuid) from public,anon,authenticated;
grant execute on function public.arena_referee_claim_worker(text,uuid),public.arena_referee_worker_heartbeat(text,uuid),public.arena_referee_abort_worker(text,uuid) to service_role;
