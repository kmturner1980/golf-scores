begin;
create extension if not exists pgcrypto with schema extensions;
create schema golf;
revoke all on schema golf from public, anon, authenticated;

-- Preserve the field names used by the scorecards and historical exports.
create table golf.players (
  "Token" text primary key check ("Token" <> ''),
  "Name" text not null check (btrim("Name") <> ''),
  "Sex" text check ("Sex" in ('Boy','Girl')),
  "DateAdded" timestamptz default now()
);
create table golf.years (
  "YearID" text primary key default gen_random_uuid()::text,
  "Label" text unique not null check (btrim("Label") <> ''),
  "IsLocked" boolean not null default false,
  "CreatedAt" timestamptz default now(),
  position bigint generated always as identity
);
create table golf.roster (
  "PlayerToken" text references golf.players on delete cascade,
  "YearID" text references golf.years,
  "AddedAt" timestamptz default now(),
  primary key ("PlayerToken","YearID")
);
create table golf.rounds (
  "RoundID" text primary key default gen_random_uuid()::text,
  "PlayerToken" text not null references golf.players on delete cascade,
  "Year" text not null references golf.years,
  "Date" date not null, "Course" text, "Tees" text,
  "CourseRating" numeric, "SlopeRating" numeric, "HolesPlayed" text not null check ("HolesPlayed" in ('9F','9B','9','18')),
  "IsTournament" boolean, "EntryMode" text check ("EntryMode" in ('summary','holes')),
  "SummaryPar" int, "SummaryScore" int, "SummaryFairwaysHit" int,
  "SummaryFairwaysAttempted" int, "SummaryGIR" int, "SummaryPutts" int,
  "SummaryPenalties" int, "SummaryEagles" int, "SummaryBirdies" int,
  "SummaryPars" int, "SummaryBogeys" int, "SummaryDoubles" int,
  "SummaryWorse" int, "Notes" text, "SubmittedAt" timestamptz default now()
);
create index on golf.rounds ("PlayerToken","Year");
create table golf.holes (
  "RoundID" text references golf.rounds on delete cascade,
  "Hole" int check ("Hole" > 0), "Par" int not null check ("Par" > 0),
  "Score" int not null check ("Score" > 0), "FairwayHit" text,
  "GIR" text, "Putts" int, "Penalties" int, "PuttDistance" text,
  primary key ("RoundID","Hole")
);
create table golf.coach (
  singleton boolean primary key default true check (singleton),
  hash text not null
);
create table golf.sessions (id uuid primary key default gen_random_uuid(),
  expires timestamptz not null default now() + interval '6 hours');

-- Only callable from the SQL editor / privileged connection.
create function golf.set_password(secret text) returns void
language plpgsql set search_path = pg_catalog, golf as $$
begin
  if length(secret) < 12 or octet_length(secret) > 72 then
    raise exception 'Use at least 12 characters and at most 72 bytes.';
  end if;
  insert into coach(hash) values (extensions.crypt(secret, extensions.gen_salt('bf', 11)))
    on conflict (singleton) do update set hash = excluded.hash;
  delete from sessions;
end $$;

-- A single statement gives the UI a consistent snapshot. NULL means coach only.
create function golf.snapshot(who text) returns jsonb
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
      'label',"Label",'isLocked',"IsLocked") order by position desc) from seasons),'[]')
  ) end
$$;

create function golf.save_round(p jsonb, admin_ok boolean) returns jsonb
language plpgsql set search_path = pg_catalog, golf as $$
declare
  act text := p->>'action';
  who text := p->>'token';
  season text := p->>'yearId';
  summary boolean := coalesce(p->>'entryMode' = 'summary', false);
  locked boolean;
  r rounds;
  h jsonb;
  key text;
  fields jsonb := '{}';
begin
  if act = 'submitRound' then
    r."RoundID" := gen_random_uuid()::text;
    r."SubmittedAt" := now();
    r."PlayerToken" := who;
    if not exists (select from players where "Token" = who) then
      raise exception 'Invalid player link.';
    end if;
    if season is null then
      select "YearID" into season from years join roster using ("YearID")
        where "PlayerToken" = who and not "IsLocked" order by position desc limit 1;
    end if;
  else
    select * into r from rounds where "RoundID" = p->>'roundId' for update;
    if not found or (act = 'updatePlayerRound' and r."PlayerToken" is distinct from who) then
      raise exception 'Round not found.';
    end if;
    if act = 'updatePlayerRound' then season := r."Year"; end if;
  end if;

  select "IsLocked" into locked from years where "YearID" = season for share;
  if not found then raise exception 'Select a season.'; end if;
  if not admin_ok then
    perform from roster where "PlayerToken" = who and "YearID" = season for share;
    if not found then raise exception 'You are not on the roster for that season.'; end if;
    if locked then raise exception 'This season is locked. Ask your coach for changes.'; end if;
  end if;

  if summary then
    foreach key in array array['summaryPar','summaryScore','summaryFairwaysHit',
      'summaryFairwaysAttempted','summaryGIR','summaryPutts','summaryPenalties',
      'summaryEagles','summaryBirdies','summaryPars','summaryBogeys','summaryDoubles','summaryWorse']
    loop
      fields := fields || jsonb_build_object('S'||substr(key,2), nullif(p->>key,'')::int);
    end loop;
    if coalesce((fields->>'SummaryPar')::int,0) <= 0 or coalesce((fields->>'SummaryScore')::int,0) <= 0 then
      raise exception 'Total par and score are required.';
    end if;
  end if;
  -- Rebuild only whitelisted fields. Never persist credentials or client-supplied ownership.
  r := jsonb_populate_record(null::rounds, fields || jsonb_build_object(
    'RoundID',r."RoundID",'SubmittedAt',r."SubmittedAt",'PlayerToken',r."PlayerToken",
    'Year',season,'Date',p->>'date','Course',trim(coalesce(p->>'course','')),
    'Tees',trim(coalesce(p->>'tees','')),'Notes',trim(coalesce(p->>'notes','')),
    'CourseRating',nullif(p->>'courseRating',''),'SlopeRating',nullif(p->>'slopeRating',''),
    'IsTournament',coalesce((p->>'isTournament')::boolean,false),
    'EntryMode',case when summary then 'summary' else 'holes' end,
    'HolesPlayed',p->>'holesPlayed'));
  if coalesce(case when summary then (p->>'summaryHoles')::int else jsonb_array_length(p->'holes') end,0) <= 0 then raise exception 'Holes played is required.'; end if;
  -- Replacement and cascading hole removal roll back together on any error.
  if act <> 'submitRound' then delete from rounds where "RoundID" = r."RoundID"; end if;
  insert into rounds select r.*;
  if not summary then
    for h in select value from jsonb_array_elements(p->'holes') loop
      insert into holes values (r."RoundID",(h->>'hole')::int,(h->>'par')::int,(h->>'score')::int,
        case when (h->>'par')::int = 3 then 'NA'
          when upper(h->>'fairway') in ('Y','L','R','LONG','SHORT') then upper(h->>'fairway') else 'N' end,
        case when h->>'gir' = 'Y' then 'Y' else 'N' end,
        nullif(h->>'putts','')::int,coalesce(nullif(h->>'penalty','')::int,0),
        case when h->>'puttDistance' in ('0-3','3-10','10-20','20-30','30-50','50+') then h->>'puttDistance' else '' end);
    end loop;
  end if;
  return jsonb_build_object('roundId',r."RoundID",'ok',true);
end $$;

create function golf.import_data(d jsonb) returns void
language plpgsql set search_path = pg_catalog, golf as $$
declare k text;
begin
  lock table years, players in exclusive mode;
  if exists (select from years) or exists (select from players) then
    raise exception 'Import requires an empty database.';
  end if;
  foreach k in array array['players','years','playerYears','rounds','holeScores'] loop
    if jsonb_typeof(d->k) is distinct from 'array' then raise exception 'Missing %', k; end if;
  end loop;
  insert into players select * from jsonb_populate_recordset(null::players,d->'players');
  insert into years ("YearID","Label","IsLocked","CreatedAt")
    select "YearID","Label",coalesce("IsLocked",false),"CreatedAt"
    from jsonb_populate_recordset(null::years,d->'years');
  insert into roster select * from jsonb_populate_recordset(null::roster,d->'playerYears');
  insert into rounds select * from jsonb_populate_recordset(null::rounds,d->'rounds');
  insert into holes select * from jsonb_populate_recordset(null::holes,d->'holeScores');
end $$;

create function public.golf_api(payload jsonb) returns jsonb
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
      insert into years ("Label") values (trim(payload->>'label')) returning "YearID" into season;
      insert into roster ("PlayerToken","YearID")
        select value,season from jsonb_array_elements_text(payload->'playerTokens') on conflict do nothing;
      return jsonb_build_object('yearId',season,'label',trim(payload->>'label'));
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

alter table golf.players enable row level security;
alter table golf.years enable row level security;
alter table golf.roster enable row level security;
alter table golf.rounds enable row level security;
alter table golf.holes enable row level security;
alter table golf.coach enable row level security;
alter table golf.sessions enable row level security;

revoke all on all functions in schema golf from public, anon, authenticated;
revoke all on all tables in schema golf from public, anon, authenticated;
revoke all on function public.golf_api(jsonb) from public, anon, authenticated;
grant execute on function public.golf_api(jsonb) to anon, authenticated;
commit;
