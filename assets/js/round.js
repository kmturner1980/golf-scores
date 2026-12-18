(function () {
  const { escapeHtml } = UI;
  const els = UI.elements(['loadError', 'content', 'formMessage', 'formHeading', 'cancelEditBtn', 'submitBtn', 'roundForm']);
  const editor = createRoundEditor();
  let draft;
  const params = new URLSearchParams(location.search);
  const token = params.get('token');
  const selectedSeasonId = params.get('season');
  const editId = params.get('edit');
  const back = new URL('player.html', location.href);
  if (token) back.searchParams.set('token', token);
  if (selectedSeasonId) back.searchParams.set('season', selectedSeasonId);
  document.getElementById('backToPlayer').href = back.href;

  async function load() {
    if (!token) {
      els.loadError.textContent = 'This link is missing a player token. Ask your coach for your personal link.';
      els.loadError.classList.remove('hidden');
      return;
    }
    try {
      const playerData = await Api.get({ action: 'getPlayer', token });
      const season = playerData.seasons.find(s => s.yearId === selectedSeasonId);
      if (!season || season.isLocked) throw new Error('This season is unavailable for entry. Check with your coach.');
      const round = editId && playerData.rounds.find(r => r.RoundID === editId && r.Year === selectedSeasonId);
      if (editId && !round) {
        throw new Error('This round is not in your selected season.');
      }
      document.getElementById('roundContext').textContent = [playerData.player.name, season.teamType, season.label].filter(Boolean).join(' / ');
      document.title = editId ? 'Edit round | Ambrose Golf' : 'Enter a round | Ambrose Golf';
      if (round) {
        els.formHeading.textContent = 'Edit Round';
        els.submitBtn.textContent = 'Save Changes';
        els.cancelEditBtn.classList.remove('hidden');
      }
      editor.load(round, playerData.holeScores);
      draft = RoundDraft.attach({
        form: els.roundForm, role: 'player', secret: playerData.draftKey, year: selectedSeasonId, edit: editId,
        controls: editor.controls,
        onDiscard: () => location.reload()
      });
      els.content.classList.remove('hidden');
    } catch (err) {
      els.loadError.textContent = err.message;
      els.loadError.classList.remove('hidden');
    }
  }

  async function leave(e) {
    e.preventDefault();
    await draft?.leave();
    location.replace(back.href);
  }
  els.cancelEditBtn.addEventListener('click', leave);
  document.getElementById('backToPlayer').addEventListener('click', leave);
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

  els.roundForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!draft || els.submitBtn.disabled || els.roundForm.hidden) return;
    els.formMessage.innerHTML = '';
    const wasEditing = !!editId;
    let savedId;
    try {
      await UI.withBusy(els.submitBtn, wasEditing ? 'Saving…' : 'Submitting…', async () => {
        const payload = {
          ...editor.collect(), token, yearId: selectedSeasonId,
          action: wasEditing ? 'updatePlayerRound' : 'submitRound',
          roundId: editId || undefined
        };
        savedId = (await draft.submit(payload)).roundId;
      });

      els.submitBtn.disabled = true;
      back.hash = new URLSearchParams(wasEditing ? { updated: editId } : { saved: savedId });
      location.replace(back.href);
    } catch (err) {
      els.formMessage.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
      els.formMessage.scrollIntoView?.({block:'center'});
    }
  });

  load();
})();
