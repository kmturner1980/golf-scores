begin;

-- Include only the requesting player's assignment for each visible season.
-- The coach snapshot and the public leaderboard are unchanged.
create or replace function golf.snapshot(who text) returns jsonb
language sql stable set search_path = pg_catalog, golf as $$
  with seasons as (
    select * from years y where who is null or exists (
      select from roster m where m."PlayerToken" = who and m."YearID" = y."YearID")
  ), visible as (
    select * from rounds r where who is null or
      (r."PlayerToken" = who and r."Year" in (select "YearID" from seasons))
  )
  select jsonb_build_object(
    'rounds', coalesce((select jsonb_agg(v order by v."SubmittedAt") from visible v),'[]'),
    'holeScores', coalesce((select jsonb_agg(h order by h."RoundID", h."Hole")
      from holes h join visible using ("RoundID")),'[]')
  ) || case when who is null then jsonb_build_object(
    'players', coalesce((select jsonb_agg(p order by p."DateAdded") from players p),'[]'),
    'playerYears', coalesce((select jsonb_agg(m) from roster m),'[]'),
    'years', coalesce((select jsonb_agg(to_jsonb(s)-'position' order by position) from seasons s),'[]')
  ) else jsonb_build_object(
    'player', (select jsonb_build_object('name',"Name") from players where "Token" = who),
    'seasons', coalesce((select jsonb_agg(jsonb_build_object('yearId',"YearID",
      'label',"Label",'isLocked',"IsLocked",'isDefault',"IsDefault",'teamType',"TeamType",
      'team',m."Team") order by position desc) from seasons s
      join roster m using ("YearID") where m."PlayerToken" = who),'[]')
  ) end
$$;

commit;
