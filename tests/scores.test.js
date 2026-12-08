const assert = require('node:assert/strict');
const test = require('node:test');
const Scores = require('../js/scores.js');

const AVATAR = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const score = (points, ms, date, extra) =>
  Object.assign({ name: 'Марко', avatar: null, points, max: 30, ms, date: date || 1, timeUp: false }, extra);

test('the table ranks by points, then by time, then by who was first', () => {
  const fast = score(20, 300000, 5);
  const slow = score(20, 400000, 1);
  const best = score(25, 899000, 9);
  const sameTimeLater = score(20, 300000, 7);
  let table = [];
  for (const entry of [slow, fast, sameTimeLater, best]) table = Scores.addScore(table, entry).table;
  assert.deepEqual(table, [best, fast, sameTimeLater, slow]);
});

test('only the 10 best results stay in the table and a weaker one gets no rank', () => {
  let table = [];
  for (let i = 0; i < Scores.TOP; i++) table = Scores.addScore(table, score(10 + i, 60000, i)).table;
  const weak = Scores.addScore(table, score(10, 60001, 99));
  assert.equal(weak.rank, 0);
  assert.equal(weak.table.length, Scores.TOP);
  assert.ok(weak.table.every((x) => x.date !== 99));

  const tie = score(10, 59000, 100);
  const added = Scores.addScore(table, tie);
  assert.equal(added.rank, Scores.TOP);
  assert.equal(added.table.length, Scores.TOP);
  assert.equal(added.table.at(-1), tie);
  assert.ok(added.table.every((x) => x.date !== 0));

  assert.equal(Scores.addScore(table, score(30, 600000, 101)).rank, 1);
});

test('the countdown starts at 15:00 and shows 0:00 only when time is up', () => {
  assert.equal(Scores.formatTime(Scores.TIME_LIMIT_MS, true), '15:00');
  assert.equal(Scores.formatTime(Scores.TIME_LIMIT_MS - 1, true), '15:00');
  assert.equal(Scores.formatTime(Scores.TIME_LIMIT_MS - 1000, true), '14:59');
  assert.equal(Scores.formatTime(1, true), '0:01');
  assert.equal(Scores.formatTime(0, true), '0:00');
  assert.equal(Scores.formatTime(-500, true), '0:00');
  assert.equal(Scores.formatTime(65999), '1:05');
  assert.equal(Scores.formatTime(9 * 60000 + 7000), '9:07');
});

test('contest results rank by the share of points, keep times over 15 minutes and show hours', () => {
  const share = (points, max, ms, date) => score(points, ms, date, { max });
  const lower = share(33, 43, 600000, 1);
  const higher = share(30, 38, 700000, 2);
  const higherFaster = share(30, 38, 650000, 3);
  const long = share(20, 43, 2 * 3600000 + 5000, 4);
  let table = [];
  for (const entry of [lower, higher, higherFaster]) table = Scores.addScore(table, entry, Scores.compareShare).table;
  assert.deepEqual(table, [higherFaster, higher, lower]);

  const json = JSON.stringify([lower, long, higher]);
  assert.deepEqual(Scores.parseScores(json), [lower, higher]);
  const contest = Scores.parseScores(json, (x) => ({ place: x.date === 4 ? 0 : 3 }), { limit: Infinity, compare: Scores.compareShare });
  assert.deepEqual(contest, [
    Object.assign({}, higher, { place: 3 }),
    Object.assign({}, lower, { place: 3 }),
    Object.assign({}, long, { place: 0 })
  ]);

  assert.equal(Scores.formatTime(3600000 - 1), '59:59');
  assert.equal(Scores.formatTime(3600000), '1:00:00');
  assert.equal(Scores.formatTime(long.ms), '2:00:05');
});

test('a saved table keeps only valid results and safe pictures', () => {
  const good = score(12, 120000, 3, { name: '  Витез   Лаза ', avatar: AVATAR, timeUp: true });
  const json = JSON.stringify([
    good,
    score(30, 500000, 1, { avatar: 'https://example.com/a.png' }),
    score(31, 1000, 2),
    score(5, Scores.TIME_LIMIT_MS + 1, 2),
    score(-1, 1000, 2),
    score(1.5, 1000, 2),
    { points: 5, max: 30, ms: 1000 },
    null,
    'текст'
  ]);
  const table = Scores.parseScores(json);
  assert.deepEqual(table, [
    score(30, 500000, 1),
    Object.assign({}, good, { name: 'Витез Лаза' })
  ]);
  assert.deepEqual(Scores.parseScores('{"points": 3}'), []);
  assert.deepEqual(Scores.parseScores('није JSON'), []);
  assert.deepEqual(Scores.parseScores(null), []);
});

test('the player name is trimmed and shortened and only a generated picture is kept', () => {
  assert.equal(Scores.cleanName('  Стефан\n Немања  '), 'Стефан Немања');
  assert.equal(Scores.cleanName('А'.repeat(30)).length, Scores.NAME_MAX);
  assert.equal(Scores.cleanName(42), '');
  assert.deepEqual(Scores.parsePlayer(JSON.stringify({ name: ' Лаза ', avatar: AVATAR })), { name: 'Лаза', avatar: AVATAR });
  for (const avatar of ['javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/png;base64,ab"c']) {
    assert.equal(Scores.parsePlayer(JSON.stringify({ name: 'Лаза', avatar })).avatar, null, avatar);
  }
  assert.deepEqual(Scores.parsePlayer('покварено'), { name: '', avatar: null });
});
