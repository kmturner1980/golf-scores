begin;

alter table golf.years add column "TeamType" text not null default 'High School'
  check ("TeamType" in ('High School','Junior High'));
-- Classify legacy labels once. Future seasons use the coach's explicit choice.
update golf.years set "TeamType" = 'Junior High'
  where "Label" ~* '\m(jr\.?|junior)\s+high\M';

drop index golf.one_default_season;
create unique index one_default_per_team_type on golf.years ("TeamType") where "IsDefault";

-- Keep the existing High School choice and initialize the Junior High roster.
update golf.years set "IsDefault" = true
  where "Label" = '2026 JR HIGH' and "TeamType" = 'Junior High' and not "IsLocked"
  and not exists (select from golf.years where "TeamType" = 'Junior High' and "IsDefault");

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
      'label',"Label",'isLocked',"IsLocked",'isDefault',"IsDefault",'teamType',"TeamType") order by position desc) from seasons),'[]')
  ) end
$$;

create or replace function public.golf_set_default_season(payload jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, golf, pg_temp as $$
declare
  season text := payload->>'yearId';
begin
  if not exists (select from golf.sessions where id::text = payload->>'session' and expires > now()) then
    raise exception 'Session expired. Please log in again.';
  end if;
  -- Serialize concurrent changes so clearing and setting are a single choice.
  lock table golf.years in share row exclusive mode;
  update golf.years set "IsDefault" = false where "IsDefault" and "TeamType" =
    (select "TeamType" from golf.years where "YearID" = season);
  update golf.years set "IsDefault" = true where "YearID" = season and not "IsLocked";
  if not found then raise exception 'Choose an unlocked season.'; end if;
  return jsonb_build_object('yearId',season);
end $$;

-- Keep the existing coach session checks and RPC privileges.
create or replace function public.golf_api(payload jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, golf, pg_temp as $$
declare
  act text := payload->>'action';
  who text := payload->>'token';
  season text := payload->>'yearId';
  sid text := payload->>'session';
  admin_ok boolean;
  player players;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if act = 'adminLogin' then
    if not exists (select from coach where hash = extensions.crypt(payload->>'password',hash)) then
      raise exception 'Incorrect password.';
    end if;
    delete from sessions where expires <= now();
    insert into sessions default values returning id into sid;
    return jsonb_build_object('session',sid);
  elsif act = 'adminLogout' then
    delete from sessions where id::text = sid;
    return '{"ok":true}';
  elsif act = 'getPlayer' then
    if who is null or not exists (select from players where "Token" = who) then
      raise exception 'Invalid player link.';
    end if;
    return snapshot(who);
  end if;
  admin_ok := exists (select from sessions where id::text = sid and expires > now());
  if act in ('submitRound','updatePlayerRound') then
    return save_round(payload,admin_ok);
  end if;
  if not admin_ok then raise exception 'Session expired. Please log in again.'; end if;

  case act
    when 'adminData' then return snapshot(null);
    when 'importData' then perform import_data(payload->'data');
    when 'updateRound' then return save_round(payload,true);
    when 'deleteRound' then
      delete from rounds where "RoundID" = payload->>'roundId';
      if not found then raise exception 'Round not found.'; end if;
    when 'createYear' then
      insert into years ("Label","TeamType")
        values (trim(payload->>'label'),coalesce(payload->>'teamType','High School')) returning "YearID" into season;
      insert into roster ("PlayerToken","YearID")
        select value,season from jsonb_array_elements_text(payload->'playerTokens') on conflict do nothing;
      return jsonb_build_object('yearId',season,'label',trim(payload->>'label'));
    when 'setSeasonType' then
      -- Changing groups never displaces the other group's default.
      update years set "IsDefault" = "IsDefault" and "TeamType" = payload->>'teamType',
        "TeamType" = payload->>'teamType' where "YearID" = season;
      if not found then raise exception 'Year not found.'; end if;
    when 'setYearLocked' then
      update years set "IsLocked" = (payload->>'locked')::boolean where "YearID" = season;
      if not found then raise exception 'Year not found.'; end if;
    when 'addPlayer' then
      loop
        select string_agg(substr(alphabet,1+get_byte(extensions.gen_random_bytes(1),0)%length(alphabet),1),'')
          into who from generate_series(1,6);
        insert into players ("Token","Name","Sex") values (who,trim(payload->>'name'),payload->>'sex')
          on conflict do nothing returning * into player;
        exit when found;
      end loop;
      insert into roster ("PlayerToken","YearID") values (who,season);
      return to_jsonb(player);
    when 'updatePlayer' then
      update players set "Name" = coalesce(trim(payload->>'name'),"Name"),
        "Sex" = coalesce(payload->>'sex',"Sex") where "Token" = who;
      if not found then raise exception 'Player not found.'; end if;
    when 'deletePlayer' then
      delete from players where "Token" = who;
      if not found then raise exception 'Player not found.'; end if;
    when 'addPlayerToYear' then
      insert into roster ("PlayerToken","YearID") values (who,season) on conflict do nothing;
    when 'removePlayerFromYear' then
      delete from roster where "PlayerToken" = who and "YearID" = season;
    when 'removePlayersFromYear' then
      delete from roster where "YearID" = season and "PlayerToken" in
        (select value from jsonb_array_elements_text(payload->'tokens'));
    else raise exception 'Unknown or missing action.';
  end case;
  return '{"ok":true}';
end $$;

commit;
