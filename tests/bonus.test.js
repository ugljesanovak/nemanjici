const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const Bonus = require('../js/bonus.js');
const Tasks = require('../js/tasks.js');
const { IMAGE_CREDITS } = require('../js/data.js');
const { useSeededRandom, checkQuestion, coversPlan } = require('./check.js');

const check = (q) => checkQuestion(q, Bonus.CATEGORY_LABELS);

test('1000 bonus rounds cover the plan with varying lengths and exactly 30 available points', (t) => {
  useSeededRandom(t, 20260315);
  const orders = new Set();
  const answerPositions = new Set();
  const categories = new Set();
  const lengths = new Set();
  for (let round = 0; round < 1000; round++) {
    const game = Bonus.generateBonusRound();
    const where = `round ${round}: ${game.map((q) => q.id).join(', ')}`;
    lengths.add(game.length);
    assert.equal(new Set(game.map((q) => q.id)).size, game.length, where);
    assert.equal(new Set(game.map((q) => q.subject)).size, game.length, where);
    assert.equal(game.reduce((sum, q) => sum + Tasks.maxPoints(q), 0), 30, where);
    assert.ok(coversPlan(game, Bonus.BONUS_PLAN), where);
    assert.equal(game.filter((q) => q.kind === 'input').length, 2, where);
    for (const q of game) {
      check(q);
      categories.add(q.category);
      const kind = Tasks.kindOf(q);
      if (kind === 'choice') answerPositions.add(q.options.indexOf(q.answer));
      if (kind === 'input') {
        for (const other of game) assert.ok(!Tasks.reveals(other, q), `${other.id} shows the answer of ${q.id}`);
      }
    }
    orders.add(game.map((q) => q.id).join(','));
  }
  assert.deepEqual([...categories].sort(), [...new Set(Bonus.BONUS_PLAN.flat())].sort());
  assert.ok(orders.size > 900, 'rounds must vary');
  assert.ok(lengths.size > 1, 'question counts must vary');
  assert.equal(answerPositions.size, 4, 'the answer must not stay in one position');
});

test('every bonus question is valid and ordering tasks offer only other orders of the same events', (t) => {
  useSeededRandom(t, 1054);
  const ids = Bonus.allBonusQuestions().map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, 'question ids must be unique');
  for (let round = 0; round < 30; round++) {
    for (const q of Bonus.allBonusQuestions()) {
      check(q);
      if (Tasks.kindOf(q) !== 'choice' || q.category === 'vremeplov') continue;
      const def = Bonus.BANK[q.category].find((d) => d.id === q.id);
      if (def.order) {
        assert.equal(q.answer, def.order.join(' → '), q.id);
        for (const option of q.options) {
          assert.deepEqual(option.split(' → ').sort(), def.order.slice().sort(), q.id);
        }
      } else if (q.category === 'gde') {
        const answer = q.map.marks.find((mark) => mark.label === q.answer);
        assert.deepEqual(answer.coords, def.places[0][1], q.id);
      } else {
        assert.ok(!def.wrong.includes(def.answer), q.id);
      }
    }
  }
});

test('every dated chronology question can also be answered by typing the number', () => {
  const typed = new Map(Bonus.allBonusQuestions().filter((q) => q.kind === 'input').map((q) => [q.id, q]));
  const dated = Bonus.BANK.hronologija.filter((d) => !d.order && /^\d/.test(d.answer));
  assert.ok(dated.length >= 20);
  for (const d of dated) {
    const q = typed.get(d.id + '-upis');
    assert.ok(q, d.id);
    assert.equal(q.accept[0], d.answer.match(/^\d+/)[0], q.id);
    assert.equal(q.unit === 'век', d.answer.includes('век'), q.id);
    assert.equal(Tasks.grade(q, d.answer).points, 1, q.id);
  }
});

test('answers about centuries, decades and spans of years are computed correctly', () => {
  const ORDINAL = ['прв', 'друг', 'трећ', 'четврт', 'пет', 'шест', 'седм', 'осм', 'девет', 'десет'];
  const ordinal = (word) => ORDINAL.indexOf(word.slice(0, -1)) + 1;
  // Број који је тачан одговор, израчунат из текста питања, или null ако питање није рачунско.
  const expected = (text) => {
    let m = text.match(/(\d{3,4})\. годин[аеу].*Ком веку припада|Ком веку припада (\d{3,4})\. година/);
    if (m) return Math.ceil(Number(m[1] || m[2]) / 100);
    m = text.match(/Која је (прва|последња) година (\d+)\. века\?/);
    if (m) return m[1] === 'прва' ? (m[2] - 1) * 100 + 1 : m[2] * 100;
    m = text.match(/Која је (\S+) година (\S+) деценије (\d+)\. века\?/);
    if (m) return (m[3] - 1) * 100 + (ordinal(m[2]) - 1) * 10 + ordinal(m[1]);
    if (/Колико/.test(text)) {
      const years = text.match(/\d{3,4}/g).map(Number);
      if (years.length === 2) return years[1] - years[0];
    }
    return null;
  };
  let checked = 0;
  for (const q of Bonus.allBonusQuestions()) {
    const value = expected(q.text);
    if (value === null) continue;
    const answer = Tasks.kindOf(q) === 'input' ? q.accept[0] : q.answer.match(/^\d+/)[0];
    assert.equal(answer, String(value), `${q.id}: ${q.text}`);
    checked++;
  }
  assert.ok(checked >= 20, `only ${checked} questions checked`);
});

test('image questions use local images that have an author, license and label', () => {
  const images = Bonus.allBonusQuestions().filter((q) => q.category === 'slika');
  assert.ok(images.length >= 7);
  for (const q of images) {
    const file = readFileSync(path.join(__dirname, '..', 'images', ...q.image.split('/')) + '.jpg');
    assert.equal(file.subarray(0, 3).toString('hex'), 'ffd8ff', q.image);
    const credit = IMAGE_CREDITS[q.image];
    assert.ok(credit && credit.author && credit.license && credit.label, q.image);
    assert.match(credit.page, /^https:\/\/commons\.wikimedia\.org\//, q.image);
    if (credit.license.startsWith('CC ')) assert.match(credit.licenseUrl, /^https:\/\/creativecommons\.org\//, q.image);
  }
});
