// Shared by round.html and the coach editor. Keep field IDs stable because
// encrypted drafts identify inputs by ID. Each page owns its access and save flow.
function createRoundEditor({ coach = false } = {}) {
  const outcomes = ['Eagles', 'Birdies', 'Pars', 'Bogeys', 'Doubles', 'Worse'];
  const summaryFields = ['Score', 'Par', 'Putts', 'GIR', 'FairwaysHit', 'FairwaysAttempted', 'Penalties', ...outcomes];
  const fields = [
    'date', 'holesPlayed', 'isTournament', 'notes', 'courseSelect', 'courseOtherRow',
    'courseOther', 'courseOtherCity', 'teeSelect', 'teeOtherRow', 'teeOther', 'courseRating',
    'slopeRating', 'entryModeHoles', 'entryModeSummary', 'holeByHoleSection', 'summarySection',
    'holeRows', 'runningTotal', 'summaryHoleCheck', 'summaryHoleCheckTotal',
    ...summaryFields.map(name => 'summary' + name)
  ];
  const el = Object.fromEntries(fields.map(name => {
    const id = coach ? 'edit' + name[0].toUpperCase() + name.slice(1) : name;
    return [name, document.getElementById(id)];
  }));
  const hint = document.getElementById('courseHint');
  const courses = [...IDAHO_COURSES].sort((a,b) => a.name.localeCompare(b.name));

  function placeholder(text) {
    const option = new Option(text, '', true, true);
    option.disabled = true;
    return option;
  }

  el.courseSelect.replaceChildren(placeholder('Select a course…'),
    ...courses.map(c => new Option(c.name + ' (' + c.city + ')', c.name)),
    new Option('Other / not listed (enter manually)', OTHER_COURSE_VALUE));

  function course() {
    return courses.find(c => c.name === el.courseSelect.value);
  }

  function holes() {
    const mode = el.holesPlayed.value;
    const start = mode === '9B' ? 10 : 1;
    return Array.from({length: mode === '18' ? 18 : 9}, (_, i) => start + i);
  }

  function syncTee() {
    el.teeOtherRow.classList.toggle('hidden', el.teeSelect.value !== OTHER_TEE_VALUE);
  }

  function populateTees(round) {
    const manual = el.courseSelect.value === OTHER_COURSE_VALUE;
    el.courseOtherRow.classList.toggle('hidden', !manual);
    el.courseOther.required = manual;
    const tees = course()?.tees || [];
    if (!el.courseSelect.value) {
      el.teeSelect.replaceChildren(placeholder('Select a course first'));
    } else {
      el.teeSelect.replaceChildren(
        ...tees.map((t,i) => new Option(`${t.name} (Rating ${t.rating} / Slope ${t.slope})`, String(i))),
        new Option('Other / not listed (enter manually)', OTHER_TEE_VALUE));
      if (round) {
        const index = tees.findIndex(t => t.name === round.Tees);
        el.teeSelect.value = index < 0 ? OTHER_TEE_VALUE : String(index);
      }
    }
    syncTee();
  }

  function countOutcomes() {
    el.summaryHoleCheck.textContent = outcomes.reduce((sum, name) =>
      sum + Number(el['summary' + name].value), 0);
    el.summaryHoleCheckTotal.textContent = holes().length;
  }

  // Recalculate suggested par when the course or nine changes. Preserve any
  // value entered by hand or loaded from an existing round.
  let suggestedPar = '';
  el.summaryPar.addEventListener('input', () => { suggestedPar = ''; });

  function syncMode() {
    const summary = el.entryModeSummary.checked;
    el.holeByHoleSection.classList.toggle('hidden', summary);
    el.summarySection.classList.toggle('hidden', !summary);
    // Hidden required fields block the browser's form submission.
    el.holeRows.querySelectorAll('.score').forEach(input => { input.required = !summary; });
    if (summary) {
      if (!el.summaryPar.value || el.summaryPar.value === suggestedPar) {
        const pars = course()?.pars;
        const total = pars && holes().reduce((sum, hole) => sum + pars[hole - 1], 0);
        suggestedPar = total ? String(total) : '';
        el.summaryPar.value = suggestedPar;
      }
      countOutcomes();
    }
  }

  function renderRows(existing) {
    const selected = course();
    // A coach can correct a par even for courses with a verified scorecard.
    HoleTable.render(el.holeRows, holes(), coach ? null : selected, existing);
    if (coach && !existing) HoleTable.applyCoursePars(el.holeRows, selected);
    HoleTable.updateRunningTotal(el.holeRows, el.runningTotal);
    if (hint) hint.textContent = selected?.pars
      ? 'Par is filled in automatically for this course.' : 'Enter the par for each hole below.';
    syncMode();
  }

  function load(round, scores = []) {
    suggestedPar = '';
    const now = new Date();
    el.date.value = round ? String(round.Date || '').slice(0, 10)
      : new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const mode = String(round?.HolesPlayed || 18);
    el.holesPlayed.value = mode === '9' ? '9F' : mode;
    el.isTournament.checked = !!round && Stats.isTournamentRound(round);
    el.notes.value = round?.Notes || '';
    const manual = round && !courses.some(c => c.name === round.Course);
    el.courseSelect.value = manual ? OTHER_COURSE_VALUE : round?.Course || '';
    el.courseOther.value = manual ? round.Course || '' : '';
    el.courseOtherCity.value = '';
    populateTees(round);
    const manualTee = el.teeSelect.value === OTHER_TEE_VALUE && round;
    el.teeOther.value = manualTee?.Tees || '';
    el.courseRating.value = manualTee?.CourseRating ?? '';
    el.slopeRating.value = manualTee?.SlopeRating ?? '';

    const summary = !!round && Stats.isSummaryRound(round);
    el.entryModeSummary.checked = summary;
    el.entryModeHoles.checked = !summary;
    for (const name of summaryFields) {
      el['summary' + name].value = summary ? round['Summary' + name] ?? '' : '';
    }
    const existing = {};
    for (const h of scores) {
      if (h.RoundID !== round?.RoundID) continue;
      existing[h.Hole] = { par: h.Par, score: h.Score, fairway: h.FairwayHit, gir: h.GIR,
        putts: h.Putts, penalty: h.Penalties, puttDistance: h.PuttDistance };
    }
    renderRows(existing);
  }

  function collect() {
    let name = el.courseSelect.value;
    if (name === OTHER_COURSE_VALUE) {
      name = el.courseOther.value.trim();
      const city = el.courseOtherCity.value.trim();
      if (name && city) name += ' (' + city + ')';
    }
    if (!name) throw new Error('Course is required.');
    const tee = course()?.tees?.[el.teeSelect.value];
    const payload = {
      date: el.date.value, course: name, tees: tee?.name ?? el.teeOther.value.trim(),
      courseRating: tee?.rating ?? el.courseRating.value, slopeRating: tee?.slope ?? el.slopeRating.value,
      holesPlayed: el.holesPlayed.value, isTournament: el.isTournament.checked, notes: el.notes.value
    };
    if (el.entryModeSummary.checked) {
      if (!el.summaryScore.value) throw new Error('Total score is required.');
      if (!el.summaryPar.value) throw new Error('Total par is required.');
      payload.entryMode = 'summary';
      payload.summaryHoles = holes().length;
      for (const field of summaryFields) payload['summary' + field] = el['summary' + field].value;
    } else {
      payload.holes = HoleTable.collect(el.holeRows);
      for (const h of payload.holes) {
        if (!h.par || !h.score) throw new Error(`Hole ${h.hole} needs a par and a score.`);
      }
    }
    return payload;
  }

  el.courseSelect.addEventListener('change', () => {
    populateTees();
    if (coach) {
      HoleTable.applyCoursePars(el.holeRows, course());
      syncMode();
    } else renderRows();
  });
  el.teeSelect.addEventListener('change', syncTee);
  el.holesPlayed.addEventListener('change', () => renderRows());
  el.holeRows.addEventListener('input', e => {
    if (e.target.classList.contains('score')) HoleTable.updateRunningTotal(el.holeRows, el.runningTotal);
  });
  el.entryModeHoles.addEventListener('change', syncMode);
  el.entryModeSummary.addEventListener('change', syncMode);
  for (const name of outcomes) el['summary' + name].addEventListener('input', countOutcomes);

  return { load, collect, controls: { holes: el.holesPlayed, course: el.courseSelect,
    tee: el.teeSelect, rows: el.holeRows, total: el.runningTotal, sync: syncMode } };
}
