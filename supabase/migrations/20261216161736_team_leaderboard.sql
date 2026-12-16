begin;

-- A public visitor can choose a school, season label and sex only. Never serialize
-- a player or round record, even temporarily in the browser.
create function golf.leaderboard(payload jsonb) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  with seasons as (
    select y."YearID", y."Label", row_number() over (
      order by y."IsDefault" desc, y."IsLocked", y."Label" desc
    ) as preference
    from golf.years y
    where y."TeamType" = payload->>'school'
  ), selected as (
    select * from seasons
    where case when payload->>'year' is null then preference = 1
               else "Label" = payload->>'year' end
  ), members as (
    -- Team is intentionally ignored, including for unassigned roster members.
    select p."Token", m."YearID",
      regexp_split_to_array(btrim(p."Name"), '[[:space:]]+') as parts
    from selected s join golf.roster m using ("YearID")
    join golf.players p on p."Token" = m."PlayerToken"
    where p."Sex" = payload->>'sex'
  ), cards as (
    select r."PlayerToken", r."Date", r."SubmittedAt", r."RoundID",
      case when r."IsTournament" then 2 else 1 end as weight,
      case when r."HolesPlayed" = '18' then 18 else 9 end as n,
      r."EntryMode" is not distinct from 'summary' as summary,
      r."SummaryScore", r."SummaryGIR", r."SummaryPutts", r."SummaryBirdies",
      r."SummaryFairwaysHit", r."SummaryFairwaysAttempted", h.*
    from members m join golf.rounds r on r."PlayerToken" = m."Token" and r."Year" = m."YearID"
    cross join lateral (
      select count(*) as played, sum("Score") as strokes,
        count(*) filter (where "Score" = "Par" - 1) as birds,
        count(*) filter (where "GIR" = 'Y') as greens,
        count(*) filter (where "GIR" in ('Y','N')) as approaches,
        count(*) filter (where "Par" in (4,5) and "FairwayHit" = 'Y') as hits,
        count(*) filter (where "Par" in (4,5) and
          "FairwayHit" in ('Y','N','L','R','LONG','SHORT')) as chances,
        sum("Putts") filter (where "Putts" >= 0) as putts,
        count(*) filter (where "Putts" >= 0) as putting_holes
      from golf.holes where "RoundID" = r."RoundID"
    ) h
  ), complete as (
    select "PlayerToken", n, weight,
      row_number() over (partition by "PlayerToken"
        order by "Date" desc, "SubmittedAt" desc nulls last, "RoundID") as recency,
      case when summary then "SummaryScore" else strokes end as score,
      case when not summary then birds when "SummaryBirdies" between 0 and n then "SummaryBirdies" end as birdies,
      case when not summary then greens when "SummaryGIR" between 0 and n then "SummaryGIR" end as greens,
      case when not summary then approaches when "SummaryGIR" between 0 and n then n end as approaches,
      case when not summary then putts when "SummaryPutts" >= 0 then "SummaryPutts" end as putts,
      case when not summary then putting_holes when "SummaryPutts" >= 0 then n end as putting_holes,
      case when not summary then hits when "SummaryFairwaysHit" between 0 and "SummaryFairwaysAttempted"
        and "SummaryFairwaysAttempted" between 1 and n then "SummaryFairwaysHit" end as hits,
      case when not summary then chances when "SummaryFairwaysHit" between 0 and "SummaryFairwaysAttempted"
        and "SummaryFairwaysAttempted" between 1 and n then "SummaryFairwaysAttempted" end as chances
    from cards where (summary and "SummaryScore" > 0) or (not summary and played = n)
  ), totals as (
    -- Tournament weighting changes scoring averages only, never eligibility or skill stats.
    select "PlayerToken", count(*) as rounds,
      case when sum(n) >= 54 then round(18 * sum(score * weight) / sum(n * weight), 1) end as avg18,
      min(score) filter (where n = 18) as low18,
      min(score) filter (where n = 9) as low9,
      case when sum(chances) >= 30 then round(100 * sum(hits) / sum(chances)) end as fairways,
      case when sum(approaches) >= 54 then round(100 * sum(greens) / sum(approaches)) end as gir,
      case when sum(putting_holes) >= 54 then round(18 * sum(putts) / sum(putting_holes), 1) end as putts,
      sum(birdies) as birdies,
      case when count(*) >= 10 then round(18 * (
        sum(score * weight) filter (where recency between 6 and 10) /
          sum(n * weight) filter (where recency between 6 and 10) -
        sum(score * weight) filter (where recency <= 5) /
          sum(n * weight) filter (where recency <= 5)
      ), 1) end as gain
    from complete group by "PlayerToken"
  ), standings as (
    -- Rank at display precision. RANK includes everyone tied for fifth.
    select t."PlayerToken", v.metric, v.value,
      count(*) over (partition by v.metric) as eligible,
      rank() over (partition by v.metric order by v.value * v.direction) as place
    from totals t cross join lateral (values
      ('avg', avg18, 1), ('low18', low18, 1), ('low9', low9, 1),
      ('fairways', fairways, -1), ('gir', gir, -1), ('putts', putts, 1),
      ('birdies', birdies, -1), ('gain', case when gain > 0 then gain end, -1)
    ) v(metric, value, direction) where v.value is not null
  ), display_rows as (
    -- Suppressed categories must also be absent from the other boards' columns.
    select s."PlayerToken",
      jsonb_build_object('name', m.parts[1] || case when cardinality(m.parts) > 1
        then ' ' || upper(left(m.parts[cardinality(m.parts)], 1)) || '.' else '' end,
        'rounds', t.rounds) || jsonb_object_agg(s.metric, s.value) as stats
    from standings s join totals t using ("PlayerToken")
    join members m on m."Token" = s."PlayerToken"
    where s.eligible >= 3
    group by s."PlayerToken", m.parts, t.rounds
  ), boards as (
    select s.metric, jsonb_agg(d.stats || jsonb_build_object('rank', s.place)
      order by s.place, d.stats->>'name', d.stats) as leaders
    from standings s join display_rows d using ("PlayerToken")
    where s.eligible >= 3 and s.place <= 5 group by s.metric
  )
  select jsonb_build_object(
    'years', coalesce((select jsonb_agg("Label" order by "Label" desc) from seasons), '[]'),
    'year', (select "Label" from selected),
    'boards', coalesce((select jsonb_object_agg(metric, leaders) from boards), '{}')
  )
$$;

-- Bind the private function at definition time. The API role still has no USAGE
-- on golf, no table access and no ability to call the private snapshot functions.
revoke all on function golf.leaderboard(jsonb) from public, anon, authenticated;
grant execute on function golf.leaderboard(jsonb) to anon;
create function public.golf_leaderboard(payload jsonb) returns jsonb
language sql stable security invoker set search_path = ''
return golf.leaderboard(payload);
revoke all on function public.golf_leaderboard(jsonb) from public, anon, authenticated;
grant execute on function public.golf_leaderboard(jsonb) to anon;
notify pgrst, 'reload schema';
commit;
