(function () {
  const { isYearLockedRow, resolveViewingYearId, roundCardFields, yearListRows } = window.AdminLogic;
  const { escapeHtml, formatDate } = UI;
  const els = UI.elements([
    'rosterSort', 'yearSelect', 'yearMessage', 'manageTeamsBtn', 'teamTiles', 'rosterTable',
    'coachingAdvice', 'playerDetailName', 'detailTeamLabel', 'detailTeam', 'saveTeamBtn',
    'detailTeamMessage', 'playerDetailLink', 'playerDetailSexPill', 'playerDetailSexSelect',
    'editSexBtn', 'saveSexBtn', 'cancelSexBtn', 'playerDetailTiles', 'playerDetailRounds',
    'playerDetail', 'editRoundCard', 'dashboard', 'menuPanel', 'menuToggle', 'deletePlayerBtn',
    'loginCard', 'menuLogout', 'loadingOverlay', 'loginForm', 'loginMessage', 'loginBtn',
    'password', 'removeFromYearBtn', 'rosterNameFilter', 'rosterMinRounds', 'rosterFilterClearBtn',
    'backToRosterTop', 'backToRosterBottom', 'copyDetailLinkBtn', 'menuDashboard',
    'menuLeaderboard', 'menuYearMgmt'
  ]);
  let currentPlayerToken = null;
  const linkStatus = document.getElementById('linkStatus');
  const replaceLink = document.getElementById('replaceLink');
  let rosterScrollY = 0;              // window scrollY captured when the player view opens
  let playerViewOpen = false;         // whether the full-screen player view is showing
  const rosterPeriod = document.getElementById('rosterPeriod');
  const rosterMore = document.getElementById('rosterMore');
  const toggleTools = document.getElementById('toggleRosterTools');
  toggleTools.addEventListener('click', () => {
    toggleTools.setAttribute('aria-expanded', String(toggleTools.getAttribute('aria-expanded') !== 'true'));
  });
  rosterPeriod.innerHTML = GolfPerformance.ranges;
  els.rosterSort.innerHTML = GolfPerformance.sortOptions;
  for (const control of [rosterPeriod, rosterMore, els.rosterSort]) {
    control.addEventListener('change', renderRoster);
  }
  let selectedYearId = null;
  let rosterNameFilter = '';
  let rosterMinRounds = 0;

  const store = window.AdminLogic.createSeasonStore(() => window.localStorage);
  let session = sessionStorage.getItem('adminSession') || null;
  let data = { players: [], rounds: [], holeScores: [], years: [], playerYears: [] };

  function selectYear(yearId) {
    selectedYearId = yearId;
    store.writeViewingYearId(yearId);
  }

  const yearManager = createYearManager({
    getData: () => data, getYearId: () => selectedYearId, selectYear,
    post: payload => Api.post({ ...payload, session }), refresh, assignTeam,
    rosterPlayersForYear, groupSeasons, seasonName, playerLink, copyToClipboard
  });

  const coachRounds = createCoachRounds({
    getPlayer: () => data.players.find(p => p.Token === currentPlayerToken),
    getData: () => data, getYearId: () => selectedYearId, getSession: () => session, seasonName,
    onReturn() {
      showCoachDrafts();
      if (currentPlayerToken) showPlayerDetail(currentPlayerToken);
    },
    async onSaved() {
      await refresh();
      if (currentPlayerToken && playerViewOpen) showPlayerDetail(currentPlayerToken);
    }
  });

  function yearRounds() {
    return data.rounds.filter((r) => r.Year === selectedYearId);
  }

  function rosterPlayersForYear(yearId) {
    return window.AdminLogic.seasonPlayers(data.players, data.playerYears, yearId);
  }

  async function assignTeam(yearId, tokens, choice) {
    const team = choice === 'Unassigned' ? null : choice;
    await Api.post({ action: 'assignTeam', session, yearId, tokens, team });
    const selected = new Set(tokens);
    for (const membership of data.playerYears) {
      if (membership.YearID === yearId && selected.has(membership.PlayerToken)) membership.Team = team;
    }
    if (selectedYearId === yearId) {
      renderTeamTiles();
      renderRoster();
    }
  }

  function groupSeasons(rows, render, management = false) {
    return ['High School', 'Junior High'].map(type => {
      const group = rows.filter(row => row.teamType === type).sort((a,b) => b.label.localeCompare(a.label));
      if (!group.length) return '';
      const content = group.map(render).join('');
      return management ? `<section><h3>${type}</h3>${content}</section>` :
        `<optgroup label="${type}">${content}</optgroup>`;
    }).join('');
  }

  function seasonName(year) {
    return year ? [year.TeamType, year.Label].filter(Boolean).join(' · ') : 'this season';
  }

  // Repopulate after a refresh without interrupting manual season browsing.
  function populateYearSelect() {
    const years = Array.isArray(data.years) ? data.years : [];
    if (!years.length) {
      els.yearSelect.innerHTML = '';
      els.yearSelect.value = '';
      selectedYearId = null;
      els.yearMessage.innerHTML = '<div class="error">Create your first season with Add New Year.</div>';
      return;
    }
    els.yearSelect.innerHTML = groupSeasons(yearListRows(years), y =>
      `<option value="${escapeHtml(y.yearId)}">${escapeHtml(y.label)}</option>`
    );
    // Preserve a coach's current view across edits. Use the shared default on launch.
    els.yearMessage.textContent = '';
    if (!data.years.some(y => y.YearID === selectedYearId)) {
      selectedYearId = resolveViewingYearId(data.years, store.readViewingYearId());
    }
    els.yearSelect.value = selectedYearId || '';
    if (!store.available && !data.years.some(y => y.IsDefault)) {
      els.yearMessage.innerHTML =
        '<div class="muted">Couldn\u2019t restore your last-viewed season; showing the newest open season.</div>';
    }
  }

  function playerLink(token) {
    return new URL('player.html?token=' + encodeURIComponent(token), window.location.href).toString();
  }

  async function login(password) {
    const res = await Api.post({ action: 'adminLogin', password });
    session = res.session;
    sessionStorage.setItem('adminSession', session);
  }

  async function loadData() {
    data = await Api.get({ action: 'adminData', session });
    // The coach snapshot includes Team even when the assignment is null.
    // Older databases can still manage their rosters during a staged rollout.
    const supportsTeams = data.playerYears.some(row => 'Team' in row);
    for (const id of ['teamInstructions', 'bulkTeamControls', 'detailTeamControls']) {
      document.getElementById(id).classList.toggle('hidden', !supportsTeams);
    }
    els.manageTeamsBtn.hidden = !supportsTeams;
  }

  function statTiles(container, tiles) {
    container.innerHTML = tiles.map(([label, value]) => `
      <div class="stat-tile"><div class="value">${value}</div><div class="label">${label}</div></div>
    `).join('');
  }

  let draftListVersion = 0;
  async function showCoachDrafts() {
    const version = ++draftListVersion;
    const root = document.getElementById('coachDrafts');
    root.hidden = true;
    root.replaceChildren();
    const drafts = await Promise.all(data.players.map(async player =>
      [player, await RoundDraft.find('coach', player.DraftKey)]));
    if (version !== draftListVersion) return;
    for (const [player, entries] of drafts) {
      for (const [year, edit] of entries) {
        if (year !== selectedYearId) continue;
        const round = edit && data.rounds.find(r => r.RoundID === edit && r.PlayerToken === player.Token && r.Year === year);
        if (edit && !round) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'secondary';
        button.textContent = 'Resume draft · ' + player.Name + (round ? ' · ' + round.Date : '');
        button.onclick = () => {
          showPlayerDetail(player.Token);
          coachRounds.open(edit);
        };
        root.append(button);
        root.hidden = false;
      }
    }
  }

  function renderTeamTiles() {
    showCoachDrafts();
    const season = data.years.find(y => y.YearID === selectedYearId);
    document.getElementById('rosterHeading').textContent = (season?.TeamType || 'Team') + ' roster' +
      (isYearLockedRow(season) ? ' (Locked)' : '');
    els.manageTeamsBtn.disabled = !selectedYearId;
    const holesByRound = Stats.groupBy(data.holeScores, 'RoundID');
    const roundsByPlayer = Stats.groupBy(yearRounds(), 'PlayerToken');
    const rosterPlayers = rosterPlayersForYear(selectedYearId);

    const groups = window.AdminLogic.teamGroups(rosterPlayers);

    GolfRecords.recent(document.getElementById('recentBests'), rosterPlayers, roundsByPlayer, holesByRound);

    if (!groups.length) {
      els.teamTiles.innerHTML = '<p class="muted">No players rostered for this season yet.</p>';
      return;
    }

    const headings = ['Team', 'Players', 'Rounds', 'Score /18', 'Avg diff', 'Fairways', 'GIR',
      'Putts /18', 'SG: Putting /18', 'SG: Off the tee /18'];
    const rows = groups.map((g) => {
      const rounds = g.players.flatMap((p) => roundsByPlayer[p.Token] || []);
      const stats = GolfPerformance.values(rounds, holesByRound, true);
      const cells = [
        g.players.length, rounds.length, Stats.fmtAvg(stats.score),
        Stats.fmtDiff(stats.diff), Stats.fmtPct(stats.fairways), Stats.fmtPct(stats.gir),
        Stats.fmtAvg(stats.putts), Stats.fmtDiff(stats.sgPutting),
        Stats.fmtDiff(stats.sgOtt)
      ];
      return `<tr><th scope="row">${escapeHtml(g.title)}</th>${cells.map((v,i) => `<td data-label="${headings[i+1]}">${v}</td>`).join('')}</tr>`;
    });
    els.teamTiles.innerHTML = `<table aria-label="Season totals"><thead><tr>
      ${headings.map(h => `<th scope="col">${h}</th>`).join('')}
      </tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }

  // Standard "copy" glyph (two overlapping sheets) and the check shown briefly
  // after a successful copy. Stroked in currentColor so they follow the button.
  const COPY_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const CHECK_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

  function copyButton(player) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'icon-button copy-player-link';
    btn.innerHTML = COPY_ICON;
    btn.title = 'Copy player link';
    btn.setAttribute('aria-label', 'Copy link for ' + player.Name);
    btn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(playerLink(player.Token));
        btn.innerHTML = CHECK_ICON;
        btn.title = 'Copied!';
      } catch {
        btn.textContent = '!';
        btn.title = 'Copy failed';
      }
      setTimeout(() => {
        btn.innerHTML = COPY_ICON;
        btn.title = 'Copy player link';
      }, 1500);
    };
    return btn;
  }

  function renderRoster() {
    const rounds = Stats.groupBy(yearRounds(), 'PlayerToken');
    const players = rosterPlayersForYear(selectedYearId);
    const name = rosterNameFilter.trim().toLowerCase();
    const activeFilters = [name, rosterMinRounds > 0, Number(rosterPeriod.value)].filter(Boolean).length;
    toggleTools.textContent = 'Filters & sorting' + (activeFilters ? ' (' + activeFilters + ' active)' : '');
    const filtered = players.filter(p => p.Name.toLowerCase().includes(name) &&
      (rounds[p.Token] || []).length >= rosterMinRounds);
    if (!filtered.length) {
      els.rosterTable.textContent = players.length ? 'No players match this filter.' : 'No players rostered for this season yet.';
      return;
    }
    GolfPerformance.heatmap(els.rosterTable, window.AdminLogic.teamGroups(filtered),
      rounds, Stats.groupBy(data.holeScores, 'RoundID'), {
        showPlayer: showPlayerDetail, copyButton, sort: els.rosterSort,
        count: Number(rosterPeriod.value), more: rosterMore.checked
      });
  }

  const playerOptions = document.getElementById('playerOptions');
  playerOptions.onclick = () => {
    const open = playerOptions.getAttribute('aria-expanded') === 'true';
    playerOptions.setAttribute('aria-expanded', String(!open));
  };

  function renderCoaching(rounds, holesByRound, team, summary = GolfPerformance.summarize(rounds, holesByRound)) {
    GolfPerformance.trends(document.getElementById('playerTrends'), rounds, holesByRound, false, team);
    const advice = GolfPerformance.coachingAdvice(summary.agg, summary.stats, team);
    els.coachingAdvice.innerHTML = advice.map((a) => `<li><strong>${escapeHtml(a.area)}:</strong> ${escapeHtml(a.tip)}</li>`).join('');
  }

  function showPlayerDetail(token) {
    const player = data.players.find((p) => p.Token === token);
    if (!player) return;
    if (currentPlayerToken !== token) playerOptions.setAttribute('aria-expanded', 'false');
    currentPlayerToken = token;
    const rounds = (Stats.groupBy(yearRounds(), 'PlayerToken')[token] || [])
      .sort((a, b) => new Date(b.Date) - new Date(a.Date));
    const holesByRound = Stats.groupBy(data.holeScores, 'RoundID');
    const summary = GolfPerformance.summarize(rounds, holesByRound, true);
    const { agg, stats } = summary;

    els.playerDetailName.textContent = player.Name;
    linkStatus.hidden = true;
    const season = data.years.find(y => y.YearID === selectedYearId);
    const membership = data.playerYears.find(m => m.YearID === selectedYearId && m.PlayerToken === token);
    els.detailTeamLabel.textContent = seasonName(season) + ' team';
    els.detailTeam.value = membership?.Team || 'Unassigned';
    els.detailTeam.disabled = !membership;
    els.saveTeamBtn.disabled = true;
    els.detailTeamMessage.textContent = '';
    renderCoaching(rounds, holesByRound, membership?.Team, summary);
    GolfRecords.render(document.getElementById('personalBests'),
      data.rounds.filter(r => r.PlayerToken === token), selectedYearId, holesByRound);
    els.playerDetailLink.value = playerLink(player.Token);
    els.playerDetailSexPill.textContent = player.Sex || 'Sex not set';
    els.playerDetailSexPill.classList.remove('hidden');
    els.playerDetailSexSelect.classList.add('hidden');
    els.editSexBtn.classList.remove('hidden');
    els.saveSexBtn.classList.add('hidden');
    els.cancelSexBtn.classList.add('hidden');

    statTiles(els.playerDetailTiles, [
      ['Rounds', rounds.length],
      ['Avg /18', Stats.fmtAvg(stats.score)],
      ['Avg Differential', Stats.fmtDiff(stats.diff)],
      ['Fairway %', Stats.fmtPct(stats.fairways)],
      ['GIR %', Stats.fmtPct(stats.gir)],
      ['Putts /18', Stats.fmtAvg(stats.putts)],
      ['SG: Putting /18', Stats.fmtDiff(stats.sgPutting)],
      ['SG: Off the Tee /18', Stats.fmtDiff(stats.sgOtt)],
      ['Eagles', agg.eagles],
      ['Birdies', agg.birdies],
      ['Pars', agg.pars],
      ['Bogeys', agg.bogeys],
      ['Doubles', agg.doubles],
      ['Worse than Dbl', agg.worse],
      ['Penalty Strokes', agg.penaltiesCounted ? agg.totalPenalties : '—']
    ]);

    if (!rounds.length) {
      els.playerDetailRounds.innerHTML = '<p class="muted">No rounds entered yet.</p>';
    } else {
      const roundViews = rounds.map((r) => {
        const holes = holesByRound[r.RoundID] || [];
        const { score } = Stats.roundScoreAndPar(r, holes);
        const putts = Stats.roundPutts(r, holes);
        const diff = Stats.scoreDifferential(r, holes);
        const badges = [
          Stats.isTournamentRound(r) ? '<span class="pill">Tournament</span>' : '',
          Stats.isSummaryRound(r) ? '<span class="pill">Totals</span>' : ''
        ].filter(Boolean).join(' ');
        return {
          r: r,
          badges: badges,
          date: formatDate(r.Date),
          fields: roundCardFields({
            date: formatDate(r.Date),
            course: r.Course,
            tees: r.Tees,
            holesPlayed: r.HolesPlayed,
            score: score,
            diff: Stats.fmtDiff(diff),
            putts: putts
          }),
          score: score,
          diff: diff,
          putts: putts
        };
      });

      const tableHtml = `<table>
        <thead><tr><th>Date</th><th>Course</th><th>Tees</th><th>Holes</th><th>Score</th><th>Diff</th><th>Putts</th><th colspan="2"></th></tr></thead>
        <tbody>${roundViews.map((v) => {
          const r = v.r;
          return `<tr>
            <td>${escapeHtml(v.date)} ${v.badges}</td>
            <td>${escapeHtml(r.Course)}</td>
            <td>${escapeHtml(r.Tees)}</td>
            <td>${r.HolesPlayed}</td>
            <td>${v.score == null ? '—' : v.score}</td>
            <td>${Stats.fmtDiff(v.diff)}</td>
            <td>${v.putts == null ? '—' : v.putts}</td>
            <td><button type="button" class="secondary edit-round" data-round="${escapeHtml(r.RoundID)}">Edit</button></td>
            <td><button type="button" class="danger delete-round" data-round="${escapeHtml(r.RoundID)}">Delete</button></td>
          </tr>`;
        }).join('')}</tbody>
      </table>`;

      const cardsHtml = `<div class="round-cards">${roundViews.map((v) => {
        const r = v.r;
        // Date is shown once in the card head (plain date + trusted badge pills);
        // the mapper's Date row is skipped below to avoid duplicating it.
        const rows = v.fields
          .filter((f) => f.label !== 'Date')
          .map((f) => `<div class="round-card-row"><span class="round-card-label">${escapeHtml(f.label)}</span><span class="round-card-value">${escapeHtml(f.value)}</span></div>`)
          .join('');
        return `<div class="round-card">
          <div class="round-card-head">${v.date} ${v.badges}</div>
          ${rows}
          <div class="round-card-actions">
            <button type="button" class="secondary edit-round" data-round="${escapeHtml(r.RoundID)}">Edit</button>
            <button type="button" class="danger delete-round" data-round="${escapeHtml(r.RoundID)}">Delete</button>
          </div>
        </div>`;
      }).join('')}</div>`;

      els.playerDetailRounds.innerHTML = tableHtml + cardsHtml;
      // querySelectorAll matches BOTH the table and card buttons (shared classes),
      // so each round's Edit/Delete works in whichever layout is visible. Each
      // button gets exactly one listener (no double-binding).
      els.playerDetailRounds.querySelectorAll('.delete-round').forEach((btn) => {
        btn.addEventListener('click', () => deleteRound(btn.dataset.round, btn));
      });
      els.playerDetailRounds.querySelectorAll('.edit-round').forEach((btn) => {
        btn.addEventListener('click', () => coachRounds.open(btn.dataset.round));
      });
    }

    els.playerDetail.classList.remove('hidden');
    els.editRoundCard.classList.add('hidden');
    enterPlayerView();
  }

  // Refreshing a player after a save should keep the existing history entry.
  function enterPlayerView() {
    if (playerViewOpen) return;
    rosterScrollY = window.scrollY;                 // capture exact roster position
    els.dashboard.classList.add('player-view-open');
    playerViewOpen = true;
    window.scrollTo(0, 0);                           // player view opens at the top
    history.pushState({ adminPlayerView: true }, '', location.href);
  }

  // A popstate or a switch to year management already handles the history entry.
  function closePlayerDetail(keepHistory) {
    if (!playerViewOpen) return;                     // guards double-trigger
    coachRounds.close();
    showCoachDrafts();
    els.dashboard.classList.remove('player-view-open');
    playerViewOpen = false;
    if (!keepHistory) history.back();
    window.scrollTo(0, rosterScrollY);
  }

  function onPopState() {
    if (playerViewOpen) closePlayerDetail(true);
    else yearManager.close(true);
  }

  function openMenu() {
    els.menuPanel.classList.remove('hidden');
    els.menuToggle.setAttribute('aria-expanded', 'true');
    els.menuPanel.setAttribute('aria-hidden', 'false');
  }

  function closeMenu() {
    els.menuPanel.classList.add('hidden');
    els.menuToggle.setAttribute('aria-expanded', 'false');
    els.menuPanel.setAttribute('aria-hidden', 'true');
  }

  // Open when closed, close when open -- state is derived from whether the
  // panel currently carries `.hidden` so it always tracks the real DOM.
  function toggleMenu() {
    if (els.menuPanel.classList.contains('hidden')) {
      openMenu();
    } else {
      closeMenu();
    }
  }

  async function deleteRound(roundId, btn) {
    if (!confirm('Delete this round? This cannot be undone.')) return;
    try {
      await UI.withBusy(btn, 'Deleting…', () => Api.post({ action: 'deleteRound', session, roundId }));
      await refresh();
      if (currentPlayerToken) showPlayerDetail(currentPlayerToken);
    } catch (err) {
      alert(err.message);
    }
  }

  async function deletePlayer() {
    if (!currentPlayerToken) return;
    const player = data.players.find((p) => p.Token === currentPlayerToken);
    const name = player ? player.Name : 'this player';
    if (!confirm(`Delete ${name}? This permanently deletes every round and score they've entered, across every season. This cannot be undone.`)) return;
    try {
      await UI.withBusy(els.deletePlayerBtn, 'Deleting…', () =>
        Api.post({ action: 'deletePlayer', session, token: currentPlayerToken }));
      currentPlayerToken = null;
      await refresh();
      closePlayerDetail(false);
    } catch (err) {
      alert(err.message);
    }
  }

  async function refresh() {
    await loadData();
    populateYearSelect();
    renderTeamTiles();
    renderRoster();
    yearManager.refresh();
    els.playerDetail.classList.add('hidden');
    els.editRoundCard.classList.add('hidden');
  }

  async function showDashboard() {
    els.loginCard.classList.add('hidden');
    els.dashboard.classList.remove('hidden');
    els.menuLogout.classList.remove('hidden');
    els.loadingOverlay.classList.remove('hidden');
    els.dashboard.classList.add('dashboard-loading');
    try {
      await refresh();
    } finally {
      els.loadingOverlay.classList.add('hidden');
      els.dashboard.classList.remove('dashboard-loading');
    }
  }

  els.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.loginMessage.innerHTML = '';
    try {
      await UI.withBusy(els.loginBtn, 'Logging in…', () => login(els.password.value));
      await showDashboard();
    } catch (err) {
      els.loginMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
    }
  });

  els.removeFromYearBtn.addEventListener('click', async () => {
    if (!currentPlayerToken) return;
    const player = data.players.find((p) => p.Token === currentPlayerToken);
    const yearLabel = seasonName(data.years.find(y => y.YearID === selectedYearId));
    const name = player ? player.Name : 'this player';
    if (!confirm(`Remove ${name} from ${yearLabel}? Their rounds and history are kept -- they just won't show up for this season anymore. You can re-add them later.`)) return;
    try {
      await UI.withBusy(els.removeFromYearBtn, 'Removing…', () =>
        Api.post({ action: 'removePlayerFromYear', session, token: currentPlayerToken, yearId: selectedYearId }));
      currentPlayerToken = null;
      await refresh();
      closePlayerDetail(false);
    } catch (err) {
      alert(err.message);
    }
  });

  els.rosterNameFilter.addEventListener('input', () => {
    rosterNameFilter = els.rosterNameFilter.value;
    renderRoster();
  });
  els.rosterMinRounds.addEventListener('input', () => {
    rosterMinRounds = els.rosterMinRounds.value;
    renderRoster();
  });
  els.rosterFilterClearBtn.addEventListener('click', () => {
    rosterNameFilter = '';
    rosterMinRounds = 0;
    els.rosterNameFilter.value = '';
    els.rosterMinRounds.value = '';
    renderRoster();
  });

  els.yearSelect.addEventListener('change', () => {
    selectYear(els.yearSelect.value);
    renderTeamTiles();
    renderRoster();
    els.playerDetail.classList.add('hidden');
    els.editRoundCard.classList.add('hidden');
  });

  els.deletePlayerBtn.addEventListener('click', deletePlayer);

  els.backToRosterTop.addEventListener('click', () => closePlayerDetail(false));
  els.backToRosterBottom.addEventListener('click', () => closePlayerDetail(false));

  els.detailTeam.addEventListener('change', () => {
    const m = data.playerYears.find(row => row.YearID === selectedYearId && row.PlayerToken === currentPlayerToken);
    els.saveTeamBtn.disabled = !m || els.detailTeam.value === (m.Team || 'Unassigned');
    els.detailTeamMessage.textContent = '';
  });

  els.saveTeamBtn.addEventListener('click', async () => {
    const yearId = selectedYearId;
    const token = currentPlayerToken;
    const team = els.detailTeam.value;
    els.detailTeam.disabled = true;
    els.detailTeamMessage.textContent = '';
    try {
      await UI.withBusy(els.saveTeamBtn, 'Saving…', () => assignTeam(yearId, [token], team));
      if (token === currentPlayerToken && yearId === selectedYearId) {
        if (playerViewOpen) {
          const rounds = yearRounds().filter(r => r.PlayerToken === token);
          renderCoaching(rounds, Stats.groupBy(data.holeScores, 'RoundID'), team);
        }
        els.saveTeamBtn.disabled = true;
        els.detailTeamMessage.textContent = 'Team saved.';
      }
    } catch (err) {
      if (token === currentPlayerToken && yearId === selectedYearId) els.detailTeamMessage.textContent = err.message;
    } finally {
      els.detailTeam.disabled = false;
    }
  });

  els.editSexBtn.addEventListener('click', () => {
    const player = data.players.find((p) => p.Token === currentPlayerToken);
    els.playerDetailSexSelect.innerHTML = ['Boy', 'Girl'].map((s) =>
      `<option value="${s}" ${player && player.Sex === s ? 'selected' : ''}>${s}</option>`
    ).join('');
    els.playerDetailSexPill.classList.add('hidden');
    els.editSexBtn.classList.add('hidden');
    els.playerDetailSexSelect.classList.remove('hidden');
    els.saveSexBtn.classList.remove('hidden');
    els.cancelSexBtn.classList.remove('hidden');
  });

  els.cancelSexBtn.addEventListener('click', () => {
    if (currentPlayerToken) showPlayerDetail(currentPlayerToken);
  });

  els.saveSexBtn.addEventListener('click', async () => {
    try {
      await UI.withBusy(els.saveSexBtn, 'Saving…', () =>
        Api.post({ action: 'updatePlayer', session, token: currentPlayerToken, sex: els.playerDetailSexSelect.value }));
      await refresh();
      if (currentPlayerToken) showPlayerDetail(currentPlayerToken);
    } catch (err) {
      alert(err.message);
    }
  });

  function copyToClipboard(input) {
    input.select();
    navigator.clipboard?.writeText(input.value).catch(() => document.execCommand('copy'));
  }
  els.copyDetailLinkBtn.addEventListener('click', () => copyToClipboard(els.playerDetailLink));
  replaceLink.onclick = async () => {
    const token = currentPlayerToken;
    const player = data.players.find(p => p.Token === token);
    if (!player || !confirm(`Replace the private link for ${player.Name}? The old link will stop working immediately. The player will lose access to drafts saved with it. Saved scores and team history will stay intact.`)) return;
    linkStatus.hidden = true;
    els.copyDetailLinkBtn.disabled = true;
    try {
      await UI.withBusy(replaceLink, 'Replacing…', async () => {
        const result = await Api.post({action:'replacePlayerLink', session, token});
        if (currentPlayerToken === token) {
          currentPlayerToken = result.token;
          els.playerDetailLink.value = playerLink(result.token);
        }
        await loadData();
        renderTeamTiles();
        renderRoster();
        if (currentPlayerToken === result.token && playerViewOpen) {
          showPlayerDetail(result.token);
          linkStatus.textContent = 'Old link revoked. Copy the new link and share it privately with the player.';
          linkStatus.hidden = false;
        }
      });
    } catch (err) {
      linkStatus.textContent = err.message + ' Refresh the roster to check the current link before sharing it.';
      linkStatus.hidden = false;
    } finally {
      els.copyDetailLinkBtn.disabled = false;
    }
  };

  window.addEventListener('popstate', onPopState);

  els.menuToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMenu();
  });

  document.addEventListener('click', (e) => {
    if (els.menuPanel.classList.contains('hidden')) return;
    if (els.menuPanel.contains(e.target) || els.menuToggle.contains(e.target)) return;
    closeMenu();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.menuPanel.classList.contains('hidden')) {
      closeMenu();
      els.menuToggle.focus();
    }
  });

  els.menuDashboard.addEventListener('click', () => {
    closeMenu();
    yearManager.close(false);
    closePlayerDetail(false);
  });
  els.menuLeaderboard.addEventListener('click', () => {
    closeMenu();
    els.menuToggle.focus();
  });
  els.menuYearMgmt.addEventListener('click', () => {
    closeMenu();
    // Replace the player view so one Back returns to the roster.
    const replacePlayer = playerViewOpen;
    if (replacePlayer) closePlayerDetail(true);
    yearManager.open(replacePlayer);
  });
  // Ends the session server-side (best effort -- the local session is
  // dropped either way), then reloads so every view and panel starts fresh
  // on the login screen. The menu stays open meanwhile so the busy label shows.
  els.menuLogout.addEventListener('click', async () => {
    await UI.withBusy(els.menuLogout, 'Logging out…', () =>
      Api.post({ action: 'adminLogout', session }).catch(() => {}));
    sessionStorage.removeItem('adminSession');
    location.reload();
  });

  // Try to resume an existing session.
  (async function init() {
    if (!session) return;
    try {
      await showDashboard();
    } catch {
      sessionStorage.removeItem('adminSession');
      session = null;
    }
  })();
})();
