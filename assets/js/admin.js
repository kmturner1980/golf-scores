(function () {
  // Pure logic helpers live in assets/js/admin-logic.js (loaded before this
  // file) so they can be unit- and property-tested with no DOM. Destructure
  // them here for use by the season-selection wiring below.
  const { isYearLockedRow, resolveViewingYearId, existingPlayerCandidates, importCandidatesFrom, roundCardFields, yearListRows, walkStepValidation, collectNewPlayers, buildConfirmSummary } = window.AdminLogic;

  const els = {
    editSeasonType: document.getElementById('editSeasonType'),
    saveSeasonType: document.getElementById('saveSeasonType'),
    typeNotice: document.getElementById('typeNotice'),
    walkTeamType: document.getElementById('walkTeamType'),
    manageTeamsBtn: document.getElementById('manageTeamsBtn'),
    bulkTeam: document.getElementById('bulkTeam'),
    assignTeamBtn: document.getElementById('assignTeamBtn'),
    bulkTeamMessage: document.getElementById('bulkTeamMessage'),
    detailTeam: document.getElementById('detailTeam'),
    detailTeamLabel: document.getElementById('detailTeamLabel'),
    saveTeamBtn: document.getElementById('saveTeamBtn'),
    detailTeamMessage: document.getElementById('detailTeamMessage'),
    loginCard: document.getElementById('loginCard'),
    loginForm: document.getElementById('loginForm'),
    loginMessage: document.getElementById('loginMessage'),
    loginBtn: document.getElementById('loginBtn'),
    password: document.getElementById('password'),
    dashboard: document.getElementById('dashboard'),
    loadingOverlay: document.getElementById('loadingOverlay'),
    menuToggle: document.getElementById('menuToggle'),
    menuPanel: document.getElementById('menuPanel'),
    menuDashboard: document.getElementById('menuDashboard'),
    menuLeaderboard: document.getElementById('menuLeaderboard'),
    menuYearMgmt: document.getElementById('menuYearMgmt'),
    menuLogout: document.getElementById('menuLogout'),
    // Year Management full-screen view (Tasks 5.x). #editYear / #yearWalk are
    // hidden sub-panels reset on close so a fresh open starts on the list;
    // their inner controls are wired by Tasks 6.x / 8.x.
    yearMgmt: document.getElementById('yearMgmt'),
    yearMgmtBack: document.getElementById('yearMgmtBack'),
    yearMgmtMessage: document.getElementById('yearMgmtMessage'),
    addYearBtn: document.getElementById('addYearBtn'),
    yearList: document.getElementById('yearList'),
    editYear: document.getElementById('editYear'),
    // Edit-Year panel controls (Tasks 6.x). Every one of these targets
    // editingYearId, never selectedYearId -- the panel administers a season
    // chosen from the season list, which may differ from the dashboard's
    // viewing season.
    editYearHeading: document.getElementById('editYearHeading'),
    editYearBack: document.getElementById('editYearBack'),
    editYearMessage: document.getElementById('editYearMessage'),
    editYearLockBtn: document.getElementById('editYearLockBtn'),
    editYearRoster: document.getElementById('editYearRoster'),
    editYearRosterActions: document.getElementById('editYearRosterActions'),
    editYearRemoveSelectedBtn: document.getElementById('editYearRemoveSelectedBtn'),
    editYearAddExistingMessage: document.getElementById('editYearAddExistingMessage'),
    editYearAddExistingSelect: document.getElementById('editYearAddExistingSelect'),
    editYearAddExistingBtn: document.getElementById('editYearAddExistingBtn'),
    editYearAddPlayerForm: document.getElementById('editYearAddPlayerForm'),
    editYearNewPlayerName: document.getElementById('editYearNewPlayerName'),
    editYearNewPlayerSex: document.getElementById('editYearNewPlayerSex'),
    editYearAddPlayerBtn: document.getElementById('editYearAddPlayerBtn'),
    editYearAddPlayerMessage: document.getElementById('editYearAddPlayerMessage'),
    editYearNewLinkBox: document.getElementById('editYearNewLinkBox'),
    editYearNewLinkInput: document.getElementById('editYearNewLinkInput'),
    editYearCopyLinkBtn: document.getElementById('editYearCopyLinkBtn'),
    yearWalk: document.getElementById('yearWalk'),
    // Add-Year walkthrough controls (Tasks 8.x). All live inside #yearWalk, the
    // hidden sub-view of #yearMgmt. Step content is rendered by JS; navigation
    // (Back/Next/Confirm) is gated by AdminLogic.walkStepValidation.
    yearWalkHeading: document.getElementById('yearWalkHeading'),
    walkProgress: document.getElementById('walkProgress'),
    walkMessage: document.getElementById('walkMessage'),
    walkStep1: document.getElementById('walkStep1'),
    walkStep2: document.getElementById('walkStep2'),
    walkStep3: document.getElementById('walkStep3'),
    walkStep4: document.getElementById('walkStep4'),
    walkLabel: document.getElementById('walkLabel'),
    walkReturningList: document.getElementById('walkReturningList'),
    walkImportFrom: document.getElementById('walkImportFrom'),
    walkNewPlayers: document.getElementById('walkNewPlayers'),
    walkAddPlayerRow: document.getElementById('walkAddPlayerRow'),
    walkReview: document.getElementById('walkReview'),
    walkBackBtn: document.getElementById('walkBackBtn'),
    walkNextBtn: document.getElementById('walkNextBtn'),
    walkConfirmBtn: document.getElementById('walkConfirmBtn'),
    yearMessage: document.getElementById('yearMessage'),
    yearSelect: document.getElementById('yearSelect'),
    teamTiles: document.getElementById('teamTiles'),
    rosterTable: document.getElementById('rosterTable'),
    rosterNameFilter: document.getElementById('rosterNameFilter'),
    rosterMinRounds: document.getElementById('rosterMinRounds'),
    rosterFilterClearBtn: document.getElementById('rosterFilterClearBtn'),
    rosterSort: document.getElementById('rosterSort'),
    playerDetail: document.getElementById('playerDetail'),
    backToRosterTop: document.getElementById('backToRosterTop'),
    backToRosterBottom: document.getElementById('backToRosterBottom'),
    playerDetailName: document.getElementById('playerDetailName'),
    playerDetailLink: document.getElementById('playerDetailLink'),
    copyDetailLinkBtn: document.getElementById('copyDetailLinkBtn'),
    playerDetailTiles: document.getElementById('playerDetailTiles'),
    playerDetailRounds: document.getElementById('playerDetailRounds'),
    removeFromYearBtn: document.getElementById('removeFromYearBtn'),
    deletePlayerBtn: document.getElementById('deletePlayerBtn'),
    playerDetailSexPill: document.getElementById('playerDetailSexPill'),
    playerDetailSexSelect: document.getElementById('playerDetailSexSelect'),
    editSexBtn: document.getElementById('editSexBtn'),
    saveSexBtn: document.getElementById('saveSexBtn'),
    cancelSexBtn: document.getElementById('cancelSexBtn'),
    coachingAdvice: document.getElementById('coachingAdvice'),
    addRoundBtn: document.getElementById('addRoundBtn'),

    editRoundCard: document.getElementById('editRoundCard'),
    editRoundHeading: document.getElementById('editRoundHeading'),
    editRoundForm: document.getElementById('editRoundForm'),
    editRoundMessage: document.getElementById('editRoundMessage'),
    editDate: document.getElementById('editDate'),
    editHolesPlayed: document.getElementById('editHolesPlayed'),
    editCourseSelect: document.getElementById('editCourseSelect'),
    editCourseOtherRow: document.getElementById('editCourseOtherRow'),
    editCourseOther: document.getElementById('editCourseOther'),
    editCourseOtherCity: document.getElementById('editCourseOtherCity'),
    editYearSelect: document.getElementById('editYearSelect'),
    editTeeSelect: document.getElementById('editTeeSelect'),
    editTeeOtherRow: document.getElementById('editTeeOtherRow'),
    editTeeOther: document.getElementById('editTeeOther'),
    editCourseRating: document.getElementById('editCourseRating'),
    editSlopeRating: document.getElementById('editSlopeRating'),
    editIsTournament: document.getElementById('editIsTournament'),
    editNotes: document.getElementById('editNotes'),
    editHoleRows: document.getElementById('editHoleRows'),
    editRunningTotal: document.getElementById('editRunningTotal'),
    editSaveBtn: document.getElementById('editSaveBtn'),
    editCancelBtn: document.getElementById('editCancelBtn'),
    editEntryModeHoles: document.getElementById('editEntryModeHoles'),
    editEntryModeSummary: document.getElementById('editEntryModeSummary'),
    editHoleByHoleSection: document.getElementById('editHoleByHoleSection'),
    editSummarySection: document.getElementById('editSummarySection'),
    editSummaryScore: document.getElementById('editSummaryScore'),
    editSummaryPar: document.getElementById('editSummaryPar'),
    editSummaryPutts: document.getElementById('editSummaryPutts'),
    editSummaryGIR: document.getElementById('editSummaryGIR'),
    editSummaryFairwaysHit: document.getElementById('editSummaryFairwaysHit'),
    editSummaryFairwaysAttempted: document.getElementById('editSummaryFairwaysAttempted'),
    editSummaryPenalties: document.getElementById('editSummaryPenalties'),
    editSummaryEagles: document.getElementById('editSummaryEagles'),
    editSummaryBirdies: document.getElementById('editSummaryBirdies'),
    editSummaryPars: document.getElementById('editSummaryPars'),
    editSummaryBogeys: document.getElementById('editSummaryBogeys'),
    editSummaryDoubles: document.getElementById('editSummaryDoubles'),
    editSummaryWorse: document.getElementById('editSummaryWorse'),
    editSummaryHoleCheck: document.getElementById('editSummaryHoleCheck'),
    editSummaryHoleCheckTotal: document.getElementById('editSummaryHoleCheckTotal')
  };

  const EDIT_SUMMARY_OUTCOME_FIELDS = [
    els.editSummaryEagles, els.editSummaryBirdies, els.editSummaryPars,
    els.editSummaryBogeys, els.editSummaryDoubles, els.editSummaryWorse
  ];

  let currentPlayerToken = null;
  let roundDraft;
  const linkStatus = document.getElementById('linkStatus');
  const replaceLink = document.getElementById('replaceLink');
  let rosterScrollY = 0;              // window scrollY captured when the player view opens
  let playerViewOpen = false;         // whether the full-screen player view is showing
  let dashScrollY = 0;                // window scrollY captured when the Year Management view opens
  let yearMgmtOpen = false;           // whether the full-screen Year Management view is showing
  let editingRoundId = null;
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
  // Roster-only filters (name substring + minimum rounds played), used to
  // narrow the Boys/Girls tables e.g. when deciding who to cut. Team Totals
  // is unaffected -- it's meant to reflect the whole rostered team.
  let rosterNameFilter = '';
  let rosterMinRounds = 0;
  // The season currently being administered in the Edit-Year panel (Tasks 6.x).
  // DISTINCT from selectedYearId (which drives the main dashboard): the coach
  // can edit a season other than the one they're viewing, so every Edit-Year
  // action targets editingYearId, not selectedYearId.
  let editingYearId = null;
  // The Add-Year walkthrough model (Tasks 8.x). null when the walkthrough is
  // not active; reset to a fresh object by startYearWalk(). Shape mirrors the
  // design's walkthrough State model:
  //   { step:1, label:'', importFromYearId, returningTokens:[], newPlayers:[{name,sex}], result:null }
  // Steps 2 and 3 are skippable; confirmation is gated only by a valid label
  // (via AdminLogic.walkStepValidation). Lives entirely inside #yearWalk, an
  // in-view sub-panel of Year Management -- no history entry is pushed for step
  // navigation (mirrors how Edit-Year is internal to the view).
  let walk = null;

  // Persist the last-viewed season across sessions. All access is guarded so a
  // disabled/unavailable localStorage (private mode, blocked storage, quota)
  // degrades to the in-memory fallback instead of breaking dashboard load.
  const VIEWING_SEASON_STORE_KEY = 'golf.admin.viewingYearId';
  let storageOk = true;               // flips false on first failure; drives Req 3.7 notice

  const Store = {
    readViewingYearId() {
      try {
        return localStorage.getItem(VIEWING_SEASON_STORE_KEY);
      } catch (_) {
        storageOk = false;
        return null;
      }
    },
    writeViewingYearId(yearId) {
      try {
        if (yearId) localStorage.setItem(VIEWING_SEASON_STORE_KEY, yearId);
      } catch (_) {
        storageOk = false;
      }
    }
  };

  let session = sessionStorage.getItem('adminSession') || null;
  let data = { players: [], rounds: [], holeScores: [], years: [], playerYears: [] };

  // Rounds belonging to whichever year is currently selected in the Season
  // picker -- everything the dashboard shows (Team Totals, Roster, player
  // detail) is scoped to this, not the full all-years dataset in `data`.
  function yearRounds() {
    return data.rounds.filter((r) => r.Year === selectedYearId);
  }

  // Which players are actually rostered for a given year -- a player who
  // exists globally (e.g. a graduated senior, or someone who sat out a
  // season) doesn't show up at all for a year they're not rostered for.
  function rosterTokensForYear(yearId) {
    return new Set(data.playerYears.filter((py) => py.YearID === yearId).map((py) => py.PlayerToken));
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

  function hasTeamYear(teamType, label, exceptId) {
    return data.years.some(y => y.YearID !== exceptId && y.TeamType === teamType && y.Label === label);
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
      selectedYearId = resolveViewingYearId(data.years, Store.readViewingYearId());
    }
    els.yearSelect.value = selectedYearId || '';
    // If the persisted read failed, `storageOk` flipped false during the
    // readViewingYearId() call above and the resolver already fell back to
    // the newest season -- load is never blocked. Surface a non-blocking notice
    // so the user understands why their last-viewed season wasn't restored
    // (Req 3.7). Only shown when seasons exist (the empty-state message owns
    // #yearMessage otherwise, and that path returns before reaching here).
    if (!storageOk && !data.years.some(y => y.IsDefault)) {
      els.yearMessage.innerHTML =
        '<div class="muted">Couldn\u2019t restore your last-viewed season; showing the newest open season.</div>';
    }
  }

  // Populates the round editor's own Year field (separate from the page-level
  // Season selector above) -- defaults to `yearId` if given, else whatever
  // year is currently selected in the picker.
  function populateEditYearSelect(yearId) {
    const sorted = [...(data.years || [])].sort((a, b) => new Date(b.CreatedAt) - new Date(a.CreatedAt));
    els.editYearSelect.innerHTML = sorted.map((y) =>
      `<option value="${escapeHtml(y.YearID)}">${escapeHtml(seasonName(y))}${isYearLockedRow(y) ? ' (Locked)' : ''}</option>`
    ).join('');
    els.editYearSelect.value = yearId || selectedYearId || '';
  }

  function playerLink(token) {
    return new URL('player.html?token=' + encodeURIComponent(token), window.location.href).toString();
  }

  // Populates a <select> with the Idaho course list plus an "Other" option,
  // and preselects `selected` if it matches a listed course (falls back to
  // "Other" otherwise, e.g. for a free-typed course name).
  function populateCourseSelect(selectEl, selected) {
    const sorted = [...IDAHO_COURSES].sort((a, b) => a.name.localeCompare(b.name));
    const options = sorted.map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)} (${escapeHtml(c.city)})</option>`);
    selectEl.innerHTML = `<option value="" disabled selected>Select a course…</option>` + options.join('') +
      `<option value="${OTHER_COURSE_VALUE}">Other / not listed (enter manually)</option>`;
    // Omit `selected` (e.g. adding a brand-new round) to leave the blank
    // placeholder chosen -- the select is `required`, so a round can't be
    // posted to whichever course happens to sort first. Same as the player form.
    if (selected !== undefined) {
      const match = sorted.find((c) => c.name === selected);
      selectEl.value = match ? selected : OTHER_COURSE_VALUE;
    }
  }

  // The matching IDAHO_COURSES entry for the current edit-form selection, or
  // null if "Other" is selected or the course has no verified par data.
  function editSelectedCourseData() {
    if (els.editCourseSelect.value === OTHER_COURSE_VALUE) return null;
    return IDAHO_COURSES.find((c) => c.name === els.editCourseSelect.value) || null;
  }

  // Repopulates the Tees dropdown from the currently selected course's
  // verified tee list. `selectTeeName`, if given, preselects the tee that
  // matches by name (used when opening an existing round for editing);
  // otherwise leaves the browser's natural first-option default. With no
  // course picked yet, shows only a placeholder.
  function populateEditTeeSelect(selectTeeName) {
    if (!els.editCourseSelect.value) {
      els.editTeeSelect.innerHTML = '<option value="" disabled selected>Select a course first</option>';
      syncEditTeeOtherVisibility();
      return;
    }
    const courseData = editSelectedCourseData();
    const tees = (courseData && courseData.tees) || [];
    const options = tees.map((t, i) =>
      `<option value="${i}">${escapeHtml(t.name)} (Rating ${t.rating} / Slope ${t.slope})</option>`);
    els.editTeeSelect.innerHTML = options.join('') +
      `<option value="${OTHER_TEE_VALUE}">Other / not listed (enter manually)</option>`;
    if (selectTeeName != null) {
      const idx = tees.findIndex((t) => t.name === selectTeeName);
      els.editTeeSelect.value = idx === -1 ? OTHER_TEE_VALUE : String(idx);
    }
    syncEditTeeOtherVisibility();
  }

  function syncEditTeeOtherVisibility() {
    els.editTeeOtherRow.classList.toggle('hidden', els.editTeeSelect.value !== OTHER_TEE_VALUE);
  }

  function editSelectedTee() {
    const courseData = editSelectedCourseData();
    if (els.editTeeSelect.value !== OTHER_TEE_VALUE) {
      const tee = courseData && courseData.tees && courseData.tees[Number(els.editTeeSelect.value)];
      if (tee) return { name: tee.name, rating: tee.rating, slope: tee.slope };
    }
    return { name: els.editTeeOther.value.trim(), rating: els.editCourseRating.value, slope: els.editSlopeRating.value };
  }

  function escapeHtml(s) {
    return (s || '').toString().replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function formatDate(d) {
    // Parse "YYYY-MM-DD" as local calendar date, not UTC -- new Date("YYYY-MM-DD")
    // parses as UTC midnight, which renders as the previous day in timezones
    // west of UTC.
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
    if (!m) return d;
    const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  // Google Sheets often round-trips a "Date" column as a real Date object,
  // which comes back from the API as a full ISO datetime string
  // ("2026-08-20T06:00:00.000Z") rather than the plain "YYYY-MM-DD" a
  // native <input type="date"> requires -- assigning the full string just
  // silently empties the field. Always go through this before setting one.
  function toDateInputValue(d) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
    return m ? m[0] : '';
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
          if (edit) openEditRound(edit);
          else openAddRound();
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
      let agg = Stats.withRates(Stats.aggregateRounds(rounds, holesByRound));
      agg = Stats.applyTournamentWeighting(agg, rounds, holesByRound);
      Object.assign(agg, Stats.aggregateOffTee(rounds, holesByRound, findCourseByName));
      const avgDiff = Stats.averageDifferential(rounds, holesByRound);
      const cells = [
        g.players.length, rounds.length, Stats.fmtAvg(agg.scoringAvgPer18),
        Stats.fmtDiff(avgDiff), Stats.fmtPct(agg.fairwayPct), Stats.fmtPct(agg.girPct),
        Stats.fmtAvg(agg.puttingAvgPer18), Stats.fmtDiff(agg.sgPuttingPer18),
        Stats.fmtDiff(agg.sgOffTeePer18)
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

  function renderCoaching(rounds, holesByRound, team, agg = Stats.aggregateRounds(rounds, holesByRound)) {
    GolfPerformance.trends(document.getElementById('playerTrends'), rounds, holesByRound, false, team);
    const advice = GolfPerformance.coachingAdvice(agg, GolfPerformance.values(rounds, holesByRound), team);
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
    let agg = Stats.withRates(Stats.aggregateRounds(rounds, holesByRound));
    agg = Stats.applyTournamentWeighting(agg, rounds, holesByRound);
    Object.assign(agg, Stats.aggregateOffTee(rounds, holesByRound, findCourseByName));
    const avgDiff = Stats.averageDifferential(rounds, holesByRound);

    els.playerDetailName.textContent = player.Name;
    linkStatus.hidden = true;
    const season = data.years.find(y => y.YearID === selectedYearId);
    const membership = data.playerYears.find(m => m.YearID === selectedYearId && m.PlayerToken === token);
    els.detailTeamLabel.textContent = seasonName(season) + ' team';
    els.detailTeam.value = membership?.Team || 'Unassigned';
    els.detailTeam.disabled = !membership;
    els.saveTeamBtn.disabled = true;
    els.detailTeamMessage.textContent = '';
    renderCoaching(rounds, holesByRound, membership?.Team, agg);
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
      ['Avg /18', Stats.fmtAvg(agg.scoringAvgPer18)],
      ['Avg Differential', Stats.fmtDiff(avgDiff)],
      ['Fairway %', Stats.fmtPct(agg.fairwayPct)],
      ['GIR %', Stats.fmtPct(agg.girPct)],
      ['Putts /18', Stats.fmtAvg(agg.puttingAvgPer18)],
      ['SG: Putting /18', Stats.fmtDiff(agg.sgPuttingPer18)],
      ['SG: Off the Tee /18', Stats.fmtDiff(agg.sgOffTeePer18)],
      ['Eagles', agg.eagles],
      ['Birdies', agg.birdies],
      ['Pars', agg.pars],
      ['Bogeys', agg.bogeys],
      ['Doubles', agg.doubles],
      ['Worse than Dbl', agg.worse],
      ['Penalty Strokes', agg.totalPenalties]
    ]);

    if (!rounds.length) {
      els.playerDetailRounds.innerHTML = '<p class="muted">No rounds entered yet.</p>';
    } else {
      // Compute each round's display values once, then render them into BOTH the
      // desktop table (unchanged) and a mobile `.round-cards` block. The CSS in
      // styles.css (scoped to #playerDetailRounds) hides the table and shows the
      // cards at/below the 640px breakpoint, and the inverse above it, so only one
      // layout is visible at a time (Reqs 5.1, 5.2, 9.1).
      const roundViews = rounds.map((r) => {
        const holes = holesByRound[r.RoundID] || [];
        const { score } = Stats.roundScoreAndPar(r, holes);
        const putts = Stats.roundPutts(r, holes);
        const diff = Stats.scoreDifferential(r, holes);
        const badges = [
          Stats.isTournamentRound(r) ? '<span class="pill">Tournament</span>' : '',
          Stats.isSummaryRound(r) ? '<span class="pill">Totals</span>' : ''
        ].filter(Boolean).join(' ');
        // RAW values passed to the pure (non-escaping) mapper; every value is
        // escaped at render time below, exactly like the table cells (design →
        // Security Considerations). Score/Putts may be null → mapper yields '—'.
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
            <td>${v.date} ${v.badges}</td>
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
        btn.addEventListener('click', () => openEditRound(btn.dataset.round));
      });
    }

    els.playerDetail.classList.remove('hidden');
    els.editRoundCard.classList.add('hidden');
    enterPlayerView();
  }

  // Enter the full-screen player-view visual + history state. Idempotent: if the
  // view is already open, it returns without pushing another history entry so
  // re-showing the detail after a mutation adds no duplicate Back entry.
  function enterPlayerView() {
    if (playerViewOpen) return;
    rosterScrollY = window.scrollY;                 // capture exact roster position
    els.dashboard.classList.add('player-view-open');
    playerViewOpen = true;
    window.scrollTo(0, 0);                           // player view opens at the top
    history.pushState({ adminPlayerView: true }, '', location.href);
  }

  // Close the player view and return to the roster at the captured scroll position.
  // `fromPopstate` is true when invoked by the popstate handler, in which case we
  // must NOT call history.back() again. The playerViewOpen guard makes the on-page
  // Back link's history.back() -> popstate a no-op, so close runs exactly once.
  function closePlayerDetail(fromPopstate) {
    if (!playerViewOpen) return;                     // guards double-trigger
    roundDraft?.close();
    roundDraft = null;
    showCoachDrafts();
    els.dashboard.classList.remove('player-view-open');
    els.editRoundCard.classList.add('hidden');       // ensure edit card never lingers
    playerViewOpen = false;
    if (!fromPopstate) {
      // On-page Back link: pop our pushed entry. The resulting popstate is ignored
      // because playerViewOpen is already false.
      history.back();
    }
    // Restore roster scroll AFTER the cards are visible again so the target offset
    // exists in the layout.
    window.scrollTo(0, rosterScrollY);
  }

  // Browser/gesture Back handler. Only closes when the player view is open; the
  // playerViewOpen guard means our own consumed entry (from an on-page Back link's
  // history.back()) and normal roster navigation are left untouched.
  function onPopState(event) {
    // Shared dispatch for both full-screen views. At most one is ever open (the
    // single-open invariant), so only one branch fires. fromPopstate = true so
    // the close path does NOT call history.back() again.
    if (playerViewOpen) {
      closePlayerDetail(true);
    } else if (yearMgmtOpen) {
      closeYearMgmt(true);
    }
  }

  // --- Year Management full-screen view (Reqs 3.1-3.8) -----------------------
  // Mirrors the player-view controller above: a separate `yearMgmtOpen` guard,
  // its own scroll capture (`dashScrollY`, kept distinct from `rosterScrollY`
  // so the two views never clobber each other's restore point), a single
  // pushState on open, and history.back() on close only when not driven by
  // popstate. Enters at the top and renders the season list.
  function openYearMgmt() {
    if (yearMgmtOpen) return;                        // idempotent: no duplicate history entry
    // Single-open invariant: never leave both `player-view-open` and
    // `year-mgmt-open` set. If the player view is open, close it first
    // (fromPopstate=false) so it consumes its own pushed entry and restores its
    // scroll BEFORE we push ours and capture the (now-restored) dashboard scroll.
    if (playerViewOpen) closePlayerDetail(false);
    dashScrollY = window.scrollY;                    // capture exact dashboard position
    els.yearMgmtMessage.replaceChildren();
    els.yearList.classList.remove('hidden');
    els.addYearBtn.classList.remove('hidden');
    els.yearMgmt.classList.remove('hidden');
    els.dashboard.classList.add('year-mgmt-open');
    yearMgmtOpen = true;
    window.scrollTo(0, 0);                           // year mgmt opens at the top
    history.pushState({ adminYearMgmt: true }, '', location.href);
    renderYearList();
  }

  // Close the Year Management view and return to the Main_Dashboard at the
  // captured scroll position. `fromPopstate` is true when invoked by the
  // popstate handler, in which case we must NOT call history.back() again. The
  // yearMgmtOpen guard makes the on-page Back control's history.back() ->
  // popstate a no-op, so close runs exactly once.
  function closeYearMgmt(fromPopstate) {
    if (!yearMgmtOpen) return;                        // guards double-trigger
    els.dashboard.classList.remove('year-mgmt-open');
    els.yearMgmt.classList.add('hidden');
    // Reset the in-view sub-panels so the next open starts clean on the season
    // list (their inner state is wired by Tasks 6.x / 8.x).
    if (els.editYear) els.editYear.classList.add('hidden');
    if (els.yearWalk) els.yearWalk.classList.add('hidden');
    yearMgmtOpen = false;
    if (!fromPopstate) {
      // On-page Back: pop our pushed entry. The resulting popstate is ignored
      // because yearMgmtOpen is already false.
      history.back();
    }
    // Restore dashboard scroll AFTER the cards are visible again so the target
    // offset exists in the layout.
    window.scrollTo(0, dashScrollY);
  }

  // Render the season list into #yearList from the pure yearListRows view model
  // (newest-first). Each row shows the label, a "Locked" marker, and an Edit
  // control (Reqs 4.1-4.7).
  function renderYearList() {
    const rows = yearListRows(data.years);
    if (!rows.length) {
      els.yearList.innerHTML = '<p class="muted">No seasons yet.</p>';
      return;
    }
    els.yearList.innerHTML = '<p class="muted">Each team type can have one default season. Locking a season clears its default.</p>' + groupSeasons(rows, (row) => `
      <div class="field-row" data-year-row="${escapeHtml(row.yearId)}" style="align-items:center; margin-bottom:0.5rem">
        <div class="field" style="margin-bottom:0; flex:1">
          ${escapeHtml(row.label)}${row.isLocked ? ' <span class="pill">Locked</span>' : row.isDefault ? ' <span class="pill">Default</span>' : ''}
        </div>
        <div class="season-actions">
          ${row.isLocked || row.isDefault ? '' : `<button type="button" class="set-default-season secondary" data-year-id="${escapeHtml(row.yearId)}">Set as Default Season</button>`}
          <button type="button" class="secondary edit-year" data-year-id="${escapeHtml(row.yearId)}">Edit</button>
        </div>
      </div>
    `, true);

    els.yearList.querySelectorAll('.set-default-season').forEach(btn => {
      btn.onclick = async () => {
        const yearId = btn.dataset.yearId;
        els.yearMgmtMessage.replaceChildren();
        const buttons = els.yearList.querySelectorAll('.set-default-season');
        buttons.forEach(b => { b.disabled = true; });
        try {
          await UI.withBusy(btn, 'Saving…', () => Api.post({ action: 'setDefaultSeason', yearId, session }));
          selectedYearId = yearId;
          Store.writeViewingYearId(yearId);
          await refresh();
          const year = data.years.find(y => y.YearID === yearId && y.IsDefault);
          els.yearMgmtMessage.textContent = year ? year.Label + ' is the ' + year.TeamType + ' default.' : 'The season changed. Check the current defaults below.';
        } catch (err) {
          els.yearMgmtMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
        } finally {
          buttons.forEach(b => { b.disabled = false; });
        }
      };
    });

    // Edit: opens the Edit-Year panel scoped to this row's YearID. openEditYear
    // is provided by Task 6.1; guard so this list-level rendering lands
    // independently (matches the Task 4.1 menu-wiring pattern).
    els.yearList.querySelectorAll('.edit-year').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (typeof openEditYear === 'function') openEditYear(btn.dataset.yearId);
        // else: Edit-Year controller (Task 6.1) not present yet -- no-op.
      });
    });
  }

  // --- Edit-Year panel (Reqs 5.1-5.11) ---------------------------------------
  // An in-view sub-panel of the Year Management view. It administers ONE
  // explicitly-selected season, tracked in `editingYearId` -- kept separate
  // from `selectedYearId` so the coach can edit a season other than the one
  // the dashboard is viewing. Every action below targets editingYearId. This
  // panel is internal to the Year Management view: opening/closing it pushes NO
  // history entry (one browser-Back returns straight to the main dashboard),
  // matching how the round editor is internal to the player view.

  // Open the Edit-Year panel for `yearId`: record it as editingYearId, focus
  // the panel within the Year Management view (hide the season list + Add-Year
  // button so the edit panel is the sole focus), and render its sub-regions
  // (Reqs 5.1, 5.2). No-ops if `yearId` isn't a known season.
  function openEditYear(yearId) {
    const year = (data.years || []).find((y) => y.YearID === yearId);
    if (!year) return;                               // unknown season: no-op
    editingYearId = yearId;
    els.yearMgmtMessage.replaceChildren();
    // Focus the panel: hide the list + Add-New-Year control while editing so
    // the edit panel reads as the sole content of the Year Management view.
    // closeEditYear reverses this.
    els.yearList.classList.add('hidden');
    els.addYearBtn.classList.add('hidden');
    els.editYear.classList.remove('hidden');
    els.editYearHeading.textContent = seasonName(year);
    els.editSeasonType.value = year.TeamType || 'High School';
    els.saveSeasonType.disabled = true;
    els.typeNotice.hidden = true;
    // Clear any stale per-section messages and hide the new-player link box
    // left over from a previous edit session.
    els.editYearMessage.innerHTML = '';
    els.editYearAddExistingMessage.innerHTML = '';
    els.editYearAddPlayerMessage.innerHTML = '';
    els.editYearNewLinkBox.classList.add('hidden');
    // Lock/unlock is always offered, with the button's label reflecting the
    // season's current state.
    els.editYearLockBtn.textContent = isYearLockedRow(year) ? 'Unlock This Season' : 'Lock This Season';
    renderEditYearRoster();
    populateEditYearAddExisting();
  }

  els.editSeasonType.onchange = () => {
    const year = data.years.find(y => y.YearID === editingYearId);
    const conflict = year && hasTeamYear(els.editSeasonType.value, year.Label, editingYearId);
    els.saveSeasonType.disabled = !year || conflict || year.TeamType === els.editSeasonType.value;
    els.typeNotice.hidden = !conflict && (!year?.IsDefault || els.saveSeasonType.disabled);
    els.typeNotice.textContent = conflict ? els.editSeasonType.value + ' already has a season for ' + year.Label + '.' :
      'Moving this season clears its default status. The other team’s default stays in place.';
  };
  els.saveSeasonType.onclick = async () => {
    const yearId = editingYearId;
    const teamType = els.editSeasonType.value;
    if (!yearId) return;
    els.editSeasonType.disabled = true;
    try {
      await UI.withBusy(els.saveSeasonType, 'Saving…', () =>
        Api.post({ action:'setSeasonType', yearId, teamType, session }));
      await refresh();
      if (editingYearId === yearId) {
        openEditYear(yearId);
        els.editYearMessage.textContent = 'Team type saved.';
      }
    } catch (err) {
      if (editingYearId === yearId) els.editYearMessage.textContent = err.message;
    } finally {
      els.editSeasonType.disabled = false;
    }
  };

  // Return from the Edit-Year panel to the season list, in-view (no history
  // change, Req 5.1/5.2). Re-render the list so any changes made while editing
  // (e.g. a newly locked season) are reflected.
  function closeEditYear() {
    els.editYear.classList.add('hidden');
    els.yearList.classList.remove('hidden');
    els.addYearBtn.classList.remove('hidden');
    editingYearId = null;
    renderYearList();
  }

  // Render the roster of the EDITED season (editingYearId) as a checklist:
  // tick one or more players, then "Remove Selected" takes them all off
  // this season in one request (Reqs 5.4, 5.5).
  function renderEditYearRoster() {
    const players = rosterPlayersForYear(editingYearId);
    els.bulkTeam.value = '';
    els.bulkTeamMessage.textContent = '';
    els.editYearRosterActions.classList.toggle('hidden', !players.length);
    els.editYearRemoveSelectedBtn.classList.toggle('hidden', !players.length);
    if (!players.length) {
      els.editYearRoster.innerHTML = '<p class="muted">No players rostered for this season yet.</p>';
      return;
    }
    els.editYearRoster.innerHTML = `
      <label class="checkbox-row" style="font-weight:600">
        <input type="checkbox" id="editYearSelectAll"> Select all
      </label>
      ${players.map((p) => `
      <label class="checkbox-row team-member">
        <input type="checkbox" class="edit-year-pick" value="${escapeHtml(p.Token)}"> ${escapeHtml(p.Name)}
        ${els.manageTeamsBtn.hidden ? '' : `<span class="pill">${escapeHtml(p.Team || 'Unassigned')}</span>`}
      </label>`).join('')}
    `;
    const selectAll = document.getElementById('editYearSelectAll');
    const picks = () => Array.from(els.editYearRoster.querySelectorAll('.edit-year-pick'));
    selectAll.addEventListener('change', () => {
      picks().forEach((cb) => { cb.checked = selectAll.checked; });
      syncEditYearRemoveSelected();
    });
    picks().forEach((cb) => cb.addEventListener('change', syncEditYearRemoveSelected));
    syncEditYearRemoveSelected();
  }

  function selectedEditYearTokens() {
    return Array.from(els.editYearRoster.querySelectorAll('.edit-year-pick:checked')).map((cb) => cb.value);
  }

  // Keeps the Remove Selected button's count/disabled state and the
  // Select-all box in step with the individual checkboxes.
  function syncEditYearRemoveSelected() {
    const all = els.editYearRoster.querySelectorAll('.edit-year-pick');
    const count = selectedEditYearTokens().length;
    const selectAll = document.getElementById('editYearSelectAll');
    if (selectAll) {
      selectAll.checked = all.length > 0 && count === all.length;
      selectAll.indeterminate = count > 0 && count < all.length;
    }
    els.editYearRemoveSelectedBtn.disabled = count === 0;
    els.assignTeamBtn.disabled = !count || !els.bulkTeam.value;
    els.assignTeamBtn.textContent = count ? `Assign Selected (${count})` : 'Assign Selected';
    els.editYearRemoveSelectedBtn.textContent = count ? `Remove Selected (${count})` : 'Remove Selected';
  }

  els.bulkTeam.addEventListener('change', syncEditYearRemoveSelected);
  els.manageTeamsBtn.addEventListener('click', () => {
    if (!selectedYearId) return;
    openYearMgmt();
    openEditYear(selectedYearId);
  });
  els.assignTeamBtn.addEventListener('click', async () => {
    const yearId = editingYearId;
    const tokens = selectedEditYearTokens();
    const team = els.bulkTeam.value;
    if (!yearId || !tokens.length || !team) return;
    els.bulkTeamMessage.textContent = '';
    els.editYearRoster.inert = true;
    els.bulkTeam.disabled = els.editYearRemoveSelectedBtn.disabled = true;
    try {
      await UI.withBusy(els.assignTeamBtn, 'Saving…', () => assignTeam(yearId, tokens, team));
      if (yearId !== editingYearId) return;
      renderEditYearRoster();
      els.bulkTeamMessage.textContent = `Saved ${team} for ${tokens.length} player${tokens.length === 1 ? '' : 's'}.`;
    } catch (err) {
      if (yearId === editingYearId) els.bulkTeamMessage.textContent = err.message;
    } finally {
      els.editYearRoster.inert = false;
      els.bulkTeam.disabled = false;
      syncEditYearRemoveSelected();
    }
  });

  els.editYearRemoveSelectedBtn.addEventListener('click', async () => {
    els.editYearMessage.innerHTML = '';
    const tokens = selectedEditYearTokens();
    if (!tokens.length) return;
    const year = (data.years || []).find((y) => y.YearID === editingYearId);
    const yearLabel = seasonName(year);
    const names = tokens.map((t) => (data.players.find((p) => p.Token === t) || {}).Name || 'Unknown player');
    const who = names.length === 1 ? names[0] : `these ${names.length} players:\n\n${names.join('\n')}\n\n`;
    if (!confirm(`Remove ${who} from ${yearLabel}? Their rounds and history are kept -- they just won't show up for this season anymore. You can re-add them later.`)) return;
    try {
      await UI.withBusy(els.editYearRemoveSelectedBtn, 'Removing…', () =>
        Api.post({ action: 'removePlayersFromYear', session, tokens, yearId: editingYearId }));
      await refresh();
      // The server has confirmed the removal, so drop those rows from the
      // reloaded data too -- the roster must not show them even if the
      // reload came back a moment stale.
      const removed = new Set(tokens);
      data.playerYears = data.playerYears.filter((py) => !(py.YearID === editingYearId && removed.has(py.PlayerToken)));
      renderTeamTiles();
      renderRoster();
      // The removed players are add-existing candidates again, so re-render
      // both the roster and the add-existing dropdown.
      renderEditYearRoster();
      populateEditYearAddExisting();
      const summary = names.length === 1 ? names[0] : `${names.length} players`;
      els.editYearMessage.innerHTML = `<div class="success">Removed ${escapeHtml(summary)} from ${escapeHtml(yearLabel)}.</div>`;
    } catch (err) {
      els.editYearMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
    }
  });

  // Populate the Edit-Year "Add Existing Player" dropdown with the global
  // players NOT rostered to the EDITED season (Req 5.6). Scoped to
  // editingYearId and targeting the editYear controls.
  function populateEditYearAddExisting() {
    const notInYear = existingPlayerCandidates(data.players, rosterTokensForYear(editingYearId));
    els.editYearAddExistingBtn.disabled = !notInYear.length;
    els.editYearAddExistingSelect.innerHTML = notInYear.length
      ? notInYear.map((p) => `<option value="${escapeHtml(p.Token)}">${escapeHtml(p.Name)}</option>`).join('')
      : '<option value="">All players are already rostered for this season</option>';
  }

  // --- Add-Year walkthrough (Reqs 6.1-6.10, 7.1-7.8) -------------------------
  // A 4-step guided create flow living in #yearWalk, an in-view sub-panel of
  // Year Management. Like Edit-Year, it is internal to the view: entering/
  // stepping it pushes NO history entry, so one browser-Back returns straight
  // to the main dashboard. All step state lives in the module-level `walk`
  // model; navigation is gated by AdminLogic.walkStepValidation (label required
  // to leave Step 1 / to Confirm; Steps 2 & 3 skippable). Named startYearWalk
  // to match the existing guarded #addYearBtn hook (design calls it
  // startWalkthrough; this is the same entrypoint).
  function startYearWalk() {
    // Fresh model on every launch so a previous run's label/selections never
    // leak into a new season (Req 6.1).
    walk = { step: 1, label: '', importFromYearId: selectedYearId, returningTokens: [], newPlayers: [], result: null };
    els.walkTeamType.value = data.years.find(y => y.YearID === selectedYearId)?.TeamType || 'High School';
    els.yearMgmtMessage.replaceChildren();
    // Focus the walkthrough within the Year Management view: hide the season
    // list + Add-New-Year control (and any open edit panel) so the walkthrough
    // reads as the sole content. closeWalkAndShowList() reverses this.
    els.yearList.classList.add('hidden');
    els.addYearBtn.classList.add('hidden');
    if (els.editYear) els.editYear.classList.add('hidden');
    els.walkMessage.innerHTML = '';
    els.yearWalk.classList.remove('hidden');
    renderWalkStep();
  }

  // Leave the walkthrough and return to the season list, in-view (no history
  // change -- mirrors closeEditYear). Re-render the list so a newly created
  // season is reflected.
  function closeWalkAndShowList() {
    els.yearWalk.classList.add('hidden');
    els.yearList.classList.remove('hidden');
    els.addYearBtn.classList.remove('hidden');
    walk = null;
    renderYearList();
  }

  // Sync the DOM inputs of the CURRENT step back into the `walk` model before
  // navigating away from it, so nothing typed is lost on step change or when
  // building the Step-4 summary. Step 2 (checkboxes) and Step 3 (row inputs)
  // are already synced live via their change/input listeners, so only Step 1's
  // label needs reading here; we read it defensively regardless of step.
  function syncWalkCurrentStep() {
    if (!walk) return;
    walk.label = els.walkLabel.value;
  }

  // Show only the current step, update the progress indicator, gate the
  // Back/Next/Confirm buttons, and render the current step's content (Reqs 6.2,
  // 6.3). Back is hidden on Step 1; Next shows on Steps 1-3; Confirm shows only
  // on Step 4. Next off Step 1 and Confirm are gated by walkStepValidation.
  function renderWalkStep() {
    if (!walk) return;
    const step = walk.step;
    [els.walkStep1, els.walkStep2, els.walkStep3, els.walkStep4].forEach((el, i) => {
      el.classList.toggle('hidden', (i + 1) !== step);
    });
    els.walkProgress.textContent = `Step ${step} of 4`;

    const gate = walkStepValidation(walk);
    // Back is always available except on Step 1 (where it would leave the
    // walkthrough -- that path is the season-list return instead).
    els.walkBackBtn.classList.toggle('hidden', false);
    els.walkBackBtn.textContent = step === 1 ? '\u2190 Back to seasons' : '\u2190 Back';
    // Next on Steps 1-3, Confirm on Step 4.
    els.walkNextBtn.classList.toggle('hidden', step === 4);
    els.walkConfirmBtn.classList.toggle('hidden', step !== 4);
    // Gate: can't leave Step 1 without a valid label; can't Confirm without one.
    els.walkNextBtn.disabled = (step === 1 && !gate.labelValid);
    els.walkConfirmBtn.disabled = !gate.canConfirm;

    if (step === 1) renderWalkStep1();
    else if (step === 2) renderWalkStep2();
    else if (step === 3) renderWalkStep3();
    else if (step === 4) renderWalkStep4();
  }

  // Step 1: the season label input, reflecting the model. Keep walk.label in
  // sync live so the Next gate updates as the coach types (Reqs 6.1, 6.3).
  function renderWalkStep1() {
    els.walkLabel.value = walk.label || '';
    const checkYear = () => {
      walk.label = els.walkLabel.value;
      const gate = walkStepValidation(walk);
      const type = els.walkTeamType.value;
      const duplicate = hasTeamYear(type, walk.label.trim());
      els.walkNextBtn.disabled = !gate.labelValid || duplicate;
      document.getElementById('yearHint').textContent = duplicate ?
        type + ' already has a season for ' + walk.label.trim() + '.' : 'Enter a four-digit year.';
    };
    els.walkLabel.oninput = els.walkTeamType.onchange = checkYear;
    checkYear();
  }

  // Navigate to `step` (clamped 1..4): sync the current step's inputs first,
  // then switch. Steps 2 & 3 are skippable, so advancing never requires a
  // selection (Reqs 6.5, 6.7).
  function walkGoTo(step) {
    if (!walk) return;
    syncWalkCurrentStep();
    walk.step = Math.max(1, Math.min(4, step));
    renderWalkStep();
  }

  // Step 2 (returning players, skippable): pick a season to copy players from
  // (defaults to the one the dashboard is viewing), then render an all-optional
  // checklist of its roster, reflecting any tokens already chosen. Checkbox
  // changes update walk.returningTokens live. When that season has no roster,
  // show a muted empty message (Reqs 6.4, 6.5).
  function renderWalkStep2() {
    const sorted = [...(data.years || [])].sort((a, b) => new Date(b.CreatedAt) - new Date(a.CreatedAt));
    els.walkImportFrom.innerHTML = sorted.map((y) =>
      `<option value="${escapeHtml(y.YearID)}">${escapeHtml(seasonName(y))}${isYearLockedRow(y) ? ' (Locked)' : ''}</option>`
    ).join('');
    els.walkImportFrom.value = walk.importFromYearId || '';
    const candidates = walk.importFromYearId
      ? importCandidatesFrom(data.players, data.playerYears, walk.importFromYearId)
      : [];
    if (!candidates.length) {
      els.walkReturningList.innerHTML = '<p class="muted">No previous players to import.</p>';
      return;
    }
    const chosen = new Set(walk.returningTokens);
    els.walkReturningList.innerHTML = candidates.map((p) =>
      `<label class="import-row"><input type="checkbox" class="walk-returning" ` +
      `value="${escapeHtml(p.Token)}"${chosen.has(p.Token) ? ' checked' : ''}> ${escapeHtml(p.Name)}</label>`
    ).join('');
    els.walkReturningList.querySelectorAll('.walk-returning').forEach((cb) => {
      cb.addEventListener('change', () => {
        walk.returningTokens = Array.from(
          els.walkReturningList.querySelectorAll('.walk-returning:checked')
        ).map((el) => el.value);
      });
    });
  }

  // Step 3 (new players, skippable): render walk.newPlayers as editable rows
  // (name + Boy/Girl + remove). To avoid losing in-progress typing on
  // re-render, the model is updated on every input/change event and the DOM is
  // only fully re-rendered on add/remove row. Blank rows are allowed here and
  // dropped later by AdminLogic.collectNewPlayers (Reqs 6.6, 6.7, 6.10).
  function renderWalkStep3() {
    if (!walk.newPlayers.length) {
      els.walkNewPlayers.innerHTML = '<p class="muted">No new players yet. Use “Add Another Player” below, or skip this step.</p>';
      return;
    }
    els.walkNewPlayers.innerHTML = walk.newPlayers.map((row, i) => `
      <div class="field-row walk-new-row" data-index="${i}" style="align-items:flex-end; margin-bottom:0.5rem">
        <div class="field" style="margin-bottom:0; flex:1">
          <label>Name</label>
          <input type="text" class="walk-new-name" value="${escapeHtml(row.name)}" placeholder="Player name">
        </div>
        <div class="field" style="margin-bottom:0">
          <label>Sex</label>
          <select class="walk-new-sex">
            <option value="Boy"${row.sex === 'Boy' ? ' selected' : ''}>Boy</option>
            <option value="Girl"${row.sex === 'Girl' ? ' selected' : ''}>Girl</option>
          </select>
        </div>
        <div class="field" style="margin-bottom:0">
          <button type="button" class="secondary walk-new-remove">Remove</button>
        </div>
      </div>
    `).join('');

    els.walkNewPlayers.querySelectorAll('.walk-new-row').forEach((rowEl) => {
      const idx = Number(rowEl.dataset.index);
      const nameEl = rowEl.querySelector('.walk-new-name');
      const sexEl = rowEl.querySelector('.walk-new-sex');
      // Update the model on each event so re-renders (and the Step-4 summary)
      // always see the latest values without needing a read-all pass.
      nameEl.addEventListener('input', () => { walk.newPlayers[idx].name = nameEl.value; });
      sexEl.addEventListener('change', () => { walk.newPlayers[idx].sex = sexEl.value; });
      rowEl.querySelector('.walk-new-remove').addEventListener('click', () => {
        walk.newPlayers.splice(idx, 1);
        renderWalkStep3();
      });
    });
  }

  // Append a blank new-player row (default sex Boy) and re-render Step 3
  // (Req 6.6). Live model updates mean no explicit read-back is needed here.
  function walkAddNewPlayerRow() {
    if (!walk) return;
    walk.newPlayers.push({ name: '', sex: 'Boy' });
    renderWalkStep3();
  }

  // Step 4 (Review & Confirm): summarize the trimmed label, the selected
  // returning players, and the valid new players from the pure buildConfirmSummary
  // (blank rows already dropped). Sync inputs first so the summary is current.
  // If the label is invalid, say so; Confirm stays disabled via the gate in
  // renderWalkStep (Reqs 6.9, 6.10, 6.3).
  function renderWalkStep4() {
    syncWalkCurrentStep();
    const summary = buildConfirmSummary(walk, data.players);
    const labelHtml = summary.label
      ? `<div class="field" style="margin-bottom:0.5rem"><strong>New season:</strong> ${escapeHtml(summary.label)}</div>`
      : '<div class="error">Go back to Step 1 and enter a four-digit year.</div>';

    const returningHtml = summary.returning.length
      ? `<ul>${summary.returning.map((r) => `<li>${escapeHtml(r.name)}</li>`).join('')}</ul>`
      : '<p class="muted">None selected.</p>';

    const newHtml = summary.newPlayers.length
      ? `<ul>${summary.newPlayers.map((p) => `<li>${escapeHtml(p.name)} <span class="muted">(${escapeHtml(p.sex)})</span></li>`).join('')}</ul>`
      : '<p class="muted">None.</p>';

    els.walkReview.innerHTML = `
      ${labelHtml}
      <p>Team type · ${escapeHtml(els.walkTeamType.value)}</p>
      <h4 style="margin-bottom:0.25rem">Returning players (${summary.returning.length})</h4>
      ${returningHtml}
      <h4 style="margin-bottom:0.25rem">New players to create (${summary.newPlayers.length})</h4>
      ${newHtml}
    `;
  }

  // Confirm sequence -- best-effort partial-failure creation, implementing the
  // design pseudocode EXACTLY (Reqs 7.1-7.8). Guarded by walkStepValidation:
  //   1. createYear(label, returningTokens) exactly once. On reject: surface the
  //      error, create nothing, STAY on Step 4.
  //   2. On success, addPlayer(name, sex, yearId) per collected new row,
  //      partitioning into created (with playerLink) / failed -- NO rollback, the
  //      year and successes are kept regardless of failures.
  //   3. selectedYearId = yearId; Store.writeViewingYearId(yearId); await refresh().
  //   4. Show a success screen listing created players + copyable links and any
  //      failures with retry-in-edit-year guidance, plus a Done control back to
  //      the season list.
  async function walkConfirm() {
    if (!walk) return;
    syncWalkCurrentStep();
    if (!walkStepValidation(walk).canConfirm) return;   // gate (label required)
    els.walkMessage.innerHTML = '';

    const label = walk.label.trim();
    const returningTokens = walk.returningTokens.slice();

    let yearRes;
    try {
      yearRes = await UI.withBusy(els.walkConfirmBtn, 'Creating…', () =>
        Api.post({ action: 'createYear', session, label, teamType: els.walkTeamType.value, playerTokens: returningTokens }));
    } catch (err) {
      // createYear failed: nothing created, stay in the walkthrough (Req 7.5).
      els.walkMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
      return;
    }

    const yearId = yearRes.yearId;
    const created = [];
    const failed = [];
    // Drop blank rows; create the rest best-effort (Reqs 7.2, 7.3, 7.6).
    const newRows = collectNewPlayers(walk.newPlayers);
    for (const row of newRows) {
      try {
        const rec = await Api.post({ action: 'addPlayer', session, name: row.name, sex: row.sex, yearId });
        created.push({ name: row.name, sex: row.sex, token: rec.Token, link: playerLink(rec.Token) });
      } catch (err) {
        // Keep going -- no rollback of the year or already-created players.
        failed.push({ name: row.name, sex: row.sex, message: err.message });
      }
    }

    walk.result = { yearId, created, failed };

    // Select + persist the new season and refresh so both the Year Management
    // view and the Main_Dashboard reflect it (Req 7.8).
    selectedYearId = yearId;
    Store.writeViewingYearId(yearId);
    await refresh();

    renderWalkSuccess(label, created, failed);
  }

  // Success screen after confirm (Reqs 7.4, 7.7). Lists created players with a
  // copyable secret link each, any failures with guidance to retry via the
  // season's Edit panel, and a Done control that returns to the season list.
  // Rendered into #walkReview with the stepper buttons hidden.
  function renderWalkSuccess(label, created, failed) {
    els.walkProgress.textContent = '';
    els.walkBackBtn.classList.add('hidden');
    els.walkNextBtn.classList.add('hidden');
    els.walkConfirmBtn.classList.add('hidden');
    // Show the review pane as the success surface; hide the other steps.
    [els.walkStep1, els.walkStep2, els.walkStep3].forEach((el) => el.classList.add('hidden'));
    els.walkStep4.classList.remove('hidden');

    els.walkMessage.innerHTML = `<div class="success">Created season “${escapeHtml(label)}”.</div>`;

    const createdHtml = created.length
      ? created.map((c) => `
        <div class="link-box" style="margin-bottom:0.5rem">
          <div class="field" style="margin-bottom:0.25rem; flex:1">${escapeHtml(c.name)} <span class="muted">(${escapeHtml(c.sex)})</span></div>
          <input type="text" class="walk-created-link" readonly value="${escapeHtml(c.link)}">
          <button type="button" class="secondary walk-copy-link">Copy</button>
        </div>
      `).join('')
      : '<p class="muted">No new players were created.</p>';

    const failedHtml = failed.length
      ? `<div class="error" style="margin-top:0.75rem">
          <p>These players could not be created. The season and the players above were kept — open <strong>Edit</strong> for this season and use “Add brand-new player” to retry:</p>
          <ul>${failed.map((f) => `<li>${escapeHtml(f.name)} <span class="muted">(${escapeHtml(f.sex)})</span> — ${escapeHtml(f.message)}</li>`).join('')}</ul>
        </div>`
      : '';

    els.walkReview.innerHTML = `
      <h4 style="margin-bottom:0.25rem">New players created (${created.length})</h4>
      ${createdHtml}
      ${failedHtml}
      <div style="margin-top:1rem"><button type="button" id="walkDoneBtn">Done</button></div>
    `;

    // Copy buttons for each created player's link (reuse the shared helper).
    els.walkReview.querySelectorAll('.link-box').forEach((box) => {
      const input = box.querySelector('.walk-created-link');
      const btn = box.querySelector('.walk-copy-link');
      if (input && btn) btn.addEventListener('click', () => copyToClipboard(input));
    });
    // Done returns to the season list (which now reflects the new season).
    const doneBtn = document.getElementById('walkDoneBtn');
    if (doneBtn) doneBtn.addEventListener('click', () => closeWalkAndShowList());
  }

  // --- Hamburger menu (Reqs 1.1-1.9) -----------------------------------------
  // The menu panel is a dropdown shown/hidden via the `.hidden` class on
  // #menuPanel (styled in styles.css). Open/closed state is mirrored onto
  // #menuToggle's aria-expanded and #menuPanel's aria-hidden for accessibility.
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

  function holeRangeFor(mode) {
    if (mode === '9F') return range(1, 9);
    if (mode === '9B') return range(10, 18);
    return range(1, 18);
  }
  function range(a, b) {
    const out = [];
    for (let i = a; i <= b; i++) out.push(i);
    return out;
  }

  function isEditSummaryMode() {
    return els.editEntryModeSummary.checked;
  }

  function syncEditEntryModeVisibility() {
    const summary = isEditSummaryMode();
    els.editHoleByHoleSection.classList.toggle('hidden', summary);
    els.editSummarySection.classList.toggle('hidden', !summary);
    // A required field inside a hidden section still blocks native form
    // submission, so the Score inputs must stop being required while
    // they're hidden.
    els.editHoleRows.querySelectorAll('.score').forEach((input) => { input.required = !summary; });
    if (summary) {
      suggestEditSummaryPar();
      updateEditSummaryHoleCheck();
    }
  }

  // Convenience default (still editable): if the selected course has
  // verified pars, sum the par for the selected holes range.
  function suggestEditSummaryPar() {
    const courseData = editSelectedCourseData();
    if (!courseData || !courseData.pars || els.editSummaryPar.value) return;
    const holes = holeRangeFor(els.editHolesPlayed.value);
    const total = holes.reduce((sum, h) => sum + (courseData.pars[h - 1] || 0), 0);
    if (total) els.editSummaryPar.value = total;
  }

  function updateEditSummaryHoleCheck() {
    const total = holeRangeFor(els.editHolesPlayed.value).length;
    const accounted = EDIT_SUMMARY_OUTCOME_FIELDS.reduce((sum, el) => sum + (Number(el.value) || 0), 0);
    els.editSummaryHoleCheck.textContent = accounted;
    els.editSummaryHoleCheckTotal.textContent = total;
  }

  function clearEditSummaryFields() {
    [els.editSummaryScore, els.editSummaryPar, els.editSummaryPutts, els.editSummaryGIR,
      els.editSummaryFairwaysHit, els.editSummaryFairwaysAttempted, els.editSummaryPenalties,
      ...EDIT_SUMMARY_OUTCOME_FIELDS]
      .forEach((el) => { el.value = ''; });
  }

  function prepareRoundDraft() {
    roundDraft?.close();
    const player = data.players.find(p => p.Token === currentPlayerToken);
    roundDraft = RoundDraft.attach({
      form: els.editRoundForm, role: 'coach', secret: player.DraftKey, year: selectedYearId, edit: editingRoundId,
      controls: { holes: els.editHolesPlayed, course: els.editCourseSelect, tee: els.editTeeSelect,
        rows: els.editHoleRows, total: els.editRunningTotal, sync: syncEditEntryModeVisibility },
      onDiscard: () => els.editCancelBtn.click()
    });
  }

  function openEditRound(roundId) {
    const round = data.rounds.find((r) => r.RoundID === roundId);
    if (!round) return;
    editingRoundId = roundId;
    els.editRoundHeading.textContent = 'Edit Round';
    els.editSaveBtn.textContent = 'Save Changes';

    els.editRoundMessage.innerHTML = '';
    els.editDate.value = toDateInputValue(round.Date);
    els.editHolesPlayed.value = round.HolesPlayed;
    els.editIsTournament.checked = Stats.isTournamentRound(round);
    els.editNotes.value = round.Notes || '';
    populateEditYearSelect(round.Year);

    populateCourseSelect(els.editCourseSelect, round.Course);
    const isOther = els.editCourseSelect.value === OTHER_COURSE_VALUE;
    els.editCourseOtherRow.classList.toggle('hidden', !isOther);
    els.editCourseOther.value = isOther ? round.Course : '';
    els.editCourseOtherCity.value = '';

    populateEditTeeSelect(round.Tees);
    if (els.editTeeSelect.value === OTHER_TEE_VALUE) {
      els.editTeeOther.value = round.Tees || '';
      els.editCourseRating.value = round.CourseRating != null ? round.CourseRating : '';
      els.editSlopeRating.value = round.SlopeRating != null ? round.SlopeRating : '';
    } else {
      els.editTeeOther.value = '';
      els.editCourseRating.value = '';
      els.editSlopeRating.value = '';
    }

    const summary = Stats.isSummaryRound(round);
    els.editEntryModeHoles.checked = !summary;
    els.editEntryModeSummary.checked = summary;
    clearEditSummaryFields();
    if (summary) {
      els.editSummaryScore.value = round.SummaryScore;
      els.editSummaryPar.value = round.SummaryPar;
      els.editSummaryPutts.value = round.SummaryPutts;
      els.editSummaryGIR.value = round.SummaryGIR;
      els.editSummaryFairwaysHit.value = round.SummaryFairwaysHit;
      els.editSummaryFairwaysAttempted.value = round.SummaryFairwaysAttempted;
      els.editSummaryPenalties.value = round.SummaryPenalties;
      els.editSummaryEagles.value = round.SummaryEagles;
      els.editSummaryBirdies.value = round.SummaryBirdies;
      els.editSummaryPars.value = round.SummaryPars;
      els.editSummaryBogeys.value = round.SummaryBogeys;
      els.editSummaryDoubles.value = round.SummaryDoubles;
      els.editSummaryWorse.value = round.SummaryWorse;
    }

    const existing = {};
    (Stats.groupBy(data.holeScores, 'RoundID')[roundId] || []).forEach((h) => {
      existing[Number(h.Hole)] = {
        par: h.Par,
        score: h.Score,
        fairway: h.FairwayHit,
        gir: h.GIR,
        putts: h.Putts,
        penalty: h.Penalties,
        puttDistance: h.PuttDistance
      };
    });
    // Admin edits are never par-locked -- courseData is always null here so a
    // coach can fix a wrong par even on a "known" course.
    HoleTable.render(els.editHoleRows, holeRangeFor(round.HolesPlayed), null, existing);
    HoleTable.updateRunningTotal(els.editHoleRows, els.editRunningTotal);
    // Must run after the render above -- it toggles `required` on the Score
    // inputs the render just (re)created.
    syncEditEntryModeVisibility();

    els.playerDetail.classList.add('hidden');
    els.editRoundCard.classList.remove('hidden');
    prepareRoundDraft();
    window.scrollTo(0, 0);
  }

  function openAddRound() {
    if (!currentPlayerToken) return;
    editingRoundId = null;
    els.editRoundHeading.textContent = 'Add Round';
    els.editSaveBtn.textContent = 'Add Round';

    els.editRoundMessage.innerHTML = '';
    els.editDate.value = new Date().toISOString().slice(0, 10);
    els.editHolesPlayed.value = '18';
    els.editIsTournament.checked = false;
    els.editNotes.value = '';
    populateEditYearSelect();
    els.editEntryModeHoles.checked = true;
    els.editEntryModeSummary.checked = false;
    clearEditSummaryFields();

    populateCourseSelect(els.editCourseSelect);
    els.editCourseOtherRow.classList.toggle('hidden', els.editCourseSelect.value !== OTHER_COURSE_VALUE);
    els.editCourseOther.value = '';
    els.editCourseOtherCity.value = '';
    populateEditTeeSelect();
    els.editTeeOther.value = '';
    els.editCourseRating.value = '';
    els.editSlopeRating.value = '';

    HoleTable.render(els.editHoleRows, holeRangeFor('18'), null, {});
    HoleTable.updateRunningTotal(els.editHoleRows, els.editRunningTotal);
    // Must run after the render above -- it toggles `required` on the Score
    // inputs the render just (re)created.
    syncEditEntryModeVisibility();

    els.playerDetail.classList.add('hidden');
    els.editRoundCard.classList.remove('hidden');
    prepareRoundDraft();
    window.scrollTo(0, 0);
  }

  function editedCourseName() {
    if (els.editCourseSelect.value === OTHER_COURSE_VALUE) {
      const name = els.editCourseOther.value.trim();
      const city = els.editCourseOtherCity.value.trim();
      return city ? `${name} (${city})` : name;
    }
    return els.editCourseSelect.value;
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
      // Player no longer exists -> return to the Roster_View. Called after
      // refresh() so the roster is rebuilt before scroll is restored, and
      // closePlayerDetail(false) consumes the pushed history entry. (Reqs 8.5)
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
    // If the Year Management view is open during a refresh (e.g. after a
    // lock or edit-year mutation), re-render the season list so it
    // stays coherent with the freshly-loaded data. The Edit-Year and
    // walkthrough handlers re-render their own sub-regions.
    if (yearMgmtOpen) renderYearList();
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
      // Player is gone from this season -> return to the Roster_View. Called
      // after refresh() so the roster is rebuilt before scroll is restored,
      // and closePlayerDetail(false) consumes the pushed history entry. (Reqs 8.4)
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
    selectedYearId = els.yearSelect.value;
    // Persist the newly-chosen season before any re-render so the next load
    // can restore it (Reqs 2.2, 3.1). The guarded Store no-ops on failure.
    Store.writeViewingYearId(selectedYearId);
    renderTeamTiles();
    renderRoster();
    els.playerDetail.classList.add('hidden');
    els.editRoundCard.classList.add('hidden');
  });

  els.deletePlayerBtn.addEventListener('click', deletePlayer);

  // On-page "Back to roster" links (top and bottom of the player view). Both
  // invoke the close path with fromPopstate=false so history.back() consumes
  // the pushed player-view entry and the roster scroll position is restored.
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

  els.editCourseSelect.addEventListener('change', () => {
    els.editCourseOtherRow.classList.toggle('hidden', els.editCourseSelect.value !== OTHER_COURSE_VALUE);
    // Par stays editable here (unlike the player form) -- this only fills
    // in the values, it never locks the inputs.
    HoleTable.applyCoursePars(els.editHoleRows, editSelectedCourseData());
    populateEditTeeSelect();
    if (isEditSummaryMode()) suggestEditSummaryPar();
  });

  els.editTeeSelect.addEventListener('change', syncEditTeeOtherVisibility);

  els.editHolesPlayed.addEventListener('change', () => {
    HoleTable.render(els.editHoleRows, holeRangeFor(els.editHolesPlayed.value), null, {});
    HoleTable.applyCoursePars(els.editHoleRows, editSelectedCourseData());
    HoleTable.updateRunningTotal(els.editHoleRows, els.editRunningTotal);
    syncEditEntryModeVisibility();
  });

  els.editHoleRows.addEventListener('input', (e) => {
    if (e.target.classList.contains('score')) HoleTable.updateRunningTotal(els.editHoleRows, els.editRunningTotal);
  });

  els.editEntryModeHoles.addEventListener('change', syncEditEntryModeVisibility);
  els.editEntryModeSummary.addEventListener('change', syncEditEntryModeVisibility);
  EDIT_SUMMARY_OUTCOME_FIELDS.forEach((el) => el.addEventListener('input', updateEditSummaryHoleCheck));

  els.editCancelBtn.addEventListener('click', async () => {
    await roundDraft?.leave();
    roundDraft?.close();
    roundDraft = null;
    showCoachDrafts();
    editingRoundId = null;
    els.editRoundCard.classList.add('hidden');
    // Re-show the player detail so cancelling the editor doesn't leave an
    // empty full-screen player-view. showPlayerDetail is idempotent w.r.t.
    // history (enterPlayerView adds no entry when already open).
    if (currentPlayerToken) showPlayerDetail(currentPlayerToken);
  });

  els.addRoundBtn.addEventListener('click', openAddRound);

  els.editRoundForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!roundDraft || els.editSaveBtn.disabled || els.editRoundForm.hidden) return;
    els.editRoundMessage.innerHTML = '';
    const isAdding = editingRoundId == null;
    try {
      await UI.withBusy(els.editSaveBtn, isAdding ? 'Adding…' : 'Saving…', async () => {
        const course = editedCourseName();
        if (!course) throw new Error('Course is required.');
        const tee = editSelectedTee();

        const payload = {
          date: els.editDate.value,
          course,
          tees: tee.name,
          courseRating: tee.rating,
          slopeRating: tee.slope,
          holesPlayed: els.editHolesPlayed.value,
          isTournament: els.editIsTournament.checked,
          yearId: els.editYearSelect.value,
          notes: els.editNotes.value
        };

        if (isEditSummaryMode()) {
          if (!els.editSummaryScore.value) throw new Error('Total score is required.');
          if (!els.editSummaryPar.value) throw new Error('Total par is required.');
          Object.assign(payload, {
            entryMode: 'summary',
            summaryHoles: holeRangeFor(els.editHolesPlayed.value).length,
            summaryScore: els.editSummaryScore.value,
            summaryPar: els.editSummaryPar.value,
            summaryPutts: els.editSummaryPutts.value,
            summaryGIR: els.editSummaryGIR.value,
            summaryFairwaysHit: els.editSummaryFairwaysHit.value,
            summaryFairwaysAttempted: els.editSummaryFairwaysAttempted.value,
            summaryPenalties: els.editSummaryPenalties.value,
            summaryEagles: els.editSummaryEagles.value,
            summaryBirdies: els.editSummaryBirdies.value,
            summaryPars: els.editSummaryPars.value,
            summaryBogeys: els.editSummaryBogeys.value,
            summaryDoubles: els.editSummaryDoubles.value,
            summaryWorse: els.editSummaryWorse.value
          });
        } else {
          const holes = HoleTable.collect(els.editHoleRows);
          for (const h of holes) {
            if (!h.par || !h.score) throw new Error(`Hole ${h.hole} needs a par and a score.`);
          }
          payload.holes = holes;
        }

        if (isAdding) {
          // session is included so this still works when the target season
          // is locked -- submitRound_ lets a valid admin session through
          // regardless of lock state, same as updateRound/deleteRound.
          await roundDraft.submit({ action: 'submitRound', token: currentPlayerToken, session, ...payload });
        } else {
          await roundDraft.submit({ action: 'updateRound', session, roundId: editingRoundId, ...payload });
        }
      });

      editingRoundId = null;
      els.editRoundCard.classList.add('hidden');
      await refresh();
      if (currentPlayerToken) showPlayerDetail(currentPlayerToken);
    } catch (err) {
      els.editRoundMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
      els.editRoundMessage.scrollIntoView?.({block:'center'});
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

  // Year Management in-view Back control -> close via the on-page path
  // (fromPopstate=false) so history.back() consumes the pushed entry (Req 3.3).
  els.yearMgmtBack.addEventListener('click', () => closeYearMgmt(false));

  // --- Edit-Year panel wiring (Reqs 5.3, 5.7, 5.9, 5.10) ---------------------
  // All handlers target editingYearId, never selectedYearId. After each
  // mutation they call refresh() (which re-renders the main dashboard for
  // selectedYearId -- desired) then re-render the Edit-Year sub-regions for
  // editingYearId. The Year Management view stays open throughout (refresh()
  // never touches #yearMgmt or #editYear).

  // Back to the season list (in-view, no history change, Req 5.1).
  els.editYearBack.addEventListener('click', () => closeEditYear());

  // Lock/unlock the edited season: toggles whether players can still submit
  // new rounds into it (admins are unaffected either way). Re-opens the panel
  // afterward so the button label reflects the new state.
  els.editYearLockBtn.addEventListener('click', async () => {
    els.editYearMessage.innerHTML = '';
    if (!editingYearId) return;
    const yearId = editingYearId;
    const year = (data.years || []).find((y) => y.YearID === yearId);
    const nextLocked = !isYearLockedRow(year);
    try {
      await UI.withBusy(els.editYearLockBtn, 'Saving…', () =>
        Api.post({ action: 'setYearLocked', session, yearId, locked: nextLocked }));
      await refresh();
      openEditYear(yearId);
      els.editYearMessage.innerHTML = `<div class="success">Season ${nextLocked ? 'locked' : 'unlocked'}.${year.IsDefault && nextLocked ? ' The default season was cleared.' : ''}</div>`;
    } catch (err) {
      els.editYearMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
    }
  });

  // Add an existing (unrostered) player to the edited season (Req 5.7):
  // addPlayerToYear{token, editingYearId}, then re-render roster + candidates.
  els.editYearAddExistingBtn.addEventListener('click', async () => {
    els.editYearAddExistingMessage.innerHTML = '';
    const token = els.editYearAddExistingSelect.value;
    if (!token || !editingYearId) return;
    try {
      await UI.withBusy(els.editYearAddExistingBtn, 'Adding…', () =>
        Api.post({ action: 'addPlayerToYear', session, token, yearId: editingYearId }));
      await refresh();
      renderEditYearRoster();
      populateEditYearAddExisting();
    } catch (err) {
      els.editYearAddExistingMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
    }
  });

  // Add a brand-new player to the edited season (Reqs 5.9, 5.10):
  // addPlayer{name, sex, editingYearId}, show the generated link, re-render.
  els.editYearAddPlayerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.editYearAddPlayerMessage.innerHTML = '';
    els.editYearNewLinkBox.classList.add('hidden');
    if (!editingYearId) return;
    const name = els.editYearNewPlayerName.value;
    try {
      const result = await UI.withBusy(els.editYearAddPlayerBtn, 'Adding…', () =>
        Api.post({ action: 'addPlayer', session, name, sex: els.editYearNewPlayerSex.value, yearId: editingYearId }));
      els.editYearAddPlayerMessage.innerHTML = `<div class="success">Added ${escapeHtml(name)}.</div>`;
      els.editYearNewLinkInput.value = playerLink(result.Token);
      els.editYearNewLinkBox.classList.remove('hidden');
      els.editYearAddPlayerForm.reset();
      await refresh();
      renderEditYearRoster();
      populateEditYearAddExisting();
    } catch (err) {
      els.editYearAddPlayerMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
    }
  });

  // Copy the generated new-player link (reuses the shared copyToClipboard).
  els.editYearCopyLinkBtn.addEventListener('click', () => copyToClipboard(els.editYearNewLinkInput));

  // Add New Year launches the 4-step walkthrough (Req 4.7). startYearWalk is
  // provided by Task 8.1; guard so this lands independently (matches the Task
  // 4.1 menu-wiring pattern).
  els.addYearBtn.addEventListener('click', () => {
    if (typeof startYearWalk === 'function') startYearWalk();
    // else: walkthrough controller (Task 8.1) not present yet -- no-op.
  });

  // Walkthrough navigation (Tasks 8.1-8.4). Back on Step 1 leaves the
  // walkthrough and returns to the season list (in-view, no history); Back on
  // Steps 2-4 steps back; Next advances (clamped); Confirm runs the best-effort
  // creation sequence. Add-Another-Player appends a Step-3 row.
  els.walkBackBtn.addEventListener('click', () => {
    if (!walk) return;
    if (walk.step === 1) {
      closeWalkAndShowList();
    } else {
      walkGoTo(walk.step - 1);
    }
  });
  els.walkNextBtn.addEventListener('click', () => {
    if (walk) walkGoTo(walk.step + 1);
  });
  els.walkAddPlayerRow.addEventListener('click', () => walkAddNewPlayerRow());
  els.walkConfirmBtn.addEventListener('click', () => walkConfirm());
  // Switching the source season starts the returning-player picks over.
  els.walkImportFrom.addEventListener('change', () => {
    walk.importFromYearId = els.walkImportFrom.value;
    walk.returningTokens = [];
    renderWalkStep2();
  });

  // Hamburger menu wiring (Reqs 1.2-1.9). #menuToggle is a real <button>, so
  // Enter/Space activate it natively; aria-expanded is kept in sync by
  // open/close (Reqs 1.8, 1.9).
  els.menuToggle.addEventListener('click', (e) => {
    // Stop propagation so the document outside-click handler below doesn't see
    // this same click and immediately re-close a menu we just opened (Req 1.7).
    e.stopPropagation();
    toggleMenu();
  });

  // Outside-click closes the menu when open and the click landed outside both
  // the panel and the toggle (Req 1.7).
  document.addEventListener('click', (e) => {
    if (els.menuPanel.classList.contains('hidden')) return;
    if (els.menuPanel.contains(e.target) || els.menuToggle.contains(e.target)) return;
    closeMenu();
  });

  // Escape closes the menu and returns focus to the toggle (Req 1.6).
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.menuPanel.classList.contains('hidden')) {
      closeMenu();
      els.menuToggle.focus();
    }
  });

  // Menu items close the panel first (Req 1.5), then navigate.
  // "Dashboard" closes any open full-screen view and shows the Main_Dashboard
  // (Req 1.3); "Year Management" opens the Year_Management_View (Req 1.4).
  // NOTE: openYearMgmt()/closeYearMgmt() are provided by Task 5.1 (the Year
  // Management view-state controller) and may not be present yet. The typeof
  // guards let this menu wiring land independently: once 5.1 is merged the
  // hoisted declarations resolve and the calls take effect.
  els.menuDashboard.addEventListener('click', () => {
    closeMenu();
    // Close whichever full-screen view is open and return to the Main_Dashboard
    // (Req 1.3). Only one is ever open (single-open invariant) and each close is
    // guarded to no-op when its view isn't open, so calling both defensively is
    // safe -- at most one does anything, and neither touches history when closed.
    closeYearMgmt(false);
    closePlayerDetail(false);
  });
  els.menuLeaderboard.addEventListener('click', () => {
    closeMenu();
    els.menuToggle.focus();
  });
  els.menuYearMgmt.addEventListener('click', () => {
    closeMenu();
    if (typeof openYearMgmt === 'function') openYearMgmt();
    // else: Year Management controller (Task 5.1) not present yet -- no-op.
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
    } catch (err) {
      sessionStorage.removeItem('adminSession');
      session = null;
    }
  })();
})();
