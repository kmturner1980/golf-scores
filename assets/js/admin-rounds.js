// Only the coach can move a round to another year or edit a locked season.
function createCoachRounds({ getPlayer, getData, getYearId, getSession, seasonName, onReturn, onSaved }) {
  const { escapeHtml } = UI;
  const { isYearLockedRow } = window.AdminLogic;
  const els = UI.elements(['editRoundCard', 'editRoundHeading', 'editRoundForm', 'editRoundMessage',
    'editYearSelect', 'editSaveBtn', 'editCancelBtn', 'addRoundBtn', 'playerDetail']);
  const editor = createRoundEditor({coach:true});
  let draft;
  let editingRoundId;

  function close() {
    draft?.close();
    draft = null;
    editingRoundId = null;
    els.editRoundCard.classList.add('hidden');
  }

  function open(roundId = null) {
    const player = getPlayer();
    const data = getData();
    const round = roundId && data.rounds.find(r => r.RoundID === roundId && r.PlayerToken === player?.Token);
    if (!player || (roundId && !round)) return;
    close();
    editingRoundId = roundId;
    els.editRoundHeading.textContent = round ? 'Edit Round' : 'Add Round';
    els.editSaveBtn.textContent = round ? 'Save Changes' : 'Add Round';
    els.editRoundMessage.replaceChildren();
    const years = [...data.years].sort((a, b) => new Date(b.CreatedAt) - new Date(a.CreatedAt));
    els.editYearSelect.replaceChildren(...years.map(y =>
      new Option(seasonName(y) + (isYearLockedRow(y) ? ' (Locked)' : ''), y.YearID)));
    els.editYearSelect.value = round?.Year || getYearId() || '';
    editor.load(round, data.holeScores);
    els.playerDetail.classList.add('hidden');
    els.editRoundCard.classList.remove('hidden');
    draft = RoundDraft.attach({
      form: els.editRoundForm, role: 'coach', secret: player.DraftKey, year: getYearId(), edit: roundId,
      controls: editor.controls, onDiscard: () => els.editCancelBtn.click()
    });
    window.scrollTo(0, 0);
  }

  els.addRoundBtn.addEventListener('click', () => open());
  els.editCancelBtn.addEventListener('click', async () => {
    await draft?.leave();
    close();
    onReturn();
  });

  els.editRoundForm.addEventListener('submit', async e => {
    e.preventDefault();
    if (!draft || els.editSaveBtn.disabled || els.editRoundForm.hidden) return;
    els.editRoundMessage.replaceChildren();
    const isAdding = editingRoundId == null;
    try {
      await UI.withBusy(els.editSaveBtn, isAdding ? 'Adding…' : 'Saving…', async () => {
        const payload = { ...editor.collect(), yearId: els.editYearSelect.value, session: getSession() };
        if (isAdding) {
          await draft.submit({ ...payload, action: 'submitRound', token: getPlayer().Token });
        } else {
          await draft.submit({ ...payload, action: 'updateRound', roundId: editingRoundId });
        }
      });
      close();
      await onSaved();
    } catch (err) {
      els.editRoundMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
      els.editRoundMessage.scrollIntoView?.({block:'center'});
    }
  });

  return { open, close };
}
