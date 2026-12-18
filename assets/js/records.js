// One player's complete rounds, in playing order. Never infer an unreported stat.
const GolfRecords = (() => {
  const number = v => v == null || String(v).trim() === '' ? null : Number(v);
  const order = r => [r.Date, r.SubmittedAt, r.RoundID].join('|');
  const signed = n => n === 0 ? 'E' : n > 0 ? '+' + n : String(n);

  function card(r, byRound) {
    const n = Stats.holesCountFor(r);
    if (![9, 18].includes(n)) return;
    const summary = Stats.isSummaryRound(r);
    const holes = summary ? [] : [...(byRound[r.RoundID] || [])].sort((a,b) => a.Hole - b.Hole);
    if (!summary && (holes.length !== n || holes.some(h => !(h.Score > 0 && h.Par > 0)))) return;
    const { score, par } = Stats.roundScoreAndPar(r, holes);
    if (!(score > 0)) return;
    const a = Stats.aggregateHoles(holes);
    const stat = (key, value) => summary ? number(r['Summary' + key]) : value;
    const birdies = stat('Birdies', a.birdies);
    const eagles = stat('Eagles', a.eagles);
    const pars = stat('Pars', a.pars);
    const better = [pars, birdies, eagles].every(Number.isFinite) ? pars + birdies + eagles : null;
    // Records require a complete card even when a season rate can use partial data.
    const putts = Stats.roundPutts(r, holes);
    const gir = summary ? (Stats.recorded(r.SummaryGIR, n) ? Number(r.SummaryGIR) : null)
      : a.girCounted === n ? a.girHit : null;
    const hit = stat('FairwaysHit', a.fairwaysHit);
    const attempts = stat('FairwaysAttempted', a.fairwaysAttempted);
    const complete = summary || holes.every(h => +h.Par === 3 || Stats.fairwayOpportunity(h));
    const fairways = complete && attempts > 0 && Stats.recorded(attempts, n) &&
      Stats.recorded(hit, attempts) ? hit / attempts : null;
    return { r, n, holes, score, par, birdies, eagles, better, putts, gir, fairways };
  }

  function calculate(rounds, byRound) {
    const cards = rounds.map(r => card(r, byRound)).filter(Boolean)
      .sort((a,b) => order(a.r).localeCompare(order(b.r)));
    const records = new Map();
    const windows = { 9: [], 18: [] };
    let played = 0, birdies = 0, clean = 0, safe = 0, previousSize;
    for (const [index, c] of cards.entries()) {
      const { r, n, holes, score, par } = c;
      const group = (category, label, value, display = String(value), source = [c]) => {
        if (!Number.isFinite(value)) return;
        const key = (category === 'Milestones' ? '' : n) + label;
        const old = records.get(key);
        const lowerWins = category === 'Scoring' || label === 'Fewest putts';
        if (old && (lowerWins ? value >= old.value : value <= old.value)) return;
        records.set(key, { key, category, label, value, display, source, c });
      };
      const first = (label, condition) => {
        if (condition) group('Milestones', label, 1, '✓');
      };
      group('Scoring', 'Lowest score', score);
      if (par > 0) group('Scoring', 'To par', score - par, signed(score - par));
      if (Stats.isTournamentRound(r)) group('Scoring', 'Tournament score', score);
      const diff = Stats.scoreDifferential(r, holes);
      if (diff != null) group('Scoring', 'Differential', +diff.toFixed(1), diff.toFixed(1));
      const recent = windows[n];
      recent.push(c);
      if (recent.length > 5) recent.shift();
      if (recent.length === 5) {
        const avg = recent.reduce((sum,x) => sum + x.score, 0) / 5;
        group('Scoring', 'Five-round average', avg, avg.toFixed(1), [...recent]);
      }
      if (c.birdies > 0) group('Performance', 'Birdies', c.birdies);
      if (c.better > 0) group('Performance', 'Pars or better', c.better);
      if (c.gir > 0) group('Performance', 'Greens in regulation', c.gir);
      if (c.fairways > 0) group('Performance', 'Fairways hit', c.fairways, +(100*c.fairways).toFixed(1) + '%');
      if (c.putts != null) group('Performance', 'Fewest putts', c.putts);

      // Summary rounds and changes of format interrupt verifiable hole streaks.
      if (!holes.length || previousSize !== n) clean = safe = 0;
      previousSize = n;
      for (const [i, h] of holes.entries()) {
        const delta = h.Score - h.Par;
        clean = delta <= 0 ? clean + 1 : 0;
        safe = delta < 2 ? safe + 1 : 0;
        const streak = (label, length) => {
          if (!length) return;
          const priorCards = Math.ceil((length - i - 1) / n);
          group('Performance', label, length, length + (length === 1 ? ' hole' : ' holes'),
            cards.slice(index - priorCards, index + 1));
        };
        streak('Par or better streak', clean);
        streak('Without double or worse', safe);
      }
      played += n;
      birdies += c.birdies || 0;
      first('First birdie', c.birdies > 0);
      first('First eagle or better', c.eagles > 0);
      for (const target of [100,90,80,70]) first('Broke ' + target, n === 18 && score < target);
      first('First bogey-free nine', c.better === n || [0,9].some(i =>
        holes.length >= i+9 && holes.slice(i,i+9).every(h => +h.Score <= +h.Par)));
      first('First under-par round', score < par);
      first('100 birdies', birdies >= 100);
      first('1,000 holes played', played >= 1000);
    }
    return [...records.values()];
  }

  function add(parent, tag, text, cls) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    if (tag === 'button') el.type = 'button';
    parent.append(el);
    return el;
  }

  const caption = ({r}) => [String(r.Date).slice(0,10), r.Course].filter(Boolean).join(' · ');
  function inspect(title, source) {
    const dialog = add(document.body, 'dialog', null, 'best-dialog');
    dialog.setAttribute('aria-label', title);
    dialog.onclose = () => dialog.remove();
    add(dialog, 'button', 'Close').onclick = () => dialog.close();
    add(dialog, 'h2', title);
    for (const c of source) {
      const {r, n, holes, score, par} = c;
      add(dialog, 'h3', caption(c));
      add(dialog, 'p', [n + ' holes', r.Tees, Stats.isTournamentRound(r) && 'Tournament',
        'Score ' + score, par && 'Par ' + par].filter(Boolean).join(' · '));
      const stats = [['Birdies', c.birdies], ['Eagles+', c.eagles], ['GIR', c.gir],
        ['Putts', c.putts], ['Fairways', c.fairways == null ? null : Math.round(100*c.fairways)+'%']];
      add(dialog, 'p', stats.filter(([,v]) => v != null).map(pair => pair.join(' ')).join(' · '));
      if (holes.length) {
        const table = add(dialog, 'table');
        const head = add(table, 'tr');
        for (const key of ['Hole','Par','Score','Putts','GIR']) add(head, 'th', key);
        for (const h of holes) {
          const row = add(table, 'tr');
          for (const key of ['Hole','Par','Score','Putts','GIR']) add(row, 'td', h[key] ?? '–');
        }
      }
      if (r.Notes) add(dialog, 'p', r.Notes);
    }
    dialog.showModal();
  }

  function tile(grid, title, value, c, source) {
    const button = add(grid, 'button', null, 'best-tile');
    add(button, 'span', title);
    add(button, 'strong', value);
    add(button, 'small', caption(c));
    button.onclick = () => inspect(title + ' · ' + value, source);
  }

  function render(root, rounds, year, byRound) {
    const season = rounds.filter(r => r.Year === year);
    const sets = { Season: calculate(season, byRound), Career: calculate(rounds, byRound) };
    root.replaceChildren();
    add(root, root.tagName === 'DETAILS' ? 'summary' : 'h2', 'Personal bests');
    const controls = add(root, 'div', null, 'best-controls');
    const scope = add(controls, 'select');
    scope.setAttribute('aria-label', 'Personal bests period');
    for (const label of Object.keys(sets)) add(scope, 'option', label);
    const body = add(root, 'div');
    const compact = root.tagName === 'SECTION';
    function draw() {
      body.replaceChildren();
      const items = sets[scope.value];
      let rest;
      if (!items.length) add(body, 'p', 'No completed rounds for this period yet.', 'muted');
      for (const n of [18,9,null]) {
        const entries = items.filter(x => x.category === 'Milestones' ? !n : x.c.n === n)
          .sort((a,b) => Number(b.category === 'Scoring') - Number(a.category === 'Scoring'));
        if (!entries.length) continue;
        const title = n ? n + ' holes' : 'Milestones';
        const limit = compact ? (n ? 3 : 2) : entries.length;
        function list(container, rows) {
          add(container, 'h3', title);
          const grid = add(container, 'div', null, 'best-grid');
          for (const x of rows) tile(grid, x.label, x.display, x.c, x.source);
        }
        list(body, entries.slice(0, limit));
        if (entries.length > limit) {
          if (!rest) {
            rest = add(root, 'details', null, 'more-bests');
            add(rest, 'summary', 'More records');
          }
          list(rest, entries.slice(limit));
        }
      }
    }
    scope.onchange = () => {
      root.querySelector('.more-bests')?.remove();
      draw();
    };
    draw();
  }

  function recent(root, players, grouped, byRound) {
    const winners = [];
    for (const p of players) {
      const seen = new Set();
      for (const x of calculate(grouped[p.Token] || [], byRound)) {
        if (seen.has(x.c.r.RoundID)) continue;
        seen.add(x.c.r.RoundID);
        winners.push({ name:p.Name, x });
      }
    }
    root.replaceChildren();
    root.hidden = !winners.length;
    if (!winners.length) return;
    add(root, 'summary', 'Recent season achievements');
    const grid = add(root, 'div', null, 'best-grid');
    winners.sort((a,b) => order(b.x.c.r).localeCompare(order(a.x.c.r)));
    for (const { name, x } of winners.slice(0, 6)) {
      tile(grid, name + ' · ' + x.c.n + ' holes', x.label + ' ' + x.display, x.c, x.source);
    }
  }

  function celebrate(root, data, id) {
    const r = data.rounds.find(x => x.RoundID === id);
    if (!r) return;
    const byRound = Stats.groupBy(data.holeScores, 'RoundID');
    const earned = [];
    const seen = new Set();
    for (const scope of ['Career', 'Season']) {
      const rounds = data.rounds.filter(x => scope === 'Career' || x.Year === r.Year);
      const before = new Map(calculate(rounds.filter(x => x !== r), byRound).map(x => [x.key,x]));
      for (const x of calculate(rounds, byRound)) {
        if (x.c.r !== r || seen.has(x.key) || before.get(x.key)?.value === x.value) continue;
        seen.add(x.key);
        earned.push({scope,x});
      }
    }
    if (!earned.length) return;
    root.hidden = false;
    add(root, 'h2', 'New personal best');
    const grid = add(root, 'div', null, 'best-grid');
    for (const {scope,x} of earned.slice(0,3)) tile(grid, scope + ' · ' + x.label, x.display, x.c, x.source);
  }

  return { calculate, render, recent, celebrate };
})();
