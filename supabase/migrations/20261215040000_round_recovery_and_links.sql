begin;

-- Existing private links stay valid. Updating a token moves all references atomically.
alter table golf.roster drop constraint "roster_PlayerToken_fkey",
  add foreign key ("PlayerToken") references golf.players("Token") on update cascade on delete cascade;
alter table golf.rounds drop constraint "rounds_PlayerToken_fkey",
  add foreign key ("PlayerToken") references golf.players("Token") on update cascade on delete cascade;

-- Independent random key material for browser drafts. Never used for API authorization.
alter table golf.players add column "DraftKey" uuid default gen_random_uuid();
create function golf.initialize_draft_key() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  -- Historical imports supply every column, including nulls for new fields.
  new."DraftKey" := gen_random_uuid();
  return new;
end $$;
revoke all on function golf.initialize_draft_key() from public, anon, authenticated;
create trigger initialize_draft_key before insert on golf.players
  for each row execute function golf.initialize_draft_key();
alter table golf.players alter column "DraftKey" drop default, alter column "DraftKey" set not null;

-- Round edits replace rows. Keep receipts independent of that delete/insert pair.
create table golf.submissions (
  player_token text references golf.players("Token") on update cascade on delete cascade,
  submission_id uuid not null,
  round_id text not null,
  fingerprint bytea not null,
  primary key (player_token, submission_id)
);
alter table golf.submissions enable row level security;
revoke all on golf.submissions from public, anon, authenticated;

create or replace function public.golf_api(payload jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, golf, pg_temp as $$
declare
  act text := payload->>'action';
  who text := payload->>'token';
  season text := payload->>'yearId';
  sid text := payload->>'session';
  admin_ok boolean;
  player players;
  receipt golf.submissions;
  saved jsonb;
  fingerprint bytea;
  replacement text;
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
    -- A player receives a link-specific derivative, never the coach draft key.
    return snapshot(who) || jsonb_build_object('draftKey',
      (select encode(sha256(convert_to("DraftKey"::text || ':' || who,'UTF8')),'hex')
       from players where "Token" = who));
  end if;
  admin_ok := exists (select from sessions where id::text = sid and expires > now());
  if act = 'submitRound' and payload ? 'submissionId' then
    -- Serialize retries for this golfer with the original write and any link change.
    perform from players where "Token" = who for update;
    if not found then raise exception 'Invalid player link.'; end if;
    fingerprint := sha256(convert_to((payload - 'token' - 'session' - 'submissionId')::text,'UTF8'));
    select * into receipt from golf.submissions
      where player_token = who and submission_id = (payload->>'submissionId')::uuid;
    if found then
      if receipt.fingerprint <> fingerprint then
        raise exception 'This draft was already submitted with different details. Check the saved round before making changes.';
      end if;
      if not exists (select from rounds where "RoundID" = receipt.round_id and "PlayerToken" = who) then
        raise exception 'This round was already submitted and later removed. Discard the draft to start again.';
      end if;
      return jsonb_build_object('ok',true,'roundId',receipt.round_id,'replayed',true);
    end if;
    saved := save_round(payload,admin_ok);
    insert into golf.submissions(player_token,submission_id,round_id,fingerprint)
      values (who,(payload->>'submissionId')::uuid,saved->>'roundId',fingerprint);
    return saved;
  end if;
  if act in ('submitRound','updatePlayerRound') then
    return save_round(payload,admin_ok);
  end if;
  if not admin_ok then raise exception 'Session expired. Please log in again.'; end if;

  case act
    when 'replacePlayerLink' then
      replacement := gen_random_uuid()::text;
      update players set "Token" = replacement
        where "Token" = who;
      if not found then raise exception 'Link already changed or player unavailable. Reload the roster.'; end if;
      return jsonb_build_object('token',replacement);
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
      who := gen_random_uuid()::text;
      insert into players ("Token","Name","Sex") values (who,trim(payload->>'name'),payload->>'sex')
        returning * into player;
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
