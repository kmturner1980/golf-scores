const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const load = file => fs.readFileSync(__dirname + '/' + file + '.js', 'utf8');
const { Stats, values, windowRounds, metrics, band, heatRows, progress, practice, coachingAdvice, scoreTrend } = vm.runInNewContext(
  [load('stats'), load('courses'), load('performance'), '({ Stats, ...GolfPerformance })'].join('\n')
);
const front = {
  RoundID: 'a', Date: '2026-05-01', EntryMode: 'summary', HolesPlayed: '9F',
  SummaryScore: 45, SummaryPutts: 18, SummaryGIR: 3, SummaryPenalties: 0,
  SummaryFairwaysHit: 4, SummaryFairwaysAttempted: 6
};
const tournament = {
  RoundID: 'b', Date: '2026-05-02', EntryMode: 'summary', HolesPlayed: '18',
  IsTournament: true, SummaryScore: 80, SummaryGIR: null, SummaryFairwaysAttempted: 14
};

test('heatmap sorting uses the displayed period, keeps blanks last and leaves the roster intact', () => {
  const players = ['Bea', 'Cal', 'Ari'].map(Name => ({Name, Token: Name}));
  const rounds = { Bea: [front, tournament], Cal: [{...front, SummaryScore: 41}] };
  const names = (order, count = 0) => heatRows(players, rounds, {}, count, order)
    .map(row => row.player.Name).join(' ');
  assert.equal(names('name-asc'), 'Ari Bea Cal');
  assert.equal(names('name-desc'), 'Cal Bea Ari');
  assert.equal(names('rounds-desc'), 'Bea Cal Ari');
  assert.equal(names('rounds-asc'), 'Ari Cal Bea');
  assert.equal(names('avg-asc'), 'Bea Cal Ari'); // tied at 82, then name
  assert.equal(names('avg-desc', 1), 'Cal Bea Ari');
  assert.equal(names('avg-asc', 1), 'Bea Cal Ari');
  assert.equal(players[0].Name, 'Bea');
});

test('expanded roster sorts by skills and advanced stats for the displayed rounds', () => {
  const players = ['A','B','C'].map(Token => ({Name: Token, Token}));
  const rounds = { A: [{...front, SummaryBirdies: 3}, {...tournament, SummaryBirdies: 0}],
    B: [{...front, SummaryGIR: 5, SummaryBirdies: 1}] };
  const rows = (order, count = 0) => heatRows(players, rounds, {}, count, order, true);
  assert.equal(rows('birdies-desc')[0].player.Name, 'A');
  assert.equal(rows('birdies-desc', 1)[0].player.Name, 'B');
  assert.equal(rows('gir-desc')[0].player.Name, 'B');
  assert.equal(rows('gir-desc')[2].player.Name, 'C');
  assert.equal(rows('name-asc')[0].stats.sgOtt, null);
});

test('player progress compares matching periods and skips incomplete skill data', () => {
  const rounds = [45,45,44,43,43].map((SummaryScore,i) =>
    ({...front, Date:'2026-01-0'+(i+1), SummaryScore, SummaryGIR:i < 3 ? 3 : 4}));
  assert.match(progress(metrics[0], rounds, {}), /^3 strokes lower over the last 2 rounds/);
  assert.match(progress(metrics[2], rounds, {}), /^11.1 percentage points higher/);
  rounds[1].SummaryGIR = null;
  assert.equal(progress(metrics[2], rounds, {}), '');
  assert.equal(progress(metrics[0], rounds.slice(0,3), {}), '');
});

test('tournament weighting applies to scoring only and respects hole counts', () => {
  const v = values([front, tournament], {});
  assert.equal(v.score, 82);
  assert.equal(v.putts, 36);
  assert.equal(v.penalties, 0);
  assert.equal(v.gir, 1 / 3);
  assert.equal(v.fairways, 2 / 3);
});

test('the score trend fits all rounds and leaves the weighted scoring average intact', () => {
  const rounds = [front, tournament, {...front, SummaryScore:44}, {...tournament, SummaryScore:78}];
  const series = rounds.map(r => values([r], {}).score);
  assert.deepEqual(series, [90, 80, 88, 78]);
  const fit = scoreTrend(series);
  assert.equal(fit.start, 88.2);
  assert.equal(fit.end, 79.8);
  assert.equal(values(rounds, {}).score, 81);
});

test('the trend keeps gap positions and stops at the first and last recorded scores', () => {
  const fit = scoreTrend([null, 96, null, 78, 90, null]);
  assert.equal(fit.first, 1);
  assert.equal(fit.last, 4);
  assert.equal(fit.start, 93);
  assert.equal(fit.end, 84);
  assert.equal(scoreTrend([]), null);
  assert.equal(scoreTrend([null, 80, null]), null);
  assert.equal(scoreTrend([80, 80, 80]).slope, 0);
  assert.equal(scoreTrend([72, 76]).slope, 4);
});

test('back nine with detailed scores and partial putting data', () => {
  const holes = Array.from({length: 9}, (_, i) => ({
    Hole: i + 10, Score: 4, Par: i ? 4 : 3, FairwayHit: i < 5 ? 'Y' : 'R',
    GIR: i < 3 ? 'Y' : 'N', Putts: i ? 2 : null, Penalties: i === 1 ? 1 : 0
  }));
  const r = {RoundID: 'c', HolesPlayed: '9B'};
  const v = values([r], {c: holes});
  assert.equal(v.score, 72);
  assert.equal(v.fairways, 0.5);
  assert.equal(v.gir, 1 / 3);
  assert.equal(v.putts, 36);
  assert.equal(v.penalties, 2);
  assert.equal(values([r, front], {c: holes}).penalties, 1);
});

test('missing stats and empty seasons have no rating', () => {
  const partial = values([{RoundID: 'd'}], {d: [{Par: 4, Score: 5}]});
  assert.equal(partial.gir, null);
  assert.equal(partial.penalties, null);
  assert.equal(partial.fairways, null);
  const v = values([tournament], {});
  for (const metric of metrics) {
    assert.equal(band(metric, values([], {})[metric.key]), 'missing');
    if (metric.key !== 'score') assert.equal(v[metric.key], null);
  }
});

test('periods sort by round date then submission time without reordering history', () => {
  const sameDay = {...front, SubmittedAt: '2026-05-01T20:00:00Z'};
  const history = [tournament, sameDay, front];
  assert.deepEqual(windowRounds(history, 2), [sameDay, tournament]);
  assert.deepEqual(windowRounds(history, 0), [front, sameDay, tournament]);
  assert.equal(history[0], tournament);
});

test('scores are displayed without coaching bands for every score range', () => {
  const score = metrics.find(m => m.key === 'score');
  for (const value of [72, 85, 99]) assert.equal(band(score, value), null);
});

test('coaching bands reward higher accuracy and lower stroke counts', () => {
  for (const metric of metrics.filter(m => m.key !== 'score')) {
    assert.equal(band(metric, metric.good), metric.percent ? 'strong' : 'developing');
    assert.equal(band(metric, metric.weak), metric.percent ? 'developing' : 'focus');
    assert.equal(band(metric, 0), metric.percent ? 'focus' : 'strong');
  }
});

test('Varsity raises both cutoffs for each skill while JV and unassigned use the original targets', () => {
  const cases = [
    // skill, JV strength, JV developing, Varsity strength cutoff, Varsity focus cutoff
    ['fairways', 0.60, 0.45, 0.65, 0.50],
    ['gir', 0.45, 0.30, 0.50, 0.35],
    ['putts', 32, 35, 31, 34],
    ['penalties', 1.5, 2.5, 1, 2]
  ];
  for (const [key, good, middle, strength, focus] of cases) {
    const metric = metrics.find(m => m.key === key);
    for (const team of ['JV', null, undefined]) {
      assert.equal(band(metric, good, team), 'strong');
      assert.equal(band(metric, middle, team), 'developing');
    }
    assert.equal(band(metric, good, 'Varsity'), 'developing');
    assert.equal(band(metric, middle, 'Varsity'), 'focus');
    assert.equal(band(metric, strength, 'Varsity'), metric.percent ? 'strong' : 'developing');
    assert.equal(band(metric, focus, 'Varsity'), metric.percent ? 'developing' : 'focus');
    assert.equal(band(metric, null, 'Varsity'), 'missing');
  }
  assert.equal(band(metrics[0], 90, 'Varsity'), null);
});

test('coach advice uses the same season cutoffs, ignores missing data and prioritizes practice focus', () => {
  const agg = {holesPlayed: 18, doubles: 0, worse: 0, fairwaysAttempted: 10, puttsCounted: 18};
  const stats = {fairways: 0.60, gir: 0.30, putts: 32, penalties: null};
  const varsity = coachingAdvice(agg, stats, 'Varsity');
  assert.equal(varsity.length, 3);
  assert.equal(varsity[0].severity, 'high');
  assert.match(varsity[0].tip, /Practice focus.*Varsity.*50%/);
  assert.match(varsity[1].tip, /Developing.*Varsity.*65%/);
  const jv = coachingAdvice(agg, stats, 'JV');
  assert.equal(jv.length, 1);
  assert.equal(jv[0].severity, 'medium');
  assert.match(jv[0].tip, /Developing.*JV.*40%/);
});

test('fairway rates agree for partial summaries and distinguish zero hits from unknown', () => {
  const incomplete = { ...front, SummaryFairwaysHit: '' };
  for (const [rounds, expected] of [
    [[incomplete], null],
    [[front, incomplete], 4 / 6],
    [[front, { ...incomplete, SummaryFairwaysHit: 0 }], 4 / 12],
    [[front, { ...front, SummaryFairwaysAttempted: null }], 4 / 6],
    [[front, { ...front, SummaryFairwaysHit: 7 }], 4 / 6],
    [[front, { ...front, SummaryFairwaysHit: false }], 4 / 6]
  ]) {
    const raw = Stats.aggregateRounds(rounds, {});
    assert.equal(Stats.withRates(raw).fairwayPct, expected);
    assert.equal(values(rounds, {}).fairways, expected);
  }
  assert.equal(Stats.aggregateRounds([front, incomplete], {}).fairwaysAttempted, 6);
});

test('recorded opportunities agree across detail and performance for mixed entry modes', () => {
  const detail = {RoundID:'c', HolesPlayed:'9B'};
  const cards = {c:[
    {Par:4, Score:4, FairwayHit:'Y', GIR:'Y', Penalties:0, Putts:2},
    {Par:5, Score:6, FairwayHit:'SHORT', GIR:'N', Penalties:1, Putts:1},
    {Par:3, Score:3, FairwayHit:'NA', GIR:null},
    {Par:4, Score:4, FairwayHit:'', GIR:'', Putts:''}
  ]};
  const rows = [detail, front];
  const agg = Stats.withRates(Stats.aggregateRounds(rows, cards));
  const perf = values(rows, cards);
  assert.equal(agg.fairwayPct, 5/8);
  assert.equal(agg.girPct, 4/11);
  assert.equal(agg.penaltiesPer18, 18/11);
  assert.equal(perf.fairways, agg.fairwayPct);
  assert.equal(perf.gir, agg.girPct);
  assert.equal(perf.penalties, agg.penaltiesPer18);
  assert.equal(perf.putts, agg.puttingAvgPer18);
});

test('practice uses the latest five rounds, skips missing metrics and gives priority to focus areas', () => {
  const older = {...front, Date:'2026-04-01', SummaryFairwaysHit:0};
  const scoreOnly = {Date:front.Date, HolesPlayed:'9F', EntryMode:'summary', SummaryScore:42};
  assert.match(practice([scoreOnly], {}, 'JV'), /Track fairways/);
  const recent = Array.from({length:5}, () => ({
    ...scoreOnly, SummaryFairwaysHit:6, SummaryFairwaysAttempted:10, HolesPlayed:'18'
  }));
  assert.match(practice([older, ...recent], {}, 'Varsity'), /Last 5 rounds.*Fairways 60%.*65%/);
  assert.match(practice([older, ...recent], {}, 'JV'), /meet the JV targets/);
  assert.match(practice([{...recent[0], SummaryPutts:38}], {}, 'Varsity'), /Putts .*38.*under 31/);
});
