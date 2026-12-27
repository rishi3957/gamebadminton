-- V24 additive, CASUAL result agreement. Participant consensus is NOT an
-- independent authoritative replay; no rating or prize settlement is created.
create table if not exists public.arena_result_claims (
 code text not null references public.arena_rooms(code) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 match_id text not null check(length(match_id) between 1 and 80),
 game_scores jsonb not null,
 submitted_at timestamptz not null default now(),
 primary key(code,user_id)
);
alter table public.arena_result_claims enable row level security;
revoke all on public.arena_result_claims from anon,authenticated;
create table if not exists public.arena_match_receipts (
 code text primary key references public.arena_rooms(code) on delete cascade,
 match_id text not null,
 game_scores jsonb not null,
 winning_side integer not null check(winning_side in (0,1)),
 confirmed_at timestamptz not null default now()
);
alter table public.arena_match_receipts enable row level security;
revoke all on public.arena_match_receipts from anon,authenticated;

-- Legal score and best-of format, independent of host's claimed winner.
create or replace function public.arena_validate_game_scores(p_scores jsonb,p_target integer,p_games integer) returns integer
language plpgsql immutable set search_path='' as $$
declare g jsonb; a int; b int; cap int; need int; s0 int:=0; s1 int:=0;
begin
 if p_target not in (7,15,21) or p_games not in (1,3)
 or jsonb_typeof(p_scores) is distinct from 'array' or jsonb_array_length(p_scores) not between 1 and p_games then
   raise exception 'Invalid match score format';
 end if;
 cap:=case when p_target=21 then 30 else p_target+4 end;need:=(p_games/2)+1;
 for g in select value from jsonb_array_elements(p_scores) loop
   if s0>=need or s1>=need or jsonb_typeof(g) is distinct from 'array' or jsonb_array_length(g)<>2
      or jsonb_typeof(g->0) is distinct from 'number' or jsonb_typeof(g->1) is distinct from 'number'
      or (g->>0)!~'^[0-9]{1,2}$' or (g->>1)!~'^[0-9]{1,2}$' then raise exception 'Invalid game score'; end if;
   a:=(g->>0)::int;b:=(g->>1)::int;
   -- Game must end on its first legal winning point (no 22–0, 30–25).
   if greatest(a,b)>cap or greatest(a,b)<p_target or a=b
      or (greatest(a,b)=p_target and abs(a-b)<2)
      or (greatest(a,b)>p_target and greatest(a,b)<cap and abs(a-b)<>2)
      or (greatest(a,b)=cap and abs(a-b) not in (1,2)) then raise exception 'Game did not end at legal winning score'; end if;
   if a>b then s0:=s0+1;else s1:=s1+1;end if;
 end loop;
 if s0=need and s1<need then return 0;elsif s1=need and s0<need then return 1;end if;
 raise exception 'Match is incomplete';
end $$;
revoke execute on function public.arena_validate_game_scores(jsonb,integer,integer) from public,anon,authenticated;

create or replace function public.arena_match_receipt(p_code text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r public.arena_rooms; n int; variants int; expected int; mine boolean; rec public.arena_match_receipts;
begin
 if auth.uid() is null or not exists(select 1 from public.arena_members m where m.code=p_code and m.user_id=auth.uid()) then return null;end if;
 select * into r from public.arena_rooms where code=p_code;
 if not found then return null;end if;
 expected:=case when r.mode='doubles' then 4 else 2 end;
 select count(*),count(distinct (match_id,game_scores)) into n,variants from public.arena_result_claims where code=p_code;
 select exists(select 1 from public.arena_result_claims where code=p_code and user_id=auth.uid()) into mine;
 select * into rec from public.arena_match_receipts where code=p_code;
 if found then return jsonb_build_object('status','agreed','count',n,'expected',expected,'submitted',mine,'matchId',rec.match_id,'gameScores',rec.game_scores,'winningSide',rec.winning_side,'confirmedAt',rec.confirmed_at,'ranked',false);end if;
 return jsonb_build_object('status',case when variants>1 then 'disputed' when r.status='closed' then 'closed_unconfirmed' else 'pending' end,'count',n,'expected',expected,'submitted',mine,'ranked',false);
end $$;
revoke execute on function public.arena_match_receipt(text) from public,anon;
grant execute on function public.arena_match_receipt(text) to authenticated;

create or replace function public.arena_submit_match_receipt(p_code text,p_match_id text,p_game_scores jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.arena_rooms; prior public.arena_result_claims; n int; agree int; expected int; winner int; target int; games int;
begin
 if auth.uid() is null then raise exception 'Sign in first';end if;
 select * into r from public.arena_rooms where code=p_code for update;
 if not found or not exists(select 1 from public.arena_members m where m.code=p_code and m.user_id=auth.uid()) then raise exception 'Not a room member';end if;
 if p_match_id is null or length(p_match_id) not between 1 and 80 or octet_length(p_game_scores::text)>512 then raise exception 'Invalid receipt';end if;
 target:=case when r.options->>'target' in ('7','15','21') then (r.options->>'target')::int else 21 end;
 games:=case when r.options->>'games'='3' then 3 else 1 end;
 winner:=public.arena_validate_game_scores(p_game_scores,target,games);
 select * into prior from public.arena_result_claims where code=p_code and user_id=auth.uid();
 if found then
   if prior.match_id=p_match_id and prior.game_scores=p_game_scores then return public.arena_match_receipt(p_code);end if;
   raise exception 'Your receipt is already recorded and cannot be changed';
 end if;
 if r.status<>'playing' then raise exception 'Match is not active';end if;
 expected:=case when r.mode='doubles' then 4 else 2 end;
 if (select count(*) from public.arena_members where code=p_code)<>expected then raise exception 'Incomplete roster';end if;
 insert into public.arena_result_claims(code,user_id,match_id,game_scores) values(p_code,auth.uid(),p_match_id,p_game_scores);
 select count(*),count(*) filter(where match_id=p_match_id and game_scores=p_game_scores) into n,agree from public.arena_result_claims where code=p_code;
 if n=expected and agree=expected then
   insert into public.arena_match_receipts(code,match_id,game_scores,winning_side) values(p_code,p_match_id,p_game_scores,winner) on conflict(code) do nothing;
 end if;
 return public.arena_match_receipt(p_code);
end $$;
revoke execute on function public.arena_submit_match_receipt(text,text,jsonb) from public,anon;
grant execute on function public.arena_submit_match_receipt(text,text,jsonb) to authenticated;
