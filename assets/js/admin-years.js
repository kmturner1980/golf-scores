// Year management owns its edit and walkthrough state. Read the latest
// dashboard snapshot after each save, including changes from the coach menu.
function createYearManager({ getData, getYearId, selectYear, post, refresh, assignTeam,
  rosterPlayersForYear, groupSeasons, seasonName, playerLink, copyToClipboard }) {
  const { isYearLockedRow, existingPlayerCandidates, importCandidatesFrom, yearListRows,
    walkStepValidation, collectNewPlayers, buildConfirmSummary } = window.AdminLogic;
  const { escapeHtml } = UI;
  const els = UI.elements([
    'yearMgmtMessage', 'yearList', 'addYearBtn', 'yearMgmt', 'dashboard', 'editYear', 'yearWalk',
    'editYearHeading', 'editSeasonType', 'saveSeasonType', 'typeNotice', 'editYearMessage',
    'editYearAddExistingMessage', 'editYearAddPlayerMessage', 'editYearNewLinkBox',
    'editYearLockBtn', 'bulkTeam', 'bulkTeamMessage', 'editYearRosterActions',
    'editYearRemoveSelectedBtn', 'editYearRoster', 'manageTeamsBtn', 'assignTeamBtn',
    'editYearAddExistingBtn', 'editYearAddExistingSelect', 'walkTeamType', 'walkMessage',
    'walkLabel', 'walkStep1', 'walkStep2', 'walkStep3', 'walkStep4', 'walkProgress', 'walkBackBtn',
    'walkNextBtn', 'walkConfirmBtn', 'walkImportFrom', 'walkReturningList', 'walkNewPlayers',
    'walkReview', 'yearMgmtBack', 'editYearBack', 'editYearAddPlayerForm', 'editYearNewPlayerName',
    'editYearAddPlayerBtn', 'editYearNewPlayerSex', 'editYearNewLinkInput', 'editYearCopyLinkBtn',
    'walkAddPlayerRow'
  ]);
  let editingYearId = null;
  let walk = null;
  let dashScrollY = 0;
  let yearMgmtOpen = false;

  function rosterTokensForYear(yearId) {
    return new Set(getData().playerYears.filter((py) => py.YearID === yearId).map((py) => py.PlayerToken));
  }

  function hasTeamYear(teamType, label, exceptId) {
    return getData().years.some(y => y.YearID !== exceptId && y.TeamType === teamType && y.Label === label);
  }

  function openYearMgmt(replacePlayer = false) {
    if (yearMgmtOpen) return;
    dashScrollY = window.scrollY;
    els.yearMgmtMessage.replaceChildren();
    els.yearList.classList.remove('hidden');
    els.addYearBtn.classList.remove('hidden');
    els.yearMgmt.classList.remove('hidden');
    els.dashboard.classList.add('year-mgmt-open');
    yearMgmtOpen = true;
    window.scrollTo(0, 0);
    const state = { adminYearMgmt: true };
    if (replacePlayer) history.replaceState(state, '', location.href);
    else history.pushState(state, '', location.href);
    renderYearList();
  }

  function closeYearMgmt(fromPopstate) {
    if (!yearMgmtOpen) return;                        // guards double-trigger
    els.dashboard.classList.remove('year-mgmt-open');
    els.yearMgmt.classList.add('hidden');
    if (els.editYear) els.editYear.classList.add('hidden');
    if (els.yearWalk) els.yearWalk.classList.add('hidden');
    yearMgmtOpen = false;
    if (!fromPopstate) history.back();
    window.scrollTo(0, dashScrollY);
  }

  function renderYearList() {
    const rows = yearListRows(getData().years);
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
          await UI.withBusy(btn, 'Saving…', () => post({ action: 'setDefaultSeason', yearId }));
          selectYear(yearId);
          await refresh();
          const year = getData().years.find(y => y.YearID === yearId && y.IsDefault);
          els.yearMgmtMessage.textContent = year ? year.Label + ' is the ' + year.TeamType + ' default.' : 'The season changed. Check the current defaults below.';
        } catch (err) {
          els.yearMgmtMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
        } finally {
          buttons.forEach(b => { b.disabled = false; });
        }
      };
    });

    els.yearList.querySelectorAll('.edit-year').forEach((btn) => {
      btn.addEventListener('click', () => {
        openEditYear(btn.dataset.yearId);
      });
    });
  }

  // Editing a season does not switch the dashboard to that season.
  function openEditYear(yearId) {
    const year = (getData().years || []).find((y) => y.YearID === yearId);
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
    const year = getData().years.find(y => y.YearID === editingYearId);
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
        post({ action:'setSeasonType', yearId, teamType }));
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

  function closeEditYear() {
    els.editYear.classList.add('hidden');
    els.yearList.classList.remove('hidden');
    els.addYearBtn.classList.remove('hidden');
    editingYearId = null;
    renderYearList();
  }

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
    if (!getYearId()) return;
    openYearMgmt();
    openEditYear(getYearId());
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
    const year = (getData().years || []).find((y) => y.YearID === editingYearId);
    const yearLabel = seasonName(year);
    const names = tokens.map((t) => (getData().players.find((p) => p.Token === t) || {}).Name || 'Unknown player');
    const who = names.length === 1 ? names[0] : `these ${names.length} players:\n\n${names.join('\n')}\n\n`;
    if (!confirm(`Remove ${who} from ${yearLabel}? Their rounds and history are kept -- they just won't show up for this season anymore. You can re-add them later.`)) return;
    try {
      await UI.withBusy(els.editYearRemoveSelectedBtn, 'Removing…', () =>
        post({ action: 'removePlayersFromYear', tokens, yearId: editingYearId }));
      await refresh();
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

  function populateEditYearAddExisting() {
    const notInYear = existingPlayerCandidates(getData().players, rosterTokensForYear(editingYearId));
    els.editYearAddExistingBtn.disabled = !notInYear.length;
    els.editYearAddExistingSelect.innerHTML = notInYear.length
      ? notInYear.map((p) => `<option value="${escapeHtml(p.Token)}">${escapeHtml(p.Name)}</option>`).join('')
      : '<option value="">All players are already rostered for this season</option>';
  }

  // Copy returning players and create new players after confirming the roster.
  function startYearWalk() {
    walk = { step: 1, label: '', importFromYearId: getYearId(), returningTokens: [], newPlayers: [], result: null };
    els.walkTeamType.value = getData().years.find(y => y.YearID === getYearId())?.TeamType || 'High School';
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

  function renderWalkStep() {
    if (!walk) return;
    const step = walk.step;
    [els.walkStep1, els.walkStep2, els.walkStep3, els.walkStep4].forEach((el, i) => {
      el.classList.toggle('hidden', (i + 1) !== step);
    });
    els.walkProgress.textContent = `Step ${step} of 4`;

    const gate = walkStepValidation(walk);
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

  function walkGoTo(step) {
    if (!walk) return;
    syncWalkCurrentStep();
    walk.step = Math.max(1, Math.min(4, step));
    renderWalkStep();
  }

  function renderWalkStep2() {
    const sorted = [...(getData().years || [])].sort((a, b) => new Date(b.CreatedAt) - new Date(a.CreatedAt));
    els.walkImportFrom.innerHTML = sorted.map((y) =>
      `<option value="${escapeHtml(y.YearID)}">${escapeHtml(seasonName(y))}${isYearLockedRow(y) ? ' (Locked)' : ''}</option>`
    ).join('');
    els.walkImportFrom.value = walk.importFromYearId || '';
    const candidates = walk.importFromYearId
      ? importCandidatesFrom(getData().players, getData().playerYears, walk.importFromYearId)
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

  function walkAddNewPlayerRow() {
    if (!walk) return;
    walk.newPlayers.push({ name: '', sex: 'Boy' });
    renderWalkStep3();
  }

  function renderWalkStep4() {
    syncWalkCurrentStep();
    const summary = buildConfirmSummary(walk, getData().players);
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
        post({ action: 'createYear', label, teamType: els.walkTeamType.value, playerTokens: returningTokens }));
    } catch (err) {
      els.walkMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
      return;
    }

    const yearId = yearRes.yearId;
    const created = [];
    const failed = [];
    const newRows = collectNewPlayers(walk.newPlayers);
    for (const row of newRows) {
      try {
        const rec = await post({ action: 'addPlayer', name: row.name, sex: row.sex, yearId });
        created.push({ name: row.name, sex: row.sex, token: rec.Token, link: playerLink(rec.Token) });
      } catch (err) {
        // Keep going -- no rollback of the year or already-created players.
        failed.push({ name: row.name, sex: row.sex, message: err.message });
      }
    }

    walk.result = { yearId, created, failed };

    selectYear(yearId);
    await refresh();

    renderWalkSuccess(label, created, failed);
  }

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

  els.yearMgmtBack.addEventListener('click', () => closeYearMgmt(false));

  els.editYearBack.addEventListener('click', () => closeEditYear());

  // Lock/unlock the edited season: toggles whether players can still submit
  // new rounds into it (admins are unaffected either way). Re-opens the panel
  // afterward so the button label reflects the new state.
  els.editYearLockBtn.addEventListener('click', async () => {
    els.editYearMessage.innerHTML = '';
    if (!editingYearId) return;
    const yearId = editingYearId;
    const year = (getData().years || []).find((y) => y.YearID === yearId);
    const nextLocked = !isYearLockedRow(year);
    try {
      await UI.withBusy(els.editYearLockBtn, 'Saving…', () =>
        post({ action: 'setYearLocked', yearId, locked: nextLocked }));
      await refresh();
      openEditYear(yearId);
      els.editYearMessage.innerHTML = `<div class="success">Season ${nextLocked ? 'locked' : 'unlocked'}.${year.IsDefault && nextLocked ? ' The default season was cleared.' : ''}</div>`;
    } catch (err) {
      els.editYearMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
    }
  });

  els.editYearAddExistingBtn.addEventListener('click', async () => {
    els.editYearAddExistingMessage.innerHTML = '';
    const token = els.editYearAddExistingSelect.value;
    if (!token || !editingYearId) return;
    try {
      await UI.withBusy(els.editYearAddExistingBtn, 'Adding…', () =>
        post({ action: 'addPlayerToYear', token, yearId: editingYearId }));
      await refresh();
      renderEditYearRoster();
      populateEditYearAddExisting();
    } catch (err) {
      els.editYearAddExistingMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
    }
  });

  els.editYearAddPlayerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.editYearAddPlayerMessage.innerHTML = '';
    els.editYearNewLinkBox.classList.add('hidden');
    if (!editingYearId) return;
    const name = els.editYearNewPlayerName.value;
    try {
      const result = await UI.withBusy(els.editYearAddPlayerBtn, 'Adding…', () =>
        post({ action: 'addPlayer', name, sex: els.editYearNewPlayerSex.value, yearId: editingYearId }));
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

  els.addYearBtn.addEventListener('click', startYearWalk);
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
  return {
    open: openYearMgmt,
    close: closeYearMgmt,
    refresh() { if (yearMgmtOpen) renderYearList(); }
  };
}
