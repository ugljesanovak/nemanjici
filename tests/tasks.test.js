const assert = require('node:assert/strict');
const test = require('node:test');
const Tasks = require('../js/tasks.js');
const { useSeededRandom } = require('./check.js');

const base = (id, extra) => Object.assign({ id, category: 'a', subject: id, text: 'Питање ' + id, explanation: '' }, extra);
const choice = (id, extra) => base(id, Object.assign({ answer: 'А', options: ['А', 'Б', 'В', 'Г'] }, extra));

test('typed answers accept the usual ways of writing a year or a century', () => {
  const cases = [
    ['1217', '1217'], ['1217.', '1217'], [' 1217. године ', '1217'], ['1217 god.', '1217'], ['1217.г.', '1217'],
    ['1217, године', '1217'], ['1217-те', '1217'], ['1.217', '1217'], ['014', '14'],
    ['13. век', '13'], ['13 в.', '13'], ['13-ти', '13'], ['13-ог века', '13'],
    ['XIII', '13'], ['xiii век', '13'], ['ХIII', '13'], ['XIV в.', '14'], ['XV', '15'], ['IV', '4'],
    ['', ''], ['тринаести', 'ТРИНАЕСТИ']
  ];
  for (const [input, expected] of cases) assert.equal(Tasks.normalizeAnswer(input), expected, input);
});

test('a typed answer is graded by its number and may have other accepted years', () => {
  const year = Tasks.makeInput(base('decanski'), 1322, 'година', [1321]);
  assert.equal(year.answer, '1322.');
  for (const ok of ['1322', '1322. године', '1321.']) assert.equal(Tasks.grade(year, ok).points, 1, ok);
  for (const bad of ['1323', '', 'XIII']) assert.equal(Tasks.grade(year, bad).points, 0, bad);
  const century = Tasks.makeInput(base('vek'), '13', 'век');
  assert.equal(century.answer, '13. век');
  assert.equal(Tasks.grade(century, 'XIII век').points, 1);
});

test('in a task with several correct answers every wrong pick cancels one correct pick', () => {
  const q = Tasks.makeMulti(base('multi'), ['А', 'Б', 'В'], ['Г', 'Д', 'Ђ']);
  const points = (picks) => Tasks.grade(q, picks).points;
  assert.equal(Tasks.maxPoints(q), 3);
  assert.equal(points(['А', 'Б', 'В']), 3);
  assert.equal(points(['А', 'Б']), 2);
  assert.equal(points(['А', 'Б', 'Г']), 1);
  assert.equal(points(['А', 'Г', 'Д']), 0);
  assert.equal(points(q.options), 0, 'marking everything must not pay');
  const result = Tasks.grade(q, ['А', 'Г']);
  assert.deepEqual([result.points, result.max, result.correct, result.wrongPicks], [0, 3, 1, 1]);
  assert.deepEqual(result.items.filter((i) => !i.ok).map((i) => i.label).sort(), ['Б', 'В', 'Г']);
});

test('grid, matching and table tasks give one point for every correct row or field', () => {
  const grid = Tasks.makeGrid(base('grid'), ['Т', 'Н'], [['а', 'Т'], ['б', 'Н'], ['в', 'Т'], ['г', 'Н']]);
  const g = Tasks.grade(grid, ['Т', 'Н', 'Н', null]);
  assert.deepEqual([g.points, g.max], [2, 4]);

  const pairs = Tasks.makeSlots(base('pairs'), 'pairs',
    [['Јустинијан', 'Византија'], ['Карло Велики', 'Франачка'], ['Алфред', 'Енглеска']], ['Бугарска']);
  assert.deepEqual(pairs.bank.slice().sort(), ['Бугарска', 'Византија', 'Енглеска', 'Франачка']);
  const result = Tasks.grade(pairs, ['Византија', 'Бугарска', null]);
  assert.deepEqual([result.points, result.max], [1, 3]);
  assert.deepEqual(result.items.map((i) => [i.yours, i.ok]), [['Византија', true], ['Бугарска', false], ['', false]]);

  // Празна поља табеле иду по редовима, истим редом као поља за одговор; свако поље је један поен.
  const table = Tasks.makeTable(base('table'), ['Владар', 'Држава', 'Век'],
    [['Јустинијан', ['Византија'], '6. век'], [['Карло Велики'], 'Франачка', '9. век']], ['Бугарска']);
  assert.deepEqual(table.cells, [['Јустинијан', null, '6. век'], [null, 'Франачка', '9. век']]);
  assert.deepEqual(table.slots.map((s) => s.answer), ['Византија', 'Карло Велики']);
  const t = Tasks.grade(table, ['Византија', 'Бугарска']);
  assert.deepEqual([t.points, t.max, Tasks.maxPoints(table)], [1, 2, 2]);
});

test('a map task gives one point for every letter and a map question asks for the letter of the first place', (t) => {
  useSeededRandom(t, 1346);
  const map = { lon: [12, 30.5], lat: [37.3, 47.5], width: 720 };
  const places = [['Рим', [41.9, 12.45]], ['Цариград', [41.01, 28.98]], ['Солун', [40.64, 22.94]]];
  const m = Tasks.makeMap(base('map'), 'balkan', places, ['Јерусалим']);
  assert.deepEqual(m.map.marks.map((x) => x.label), ['А', 'Б', 'В']);
  // Свако слово стоји на месту чији је назив тачан одговор за то слово.
  m.slots.forEach((s, i) => assert.equal(m.map.marks[i].coords, places.find((p) => p[0] === s.answer)[1]));
  const answers = m.slots.map((s) => s.answer);
  const r = Tasks.grade(m, [answers[0], 'Јерусалим', answers[2]]);
  assert.deepEqual([r.points, r.max], [2, 3]);

  const c = Tasks.makeMapChoice(base('choice'), 'balkan', places);
  assert.deepEqual(c.options, ['А', 'Б', 'В']);
  assert.equal(c.map.marks.find((x) => x.label === c.answer).coords, places[0][1]);
  assert.equal(Tasks.grade(c, c.answer).points, 1);

  // Размак се мери уделом ширине карте.
  assert.ok(Math.abs(Tasks.mapGap(map, [42, 15], [42, 16.85]) - 0.1) < 1e-9);
});

test('points are written with the right Serbian word', () => {
  const words = [1, 2, 4, 5, 11, 12, 21, 22, 25, 101, 111].map((n) => `${n} ${Tasks.pointsWord(n)}`);
  assert.deepEqual(words, ['1 поен', '2 поена', '4 поена', '5 поена', '11 поена', '12 поена', '21 поен',
    '22 поена', '25 поена', '101 поен', '111 поена']);
});

test('a round never shows the answer of a typed question and avoids showing a checked fact', (t) => {
  useSeededRandom(t, 7);
  const typed = Tasks.makeInput(base('typed', { category: 'upisi' }), 1217, 'година');
  const leaks = choice('leaks', { text: 'Шта се догодило 1217. године?' });
  const safe = choice('safe');
  const asks = choice('asks', { category: 'b', asks: ['ktitor:studenica'] });
  const shows = choice('shows', { category: 'c', shows: ['ktitor:studenica'] });
  const other = choice('other', { category: 'c' });
  for (let i = 0; i < 50; i++) {
    const round = Tasks.pickRound(['a', 'b', 'c', 'upisi'], [leaks, safe, asks, shows, other, typed], { points: 4 });
    assert.deepEqual(round.map((q) => q.id).sort(), ['asks', 'other', 'safe', 'typed']);
  }
  assert.throws(() => Tasks.pickRound(['a', 'd'], [safe], { label: () => 'Ознака' }),
    /Нема довољно питања за категорију „Ознака“/);
  assert.throws(() => Tasks.pickRound(['a'], [safe]), /од 30 поена/);
});
