-- Issue #38: a Hunter can capture each Target only once per convention.
-- Run this once in the SQL editor of the live project.
--
-- It runs as one transaction, so if any step fails nothing is changed.
-- Running it a second time is harmless.

begin;

-- Keep new captures out between the clean-up and the creation of the index.
lock table public.captures in share row exclusive mode;

-- 1. Remove duplicate captures, keeping the first one of each Hunter and Target.
--    The index below can't be created while there are duplicates.
--    Scores are not changed.
delete from public.captures c
using (
  select id,
         row_number() over (
           partition by convention_id, hunter_id, target_id
           order by capture_time, id
         ) as attempt
  from public.captures
) ranked
where c.id = ranked.id and ranked.attempt > 1;

-- 2. Refuse duplicates from now on.
create unique index if not exists captures_unique_pair
  on public.captures (convention_id, hunter_id, target_id);

commit;
