// Season-scoped views shared by the coach dashboard and private player page.
const GolfPerformance = (() => {
  // JV and unassigned players use the original targets. Only the selected
  // season's Varsity assignment raises the cutoffs, never the school level.
  const metrics = [
    { key: 'score', label: 'Score /18' },
    { key: 'fairways', label: 'Fairways', percent: true, good: 0.55, weak: 0.40, varsity: { good: 0.65, weak: 0.50 } },
    { key: 'gir', label: 'GIR', percent: true, good: 0.40, weak: 0.25, varsity: { good: 0.50, weak: 0.35 } },
    { key: 'putts', label: 'Putts /18', good: 33, weak: 36, varsity: { good: 31, weak: 34 } },
    { key: 'penalties', label: 'Penalties /18', good: 1.8, weak: 3.6, varsity: { good: 1, weak: 2 } }
  ];
  const skills = metrics.filter(m => m.good != null);
  const targets = (metric, team) => team === 'Varsity' && metric.varsity ? metric.varsity : metric;
  const levelNames = { strong: 'Strength', developing: 'Developing', focus: 'Practice focus', missing: 'No data' };
  const present = v => v !== '' && v != null && Number.isFinite(Number(v));
  const format = (metric, value) => metric.percent ? Stats.fmtPct(value) : Stats.fmtAvg(value);
  const date = r => new Date(r.Date.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const ranges = '<option value="0">Full season</option><option value="10">Last 10 rounds</option><option value="5">Last 5 rounds</option>';

  function windowRounds(rounds, count) {
    return rounds.slice().sort((a, b) => a.Date.localeCompare(b.Date) ||
      String(a.SubmittedAt || '').localeCompare(String(b.SubmittedAt || ''))).slice(-count);
  }

  // Calculate each player's totals once. Coach details also use the counts
  // to decide whether enough holes were tracked to give advice.
  function summarize(rounds, byRound, more = false) {
    const agg = Stats.aggregateRounds(rounds, byRound);
    const rates = Stats.applyTournamentWeighting(Stats.withRates(agg), rounds, byRound);
    const stats = {
      score: rates.scoringAvgPer18,
      fairways: rates.fairwayPct,
      gir: rates.girPct,
      putts: rates.puttingAvgPer18,
      penalties: rates.penaltiesPer18
    };
    if (more) Object.assign(stats, {
      diff: Stats.averageDifferential(rounds, byRound),
      sgPutting: rates.sgPuttingPer18,
      sgOtt: Stats.aggregateOffTee(rounds, byRound, findCourseByName).sgOffTeePer18,
      birdies: agg.birdies + agg.eagles,
      doubles: agg.doubles,
      worse: agg.worse
    });
    return { agg, stats };
  }

  function values(rounds, byRound, more = false) {
    return summarize(rounds, byRound, more).stats;
  }

  function band(metric, value, team) {
    if (value == null) return 'missing';
    const { good, weak } = targets(metric, team);
    if (good == null) return null;
    const meets = cutoff => metric.percent ? value >= cutoff : value < cutoff;
    return meets(good) ? 'strong' : meets(weak) ? 'developing' : 'focus';
  }

  function strengthTarget(metric, team) {
    const { good } = targets(metric, team);
    const name = team === 'Varsity' || team === 'JV' ? team : 'team';
    const unit = metric.key === 'putts' ? 'putts' : good === 1 ? 'penalty stroke' : 'penalty strokes';
    const goal = metric.percent ? 'at least ' + Stats.fmtPct(good) : `under ${good} ${unit} per 18`;
    return `The ${name} target is ${goal}`;
  }

  // Advice and roster ratings use the same recorded opportunities and cutoffs.
  function practice(rounds, holes, team) {
    if (!rounds.length) return 'Log a round to start tracking your game.';
    const recent = windowRounds(rounds, 5);
    const stats = values(recent, holes);
    const drills = {
      putts: 'Hit ten putts from 25 feet. Count how many finish within three feet of the hole.',
      gir: 'Pick a target at your usual approach distance. Hit ten balls and track how many finish on the green.',
      fairways: 'Choose two targets on the range as fairway edges. Hit five drives and five shots with a shorter club. Compare how many stay between them.',
      penalties: 'Before your next round, mark the safest tee shot on each hole where water or out of bounds comes into play.'
    };
    const tracked = skills.filter(m => stats[m.key] != null);
    const focus = ['focus', 'developing'].map(level =>
      tracked.find(m => band(m, stats[m.key], team) === level)).find(Boolean);
    if (!tracked.length) return 'Track fairways, greens, putts or penalties next round for a practice suggestion.';
    if (!focus) return `Your recorded skills meet the ${team || 'team'} targets. Try playing nine holes with a different club off the tee and compare your fairways hit.`;
    const value = stats[focus.key];
    const result = format(focus, value);
    const period = recent.length === 1 ? 'Last round' : 'Last ' + recent.length + ' rounds';
    return period + ' · ' + focus.label + ' ' + result + '. ' +
      strengthTarget(focus, team) + '. ' + drills[focus.key];
  }

  function coachingAdvice(agg, stats, team) {
    if (agg.holesPlayed < 9) {
      return [{ area: 'Sample size', tip: 'Log at least nine holes for coaching suggestions.', severity: 'info' }];
    }
    const notes = [];
    const tips = {
      putts: ['Putting', 'Practice lag putts from 20–30 feet and finishes from 3–5 feet.', 'Work on pace and short putts.'],
      gir: ['Approach shots', 'Work on iron distance control and aim for the center of the green.', 'Practice approaches from common yardages.'],
      fairways: ['Driving accuracy', 'Compare a driver and a shorter club on a narrow target.', 'Work on repeating the same tee shot.'],
      penalties: ['Hazard avoidance', 'Choose safer targets near water and out of bounds.', 'Plan a safe miss before each tee shot.']
    };
    for (const metric of skills) {
      const value = stats[metric.key];
      const level = band(metric, value, team);
      if (level !== 'focus' && level !== 'developing') continue;
      if (metric.key === 'putts' && agg.puttsCounted < 9) continue;
      if (metric.key === 'fairways' && agg.fairwaysAttempted < 9) continue;
      const [area, urgent, developing] = tips[metric.key];
      const high = level === 'focus';
      notes.push({ area, severity: high ? 'high' : 'medium',
        tip: `${levelNames[level]} · ${metric.label} ${format(metric, value)}. ${strengthTarget(metric, team)}. ${high ? urgent : developing}` });
    }
    const bigNumbers = (agg.doubles + agg.worse) / agg.holesPlayed;
    const [watch, priority] = team === 'Varsity' ? [0.10, 0.20] : [0.15, 0.25];
    if (bigNumbers >= watch) {
      notes.push({ area: 'Course management', severity: bigNumbers >= priority ? 'high' : 'medium',
        tip: `Double bogey or worse on ${Stats.fmtPct(bigNumbers)} of holes. Practice taking a safe recovery shot from trouble.` });
    }
    if (!notes.length) {
      return [{ area: 'Overall', tip: 'No practice priority stands out in the recorded stats.', severity: 'info' }];
    }
    return notes.sort((a, b) => Number(b.severity === 'high') - Number(a.severity === 'high'));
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

  // Least-squares fit to the plotted scores per 18. Each outing contributes
  // one point at its original position, even when another score is missing.
  function scoreTrend(series) {
    const points = series.map((score, index) => ({ score, index }))
      .filter(p => Number.isFinite(p.score));
    if (points.length < 2) return null;
    const meanX = points.reduce((sum, p) => sum + p.index, 0) / points.length;
    const meanY = points.reduce((sum, p) => sum + p.score, 0) / points.length;
    let xy = 0, xx = 0;
    for (const { index, score } of points) {
      const dx = index - meanX;
      xy += dx * (score - meanY);
      xx += dx * dx;
    }
    const slope = xy / xx;
    const first = points[0].index, last = points.at(-1).index;
    const at = i => meanY + slope * (i - meanX);
    return { first, last, start: at(first), end: at(last), slope };
  }

  function trends(root, rounds, byRound, showProgress = false, team) {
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
      const fit = metric.key === 'score' ? scoreTrend(series) : null;
      const extent = fit ? [...recorded, fit.start, fit.end] : recorded;
      const step = metric.percent ? 0.1 : metric.key === 'penalties' ? 0.5 : 1;
      const low = Math.max(0, Math.floor(Math.min(...extent) / step) * step - step);
      const high = Math.min(metric.percent ? Math.max(1, ...recorded) : Infinity,
        Math.ceil(Math.max(...extent) / step) * step + step);
      const y = v => 100 * (high - v) / (high - low);
      const x = i => series.length === 1 ? 50 : i * 100 / (series.length - 1);
      let path = '';
      const points = series.map((v, i) => {
        if (v == null) return '';
        path += (series[i - 1] == null ? 'M' : 'L') + x(i) + ',' + y(v);
        return `<span class="trend-dot" style="left:${x(i)}%;top:${y(v)}%"></span>`;
      }).join('');
      const fmt = v => format(metric, v);
      const trendLine = fit ? `<line class="trend-regression" vector-effect="non-scaling-stroke"
        x1="${x(fit.first)}" y1="${y(fit.start)}" x2="${x(fit.last)}" y2="${y(fit.end)}"/>` : '';
      const legend = fit ? `<div class="trend-key"><span>Average</span>
        <span>Trend ${Stats.fmtDiff(+fit.slope.toFixed(1))} per round</span></div>` : 'Dashed line shows the average. ';
      body.innerHTML = `<div class="trend-summary">
        <span>Average <b>${fmt(average)}</b></span><span>Best <b>${fmt(best)}</b></span>
        <span>${recorded.length} of ${selected.length} rounds tracked</span></div>
        <div class="trend-plot" aria-hidden="true">
          ${[high, (high + low) / 2, low].map(v => `<div class="trend-guide" style="top:${y(v)}%"><span>${fmt(v)}</span></div>`).join('')}
          <div class="trend-average${fit ? ' dotted' : ''}" style="top:${y(average)}%"></div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="${path}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
            ${trendLine}
          </svg>
          ${points}<span class="trend-marker"></span>
        </div>
        <div class="trend-dates"><span>${date(selected[0])}</span><span>${selected.length > 1 ? date(selected.at(-1)) : ''}</span></div>
        <div class="trend-readout">
          <button type="button" class="secondary" aria-label="Previous round">‹</button>
          <div aria-live="polite"><strong></strong><div class="muted"></div></div>
          <button type="button" class="secondary" aria-label="Next round">›</button>
        </div>
        <div class="muted trend-note">${legend}${metric.percent ? 'Higher' : 'Lower'} is better. ${metric.key === 'score' ? 'Tournament rounds count twice in the average.' : ''}${recorded.length < series.length ? ' Gaps mean no data.' : ''}</div>`;
      if (metric.good != null) {
        const target = document.createElement('p');
        target.className = 'trend-change';
        target.textContent = levelNames[band(metric, average, team)] + ' · ' + strengthTarget(metric, team) + '.';
        body.querySelector('.trend-summary').after(target);
      }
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
      <p>Ratings use each player's team for this season. Unassigned players use JV targets. Values between the cutoffs are developing. Colors use unrounded values.</p>
      ${['Varsity', 'JV'].map(team => `<div class="table-scroll"><table><thead><tr><th>${team}</th><th>Strength</th><th>Practice focus</th></tr></thead><tbody>
      ${skills.map(m => {
        const { good, weak } = targets(m, team);
        return `<tr><th>${m.label}</th><td>${m.percent ? '≥' : '&lt;'} ${format(m,good)}</td><td>${m.percent ? '&lt;' : '≥'} ${format(m,weak)}</td></tr>`;
      }).join('')}</tbody></table></div>`).join('')}</details>`;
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
            const level = band(m, v, player ? player.Team : group.team);
            if (level === null) {
              cell.textContent = format(m, v);
              continue;
            }
            const symbol = { strong: '✓', developing: '•', focus: '!', missing: '' }[level];
            cell.className = level;
            cell.textContent = symbol + ' ' + format(m, v);
            cell.setAttribute('aria-label', m.label + ', ' + format(m, v) + ', ' + levelNames[level]);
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

  return { trends, scoreTrend, progress, heatmap, summarize, values, windowRounds, band, metrics, heatRows, sortOptions, ranges, practice, coachingAdvice };
})();
