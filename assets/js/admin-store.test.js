const test = require('node:test');
const assert = require('node:assert/strict');
const { createSeasonStore } = require('./admin-logic');

test('the viewing season survives a reload and an empty selection', () => {
  const saved = new Map();
  const storage = () => ({
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value)
  });
  const store = createSeasonStore(storage);
  assert.equal(store.readViewingYearId(), null);
  store.writeViewingYearId('season-1');
  store.writeViewingYearId('');
  assert.equal(saved.get('golf.admin.viewingYearId'), 'season-1');
  assert.equal(createSeasonStore(storage).readViewingYearId(), 'season-1');
  assert.equal(store.available, true);
});

function denied() { throw new Error('Storage unavailable'); }

test('a blocked storage property or read falls back to the default season', () => {
  for (const storage of [denied, () => ({getItem: denied})]) {
    const store = createSeasonStore(storage);
    assert.equal(store.available, true);
    assert.equal(store.readViewingYearId(), null);
    assert.equal(store.available, false);
  }
});

test('a storage error while switching seasons does not interrupt the dashboard', () => {
  for (const storage of [denied, () => ({setItem: denied})]) {
    const store = createSeasonStore(storage);
    store.writeViewingYearId('season-2');
    assert.equal(store.available, false);
  }
});
