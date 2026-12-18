const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { calculate } = vm.runInNewContext(['stats','records'].map(name =>
  fs.readFileSync(__dirname + '/' + name + '.js', 'utf8')).join('\n') + '\nGolfRecords');
const round = (id, score, size = '18') => ({
  RoundID: String(id), Date: new Date(2026,0,id).toISOString().slice(0,10),
  HolesPlayed: size, EntryMode: 'summary', SummaryScore: score, SummaryPar: size === '18' ? 72 : 36
});
const pick = (list, key) => list.find(x => x.key === key);

test('compares like lengths, keeps earliest ties and recomputes corrections and deletions', () => {
  const rounds = [round(3,79), round(2,35,'9B'), round(1,79)];
  let list = calculate(rounds,{});
  assert.equal(pick(list,'18Lowest score').c.r.RoundID,'1');
  assert.equal(pick(list,'9To par').display,'-1');
  assert.equal(pick(list,'Broke 70'),undefined);
  assert.equal(pick(list,'Broke 80').c.r.RoundID,'1');
  rounds[2].SummaryScore = 80;
  assert.equal(pick(calculate(rounds,{}),'18Lowest score').c.r.RoundID,'3');
  rounds.shift();
  assert.equal(pick(calculate(rounds,{}),'Broke 80'),undefined);
});

test('five consecutive same-length rounds count once each, including tournaments', () => {
  const rounds = [95,80,81,82,83,84,100].map((v,i) => round(i+1,v));
  Object.assign(rounds[1],{IsTournament:true, CourseRating:72, SlopeRating:113});
  const list = calculate([...rounds,round(3,36,'9F')],{});
  const avg = pick(list,'18Five-round average');
  assert.equal(avg.value,82);
  assert.equal(avg.source.length,5);
  assert.equal(avg.c.r.RoundID,'6');
  assert.equal(pick(list,'18Tournament score').value,80);
  assert.equal(pick(list,'18Differential').display,'8.0');
});

test('missing data cannot win putting or prove a bogey-free nine', () => {
  const list = calculate([round(1,72),{...round(2,75),SummaryPutts:31,SummaryPars:14,
    SummaryBirdies:1,SummaryFairwaysHit:6,SummaryFairwaysAttempted:8}],{});
  assert.equal(pick(list,'18Fewest putts').display,'31');
  assert.equal(pick(list,'18Fairways hit').display,'75%');
  assert.equal(pick(list,'First bogey-free nine'),undefined);
  assert.equal(pick(list,'18Pars or better'),undefined);
  assert.ok(pick(list,'First birdie'));
});

test('streaks use ordered, complete scorecards and stop at summaries', () => {
  const holes = Array.from({length:9},(_,i) => ({Hole:i+1,Par:4,Score:4,GIR:'Y'}));
  const full = id => ({...round(id,0,'9F'),EntryMode:'holes'});
  const byRound = {1:holes,2:[...holes].reverse(),4:holes,5:holes.slice(1)};
  const list = calculate([full(1),full(2),round(3,40,'9B'),full(4),full(5)],byRound);
  assert.equal(pick(list,'9Par or better streak').value,18);
  assert.equal(pick(list,'9Par or better streak').source.length,2);
  assert.equal(pick(list,'9Lowest score').value,36);
  assert.equal(pick(list,'9Greens in regulation').value,9);
  assert.equal(pick(list,'9Fewest putts'),undefined);
  assert.ok(pick(list,'First bogey-free nine'));
});

test('cumulative milestones identify the round crossing the threshold', () => {
  const list = calculate(Array.from({length:56},(_,i) => ({...round(i+1,75), SummaryBirdies:2})),{});
  assert.equal(pick(list,'100 birdies').c.r.RoundID,'50');
  assert.equal(pick(list,'1,000 holes played').c.r.RoundID,'56');
});

test('a partial hole stat cannot beat a complete personal record', () => {
  const full = {...round(1,42,'9F'), SummaryPutts:16, SummaryFairwaysHit:4, SummaryFairwaysAttempted:6};
  const partial = {...round(2,37,'9F'), EntryMode:'holes'};
  const holes = Array.from({length:9}, (_, i) => ({
    Hole:i+1, Par:4, Score:4, Putts:i ? 1 : '', FairwayHit:i ? 'Y' : null
  }));
  const list = calculate([full,partial], {2:holes});
  assert.equal(pick(list,'9Fewest putts').value,16);
  assert.equal(pick(list,'9Fairways hit').value,4/6);
  assert.equal(pick(list,'9Lowest score').value,36);
});
