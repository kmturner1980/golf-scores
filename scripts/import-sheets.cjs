// One-time transfer. Do not write student records to disk or console.
const fs = require('node:fs');
const vm = require('node:vm');
const source = 'https://script.google.com/macros/s/AKfycbxC_n_uTluT0-dZaOSTxTP7Mo0YZza0il6ZJL36HCsn9G5hg_SE8tNxpZMr4WWVULUeOw/exec';
const load = name => fs.readFileSync(__dirname + '/../assets/js/' + name + '.js', 'utf8');
const api = vm.runInNewContext(load('config') + '\n' + load('api') + '\nApi', { fetch, URL });

async function legacy(payload) {
  const response = await fetch(source, { method: 'POST', body: JSON.stringify(payload) });
  const result = await response.json();
  if (result.error) throw new Error(result.error);
  return result;
}

async function migrate() {
  const { SHEETS_PASSWORD, GOLF_PASSWORD } = process.env;
  if (!SHEETS_PASSWORD || !GOLF_PASSWORD) throw new Error('Set SHEETS_PASSWORD and GOLF_PASSWORD locally.');
  const { session } = await api.post({ action: 'adminLogin', password: GOLF_PASSWORD });
  try {
    const login = await legacy({ action: 'adminLogin', password: SHEETS_PASSWORD });
    let data;
    try {
      const url = new URL(source);
      url.searchParams.set('action', 'adminData');
      url.searchParams.set('session', login.session);
      const response = await fetch(url);
      data = await response.json();
      if (data.error) throw new Error(data.error);
    } finally {
      await legacy({ action: 'adminLogout', session: login.session });
    }
    for (const rows of Object.values(data)) {
      for (const row of rows) {
        for (const key of Object.keys(row)) if (row[key] === '') row[key] = null;
      }
    }
    // Some legacy seasons were removed from Years while scores and roster
    // memberships still referenced them. Keep the IDs and place them before
    // the real seasons so they cannot become the default selection.
    const existing = new Set(data.years.map(y => y.YearID));
    const missing = new Set([...data.playerYears.map(m => m.YearID), ...data.rounds.map(r => r.Year)]);
    const recovered = [];
    for (const yearId of missing) {
      if (existing.has(yearId)) continue;
      if (!yearId) throw new Error('A record has no season identifier.');
      recovered.push({ YearID: yearId, Label: 'Recovered season ' + (recovered.length + 1), IsLocked: true });
    }
    data.years.unshift(...recovered);
    console.log('Recovered locked seasons:', recovered.length);
    if (!process.argv.includes('--verify-only')) {
      await api.post({ action: 'importData', session, data });
    }
    const copy = await api.get({ action: 'adminData', session });
    const keys = {
      years: ['YearID'], players: ['Token'], playerYears: ['PlayerToken', 'YearID'],
      rounds: ['RoundID'], holeScores: ['RoundID', 'Hole']
    };
    for (const [key, fields] of Object.entries(keys)) {
      if (copy[key].length !== data[key].length) throw new Error('Count mismatch for ' + key);
      const id = row => JSON.stringify(fields.map(field => String(row[field])));
      const imported = new Map(copy[key].map(row => [id(row), row]));
      for (const row of data[key]) {
        const result = imported.get(id(row));
        if (!result) throw new Error('Missing record in ' + key);
        for (const [field, value] of Object.entries(row)) {
          if (field === 'Active' || field === 'IsCurrent' || value == null) continue;
          let expected = value;
          let actual = result[field];
          if (field === 'Date') expected = String(value).slice(0, 10);
          if (['DateAdded','CreatedAt','AddedAt','SubmittedAt'].includes(field)) {
            expected = Date.parse(value);
            actual = Date.parse(actual);
          }
          if (typeof actual === 'boolean') expected = String(value).toLowerCase();
          if (String(expected) !== String(actual)) throw new Error('Mismatch in ' + key + '.' + field);
        }
      }
      console.log(key, copy[key].length);
    }
    for (const { Token: token, Name: name } of data.players) {
      const history = await api.get({ action: 'getPlayer', token });
      if (history.player.name !== name) throw new Error('Player link mismatch');
      const seasons = new Set(data.playerYears.filter(m => m.PlayerToken === token).map(m => m.YearID));
      const ids = new Set(data.rounds.filter(r => r.PlayerToken === token && seasons.has(r.Year)).map(r => r.RoundID));
      if (history.rounds.length !== ids.size || history.rounds.some(r => !ids.has(r.RoundID)) ||
          history.holeScores.some(h => !ids.has(h.RoundID)) ||
          history.holeScores.length !== data.holeScores.filter(h => ids.has(h.RoundID)).length) {
        throw new Error('Player history mismatch');
      }
    }
    console.log('Player links and histories verified:', data.players.length);
  } finally {
    await api.post({ action: 'adminLogout', session });
  }
}

migrate().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
