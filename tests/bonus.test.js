const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const Bonus = require('../js/bonus.js');
const { IMAGE_CREDITS } = require('../js/data.js');

function useSeededRandom(t, seed) {
  const original = Math.random;
  t.after(() => { Math.random = original; });
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function checkQuestion(q) {
  assert.equal(q.options.length, 4, q.id);
  assert.equal(new Set(q.options).size, 4, q.id);
  assert.equal(q.options.filter((option) => option === q.answer).length, 1, q.id);
  assert.ok(Bonus.CATEGORY_LABELS[q.category], q.id);
  assert.ok(q.subject, q.id);
  for (const text of [q.text, q.explanation, ...q.options]) {
    assert.equal(typeof text, 'string', q.id);
    assert.ok(text.trim(), q.id);
    assert.doesNotMatch(text, /\b(undefined|null|NaN)\b/, q.id);
  }
}

test('1000 bonus rounds have 10 distinct questions, the planned task types and no repeated topic', (t) => {
  useSeededRandom(t, 20260315);
  const orders = new Set();
  const answerPositions = new Set();
  for (let round = 0; round < 1000; round++) {
    const game = Bonus.generateBonusRound();
    assert.equal(game.length, 10, `round ${round}`);
    assert.equal(new Set(game.map((q) => q.id)).size, 10, `round ${round}`);
    assert.equal(new Set(game.map((q) => q.subject)).size, 10, `round ${round}`);
    const counts = {};
    for (const q of game) {
      checkQuestion(q);
      counts[q.category] = (counts[q.category] || 0) + 1;
      answerPositions.add(q.options.indexOf(q.answer));
    }
    assert.deepEqual(counts, { hronologija: 2, pojmovi: 2, licnosti: 2, tacno: 1, uljez: 1, narodi: 1, slika: 1 });
    orders.add(game.map((q) => q.id).join(','));
  }
  assert.ok(orders.size > 900, 'rounds must vary');
  assert.equal(answerPositions.size, 4, 'the answer must not stay in one position');
});

test('every bonus question is valid and ordering tasks offer only other orders of the same events', (t) => {
  useSeededRandom(t, 1054);
  const ids = Object.values(Bonus.BANK).flat().map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length, 'question ids must be unique');
  for (let round = 0; round < 30; round++) {
    for (const q of Bonus.allBonusQuestions()) {
      checkQuestion(q);
      const def = Bonus.BANK[q.category].find((d) => d.id === q.id);
      if (def.order) {
        assert.equal(q.answer, def.order.join(' → '), q.id);
        for (const option of q.options) {
          assert.deepEqual(option.split(' → ').sort(), def.order.slice().sort(), q.id);
        }
      } else {
        assert.ok(!def.wrong.includes(def.answer), q.id);
      }
    }
  }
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
