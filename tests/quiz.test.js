const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const Quiz = require('../js/quiz.js');
const { PERSONS: P, MONASTERIES: M, IMAGE_CREDITS } = require('../js/data.js');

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
  for (const text of [q.text, q.explanation, ...q.options]) {
    assert.equal(typeof text, 'string', q.id);
    assert.ok(text.trim(), q.id);
    assert.doesNotMatch(text, /\b(undefined|null|NaN)\b/, q.id);
  }
}

test('1000 games have exactly 10 distinct questions and every requested topic', (t) => {
  useSeededRandom(t, 20261129);
  const orders = new Set();
  const answerPositions = new Set();
  for (let round = 0; round < 1000; round++) {
    const game = Quiz.generateGame();
    assert.equal(game.length, 10, `round ${round}`);
    assert.equal(new Set(game.map((q) => q.id)).size, 10, `round ${round}`);
    const counts = {};
    for (const q of game) {
      checkQuestion(q);
      counts[q.category] = (counts[q.category] || 0) + 1;
      answerPositions.add(q.options.indexOf(q.answer));
      if (q.category.startsWith('slika-')) assert.ok(q.image, q.id);
    }
    assert.deepEqual(counts, {
      vlast: 2, rodjenje: 1, otac: 1, zaduzbina: 2, stablo: 2,
      'slika-vladar': 1, 'slika-manastir': 1
    });
    orders.add(game.map((q) => q.id).join(','));
  }
  assert.ok(orders.size > 1, 'new games must not repeat a fixed question order');
  assert.equal(answerPositions.size, 4, 'the answer must not stay in one position');
});

test('all generators produce usable questions, including reigns and both title changes', (t) => {
  useSeededRandom(t, 1217);
  for (let round = 0; round < 20; round++) {
    const questions = Quiz.allQuestions();
    questions.forEach(checkQuestion);
    const find = (id) => {
      const q = questions.find((item) => item.id === id);
      assert.ok(q, id);
      return q;
    };
    assert.equal(find('vlast-kada-nemanja').answer, 'велики жупан (1166–1196)');
    assert.equal(find('vlast-kada-dusan').answer, 'краљ (1331–1346), затим цар (1346–1355)');
    const stefan = find('vlast-kada-stefan');
    assert.match(stefan.answer, /велики жупан \(1196–1202\), затим велики жупан \(1204–1217\)/);
    assert.match(stefan.answer, /краљ \(1217–1228\)/);
    for (const id of ['nemanja', 'stefan', 'dusan']) {
      const q = find('vlast-kada-' + id);
      const dates = q.answer.match(/\d+/g).join(',');
      assert.ok(q.options.some((option) => option !== q.answer
        && option.match(/\d+/g).join(',') === dates), q.id);
    }
  }
});

test('birth questions exclude disputed years and do not offer nearby dates as wrong answers', (t) => {
  useSeededRandom(t, 1113);
  const known = Object.values(P).filter((person) => person.bornYear);
  for (let round = 0; round < 20; round++) {
    const questions = Quiz.allQuestions().filter((q) => q.category === 'rodjenje');
    assert.ok(questions.some((q) => q.id.startsWith('rodj-kada-')));
    assert.ok(questions.some((q) => q.id.startsWith('rodj-ko-')));
    assert.ok(questions.some((q) => q.id.startsWith('rodj-najstariji-')));
    for (const q of questions) {
      const subject = P[q.subject];
      assert.ok(subject.bornYear, q.id);
      if (q.id.startsWith('rodj-najstariji-')) {
        const people = q.options.map((option) => known.find((p) => p.name === option));
        assert.ok(people.every(Boolean), q.id);
        const oldest = people.reduce((a, b) => a.bornYear < b.bornYear ? a : b);
        assert.equal(q.answer, oldest.name, q.id);
      } else {
        const field = q.id.startsWith('rodj-kada-') ? 'born' : 'name';
        assert.equal(q.answer, subject[field], q.id);
        for (const option of q.options.filter((o) => o !== q.answer)) {
          const other = known.find((p) => p[field] === option);
          assert.ok(other, q.id);
          assert.ok(Math.abs(other.bornYear - subject.bornYear) >= 10, q.id);
        }
      }
    }
  }
});

test('father questions pair the father with his title and never reject another title he held', (t) => {
  useSeededRandom(t, 1346);
  const questions = Quiz.allQuestions().filter((q) => q.category === 'otac');
  assert.ok(questions.some((q) => q.subject === 'uros5'));
  for (const q of questions) {
    const father = P[P[q.subject].father];
    assert.equal(q.answer, `${father.mainTitle} ${father.name}`, q.id);
    const valid = father.titles.map((title) => `${title.title} ${father.name}`);
    assert.deepEqual(q.options.filter((option) => valid.includes(option)), [q.answer], q.id);
    assert.ok(q.options.some((option) => option !== q.answer && option.endsWith(father.name)), q.id);
  }
});

test('endowment questions cover founders and dates without another valid endowment as a distractor', (t) => {
  useSeededRandom(t, 1198);
  for (let round = 0; round < 20; round++) {
    const questions = Quiz.allQuestions().filter((q) => q.category === 'zaduzbina');
    for (const q of questions) {
      if (q.id.startsWith('zad-koja-')) {
        const own = P[q.subject].zaduzbine.map((id) => M[id].name);
        assert.deepEqual(q.options.filter((option) => own.includes(option)), [q.answer], q.id);
      } else {
        const monastery = M[q.subject];
        const expected = q.id.startsWith('zad-ko-kada-')
          ? `${monastery.ktitor.map((id) => P[id].name).join(' и ')}, ${monastery.built}`
          : monastery.built;
        assert.equal(q.answer, expected, q.id);
      }
    }
    const hilandar = questions.find((q) => q.id === 'zad-ko-kada-hilandar');
    assert.equal(hilandar.answer, 'Стефан Немања и Свети Сава, 1198.');
    assert.match(hilandar.text, /обновио/);
    assert.match(hilandar.explanation, /обновили/);
    const studenica = questions.find((q) => q.id === 'zad-ko-kada-studenica');
    assert.ok(!studenica.options.some((option) => option.includes('Свети Сава')), studenica.id);
  }
});

test('family questions distinguish direction, generations and brothers from successors', () => {
  const examples = [
    ['nemanja', 'stefan', 'отац'], ['stefan', 'nemanja', 'син'],
    ['nemanja', 'uros1', 'деда'], ['uros1', 'nemanja', 'унук'],
    ['nemanja', 'milutin', 'прадеда'], ['milutin', 'nemanja', 'праунук'],
    ['dragutin', 'milutin', 'брат'], ['dragutin', 'decanski', 'стриц'],
    ['decanski', 'dragutin', 'синовац'], ['dusan', 'dusan', null],
    ['radoslav', 'uros1', null]
  ];
  const questions = Quiz.allQuestions();
  for (const [a, b, expected] of examples) {
    assert.equal(Quiz.relation(a, b), expected, `${a} -> ${b}`);
    if (expected) {
      const q = questions.find((item) => item.id === `stablo-rel-${a}-${b}`);
      assert.ok(q);
      assert.equal(q.answer, expected, q.id);
    }
  }
  assert.equal(questions.find((q) => q.id === 'stablo-naslednik-dragutin').answer, P.milutin.name);
  assert.equal(questions.find((q) => q.id === 'stablo-deda-dusan').answer, P.milutin.name);
  assert.match(questions.find((q) => q.id === 'stablo-sin-nemanja').explanation, /Вукан/);
  for (const q of questions.filter((item) => item.id.startsWith('stablo-sin-'))) {
    const sons = Object.values(P).filter((person) => person.father === q.subject).map((person) => person.name);
    assert.deepEqual(q.options.filter((option) => sons.includes(option)), [q.answer], q.id);
  }
});

test('image questions identify their actual subject and every referenced image has a local file and credit', () => {
  const questions = Quiz.allQuestions();
  const images = new Set();
  assert.ok(questions.some((q) => q.id.startsWith('slika-vladar-')));
  assert.ok(questions.some((q) => q.id.startsWith('slika-manastir-')));
  for (const q of questions) {
    for (const key of [q.image, q.explainImage].filter(Boolean)) images.add(key);
    if (q.category === 'slika-vladar') {
      assert.equal(q.image, P[q.subject].image, q.id);
      assert.equal(q.answer, P[q.subject].name, q.id);
    } else if (q.category === 'slika-manastir') {
      const monastery = M[q.subject];
      assert.equal(q.image, monastery.image, q.id);
      assert.equal(q.answer, q.id.startsWith('slika-ktitor-')
        ? P[monastery.ktitor[0]].name : monastery.name, q.id);
    }
  }
  for (const key of images) {
    const file = readFileSync(path.join(__dirname, '..', 'images', ...key.split('/')) + '.jpg');
    assert.equal(file.subarray(0, 3).toString('hex'), 'ffd8ff', key);
    const credit = IMAGE_CREDITS[key];
    assert.ok(credit && credit.author && credit.license, key);
    assert.match(credit.page, /^https:\/\/(commons\.wikimedia\.org|sr\.wikipedia\.org)\//, key);
    if (credit.license.startsWith('CC ')) assert.match(credit.licenseUrl, /^https:\/\/creativecommons\.org\//, key);
  }
});

test('a missing image category fails explicitly instead of returning a shorter game', (t) => {
  const images = Object.entries(P).map(([id, person]) => [id, person.image]);
  t.after(() => {
    for (const [id, image] of images) {
      if (image === undefined) delete P[id].image;
      else P[id].image = image;
    }
  });
  for (const person of Object.values(P)) person.image = null;
  assert.throws(() => Quiz.generateGame(), /Препознај на фресци/);
});
