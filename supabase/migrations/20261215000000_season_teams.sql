begin;

-- Team level belongs to the roster membership, never to a player or round.
-- NULL keeps existing and newly copied rosters unassigned until a coach chooses.
alter table golf.roster add column "Team" text check ("Team" in ('Varsity', 'JV'));

-- The existing coach snapshot serializes the full roster row, including Team.
create function public.golf_assign_team(payload jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, golf, pg_temp as $$
declare
  season text := payload->>'yearId';
  level_name text := payload->>'team';
  picked text[];
  changed int;
begin
  if not exists (select from golf.sessions where id::text = payload->>'session' and expires > now()) then
    raise exception 'Session expired. Please log in again.';
  end if;
  if not (payload ? 'team') or (level_name is not null and level_name not in ('Varsity','JV')) then
    raise exception 'Choose Varsity, JV, or Unassigned.';
  end if;
  if jsonb_typeof(payload->'tokens') is distinct from 'array' then
    raise exception 'Select players first.';
  end if;
  picked := array(select distinct value from jsonb_array_elements_text(payload->'tokens'));
  if cardinality(picked) = 0 then raise exception 'Select players first.'; end if;

  update golf.roster set "Team" = level_name
    where "YearID" = season and "PlayerToken" = any(picked);
  get diagnostics changed = row_count;
  -- Reject the entire batch if the roster changed while the coach was editing.
  if changed <> cardinality(picked) then
    raise exception 'A selected player is no longer on this roster. Reload and try again.';
  end if;
  return jsonb_build_object('count', changed, 'team', level_name);
end $$;

revoke all on function public.golf_assign_team(jsonb) from public, anon, authenticated;
grant execute on function public.golf_assign_team(jsonb) to anon, authenticated;
commit;
