begin;

alter table golf.years add column "IsDefault" boolean not null default false;
create unique index one_default_season on golf.years ("IsDefault") where "IsDefault";

-- Locking a season retires its default status, even if it is reopened later.
create function golf.clear_locked_default() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  if new."IsLocked" then new."IsDefault" := false; end if;
  return new;
end $$;
revoke all on function golf.clear_locked_default() from public, anon, authenticated;
create trigger clear_locked_default before insert or update on golf.years
  for each row execute function golf.clear_locked_default();

-- Expose the flag only on seasons already visible to this player or coach.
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
      'label',"Label",'isLocked',"IsLocked",'isDefault',"IsDefault") order by position desc) from seasons),'[]')
  ) end
$$;

create function public.golf_set_default_season(payload jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, golf, pg_temp as $$
declare
  season text := payload->>'yearId';
begin
  if not exists (select from golf.sessions where id::text = payload->>'session' and expires > now()) then
    raise exception 'Session expired. Please log in again.';
  end if;
  -- Serialize concurrent changes so clearing and setting are a single choice.
  lock table golf.years in share row exclusive mode;
  update golf.years set "IsDefault" = false where "IsDefault";
  update golf.years set "IsDefault" = true where "YearID" = season and not "IsLocked";
  if not found then raise exception 'Choose an unlocked season.'; end if;
  return jsonb_build_object('yearId',season);
end $$;
revoke all on function public.golf_set_default_season(jsonb) from public, anon, authenticated;
grant execute on function public.golf_set_default_season(jsonb) to anon, authenticated;

commit;
