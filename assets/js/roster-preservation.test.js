const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const load = file => fs.readFileSync(__dirname + '/' + file + '.js', 'utf8');
const { Stats, UI, heatRows } = vm.runInNewContext(
  [load('stats'), load('courses'), load('performance'), load('ui'),
    '({ Stats, UI, heatRows: GolfPerformance.heatRows })'].join('\n'),
  {document: {addEventListener() {}}}
);

test('sorting preserves the original roster and keeps missing scores last', () => {
  const players = ['NoData', 'Zoe', 'Ben', 'Ada'].map(Name => ({Name, Token: Name}));
  const card = score => [{EntryMode:'summary', HolesPlayed:'18', SummaryScore:score}];
  const rounds = {Zoe:card(74), Ada:card(80), Ben:card(80)};
  const names = order => Array.from(heatRows(players, rounds, {}, 0, order), row => row.player.Name);
  assert.deepEqual(names('avg-asc'), ['Zoe','Ada','Ben','NoData']);
  assert.deepEqual(names('avg-desc'), ['Ada','Ben','Zoe','NoData']);
  assert.deepEqual(names('name-asc'), ['Ada','Ben','NoData','Zoe']);
  assert.deepEqual(names('rounds-asc'), ['NoData','Ada','Ben','Zoe']);
  assert.deepEqual(players.map(p => p.Name), ['NoData','Zoe','Ben','Ada']);
});

test('roster numbers keep precision, signs and the missing value marker', () => {
  assert.equal(Stats.fmtAvg(85.44), '85.4');
  assert.equal(Stats.fmtAvg(31), '31.0');
  assert.equal(Stats.fmtDiff(3.2), '+3.2');
  assert.equal(Stats.fmtDiff(-2.1), '-2.1');
  assert.equal(Stats.fmtDiff(0), '0.0');
  assert.equal(Stats.fmtPct(0.72), '72%');
  assert.equal(Stats.fmtPct(0.485), '49%');
  for (const format of [Stats.fmtAvg, Stats.fmtDiff, Stats.fmtPct]) assert.equal(format(null), '—');
});

test('names interpolated into roster HTML are escaped', () => {
  assert.equal(UI.escapeHtml(`&<>"'`), '&amp;&lt;&gt;&quot;&#39;');
  assert.equal(UI.escapeHtml(null), '');
  assert.equal(UI.escapeHtml('Christopher Robinson'), 'Christopher Robinson');
});
