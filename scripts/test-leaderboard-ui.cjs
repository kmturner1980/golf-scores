const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const page = fs.readFileSync('leaderboard.html', 'utf8');
const dom = new JSDOM(page, { runScripts: 'outside-only' });
const { window } = dom;
const doc = window.document;
const el = (selector) => doc.querySelector(selector);
const pending = [];
window.fetch = (url, options) =>
  new Promise((resolve) => {
    pending.push({ url, options, payload: JSON.parse(options.body).payload, resolve });
  });
const sample = [
  { name: 'A. <i>One</i>', rounds: 10, avg: 73.8, low18: 70, gain: 3.4, gir: 62, rank: 1 },
  { name: 'B. Two', rounds: 14, avg: 73.8, low18: 70, gain: 3.4, gir: 59, rank: 1 },
  { name: 'C. Three', rounds: 12, avg: 74.1, low18: 72, gain: 1.2, rank: 3 },
];
const data = {
  years: ['2027', '2026'],
  year: '2026',
  boards: { avg: sample, low18: sample, gain: sample, gir: sample },
};
async function respond(call, result, ok = true) {
  call.resolve({ ok, json: async () => result });
  await new Promise((resolve) => setImmediate(resolve));
}
function select(selector, value) {
  el(selector).value = value;
  el(selector).dispatchEvent(new window.Event('change'));
}

async function run() {
  const code = ['api', 'leaderboard']
    .map((f) => fs.readFileSync('assets/js/' + f + '.js', 'utf8'))
    .join('\n');
  window.eval("const SUPABASE_URL='https://example.invalid', SUPABASE_PUBLISHABLE_KEY='test';\n" + code);
  assert.equal(pending[0].url.pathname, '/rest/v1/rpc/golf_leaderboard');
  assert.deepEqual(pending[0].payload, {
    action: 'leaderboard',
    school: 'High School',
    year: null,
    sex: 'Boy',
  });
  await respond(pending.shift(), data);
  assert.equal(el('#season').value, '2026');
  assert.equal(el('tbody .pos').textContent, 'T1');
  assert.equal(el('tbody .chosen').textContent, '73.8');
  assert.equal(el('tbody .golfer').textContent, sample[0].name);
  assert.equal(el('#highlights i, #results i'), null);
  assert.equal(el('tbody tr:last-child .gir').textContent, '—');
  assert.equal(el('thead .low9'), null);
  el('thead .gain button').click();
  assert.equal(el('#stat').value, 'gain');
  assert.equal(el('tbody .chosen').textContent, '3.4');
  select('#stat', 'fairways');
  assert.match(el('#results').textContent, /three qualifying/);
  el('.award').click();
  assert.equal(el('#stat').value, 'low18');
  assert.equal(el('tbody .chosen').textContent, '70');
  // jsdom has the dialog element but does not implement its modal methods.
  el('dialog').showModal ??= function () {
    this.open = true;
  };
  el('dialog').close ??= function () {
    this.open = false;
  };
  el('#rules').click();
  assert.equal(el('dialog').open, true);
  el('#done').click();
  assert.equal(el('dialog').open, false);
  assert.equal(pending.length, 0);
  select('#season', '2027');
  assert.equal(pending[0].payload.year, '2027');
  select('#school', 'Junior High');
  el('[value=Girl]').click();
  assert.deepEqual(pending[2].payload, {
    action: 'leaderboard',
    school: 'Junior High',
    year: null,
    sex: 'Girl',
  });
  await respond(pending.pop(), { years: ['2025'], year: '2025', boards: {} });
  await respond(pending.shift(), data);
  await respond(pending.shift(), data);
  assert.equal(el('#season').value, '2025');
  assert.equal(el('#standings').hidden, true);
  assert.equal(el('#leaders').hidden, true);
  assert.match(el('#status').textContent, /three golfers/);
  el('[value=Boy]').click();
  await respond(pending.shift(), { message: 'backend details' }, false);
  assert.equal(el('#retry').hidden, false);
  assert.doesNotMatch(el('#status').textContent, /backend details/);
  el('#retry').click();
  await respond(pending.shift(), { years: [], year: null, boards: {} });
  assert.match(el('#status').textContent, /No seasons/);
  assert.equal(el('#season').disabled, true);
  select('#school', 'High School');
  await respond(pending.shift(), {
    years: ['2026'],
    year: '2026',
    boards: { low9: sample.map((p) => ({ ...p, low9: 36 })) },
  });
  assert.equal(el('#stat').value, 'low9');
  assert.equal(el('tbody .chosen').textContent, '36');
  window.close();
  console.log('Leaderboard UI checks passed');
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
