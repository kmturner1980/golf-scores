// Season-scoped views shared by the coach dashboard and private player page.
const GolfPerformance = (() => {
  // Cutoffs are in display order (strength, then practice priority).
  const metrics = [
    { key: 'score', label: 'Score /18' },
    { key: 'fairways', label: 'Fairways', good: 0.55, weak: 0.40, percent: true },
    { key: 'gir', label: 'GIR', good: 0.40, weak: 0.25, percent: true },
    { key: 'putts', label: 'Putts /18', good: 33, weak: 36 },
    { key: 'penalties', label: 'Penalties /18', good: 1.8, weak: 3.6 }
  ];
  const present = v => v !== '' && v != null && Number.isFinite(Number(v));
  const format = (metric, value) => metric.percent ? Stats.fmtPct(value) : Stats.fmtAvg(value);
  const date = r => new Date(r.Date.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const ranges = '<option value="0">Full season</option><option value="10">Last 10 rounds</option><option value="5">Last 5 rounds</option>';

  function windowRounds(rounds, count) {
    return rounds.slice().sort((a, b) => a.Date.localeCompare(b.Date) ||
      String(a.SubmittedAt || '').localeCompare(String(b.SubmittedAt || ''))).slice(-count);
  }

  function values(rounds, byRound, more = false) {
    const agg = Stats.aggregateRounds(rounds, byRound);
    const rates = Stats.applyTournamentWeighting(Stats.withRates(agg), rounds, byRound);
    // Use only recorded opportunities. Optional totals left blank are unknown.
    let penaltyHoles = 0, penalties = 0, attempts = 0, hits = 0, unknownGreens = 0;
    for (const r of rounds) {
      if (Stats.isSummaryRound(r)) {
        if (present(r.SummaryPenalties)) {
          penaltyHoles += Stats.holesCountFor(r);
          penalties += Number(r.SummaryPenalties);
        }
        if (present(r.SummaryFairwaysHit) && Number(r.SummaryFairwaysAttempted) > 0) {
          hits += Number(r.SummaryFairwaysHit);
          attempts += Number(r.SummaryFairwaysAttempted);
        }
      } else {
        for (const h of byRound[r.RoundID] || []) {
          if (!Number(h.Par) || !Number(h.Score)) continue;
          if (!h.GIR) unknownGreens++;
          if (present(h.Penalties)) {
            penaltyHoles++;
            penalties += Number(h.Penalties);
          }
          if (Number(h.Par) !== 3 && h.FairwayHit && h.FairwayHit !== 'NA') {
            attempts++;
            if (h.FairwayHit === 'Y') hits++;
          }
        }
      }
    }
    const extra = more ? {
      diff: Stats.averageDifferential(rounds, byRound),
      sgPutting: rates.sgPuttingPer18,
      sgOtt: Stats.aggregateOffTee(rounds, byRound, findCourseByName).sgOffTeePer18,
      birdies: agg.birdies + agg.eagles,
      doubles: agg.doubles,
      worse: agg.worse
    } : {};
    return {
      ...extra,
      score: rates.scoringAvgPer18,
      fairways: attempts ? hits / attempts : null,
      gir: agg.girCounted > unknownGreens ? agg.girHit / (agg.girCounted - unknownGreens) : null,
      putts: rates.puttingAvgPer18,
      penalties: penaltyHoles ? penalties * 18 / penaltyHoles : null
    };
  }

  function band(metric, value) {
    if (value == null) return 'missing';
    if (metric.good == null) return null;
    const meets = cutoff => metric.percent ? value >= cutoff : value < cutoff;
    return meets(metric.good) ? 'strong' : meets(metric.weak) ? 'developing' : 'focus';
  }

  function progress(metric, rounds, byRound) {
    const size = Math.min(5, Math.floor(rounds.length / 2));
    if (size < 2) return '';
    const ordered = windowRounds(rounds, size * 2);
    if (ordered.some(r => values([r], byRound)[metric.key] == null)) return '';
    const before = values(ordered.slice(0, size), byRound)[metric.key];
    const after = values(ordered.slice(size), byRound)[metric.key];
    const units = metric.percent ? 'percentage point' :
      {score:'stroke', putts:'putt', penalties:'penalty stroke'}[metric.key];
    const delta = +((after - before) * (metric.percent ? 100 : 1)).toFixed(1);
    const count = Math.abs(delta);
    const change = count === 0 ? 'No change' :
      count + ' ' + units + (count === 1 ? '' : 's') + (delta > 0 ? ' higher' : ' lower');
    return change + ' over the last ' + size + ' rounds compared with the previous ' + size + '.';
  }

  function trends(root, rounds, byRound, showProgress = false) {
    const metricIndex = root.querySelector('.trend-metric')?.selectedIndex || 0;
    const period = root.querySelector('.round-window')?.value || '0';
    root.innerHTML = `<div class="performance-head">
      <h2>Performance trends</h2>
      <select class="trend-metric" aria-label="Trend metric">${metrics.map(m => `<option>${m.label}</option>`).join('')}</select>
      <select class="round-window" aria-label="Trend period">${ranges}</select>
    </div><div class="trend-body"></div>`;
    const picker = root.querySelector('.trend-metric');
    const range = root.querySelector('.round-window');
    const body = root.querySelector('.trend-body');
    picker.selectedIndex = metricIndex;
    range.value = period;
    function draw() {
      const metric = metrics[picker.selectedIndex];
      const selected = windowRounds(rounds, Number(range.value));
      const series = selected.map(r => values([r], byRound)[metric.key]);
      const recorded = series.filter(present);
      if (!recorded.length) {
        body.innerHTML = '<p class="muted">No ' + metric.label.toLowerCase() + ' data for this period.</p>';
        return;
      }
      const average = values(selected, byRound)[metric.key];
      const best = metric.percent ? Math.max(...recorded) : Math.min(...recorded);
      const step = metric.percent ? 0.1 : metric.key === 'penalties' ? 0.5 : 1;
      const low = Math.max(0, Math.floor(Math.min(...recorded) / step) * step - step);
      const high = Math.min(metric.percent ? Math.max(1, ...recorded) : Infinity,
        Math.ceil(Math.max(...recorded) / step) * step + step);
      const y = v => 100 * (high - v) / (high - low);
      const x = i => series.length === 1 ? 50 : i * 100 / (series.length - 1);
      let path = '';
      const points = series.map((v, i) => {
        if (v == null) return '';
        path += (series[i - 1] == null ? 'M' : 'L') + x(i) + ',' + y(v);
        return `<span class="trend-dot" style="left:${x(i)}%;top:${y(v)}%"></span>`;
      }).join('');
      const fmt = v => format(metric, v);
      body.innerHTML = `<div class="trend-summary">
        <span>Average <b>${fmt(average)}</b></span><span>Best <b>${fmt(best)}</b></span>
        <span>${recorded.length} of ${selected.length} rounds tracked</span></div>
        <div class="trend-plot" aria-hidden="true">
          ${[high, (high + low) / 2, low].map(v => `<div class="trend-guide" style="top:${y(v)}%"><span>${fmt(v)}</span></div>`).join('')}
          <div class="trend-average" style="top:${y(average)}%"></div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>
          ${points}<span class="trend-marker"></span>
        </div>
        <div class="trend-dates"><span>${date(selected[0])}</span><span>${selected.length > 1 ? date(selected.at(-1)) : ''}</span></div>
        <div class="trend-readout">
          <button type="button" class="secondary" aria-label="Previous round">‹</button>
          <div aria-live="polite"><strong></strong><div class="muted"></div></div>
          <button type="button" class="secondary" aria-label="Next round">›</button>
        </div>
        <div class="muted trend-note">Dashed line shows the average. ${metric.percent ? 'Higher' : 'Lower'} is better. ${metric.key === 'score' ? 'Tournament rounds count twice in the average.' : ''}${recorded.length < series.length ? ' Gaps mean no data.' : ''}</div>`;
      if (showProgress) {
        const comparison = progress(metric, selected, byRound);
        if (comparison) {
          const line = document.createElement('p');
          line.className = 'trend-change';
          line.textContent = comparison;
          body.querySelector('.trend-summary').after(line);
        }
      }
      const plot = body.querySelector('.trend-plot');
      const [prev, next] = body.querySelectorAll('button');
      const marker = plot.querySelector('.trend-marker');
      let index;
      function select(i) {
        if (i === index || !selected[i]) return;
        index = i;
        const r = selected[i];
        marker.hidden = series[i] == null;
        marker.style.left = x(i) + '%';
        marker.style.top = y(series[i]) + '%';
        body.querySelector('strong').textContent = date(r) + ' · ' + metric.label + ' · ' + (series[i] == null ? 'Not tracked' : fmt(series[i]));
        body.querySelector('.trend-readout .muted').textContent = [r.Course, Stats.holesCountFor(r) + ' holes',
          Stats.isTournamentRound(r) ? 'Tournament' : ''].filter(Boolean).join(' · ');
        prev.disabled = i === 0;
        next.disabled = i === selected.length - 1;
      }
      prev.onclick = () => select(index - 1);
      next.onclick = () => select(index + 1);
      plot.onpointerdown = plot.onpointermove = e => {
        const box = plot.getBoundingClientRect();
        select(Math.round((e.clientX - box.left) / box.width * (series.length - 1)));
      };
      select(series.length - 1);
    }
    picker.onchange = range.onchange = draw;
    draw();
  }

  const sortOptions = `
    <option value="avg-asc">Score /18 · Low to high</option>
    <option value="avg-desc">Score /18 · High to low</option>
    <option value="name-asc">Name · A to Z</option>
    <option value="name-desc">Name · Z to A</option>
    <option value="rounds-desc">Rounds · Most first</option>
    <option value="rounds-asc">Rounds · Fewest first</option>`;

  const extraMetrics = [
    {key:'diff', label:'Avg Diff', format: Stats.fmtDiff},
    {key:'sgPutting', label:'SG: Putting /18', format: Stats.fmtDiff},
    {key:'sgOtt', label:'SG: Off the Tee /18', format: Stats.fmtDiff},
    {key:'birdies', label:'Birdies+', format: String},
    {key:'doubles', label:'Doubles', format: String},
    {key:'worse', label:'Worse', format: String}
  ];

  function heatRows(players, roundsByPlayer, byRound, count, order, more = false) {
    const [key, direction] = order.split('-');
    const sign = direction === 'asc' ? 1 : -1;
    return players.map(player => {
      const rounds = windowRounds(roundsByPlayer[player.Token] || [], count);
      return { player, rounds, stats: values(rounds, byRound, more) };
    }).sort((a, b) => {
      const names = a.player.Name.localeCompare(b.player.Name, undefined, { sensitivity: 'base' });
      if (key === 'name') return sign * names;
      if (key === 'rounds') return sign * (a.rounds.length - b.rounds.length) || names;
      const metric = key === 'avg' ? 'score' : key;
      const x = a.stats[metric], y = b.stats[metric];
      if (x == null || y == null) return Number(x == null) - Number(y == null) || names;
      return sign * (x - y) || names;
    });
  }

  function heatmap(root, groups, roundsByPlayer, byRound, {showPlayer, copyButton, sort, count, more}) {
    const columns = more ? metrics.concat(extraMetrics) : metrics;
    const keys = ['name', 'rounds', ...columns.map(m => m.key === 'score' ? 'avg' : m.key)];
    if (!keys.includes(sort.value.split('-')[0])) sort.value = 'avg-asc';
    const expanded = root.querySelector('.heat-key')?.open;
    root.innerHTML = `<div class="heat-legend"><span class="strong">✓ Strength</span><span class="developing">• Developing</span>
      <span class="focus">! Practice focus</span><span>— No data</span></div>
      <div class="heat-tables"></div>
      <details class="heat-key"><summary>How stats are calculated</summary>
      <p>Team rows combine the displayed players. Minimum rounds uses the full season. Each period uses each golfer’s most recent rounds in the selected season. Scoring, putting and penalties are per 18 holes. Tournament scores count twice. Missing stats are excluded. GIR means greens in regulation.</p>
      <div class="table-scroll"><table><thead><tr><th>Metric</th><th>Strength</th><th>Practice focus</th></tr></thead><tbody>
      ${metrics.filter(m => m.good != null).map(m => `<tr><th>${m.label}</th><td>${m.percent ? '≥' : '&lt;'} ${format(m,m.good)}</td><td>${m.percent ? '&lt;' : '≥'} ${format(m,m.weak)}</td></tr>`).join('')}
      </tbody></table></div><p>Values between the cutoffs are developing. Colors use unrounded values.</p></details>`;
    root.querySelector('.heat-key').open = !!expanded;
    // All columns remain sortable when narrow screens hide the skill headers.
    const order = sort.value;
    sort.innerHTML = sortOptions;
    for (const metric of columns.slice(1)) {
      sort.add(new Option(metric.label + ' · Low to high', metric.key + '-asc'));
      sort.add(new Option(metric.label + ' · High to low', metric.key + '-desc'));
    }
    sort.value = order;
    const tables = root.querySelector('.heat-tables');
    function draw() {
      tables.replaceChildren();
      for (const [index, group] of groups.entries()) {
        const rows = heatRows(group.players, roundsByPlayer, byRound, count, sort.value, more);
        const table = document.createElement('table');
        table.innerHTML = `<caption></caption><thead><tr><th scope="col">Player</th><th scope="col">Rounds</th>
          ${columns.map(m => `<th scope="col">${m.label}</th>`).join('')}</tr></thead><tbody></tbody>`;
        table.caption.textContent = group.title + ' (' + rows.length + ')';
        keys.forEach((key, i) => {
          const th = table.tHead.rows[0].cells[i];
          th.setAttribute('aria-label', th.textContent);
          const active = sort.value === key + '-asc' || sort.value === key + '-desc';
          const asc = sort.value === key + '-asc';
          if (active) th.setAttribute('aria-sort', asc ? 'ascending' : 'descending');
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = (i === 0 ? 'Name' : th.textContent) + (active ? (asc ? ' ▲' : ' ▼') : ' ↕');
          button.onclick = () => {
            const offset = scroll.scrollLeft;
            sort.value = key + (asc || (!active && key === 'rounds') ? '-desc' : '-asc');
            draw();
            tables.children[index].scrollLeft = offset;
            tables.children[index].querySelectorAll('thead button')[i].focus({ preventScroll: true });
          };
          th.replaceChildren(button);
        });
        function addRow(player, rounds, stats) {
          const row = table.tBodies[0].insertRow();
          const name = document.createElement('th');
          name.scope = 'row';
          row.append(name);
          if (player) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = player.Name;
            button.onclick = () => showPlayer(player.Token);
            const actions = document.createElement('div');
            actions.className = 'roster-actions';
            actions.append(button, copyButton(player));
            name.append(actions);
          } else {
            name.textContent = 'Team';
            row.className = 'heat-total';
          }
          row.insertCell().textContent = rounds.length;
          for (const m of columns) {
            const cell = row.insertCell();
            cell.dataset.label = m.label;
            const v = stats[m.key];
            if (m.format) {
              cell.textContent = m.format(v);
              continue;
            }
            const level = band(m, v);
            if (level === null) {
              cell.textContent = format(m, v);
              continue;
            }
            const symbol = { strong: '✓', developing: '•', focus: '!', missing: '' }[level];
            cell.className = level;
            cell.textContent = symbol + ' ' + format(m, v);
            cell.setAttribute('aria-label', m.label + ', ' + format(m, v) + ', ' + (level === 'missing' ? 'No data' : level));
          }
        }
        rows.forEach(({player, rounds, stats}) => addRow(player, rounds, stats));
        const all = rows.flatMap(row => row.rounds);
        addRow(null, all, values(all, byRound, more));
        const scroll = document.createElement('div');
        scroll.className = 'table-scroll';
        scroll.tabIndex = 0;
        scroll.append(table);
        tables.append(scroll);
      }
    }
    draw();
  }

  return { trends, progress, heatmap, values, windowRounds, band, metrics, heatRows, sortOptions, ranges };
})();
