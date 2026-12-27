-- Optional cloud saves only. Does not grant competitive authority to client stats.
begin;
create table if not exists public.arena_career_saves (
 user_id uuid primary key references auth.users(id) on delete cascade,
 state jsonb not null,
 revision bigint not null default 1 check (revision > 0),
 updated_at timestamptz not null default now(),
 constraint arena_career_state_shape check (
  jsonb_typeof(state)='object' and octet_length(state::text)<=65536
  and state ?& array['xp','coins','history','owned','cosmetics']
  and jsonb_typeof(state->'xp')='number' and jsonb_typeof(state->'coins')='number'
  and jsonb_typeof(state->'history')='array' and jsonb_array_length(state->'history')<=50
  and jsonb_typeof(state->'owned')='array'
  and jsonb_typeof(state->'cosmetics')='object')
);
alter table public.arena_career_saves enable row level security;
revoke all on table public.arena_career_saves from public, anon, authenticated;
grant select on table public.arena_career_saves to authenticated;
drop policy if exists "career read own registered save" on public.arena_career_saves;
create policy "career read own registered save" on public.arena_career_saves for select to authenticated
using (auth.uid() = user_id and coalesce(auth.jwt()->>'is_anonymous','false') <> 'true');

-- Optimistic concurrency. No blind overwrite, no user_id input; the authenticated
-- non-anonymous identity determines the *only* row a caller can ever mutate.
-- p_expected_owner is a race guard, not a destination selector.
create or replace function public.arena_career_save(p_state jsonb,p_expected_revision bigint,p_expected_owner uuid)
returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); r public.arena_career_saves;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
  raise exception 'Registered account required' using errcode='42501';
 end if;
 if p_expected_owner is distinct from u then
  raise exception 'Account changed' using errcode='42501';
 end if;
 if p_expected_revision is null or p_expected_revision < 0 then
  raise exception 'Invalid expected revision' using errcode='22023';
 end if;
 if p_state is null or jsonb_typeof(p_state)<>'object' or octet_length(p_state::text)>65536 then
  raise exception 'Invalid career save' using errcode='22023';
 end if;
 if p_expected_revision = 0 then
  insert into public.arena_career_saves(user_id,state) values(u,p_state)
   on conflict (user_id) do nothing returning * into r;
 else
  update public.arena_career_saves set state=p_state,revision=revision+1,updated_at=now()
   where user_id=u and revision=p_expected_revision returning * into r;
 end if;
 if not found then
  return jsonb_build_object('ok',false,'conflict',true);
 end if;
 return jsonb_build_object('ok',true,'state',r.state,'revision',r.revision,'updated_at',r.updated_at);
end $$;
revoke all on function public.arena_career_save(jsonb,bigint,uuid) from public, anon, authenticated;
grant execute on function public.arena_career_save(jsonb,bigint,uuid) to authenticated;
commit;
