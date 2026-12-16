(function () {
  const params = new URLSearchParams(location.search);
  const token = params.get('token');
  const byId = id => document.getElementById(id);
  const els = { recentRounds: byId('recentRounds'), seasonSelect: byId('seasonSelect') };
  let playerData;
  let selectedSeasonId = params.get('season');

  function selectedSeason() {
    return (playerData.seasons || []).find((s) => s.yearId === selectedSeasonId) || null;
  }

  function isSelectedSeasonLocked() { return !!selectedSeason()?.isLocked; }

  function populateSeasonSelect() {
    const seasons = playerData.seasons || [];
    els.seasonSelect.innerHTML = ['High School','Junior High'].map(type => {
      const group = seasons.filter(s => (s.teamType || 'High School') === type);
      if (!group.length) return '';
      const options = group.sort((a,b) => b.label.localeCompare(a.label)).map(s =>
        `<option value="${escapeHtml(s.yearId)}">${escapeHtml(s.label)}</option>`);
      return `<optgroup label="${type}">${options.join('')}</optgroup>`;
    }).join('');
    if (!seasons.some((s) => s.yearId === selectedSeasonId)) {
      const defaults = seasons.filter(s => s.isDefault && !s.isLocked);
      const open = defaults.find(s => s.teamType === 'High School') || defaults[0] || seasons.find(s => !s.isLocked);
      selectedSeasonId = (open || seasons[0] || {}).yearId || null;
    }
    els.seasonSelect.value = selectedSeasonId || '';
  }

  function renderRecentRounds(rounds, holeScores) {
    const byRound = Stats.groupBy(holeScores, 'RoundID');
    const sorted = [...rounds].sort((a, b) => new Date(b.Date) - new Date(a.Date));
    if (!sorted.length) {
      els.recentRounds.innerHTML = '<p class="muted">No rounds entered yet.</p>';
      return;
    }
    const rowsHtml = sorted.map((r) => {
      const holes = byRound[r.RoundID] || [];
      const { score, par } = Stats.roundScoreAndPar(r, holes);
      const diff = par ? score - par : null;
      const diffStr = diff == null ? '' : (diff > 0 ? `+${diff}` : diff === 0 ? 'E' : diff);
      const scoreDiff = Stats.scoreDifferential(r, holes);
      const badges = [
        Stats.isTournamentRound(r) ? '<span class="pill">Tournament</span>' : '',
        Stats.isSummaryRound(r) ? '<span class="pill">Totals</span>' : ''
      ].filter(Boolean).join(' ');
      const editCell = isSelectedSeasonLocked() ? '' :
        `<td><button type="button" class="secondary edit-round" data-round="${escapeHtml(r.RoundID)}">Edit</button></td>`;
      return `<tr>
        <td>${formatDate(r.Date)} ${badges}</td>
        <td>${escapeHtml(r.Course)}</td>
        <td>${r.HolesPlayed}</td>
        <td>${score == null ? '—' : score} <span class="muted">${diffStr}</span></td>
        <td>${Stats.fmtDiff(scoreDiff)}</td>
        ${editCell}
      </tr>`;
    }).join('');
    els.recentRounds.innerHTML = `<table>
      <thead><tr><th>Date</th><th>Course</th><th>Holes</th><th>Score</th><th>Differential</th>${isSelectedSeasonLocked() ? '' : '<th></th>'}</tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>`;
    els.recentRounds.querySelectorAll('.edit-round').forEach((btn) => {
      btn.addEventListener('click', () => location.assign(roundUrl(btn.dataset.round)));
    });
  }

  function formatDate(d) {
    // Parse "YYYY-MM-DD" as local calendar date, not UTC -- new Date("YYYY-MM-DD")
    // parses as UTC midnight, which renders as the previous day in timezones
    // west of UTC.
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
    if (!m) return escapeHtml(d);
    const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function escapeHtml(s) {
    return (s || '').toString().replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function roundUrl(edit) {
    const url = new URL('round.html', location.href);
    url.search = new URLSearchParams({ token, season: selectedSeasonId });
    if (edit) url.searchParams.set('edit', edit);
    return url.href;
  }

  function renderStats(id, entries) {
    byId(id).innerHTML = entries.map(([label, value]) =>
      `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
  }

  function practice(rounds, holes, team) {
    if (!rounds.length) return 'Log a round to start tracking your game.';
    const recent = GolfPerformance.windowRounds(rounds, 5);
    const stats = GolfPerformance.values(recent, holes);
    const drills = {
      putts: 'Hit ten putts from 25 feet. Count how many finish within three feet of the hole.',
      gir: 'Pick a target at your usual approach distance. Hit ten balls and track how many finish on the green.',
      fairways: 'Choose two targets on the range as fairway edges. Hit five drives and five shots with a shorter club. Compare how many stay between them.',
      penalties: 'Before your next round, mark the safest tee shot on each hole where water or out of bounds comes into play.'
    };
    const skills = GolfPerformance.metrics.filter(m => drills[m.key] && stats[m.key] != null);
    const focus = ['focus', 'developing'].map(level =>
      skills.find(m => GolfPerformance.band(m, stats[m.key], team) === level)).find(Boolean);
    if (!skills.length) return 'Track fairways, greens, putts or penalties next round for a practice suggestion.';
    if (!focus) return `Your recorded skills meet the ${team || 'team'} targets. Try playing nine holes with a different club off the tee and compare your fairways hit.`;
    const value = stats[focus.key];
    const result = focus.percent ? Stats.fmtPct(value) : Stats.fmtAvg(value);
    const period = recent.length === 1 ? 'Last round' : 'Last ' + recent.length + ' rounds';
    return period + ' · ' + focus.label + ' ' + result + '. ' +
      GolfPerformance.strengthTarget(focus, team) + '. ' + drills[focus.key];
  }

  async function showDrafts(year) {
    const root = byId('playerDrafts');
    root.hidden = true;
    root.replaceChildren();
    const drafts = await RoundDraft.find('player', playerData.draftKey);
    if (year !== selectedSeasonId || isSelectedSeasonLocked()) return;
    for (const [season, edit] of drafts) {
      if (season !== year) continue;
      const round = edit && playerData.rounds.find(r => r.RoundID === edit && r.Year === year);
      if (edit && !round) continue;
      const link = document.createElement('a');
      link.href = roundUrl(edit);
      link.textContent = edit ? 'Resume edit · ' + round.Date + ' · ' + round.Course : 'Resume round draft';
      root.append(link);
      root.hidden = false;
    }
  }

  function renderSeason() {
    const season = selectedSeason();
    byId('playerTeamType').textContent = [season?.teamType, season?.team].filter(Boolean).join(' · ');
    const rounds = playerData.rounds.filter(r => r.Year === selectedSeasonId);
    const holes = Stats.groupBy(playerData.holeScores, 'RoundID');
    const stats = GolfPerformance.values(rounds, holes, true);
    const locked = !season || season.isLocked;
    showDrafts(selectedSeasonId);
    const enter = byId('enterRound');
    enter.hidden = locked;
    if (!locked) enter.href = roundUrl();
    else enter.removeAttribute('href');
    byId('yearLockedNotice').hidden = !locked;
    byId('yearLockedNotice').textContent = season
      ? 'This season is locked. Ask your coach about changes to a round.'
      : 'Ask your coach to add you to a season roster.';
    byId('newBest').hidden = byId('savedNotice').hidden = true;
    byId('newBest').replaceChildren();
    renderStats('statTiles', [
      ['Score /18', Stats.fmtAvg(stats.score)], ['Rounds', rounds.length],
      ['Fairways', Stats.fmtPct(stats.fairways)], ['Greens in regulation', Stats.fmtPct(stats.gir)],
      ['Putts /18', Stats.fmtAvg(stats.putts)], ['Penalties /18', Stats.fmtAvg(stats.penalties)]
    ]);
    renderStats('advancedStats', [
      ['Avg differential', Stats.fmtDiff(stats.diff)], ['SG: Putting /18', Stats.fmtDiff(stats.sgPutting)],
      ['SG: Off the tee /18', Stats.fmtDiff(stats.sgOtt)], ['Birdies+', stats.birdies],
      ['Doubles', stats.doubles], ['Worse than double', stats.worse]
    ]);
    byId('practice').textContent = practice(rounds, holes, season?.team);
    GolfPerformance.trends(byId('playerTrends'), rounds, holes, true, season?.team);
    GolfRecords.render(byId('personalBests'), playerData.rounds, selectedSeasonId, holes);
    renderRecentRounds(rounds, playerData.holeScores);
  }

  function syncUrl() {
    const url = new URL(location.href);
    url.hash = '';
    if (selectedSeasonId) url.searchParams.set('season', selectedSeasonId);
    else url.searchParams.delete('season');
    history.replaceState(null, '', url);
  }

  async function load() {
    try {
      if (!token) throw new Error('Ask your coach for your personal player link.');
      playerData = await Api.get({ action: 'getPlayer', token });
      byId('playerHeading').textContent = playerData.player.name;
      document.title = playerData.player.name + ' | Ambrose Golf';
      populateSeasonSelect();
      els.seasonSelect.hidden = !playerData.seasons.length;
      renderSeason();
      const result = new URLSearchParams(location.hash.slice(1));
      const saved = result.get('saved');
      const id = saved || result.get('updated');
      if (id && playerData.rounds.some(r => r.RoundID === id && r.Year === selectedSeasonId)) {
        if (saved) GolfRecords.celebrate(byId('newBest'), playerData, saved);
        byId('savedNotice').textContent = saved ? 'Round saved.' : 'Round updated.';
        byId('savedNotice').hidden = !byId('newBest').hidden;
      }
      if (id) syncUrl();
      byId('content').classList.remove('hidden');
    } catch (err) {
      byId('loadError').textContent = err.message;
      byId('loadError').classList.remove('hidden');
    }
  }

  els.seasonSelect.addEventListener('change', () => {
    selectedSeasonId = els.seasonSelect.value;
    syncUrl();
    renderSeason();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  load();
})();
