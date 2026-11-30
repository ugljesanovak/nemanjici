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
  for (const ok of ['1322', '1322. године', '1321.']) assert.equal(Tasks.grade(year, ok).score, 1, ok);
  for (const bad of ['1323', '', 'XIII']) assert.equal(Tasks.grade(year, bad).score, 0, bad);
  const century = Tasks.makeInput(base('vek'), '13', 'век');
  assert.equal(century.answer, '13. век');
  assert.equal(Tasks.grade(century, 'XIII век').score, 1);
});

test('in a task with several correct answers every wrong pick cancels one correct pick', () => {
  const q = Tasks.makeMulti(base('multi'), ['А', 'Б', 'В'], ['Г', 'Д', 'Ђ']);
  const score = (picks) => Tasks.grade(q, picks).score;
  assert.equal(score(['А', 'Б', 'В']), 1);
  assert.equal(score(['А', 'Б']), 2 / 3);
  assert.equal(score(['А', 'Б', 'Г']), 1 / 3);
  assert.equal(score(['А', 'Г', 'Д']), 0);
  assert.equal(score(q.options), 0, 'marking everything must not pay');
  const result = Tasks.grade(q, ['А', 'Г']);
  assert.deepEqual([result.correct, result.total, result.wrongPicks], [1, 3, 1]);
  assert.deepEqual(result.items.filter((i) => !i.ok).map((i) => i.label).sort(), ['Б', 'В', 'Г']);
});

test('grid, matching and table tasks give a part of the point for every correct row or field', () => {
  const grid = Tasks.makeGrid(base('grid'), ['Т', 'Н'], [['а', 'Т'], ['б', 'Н'], ['в', 'Т'], ['г', 'Н']]);
  assert.equal(Tasks.grade(grid, ['Т', 'Н', 'Н', null]).score, 0.5);

  const pairs = Tasks.makeSlots(base('pairs'), 'pairs',
    [['Јустинијан', 'Византија'], ['Карло Велики', 'Франачка'], ['Алфред', 'Енглеска']], ['Бугарска']);
  assert.deepEqual(pairs.bank.slice().sort(), ['Бугарска', 'Византија', 'Енглеска', 'Франачка']);
  const result = Tasks.grade(pairs, ['Византија', 'Бугарска', null]);
  assert.equal(result.score, 1 / 3);
  assert.deepEqual(result.items.map((i) => [i.yours, i.ok]), [['Византија', true], ['Бугарска', false], ['', false]]);

  // Празна поља табеле иду по редовима, истим редом као поља за одговор.
  const table = Tasks.makeTable(base('table'), ['Владар', 'Држава', 'Век'],
    [['Јустинијан', ['Византија'], '6. век'], [['Карло Велики'], 'Франачка', '9. век']], ['Бугарска']);
  assert.deepEqual(table.cells, [['Јустинијан', null, '6. век'], [null, 'Франачка', '9. век']]);
  assert.deepEqual(table.slots.map((s) => s.answer), ['Византија', 'Карло Велики']);
  assert.equal(Tasks.grade(table, ['Византија', 'Бугарска']).score, 0.5);
});

test('scores are shown with a decimal comma and at most two decimals', () => {
  assert.equal(Tasks.formatScore(8), '8');
  assert.equal(Tasks.formatScore(7.5), '7,5');
  assert.equal(Tasks.formatScore(6 + 1 / 3), '6,33');
  assert.equal(Tasks.formatScore(2 / 3), '0,67');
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
    const round = Tasks.pickRound(['a', 'b', 'c', 'upisi'], [leaks, safe, asks, shows, other, typed]);
    assert.deepEqual(round.map((q) => q.id).sort(), ['asks', 'other', 'safe', 'typed']);
  }
  assert.throws(() => Tasks.pickRound(['a', 'd'], [safe], { label: () => 'Ознака' }),
    /Нема довољно питања за категорију „Ознака“/);
});
