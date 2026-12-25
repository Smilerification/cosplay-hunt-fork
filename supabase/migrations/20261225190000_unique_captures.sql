-- Issue #38: a Hunter can capture each Target only once per convention.
-- Run this once in the SQL editor of the live project.
--
-- It runs as one transaction, so if any step fails nothing is changed.
-- Running it a second time is harmless.

begin;

-- Keep new captures out between the clean-up and the creation of the index.
lock table public.captures in share row exclusive mode;

-- 1. Remove duplicate captures, keeping the first one of each Hunter and Target,
--    and take back the points they gave. Not every score matches the capture log,
--    so a score never drops by more than the removed duplicates, and never below
--    the captures that remain. Hunters without duplicates keep their score.
with ranked as (
  select id, convention_id, hunter_id, score,
         row_number() over (
           partition by convention_id, hunter_id, target_id
           order by capture_time, id
         ) as attempt
  from public.captures
),
removed as (
  delete from public.captures c
  using ranked r
  where c.id = r.id and r.attempt > 1
),
totals as (
  select convention_id, hunter_id,
         sum(score) filter (where attempt = 1) as kept,
         sum(score) filter (where attempt > 1) as duplicate
  from ranked
  group by convention_id, hunter_id
)
update public.players p
set score = least(p.score, greatest(t.kept, p.score - t.duplicate))
from totals t
where t.duplicate > 0
  and p.app_uid = t.hunter_id
  and p.convention_id = t.convention_id;

-- 2. Refuse duplicates from now on.
create unique index if not exists captures_unique_pair
  on public.captures (convention_id, hunter_id, target_id);

commit;
