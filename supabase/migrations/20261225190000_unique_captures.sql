-- Run this once in the SQL editor of an EXISTING project (issues #38 and #62).
-- New projects don't need it: supabase/schema.sql already includes these changes.
--
-- It runs as one transaction, so if any step fails nothing is changed.
-- Running it a second time is harmless.

begin;

-- Keep new captures out between the clean-up and the creation of the index.
lock table public.captures in share row exclusive mode;

-- 1. Remove duplicate captures, keeping the first one of each Hunter and Target.
--    Hunters who had duplicates get their score recalculated from the captures
--    that remain. Everyone else's score is left alone.
with ranked as (
  select id,
         hunter_id,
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
  returning c.hunter_id
),
-- This statement still sees the table as it was before the delete,
-- so only the first captures are counted.
corrected as (
  select c.hunter_id, c.convention_id, sum(c.score) as score
  from public.captures c
  join ranked r on r.id = c.id and r.attempt = 1
  where c.hunter_id in (select hunter_id from removed)
  group by c.hunter_id, c.convention_id
)
update public.players p
set score = corrected.score
from corrected
where p.app_uid = corrected.hunter_id
  and p.convention_id = corrected.convention_id;

-- 2. Refuse duplicates from now on.
create unique index if not exists captures_unique_pair
  on public.captures (convention_id, hunter_id, target_id);

-- 3. createPlayer doesn't send a score, so the database has to provide it.
alter table public.players alter column score set default 0;

-- 4. Bucket for convention logos. An existing bucket keeps its settings.
insert into storage.buckets (id, name, public)
values ('convention-logos', 'convention-logos', false)
on conflict (id) do nothing;

commit;
