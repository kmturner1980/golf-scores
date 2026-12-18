// Exercise both private pages with the same golfer and results in two seasons.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { webcrypto } = require('node:crypto');
const { JSDOM } = require('jsdom');
const token = 'sample-player';
const draftKey = webcrypto.randomUUID();
const seasons = [
  { yearId: 'v', label: '2027', team: 'Varsity', teamType: 'High School', isDefault: true },
  { yearId: 'j', label: '2026', team: 'JV', teamType: 'High School' }
];
const rounds = seasons.flatMap(({ yearId }) => [5, 5, 7, 7].map((hits, i) => ({
  PlayerToken: token, Year: yearId, RoundID: yearId + i, Date: '2026-08-0' + (i + 1),
  Course: 'Sample', HolesPlayed: '18', EntryMode: 'summary', SummaryPar: 72, SummaryScore: 82,
  SummaryFairwaysHit: hits, SummaryFairwaysAttempted: 10, SummaryPutts: 32
})));

async function open(page) {
  const {window: w} = new JSDOM(fs.readFileSync(page, 'utf8'), {
    url: 'https://example.org/' + page + (page === 'player.html' ? '?token=' + token : ''),
    runScripts: 'outside-only'
  });
  const d = w.document;
  const q = selector => d.querySelector(selector);
  const change = (selector, value) => {
    q(selector).value = value;
    q(selector).dispatchEvent(new w.Event('change', {bubbles:true}));
  };
  Object.assign(w, {TextEncoder, TextDecoder, scrollTo() {}});
  Object.defineProperty(w, 'crypto', {value: webcrypto});
  w.sessionStorage.setItem('adminSession','test');
  w.fetch = async (_, options) => {
    const {payload} = JSON.parse(options.body);
    const shared = {rounds, holeScores:[]};
    const result = payload.action === 'getPlayer' ? {
      ...shared, seasons, draftKey, player: {name:'Test'}
    } : payload.action === 'adminData' ? {
      ...shared, players:[{Name:'Test', Token:token, Sex:'Girl', DraftKey:draftKey}],
      years:seasons.map(s=>({YearID:s.yearId, Label:s.label, TeamType:s.teamType, IsDefault:s.isDefault})),
      playerYears:seasons.map(s=>({YearID:s.yearId, PlayerToken:token, Team:s.team}))
    } : {};
    return {ok:true, json:async()=>structuredClone(result)};
  };
  w.eval([...d.scripts].map(script=>fs.readFileSync(new URL(script.src).pathname.slice(1),'utf8')).join('\n'));
  await new Promise(resolve => setImmediate(resolve));
  return {w,q,change};
}

async function run() {
  const player = await open('player.html');
  assert.match(player.q('#playerTeamType').textContent, /Varsity/);
  const flat = player.q('.trend-regression');
  assert.equal(flat.getAttribute('y1'), flat.getAttribute('y2'));
  assert(player.q('.trend-average.dotted'));
  assert.match(player.q('#practice').textContent, /Fairways 60%.*Varsity.*65%/);
  const totals = player.q('#statTiles').textContent;
  player.change('.trend-metric','Fairways');
  assert.equal(player.q('.trend-regression'), null);
  assert.equal(player.q('.trend-key'), null);
  assert.match(player.q('.trend-body').textContent, /Developing.*Varsity.*65%/);
  assert.match(player.q('.trend-body').textContent, /20 percentage points higher/);
  player.change('#seasonSelect','j');
  assert.equal(player.q('#statTiles').textContent,totals);
  assert.match(player.q('#practice').textContent, /meet the JV targets/);
  assert.match(player.q('.trend-body').textContent, /Strength.*JV.*55%/);
  assert.match(player.q('.trend-body').textContent, /20 percentage points higher/);
  player.w.close();

  const coach = await open('admin.html');
  const {q,change} = coach;
  assert.match(q('.heat-key').textContent,/Varsity.*65%.*JV.*55%/s);
  assert.equal(q('.heat-tables tbody tr td[data-label="Fairways"]').className,'developing');
  assert.equal(q('.heat-total td[data-label="Fairways"]').className,'developing');
  assert.equal(q('.heat-total td[data-label="Score /18"]').className,'');
  const headings = () => Array.from(q('.heat-tables thead').querySelectorAll('th'), th => th.textContent.replace(/ [↕▲▼]$/, ''));
  assert.deepEqual(headings(), ['Name','Rounds','Score /18','Fairways','GIR','Putts /18','Penalties /18']);
  q('#rosterMore').click();
  assert.deepEqual(headings().slice(7,10), ['Avg Diff','SG: Putting /18','SG: Off the Tee /18']);
  q('.roster-actions button').click();
  assert(q('.trend-regression'));
  assert.match(q('#coachingAdvice').textContent, /Varsity.*65%/);
  change('.trend-metric','Fairways');
  change('#detailTeam','JV');
  q('#saveTeamBtn').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.match(q('#detailTeamMessage').textContent, /Team saved/);
  assert.match(q('.trend-body').textContent, /Strength.*JV.*55%/);
  assert.doesNotMatch(q('#coachingAdvice').textContent, /Varsity/);
  assert.equal(q('.heat-total td[data-label="Fairways"]').className,'strong');
  // Switching views from the player should keep one Back step to the roster.
  const depth = coach.w.history.length;
  q('#menuToggle').click();
  q('#menuYearMgmt').click();
  assert.equal(coach.w.history.length, depth);
  assert(!q('#dashboard').classList.contains('player-view-open'));
  assert(!q('#yearMgmt').classList.contains('hidden'));
  q('.edit-year[data-year-id="v"]').click();
  assert.match(q('#editYearHeading').textContent,/2027/);
  q('.edit-year-pick').click();
  assert.equal(q('#editYearRemoveSelectedBtn').textContent, 'Remove Selected (1)');
  q('#editYearBack').click();
  q('#addYearBtn').click();
  function type(selector, value) {
    q(selector).value = value;
    q(selector).dispatchEvent(new coach.w.Event('input', {bubbles:true}));
  }
  type('#walkLabel','2027');
  assert(q('#walkNextBtn').disabled);
  type('#walkLabel','2028');
  q('#walkNextBtn').click();
  q('.walk-returning').click();
  q('#walkNextBtn').click();
  q('#walkAddPlayerRow').click();
  type('.walk-new-name','New Player');
  q('#walkNextBtn').click();
  assert.match(q('#walkReview').textContent, /2028.*Test.*New Player/s);
  q('#walkBackBtn').click();
  assert.equal(q('.walk-new-name').value, 'New Player');
  coach.w.close();
  rounds.splice(0, rounds.length,
    {...rounds[0], SummaryFairwaysHit:4, SummaryFairwaysAttempted:6},
    {...rounds[1], SummaryFairwaysHit:null, SummaryFairwaysAttempted:6});
  const partial = await open('admin.html');
  const fairway = 'td[data-label="Fairways"]';
  for (const row of ['.heat-tables tbody tr', '.heat-total', '#teamTiles']) {
    assert.match(partial.q(row + ' ' + fairway).textContent, /67%/);
  }
  partial.q('.roster-actions button').click();
  assert.match(partial.q('#playerDetailTiles').textContent, /67%\s*Fairway/);
  partial.w.close();
  const profile = await open('player.html');
  assert.match(profile.q('#statTiles').textContent, /Fairways\s*67%/);
  profile.w.close();

  // A first outing well above the rest reverses the recent trend.
  const sample = rounds[0];
  rounds.splice(0, rounds.length, ...[105,80,81,82,83,84].map((SummaryScore,i) => ({
    ...sample, RoundID:'score-' + i, Date:'2026-08-0' + (i + 1), SummaryScore
  })), {...sample, Year:'j', RoundID:'only'});
  const chart = await open('player.html');
  const direction = () => {
    const line = chart.q('.trend-regression');
    return Math.sign(+line.getAttribute('y1') - +line.getAttribute('y2'));
  };
  assert.equal(direction(), -1);
  chart.change('.round-window','5');
  assert.equal(direction(), 1);
  assert.match(chart.q('.trend-key').textContent, /\+1\.0 per round/);
  chart.q('[aria-label="Previous round"]').click();
  assert.match(chart.q('.trend-readout strong').textContent, /83\.0/);
  chart.change('#seasonSelect','j');
  assert.equal(chart.q('.trend-regression'), null);
  assert(chart.q('.trend-average'));
  chart.w.close();
  console.log('Scoring trends, team ratings, coach reassignment and season management passed');
}
run().catch(error => {console.error(error); process.exitCode = 1;});
