// One encrypted scorecard per browser, role, player, season and edited round.
// The random key material is supplied only with an authorized server snapshot.
const RoundDraft = (() => {
  const namespace = 'ambrose.round.v1.';
  const bytes = text => new TextEncoder().encode(text);
  const encode = data => btoa(String.fromCharCode(...new Uint8Array(data)));
  const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const digest = text => crypto.subtle.digest('SHA-256', bytes(text));
  async function prefix(role, secret) {
    return namespace + role + '.' + encode(await digest('index:' + secret)) + '.';
  }

  async function find(role, secret) {
    if (!secret || !crypto.subtle) return [];
    try {
      const start = await prefix(role, secret);
      return Object.keys(localStorage).filter(k => k.startsWith(start))
        .map(k => JSON.parse(k.slice(start.length)))
        .filter(scope => Array.isArray(scope) && typeof scope[0] === 'string' &&
          (scope[1] === null || typeof scope[1] === 'string'));
    } catch { return []; }
  }

  function capture(form) {
    const fields = {};
    for (const el of form.querySelectorAll('input[id], select[id], textarea[id]')) {
      fields[el.id] = el.matches('[type=radio],[type=checkbox]') ? el.checked : el.value;
    }
    const holes = {};
    for (const row of form.querySelectorAll('tr[data-hole]')) {
      holes[row.dataset.hole] = Object.fromEntries(
        [...row.querySelectorAll('input,select')].map(el => [el.classList[0], el.value]));
    }
    return {fields, holes};
  }

  function restore(form, snapshot, controls) {
    const { fields, holes } = snapshot;
    // Rebuild dependent tee options and the right nine or eighteen rows first.
    for (const el of [controls.holes, controls.course, controls.tee]) {
      el.value = fields[el.id];
      el.dispatchEvent(new Event('change'));
    }
    for (const el of form.querySelectorAll('input[id], select[id], textarea[id]')) {
      if (!Object.hasOwn(fields, el.id)) continue;
      if (el.matches('[type=radio],[type=checkbox]')) el.checked = fields[el.id];
      else el.value = fields[el.id];
    }
    for (const row of form.querySelectorAll('tr[data-hole]')) {
      const values = holes[row.dataset.hole];
      if (!values) continue;
      for (const el of row.querySelectorAll('input,select')) {
        if (el.disabled && el.classList.contains('par')) continue;
        const value = values[el.classList[0]];
        if (value != null) el.value = value;
      }
    }
    HoleTable.syncFairwayVisibility(controls.rows);
    HoleTable.updateRunningTotal(controls.rows, controls.total);
    controls.sync();
  }

  function attach({form, role, secret, year, edit, controls, onDiscard}) {
    const panel = form.previousElementSibling;
    const message = panel.querySelector('span');
    const resume = panel.querySelector('.resume-draft');
    const discard = panel.querySelector('.discard-draft');
    const initial = capture(form);
    const controller = new AbortController();
    const {signal} = controller;
    let key, slot, stored = null, revision = 0, pending = Promise.resolve();
    let id = crypto.randomUUID?.() || randomId(), waiting = true, busy = false;
    function randomId() {
      const raw = crypto.getRandomValues(new Uint8Array(16));
      return [...raw].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    const warn = () => {
      key = null;
      message.textContent = 'Draft storage unavailable. Keep this page open until you save.';
    };
    form.hidden = true;
    panel.hidden = false;
    discard.hidden = resume.hidden = true;
    message.textContent = 'Checking for a draft…';

    function clear() {
      revision++;
      try {
        if (slot && stored && localStorage.getItem(slot) === stored) localStorage.removeItem(slot);
      } catch { warn(); }
      stored = null;
    }

    function save() {
      if (!key || waiting || busy || signal.aborted) return;
      const version = ++revision;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const content = JSON.stringify({id, time:Date.now(), snapshot:capture(form), baseline:edit ? initial : null});
      message.textContent = 'Saving draft…';
      pending = crypto.subtle.encrypt({name:'AES-GCM', iv}, key, bytes(content)).then(result => {
        if (version !== revision) return;
        if (localStorage.getItem(slot) !== stored) {
          key = null;
          if (!signal.aborted) message.textContent = 'This draft changed in another tab. Local autosave paused.';
          return;
        }
        const record = JSON.stringify([encode(iv), encode(result)]);
        localStorage.setItem(slot, record);
        stored = record;
        if (signal.aborted) return;
        discard.hidden = false;
        message.textContent = 'Draft saved on this device.';
      }).catch(() => { if (!signal.aborted && version === revision) warn(); });
    }

    async function open() {
      try {
        if (!secret || !crypto.subtle) throw new Error();
        slot = await prefix(role, secret) + JSON.stringify([year, edit || null]);
        key = await crypto.subtle.importKey('raw', await digest('draft:' + secret + slot), 'AES-GCM', false, ['encrypt','decrypt']);
        stored = localStorage.getItem(slot);
        if (!stored) {
          if (!signal.aborted) message.textContent = 'Drafts save on this device as you type.';
        } else {
          const [iv, cipher] = JSON.parse(stored);
          const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:decode(iv)}, key, decode(cipher));
          const draft = JSON.parse(new TextDecoder().decode(plain));
          if (signal.aborted) return;
          const changed = edit && JSON.stringify(initial) !== JSON.stringify(draft.baseline);
          message.textContent = 'Draft from ' + new Date(draft.time).toLocaleString() +
            (changed ? '. The saved round has changed since then. Review it before overwriting.' : '.');
          resume.hidden = discard.hidden = false;
          resume.onclick = () => {
            id = draft.id;
            restore(form, draft.snapshot, controls);
            resume.hidden = true;
            waiting = form.hidden = false;
            message.textContent = changed ? 'Saved round changed. Check your draft before saving.' : 'Draft resumed.';
          };
          return;
        }
      } catch {
        if (signal.aborted) return;
        if (stored) {
          message.textContent = 'This draft could not be read. Discard it to start again.';
          discard.hidden = false;
          return;
        }
        warn();
      }
      if (!signal.aborted) waiting = form.hidden = false;
    }
    discard.onclick = () => {
      if (busy || !confirm('Discard this local draft? Saved rounds will stay unchanged.')) return;
      clear();
      controller.abort();
      onDiscard();
    };
    discard.disabled = false;
    form.addEventListener('input', save, {signal});
    form.addEventListener('change', save, {signal});
    const ready = open();
    return {
      close() { controller.abort(); },
      async leave() { await pending; },
      async submit(payload) {
        await ready;
        if (waiting || busy || signal.aborted) throw new Error('Resume your draft before submitting.');
        save();
        busy = true;
        form.inert = true;
        discard.disabled = true;
        try {
          await pending;
          if (!edit) payload.submissionId = id;
          let result;
          try {
            result = await Api.post(payload);
          } catch (err) {
            if (err instanceof TypeError || !navigator.onLine) {
              throw new Error('Save could not be confirmed. Reconnect and retry this same draft.');
            }
            throw err;
          }
          clear();
          controller.abort();
          return result;
        } finally {
          busy = false;
          form.inert = false;
          discard.disabled = false;
        }
      }
    };
  }
  return {attach, find};
})();
