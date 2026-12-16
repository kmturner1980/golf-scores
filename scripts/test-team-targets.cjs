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
  assert.match(player.q('#practice').textContent, /Fairways 60%.*Varsity.*65%/);
  const totals = player.q('#statTiles').textContent;
  player.change('.trend-metric','Fairways');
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
  q('.roster-actions button').click();
  assert.match(q('#coachingAdvice').textContent, /Varsity.*65%/);
  change('.trend-metric','Fairways');
  change('#detailTeam','JV');
  q('#saveTeamBtn').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.match(q('#detailTeamMessage').textContent, /Team saved/);
  assert.match(q('.trend-body').textContent, /Strength.*JV.*55%/);
  assert.doesNotMatch(q('#coachingAdvice').textContent, /Varsity/);
  assert.equal(q('.heat-total td[data-label="Fairways"]').className,'strong');
  coach.w.close();
  console.log('Team ratings, coach reassignment and player season switching passed');
}
run().catch(error => {console.error(error); process.exitCode = 1;});
