// Shared helpers for the player, round and coach pages.
const UI = {
  elements(ids) {
    return Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  },

  escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  },

  // Interpret the date in local time so western time zones never lose a day.
  formatDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
    if (!match) return value || '';
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return date.toLocaleDateString(undefined, {month:'short', day:'numeric', year:'numeric'});
  },

  async withBusy(button, busyLabel, fn) {
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner"></span>${busyLabel || 'Working…'}`;
    try {
      return await fn();
    } finally {
      button.disabled = false;
      button.innerHTML = original;
    }
  }
};

// Browsers step a focused <input type="number"> up/down on mouse-wheel or
// trackpad scroll, so scrolling the page past a score box silently changes
// it. Blurring the input first lets the scroll go to the page instead.
document.addEventListener('wheel', (e) => {
  const el = document.activeElement;
  if (el && el.type === 'number' && el === e.target) el.blur();
}, { passive: true });
