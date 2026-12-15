const test = require('node:test');
const assert = require('node:assert/strict');
const { seasonPlayers, teamGroups } = require('./admin-logic');

test('a player can change teams between seasons without changing the global record', () => {
  const players = [{Token: 'a', Sex: 'Girl'}, {Token: 'b', Sex: 'Boy'}];
  const roster = [
    {YearID: 'fall', PlayerToken: 'a', Team: 'JV'},
    {YearID: 'spring', PlayerToken: 'a', Team: 'Varsity'},
    {YearID: 'fall', PlayerToken: 'b'}
  ];
  const teams = id => teamGroups(seasonPlayers(players, roster, id)).map(g => g.title);
  assert.deepEqual(teams('spring'), ['Girls · Varsity']);
  assert.deepEqual(teams('fall'), ['Boys · Unassigned', 'Girls · JV']);
  assert.deepEqual(teams('empty'), []);
  assert.equal(players[0].Team, undefined);
});

test('only populated groups appear and each player appears once', () => {
  const players = [
    {Sex: 'Boy', Team: 'JV'}, {Sex: 'Girl', Team: null}, {Sex: 'Boy', Team: 'Varsity'},
    {Sex: 'Boy', Team: 'JV'}, {Sex: null, Team: 'Varsity'}
  ];
  const groups = teamGroups(players);
  assert.deepEqual(groups.map(g => g.title), [
    'Boys · Varsity', 'Boys · JV', 'Girls · Unassigned', 'Sex Not Set · Varsity'
  ]);
  assert.deepEqual(groups[1].players, [players[0], players[3]]);
  assert.equal(new Set(groups.flatMap(g => g.players)).size, players.length);
});
