const { PGlite } = require('@electric-sql/pglite');
const { pgcrypto } = require('@electric-sql/pglite/contrib/pgcrypto');
const assert = require('node:assert/strict');
const fs = require('node:fs');

async function run() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec('create schema extensions; create role anon; create role authenticated;');
  for (const file of fs
    .readdirSync('supabase/migrations')
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    await db.exec(fs.readFileSync('supabase/migrations/' + file, 'utf8'));
  }
  await db.exec(`
    insert into golf.years ("YearID","Label","TeamType","IsDefault") values
      ('hs','2026','High School',true), ('next','2027','High School',false),
      ('jh','2026','Junior High',true);
    insert into golf.players ("Token","Name","Sex")
      select 'secret-'||i, 'Alex'||i||' Private', case when i between 8 and 10 then 'Girl' else 'Boy' end
      from generate_series(1,14) i;
    insert into golf.roster ("PlayerToken","YearID","Team")
      select 'secret-'||i, case when i > 10 then 'jh' else 'hs' end,
        case when i=1 then 'JV' when i=2 then 'Varsity' end from generate_series(1,13) i;
    insert into golf.roster ("PlayerToken","YearID") values ('secret-1','next');
    insert into golf.rounds ("PlayerToken","Year","Date","HolesPlayed","EntryMode","SummaryScore",
      "SummaryGIR","SummaryPutts","SummaryFairwaysHit","SummaryFairwaysAttempted","SummaryBirdies","Notes")
      select 'secret-'||i, case when i between 11 and 13 then 'jh' else 'hs' end,
        date '2026-05-01'+d,'18','summary',
        case when i=14 then 55 else 70+least(i,6)+(case when i<=4 and d<=5 then i else 0 end) end,
        case when i<=3 then 12 end, case when i<=2 then 29 end,
        case when i<=4 then 8 end, 12, case when i=1 then null else i end, 'private note'
      from generate_series(1,14) i cross join generate_series(1,10) d;
    insert into golf.rounds ("PlayerToken","Year","Date","HolesPlayed","EntryMode","SummaryScore")
      values ('secret-1','next','2027-05-01','18','summary',60);
    set role anon;
  `);
  const board = async (options = {}) =>
    (
      await db.query('select public.golf_leaderboard($1::jsonb) as result', [
        JSON.stringify({ school: 'High School', sex: 'Boy', ...options }),
      ])
    ).rows[0].result;
  await assert.rejects(db.query('select * from golf.players'), /permission denied/);
  await assert.rejects(db.query('select golf.snapshot(null)'), /permission denied/);
  const first = await board();
  assert.equal(first.year, '2026');
  assert.deepEqual(first.years, ['2027', '2026']);
  assert.doesNotMatch(JSON.stringify(first), /secret|private|roundid|token|notes|yearid|course|Alex14/i);
  const b = first.boards;
  assert.equal(b.avg[0].name, 'Alex1 P.');
  assert.equal(b.avg[1].name, 'Alex2 P.');
  assert.deepEqual(
    b.avg.map((p) => p.rank),
    [1, 2, 3, 4, 5, 5, 5],
  ); // JV, Varsity, unassigned and ties
  assert.equal(b.avg[0].avg, 71.5);
  assert.equal(b.avg[0].fairways, 67);
  assert.equal(b.avg[0].gir, 67);
  assert.equal(b.avg[0].birdies, undefined);
  assert.equal(b.birdies[0].birdies, 70);
  assert.equal(b.gain[0].name, 'Alex4 P.');
  assert.equal(b.gain[0].gain, 4);
  assert.ok(!b.putts && !b.avg[0].putts); // No leakage from a suppressed board
  assert.ok(!b.low9);
  assert.deepEqual((await board({ year: '2027' })).boards, {});
  assert.deepEqual((await board({ year: '2030' })).boards, {});
  assert.deepEqual((await board({ sex: 'Girl' })).boards.avg.map((r) => r.name).sort(), [
    'Alex10 P.',
    'Alex8 P.',
    'Alex9 P.',
  ]);
  assert.deepEqual(
    (await board({ school: 'Junior High' })).boards.avg.map((r) => r.name),
    ['Alex11 P.', 'Alex12 P.', 'Alex13 P.'],
  );
  for (const filter of [{ school: '' }, { sex: null }, { sex: 'All' }, { school: 'All' }]) {
    assert.deepEqual((await board(filter)).boards, {});
  }
  await db.exec(`
    reset role;
    insert into golf.roster ("PlayerToken","YearID") values ('secret-2','next'), ('secret-3','next');
    insert into golf.rounds ("RoundID","PlayerToken","Year","Date","HolesPlayed","EntryMode","IsTournament")
      select 'card-'||i||'-'||d, 'secret-'||i, 'next',date '2027-05-01'+d,
        case when d=1 then '9F' else '9B' end,'holes',d=1
      from generate_series(1,3) i cross join generate_series(1,6) d;
    insert into golf.holes ("RoundID","Hole","Par","Score","FairwayHit","GIR","Putts")
      select "RoundID",h,case when h=1 then 3 else 4 end,
        case when "IsTournament" then 3 else 4 end,
        case when h<=5 then 'Y' else 'L' end,'Y',2
      from golf.rounds cross join generate_series(1,9) h where "Year"='next' and "EntryMode"='holes';
    set role anon;
  `);
  const next = (await board({ year: '2027' })).boards;
  assert.equal(next.avg[0].avg, 65.3); // (60 + 2*27 + 5*36) * 18 / 81
  assert.equal(next.avg[1].avg, 66.9);
  assert.equal(next.low9[0].low9, 27);
  assert.equal(next.birdies[0].birdies, 8);
  assert.equal(next.gir[0].gir, 100);
  assert.equal(next.putts[0].putts, 36);
  assert.equal(next.fairways[0].fairways, 50);
  assert.equal(next.low18, undefined);
  await db.exec(`
    reset role;
    update golf.rounds set "SummaryScore"=78 where "Year"='next' and "EntryMode"='summary';
    delete from golf.holes where "RoundID"='card-3-6' and "Hole"=9;
    set role anon;
  `);
  const changed = (await board({ year: '2027' })).boards;
  assert.equal(changed.avg, undefined); // A tournament never doubles the 54-hole minimum
  assert.equal(changed.low9.length, 3);
  assert.equal(changed.low9.find((row) => row.name === 'Alex3 P.').rounds, 5);
  await db.close();
  console.log('Public leaderboard integration checks passed');
}
run().catch((error) => {
  console.error(error.message, error.detail || '', error.position || '');
  process.exit(1);
});
