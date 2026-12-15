(function () {
  const token = new URLSearchParams(window.location.search).get('token');
  const els = {
    loadError: document.getElementById('loadError'),
    content: document.getElementById('content'),
    holeRows: document.getElementById('holeRows'),
    holesPlayed: document.getElementById('holesPlayed'),
    runningTotal: document.getElementById('runningTotal'),
    form: document.getElementById('roundForm'),
    formMessage: document.getElementById('formMessage'),
    formHeading: document.getElementById('formHeading'),
    cancelEditBtn: document.getElementById('cancelEditBtn'),
    submitBtn: document.getElementById('submitBtn'),
    date: document.getElementById('date'),
    courseSelect: document.getElementById('courseSelect'),
    courseOtherRow: document.getElementById('courseOtherRow'),
    courseOther: document.getElementById('courseOther'),
    courseOtherCity: document.getElementById('courseOtherCity'),
    courseHint: document.getElementById('courseHint'),
    teeSelect: document.getElementById('teeSelect'),
    teeOtherRow: document.getElementById('teeOtherRow'),
    teeOther: document.getElementById('teeOther'),
    courseRating: document.getElementById('courseRating'),
    slopeRating: document.getElementById('slopeRating'),
    isTournament: document.getElementById('isTournament'),
    entryModeHoles: document.getElementById('entryModeHoles'),
    entryModeSummary: document.getElementById('entryModeSummary'),
    holeByHoleSection: document.getElementById('holeByHoleSection'),
    summarySection: document.getElementById('summarySection'),
    summaryScore: document.getElementById('summaryScore'),
    summaryPar: document.getElementById('summaryPar'),
    summaryPutts: document.getElementById('summaryPutts'),
    summaryGIR: document.getElementById('summaryGIR'),
    summaryFairwaysHit: document.getElementById('summaryFairwaysHit'),
    summaryFairwaysAttempted: document.getElementById('summaryFairwaysAttempted'),
    summaryPenalties: document.getElementById('summaryPenalties'),
    summaryEagles: document.getElementById('summaryEagles'),
    summaryBirdies: document.getElementById('summaryBirdies'),
    summaryPars: document.getElementById('summaryPars'),
    summaryBogeys: document.getElementById('summaryBogeys'),
    summaryDoubles: document.getElementById('summaryDoubles'),
    summaryWorse: document.getElementById('summaryWorse'),
    summaryHoleCheck: document.getElementById('summaryHoleCheck'),
    summaryHoleCheckTotal: document.getElementById('summaryHoleCheckTotal')
  };

  const SUMMARY_OUTCOME_FIELDS = [
    els.summaryEagles, els.summaryBirdies, els.summaryPars,
    els.summaryBogeys, els.summaryDoubles, els.summaryWorse
  ];

  let playerData = null;
  // RoundID of the round currently loaded into the form for editing, or
  // null when the form is entering a new round.
  let editingRoundId = null;
  let draft;
  const params = new URLSearchParams(location.search);
  const selectedSeasonId = params.get('season');
  const editId = params.get('edit');
  const back = new URL('player.html', location.href);
  if (token) back.searchParams.set('token', token);
  if (selectedSeasonId) back.searchParams.set('season', selectedSeasonId);
  document.getElementById('backToPlayer').href = back.href;

  function populateCourseSelect() {
    const sorted = [...IDAHO_COURSES].sort((a, b) => a.name.localeCompare(b.name));
    const options = sorted.map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)} (${escapeHtml(c.city)})</option>`);
    // Starts blank (the select is `required`) so a round can't be posted to
    // whichever course happens to sort first. `selected` makes form.reset()
    // come back to it too.
    els.courseSelect.innerHTML = `<option value="" disabled selected>Select a course…</option>` + options.join('') +
      `<option value="${OTHER_COURSE_VALUE}">Other / not listed (enter manually)</option>`;
    syncCourseOtherVisibility();
  }

  function syncCourseOtherVisibility() {
    const isOther = els.courseSelect.value === OTHER_COURSE_VALUE;
    els.courseOtherRow.classList.toggle('hidden', !isOther);
    els.courseOther.required = isOther;
  }

  function selectedCourseName() {
    if (els.courseSelect.value === OTHER_COURSE_VALUE) {
      const name = els.courseOther.value.trim();
      const city = els.courseOtherCity.value.trim();
      return city ? `${name} (${city})` : name;
    }
    return els.courseSelect.value;
  }

  // The matching IDAHO_COURSES entry for the current selection, or null if
  // "Other" is selected or the course has no verified par data on file.
  function selectedCourseData() {
    if (els.courseSelect.value === OTHER_COURSE_VALUE) return null;
    return IDAHO_COURSES.find((c) => c.name === els.courseSelect.value) || null;
  }

  // Repopulates the Tees dropdown from the currently selected course's
  // verified tee list (if any). Always keeps an "Other / manual" option.
  function populateTeeSelect() {
    if (!els.courseSelect.value) {
      els.teeSelect.innerHTML = '<option value="" disabled selected>Select a course first</option>';
      syncTeeOtherVisibility();
      return;
    }
    const courseData = selectedCourseData();
    const tees = (courseData && courseData.tees) || [];
    const options = tees.map((t, i) =>
      `<option value="${i}">${escapeHtml(t.name)} (Rating ${t.rating} / Slope ${t.slope})</option>`);
    els.teeSelect.innerHTML = options.join('') +
      `<option value="${OTHER_TEE_VALUE}">Other / not listed (enter manually)</option>`;
    syncTeeOtherVisibility();
  }

  function syncTeeOtherVisibility() {
    els.teeOtherRow.classList.toggle('hidden', els.teeSelect.value !== OTHER_TEE_VALUE);
  }

  function selectedTee() {
    const courseData = selectedCourseData();
    if (els.teeSelect.value !== OTHER_TEE_VALUE) {
      const tee = courseData && courseData.tees && courseData.tees[Number(els.teeSelect.value)];
      if (tee) return { name: tee.name, rating: tee.rating, slope: tee.slope };
    }
    return { name: els.teeOther.value.trim(), rating: els.courseRating.value, slope: els.slopeRating.value };
  }

  function isSummaryMode() {
    return els.entryModeSummary.checked;
  }

  function syncEntryModeVisibility() {
    const summary = isSummaryMode();
    els.holeByHoleSection.classList.toggle('hidden', summary);
    els.summarySection.classList.toggle('hidden', !summary);
    // A required field inside a hidden section still blocks native form
    // submission, so the Score inputs must stop being required while
    // they're hidden.
    els.holeRows.querySelectorAll('.score').forEach((input) => { input.required = !summary; });
    if (summary) {
      suggestSummaryPar();
      updateSummaryHoleCheck();
    }
  }

  // Convenience default (still editable): if the selected course has
  // verified pars, sum the par for the selected holes range so the player
  // doesn't have to add it up themselves.
  function suggestSummaryPar() {
    const courseData = selectedCourseData();
    if (!courseData || !courseData.pars || els.summaryPar.value) return;
    const holes = holeRangeFor(els.holesPlayed.value);
    const total = holes.reduce((sum, h) => sum + (courseData.pars[h - 1] || 0), 0);
    if (total) els.summaryPar.value = total;
  }

  // Non-blocking self-check: how many of the holes played have an outcome
  // (eagle/birdie/.../worse) accounted for, vs. the holes actually played.
  function updateSummaryHoleCheck() {
    const total = holeRangeFor(els.holesPlayed.value).length;
    const accounted = SUMMARY_OUTCOME_FIELDS.reduce((sum, el) => sum + (Number(el.value) || 0), 0);
    els.summaryHoleCheck.textContent = accounted;
    els.summaryHoleCheckTotal.textContent = total;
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

  function renderHoleRows(existing) {
    const holes = holeRangeFor(els.holesPlayed.value);
    const courseData = selectedCourseData();
    HoleTable.render(els.holeRows, holes, courseData && courseData.pars ? courseData : null, existing);
    HoleTable.updateRunningTotal(els.holeRows, els.runningTotal);
    els.courseHint.textContent = courseData && courseData.pars
      ? 'Par is filled in automatically for this course.'
      : 'Enter the par for each hole below.';
  }

  function toDateInputValue(d) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
    return m ? m[0] : '';
  }

  // Loads one of the player's own rounds back into the entry form so it
  // can be corrected and re-saved in place.
  function openEditRound(roundId) {
    const round = playerData.rounds.find((r) => r.RoundID === roundId);
    if (!round) return;
    editingRoundId = roundId;
    els.formHeading.textContent = 'Edit Round';
    els.submitBtn.textContent = 'Save Changes';
    els.cancelEditBtn.classList.remove('hidden');

    els.date.value = toDateInputValue(round.Date);
    els.holesPlayed.value = String(round.HolesPlayed) === '9' ? '9F' : String(round.HolesPlayed);
    els.isTournament.checked = Stats.isTournamentRound(round);
    document.getElementById('notes').value = round.Notes || '';

    const known = IDAHO_COURSES.some((c) => c.name === round.Course);
    els.courseSelect.value = known ? round.Course : OTHER_COURSE_VALUE;
    els.courseOther.value = known ? '' : (round.Course || '');
    els.courseOtherCity.value = '';
    syncCourseOtherVisibility();

    populateTeeSelect();
    const tees = (selectedCourseData() || {}).tees || [];
    const teeIdx = tees.findIndex((t) => t.name === round.Tees);
    els.teeSelect.value = teeIdx === -1 ? OTHER_TEE_VALUE : String(teeIdx);
    if (teeIdx === -1) {
      els.teeOther.value = round.Tees || '';
      els.courseRating.value = round.CourseRating != null ? round.CourseRating : '';
      els.slopeRating.value = round.SlopeRating != null ? round.SlopeRating : '';
    }
    syncTeeOtherVisibility();

    const summary = Stats.isSummaryRound(round);
    els.entryModeHoles.checked = !summary;
    els.entryModeSummary.checked = summary;
    if (summary) {
      els.summaryScore.value = round.SummaryScore;
      els.summaryPar.value = round.SummaryPar;
      els.summaryPutts.value = round.SummaryPutts;
      els.summaryGIR.value = round.SummaryGIR;
      els.summaryFairwaysHit.value = round.SummaryFairwaysHit;
      els.summaryFairwaysAttempted.value = round.SummaryFairwaysAttempted;
      els.summaryPenalties.value = round.SummaryPenalties;
      els.summaryEagles.value = round.SummaryEagles;
      els.summaryBirdies.value = round.SummaryBirdies;
      els.summaryPars.value = round.SummaryPars;
      els.summaryBogeys.value = round.SummaryBogeys;
      els.summaryDoubles.value = round.SummaryDoubles;
      els.summaryWorse.value = round.SummaryWorse;
    }

    const existing = {};
    (Stats.groupBy(playerData.holeScores, 'RoundID')[roundId] || []).forEach((h) => {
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
    renderHoleRows(existing);
    syncEntryModeVisibility();
  }

  function escapeHtml(s) {
    return (s || '').toString().replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function load() {
    if (!token) {
      els.loadError.textContent = 'This link is missing a player token. Ask your coach for your personal link.';
      els.loadError.classList.remove('hidden');
      return;
    }
    try {
      playerData = await Api.get({ action: 'getPlayer', token });
      const season = playerData.seasons.find(s => s.yearId === selectedSeasonId);
      if (!season || season.isLocked) throw new Error('This season is unavailable for entry. Check with your coach.');
      if (editId && !playerData.rounds.some(r => r.RoundID === editId && r.Year === selectedSeasonId)) {
        throw new Error('This round is not in your selected season.');
      }
      document.getElementById('roundContext').textContent = [playerData.player.name, season.teamType, season.label].filter(Boolean).join(' / ');
      document.title = editId ? 'Edit round | Ambrose Golf' : 'Enter a round | Ambrose Golf';
      const today = new Date();
      els.date.value = new Date(today - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      populateCourseSelect();
      if (editId) openEditRound(editId);
      else {
        populateTeeSelect();
        renderHoleRows();
        syncEntryModeVisibility();
      }
      draft = RoundDraft.attach({
        form: els.form, role: 'player', secret: playerData.draftKey, year: selectedSeasonId, edit: editId,
        controls: { holes: els.holesPlayed, course: els.courseSelect, tee: els.teeSelect,
          rows: els.holeRows, total: els.runningTotal, sync: syncEntryModeVisibility },
        onDiscard: () => location.reload()
      });
      els.content.classList.remove('hidden');
    } catch (err) {
      els.loadError.textContent = err.message;
      els.loadError.classList.remove('hidden');
    }
  }

  els.holesPlayed.addEventListener('change', () => {
    renderHoleRows();
    syncEntryModeVisibility();
  });
  els.courseSelect.addEventListener('change', () => {
    syncCourseOtherVisibility();
    renderHoleRows();
    populateTeeSelect();
    syncEntryModeVisibility();
  });
  els.teeSelect.addEventListener('change', syncTeeOtherVisibility);
  async function leave(e) {
    e.preventDefault();
    await draft?.leave();
    location.replace(back.href);
  }
  els.cancelEditBtn.addEventListener('click', leave);
  document.getElementById('backToPlayer').addEventListener('click', leave);
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  els.holeRows.addEventListener('input', (e) => {
    if (e.target.classList.contains('score')) HoleTable.updateRunningTotal(els.holeRows, els.runningTotal);
  });
  els.entryModeHoles.addEventListener('change', syncEntryModeVisibility);
  els.entryModeSummary.addEventListener('change', syncEntryModeVisibility);
  SUMMARY_OUTCOME_FIELDS.forEach((el) => el.addEventListener('input', updateSummaryHoleCheck));

  els.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!draft || els.submitBtn.disabled || els.form.hidden) return;
    els.formMessage.innerHTML = '';
    const wasEditing = !!editingRoundId;
    let savedId;
    try {
      await UI.withBusy(els.submitBtn, wasEditing ? 'Saving…' : 'Submitting…', async () => {
        const course = selectedCourseName();
        if (!course) throw new Error('Course is required.');
        const tee = selectedTee();

        const payload = {
          action: wasEditing ? 'updatePlayerRound' : 'submitRound',
          roundId: editingRoundId || undefined,
          // Ignored for edits -- a round stays in the season it was entered in.
          yearId: selectedSeasonId || undefined,
          token,
          date: els.date.value,
          course,
          tees: tee.name,
          courseRating: tee.rating,
          slopeRating: tee.slope,
          holesPlayed: els.holesPlayed.value,
          isTournament: els.isTournament.checked,
          notes: document.getElementById('notes').value
        };

        if (isSummaryMode()) {
          if (!els.summaryScore.value) throw new Error('Total score is required.');
          if (!els.summaryPar.value) throw new Error('Total par is required.');
          Object.assign(payload, {
            entryMode: 'summary',
            summaryHoles: holeRangeFor(els.holesPlayed.value).length,
            summaryScore: els.summaryScore.value,
            summaryPar: els.summaryPar.value,
            summaryPutts: els.summaryPutts.value,
            summaryGIR: els.summaryGIR.value,
            summaryFairwaysHit: els.summaryFairwaysHit.value,
            summaryFairwaysAttempted: els.summaryFairwaysAttempted.value,
            summaryPenalties: els.summaryPenalties.value,
            summaryEagles: els.summaryEagles.value,
            summaryBirdies: els.summaryBirdies.value,
            summaryPars: els.summaryPars.value,
            summaryBogeys: els.summaryBogeys.value,
            summaryDoubles: els.summaryDoubles.value,
            summaryWorse: els.summaryWorse.value
          });
        } else {
          const holes = HoleTable.collect(els.holeRows);
          for (const h of holes) {
            if (!h.par || !h.score) throw new Error(`Hole ${h.hole} needs a par and a score.`);
          }
          payload.holes = holes;
        }

        savedId = (await draft.submit(payload)).roundId;
      });

      els.submitBtn.disabled = true;
      back.hash = new URLSearchParams(wasEditing ? { updated: editingRoundId } : { saved: savedId });
      location.replace(back.href);
    } catch (err) {
      els.formMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
      els.formMessage.scrollIntoView?.({block:'center'});
    }
  });

  load();
})();
