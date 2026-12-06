const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const Quiz = require('../js/quiz.js');
const Tasks = require('../js/tasks.js');
const Vremeplov = require('../js/vremeplov.js');
const { PERSONS: P, MONASTERIES: M, RULER_ORDER, IMAGE_CREDITS } = require('../js/data.js');
const { useSeededRandom, checkQuestion, coversPlan, factConflicts } = require('./check.js');

const check = (q) => checkQuestion(q, Quiz.CATEGORY_LABELS);
const person = new Map(Object.entries(P).map(([id, p]) => [p.name, id]));
const personGen = new Map(Object.entries(P).map(([id, p]) => [p.gen, id]));
const monastery = new Map(Object.entries(M).map(([id, m]) => [m.name, id]));
const monasteryAcc = new Map(Object.entries(M).map(([id, m]) => [m.acc, id]));
const century = (y) => Math.ceil(y / 100);
const reignFrom = (id) => P[id].titles[0].from;
const reignTo = (id) => P[id].titles[P[id].titles.length - 1].to;
const span = (id) => `${reignFrom(id)}–${reignTo(id)}`;
const held = (id, title) => P[id].titles.some((t) => t.title === title);
const TITLES = ['велики жупан', 'краљ', 'цар'];
const highestTitle = (id) => TITLES.filter((t) => held(id, t)).pop();
const increasing = (list) => list.every((x, i) => i === 0 || x > list[i - 1]);

test('1000 games cover the plan with varying lengths and exactly 30 available points', (t) => {
  useSeededRandom(t, 20261129);
  const orders = new Set();
  const answerPositions = new Set();
  const categories = new Set();
  const lengths = new Set();
  for (let round = 0; round < 1000; round++) {
    const game = Quiz.generateGame();
    const where = `round ${round}: ${game.map((q) => q.id).join(', ')}`;
    lengths.add(game.length);
    assert.equal(new Set(game.map((q) => q.id)).size, game.length, where);
    assert.equal(game.reduce((sum, q) => sum + Tasks.maxPoints(q), 0), 30, where);
    assert.ok(coversPlan(game, Quiz.GAME_PLAN), where);
    assert.equal(game.filter((q) => q.kind === 'input').length, 2, where);
    for (const q of game) {
      check(q);
      categories.add(q.category);
      const kind = Tasks.kindOf(q);
      if (kind === 'choice') answerPositions.add(q.options.indexOf(q.answer));
      if (q.category.startsWith('slika-')) assert.ok(q.image, q.id);
      if (kind === 'input') {
        for (const other of game) assert.ok(!Tasks.reveals(other, q), `${other.id} shows the answer of ${q.id}`);
      }
    }
    assert.deepEqual(factConflicts(game), [], where);
    orders.add(game.map((q) => q.id).join(','));
  }
  assert.deepEqual([...categories].sort(), [...new Set(Quiz.GAME_PLAN.flat())].sort());
  assert.ok(orders.size > 900, 'games must vary');
  assert.ok(lengths.size > 1, 'question counts must vary');
  assert.equal(answerPositions.size, 4, 'the answer must not stay in one position');
});

test('all generators produce usable questions, including reigns and both title changes', (t) => {
  useSeededRandom(t, 1217);
  for (let round = 0; round < 20; round++) {
    const questions = Quiz.allQuestions();
    questions.forEach(check);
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
  const known = Object.values(P).filter((p) => p.bornYear);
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
        const m = M[q.subject];
        const expected = q.id.startsWith('zad-ko-kada-')
          ? `${m.ktitor.map((id) => P[id].name).join(' и ')}, ${m.built}`
          : m.built;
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
    ['radoslav', 'uros1', 'полубрат'], ['uros1', 'vladislav', 'полубрат'],
    ['radoslav', 'dragutin', 'стриц'], ['milutin', 'vladislav', 'синовац']
  ];
  const questions = Quiz.allQuestions();
  for (const [a, b, expected] of examples) {
    assert.equal(Quiz.relation(a, b), expected, `${a} -> ${b}`);
    if (expected) {
      const q = questions.find((item) => item.id === `stablo-rel-${a}-${b}`);
      assert.ok(q);
      assert.equal(q.answer, expected, q.id);
      if (expected === 'полубрат') assert.ok(!q.options.includes('брат'), q.id);
    }
  }
  assert.equal(questions.find((q) => q.id === 'stablo-naslednik-dragutin').answer, P.milutin.name);
  assert.equal(questions.find((q) => q.id === 'stablo-naslednik-milutin').answer, P.decanski.name);
  assert.equal(questions.find((q) => q.id === 'stablo-deda-dusan').answer, P.milutin.name);
  assert.match(questions.find((q) => q.id === 'stablo-sin-nemanja').explanation, /Вукан/);
  for (const q of questions.filter((item) => item.id.startsWith('stablo-sin-'))) {
    const sons = Object.values(P).filter((p) => p.father === q.subject).map((p) => p.name);
    assert.deepEqual(q.options.filter((option) => sons.includes(option)), [q.answer], q.id);
  }
});

test('ordering, timeline and matching tasks agree with the data', (t) => {
  useSeededRandom(t, 1282);
  for (let round = 0; round < 20; round++) {
    for (const q of Quiz.allQuestions().filter((x) => x.kind === 'slots' && x.layout !== 'table')) {
      const answers = q.slots.map((s) => s.answer);
      const extra = q.bank.filter((b) => !answers.includes(b));
      if (q.id.startsWith('red-vladari-')) {
        const ids = answers.map((n) => person.get(n));
        assert.ok(increasing(ids.map((id) => RULER_ORDER.indexOf(id))) && !ids.includes(undefined), q.id);
      } else if (q.id.startsWith('red-rodj-')) {
        assert.ok(increasing(answers.map((n) => P[person.get(n)].bornYear)), q.id);
      } else if (q.id.startsWith('red-zad-')) {
        assert.ok(increasing(answers.map((n) => M[monastery.get(n)].builtYear)), q.id);
      } else if (q.id.startsWith('lenta-zad-')) {
        for (const s of q.slots) assert.equal(M[monastery.get(s.answer)].built, s.label, q.id);
        assert.ok(!q.slots.some((s) => s.label === M[monastery.get(extra[0])].built), q.id);
      } else if (q.id.startsWith('povezi-ktitor-')) {
        for (const s of q.slots) assert.deepEqual(M[monastery.get(s.label)].ktitor.map((id) => P[id].name), [s.answer], q.id);
        assert.ok(q.slots.every((s) => !M[monastery.get(s.label)].ktitor.includes(person.get(extra[0]))), q.id);
      } else if (q.id.startsWith('povezi-vlada-')) {
        for (const s of q.slots) assert.equal(s.answer, span(person.get(s.label)), q.id);
      } else if (q.id.startsWith('povezi-rod-')) {
        for (const s of q.slots) {
          const [, a, b] = s.label.match(/^(.+) је ___ (.+)\.$/);
          assert.equal(Quiz.relation(person.get(a), personGen.get(b)), s.answer, q.id);
        }
        if (q.slots.some((s) => s.answer === 'полубрат')) assert.ok(!extra.includes('брат'), q.id);
      } else if (q.id.startsWith('karta-zad-')) {
        assert.equal(q.map.id, 'raska', q.id);
        q.slots.forEach((s, i) => assert.equal(q.map.marks[i].coords, M[monastery.get(s.answer)].coords, q.id));
        assert.ok(monastery.get(extra[0]) && monastery.get(extra[0]) !== 'hilandar', q.id);
      } else if (!q.id.startsWith('lenta-dog-')) {
        assert.fail(`${q.id}: unchecked task`);
      }
    }
  }
});

test('every table row can be filled in only one way with the offered items', (t) => {
  useSeededRandom(t, 1321);
  // Да ли је ред табеле тачан: [задужбина, ктитор, година] или [владар, отац, владавина].
  const rowIsTrue = (q, [a, b, c]) => {
    if (q.id.startsWith('tabela-zad-')) {
      const m = M[monastery.get(a)];
      return Boolean(m) && m.ktitor.includes(person.get(b)) && m.built === c;
    }
    const id = person.get(a);
    return Boolean(id) && P[id].father === person.get(b) && P[id].titles.length > 0 && span(id) === c;
  };
  // Све попуне празних поља реда различитим понуђеним појмовима после којих је ред тачан.
  const fillings = (q, row) => {
    const blanks = row.map((cell, col) => (cell === null ? col : -1)).filter((col) => col >= 0);
    const out = [];
    const fill = (k, cells, used) => {
      if (k === blanks.length) {
        if (rowIsTrue(q, cells)) out.push(used);
        return;
      }
      for (const item of q.bank) {
        if (used.includes(item)) continue;
        const next = cells.slice();
        next[blanks[k]] = item;
        fill(k + 1, next, used.concat([item]));
      }
    };
    fill(0, row, []);
    return out;
  };
  // Појам вишка који би одговарао неком реду ретко се појави, па се пробају многе табеле.
  const layouts = new Set();
  for (let round = 0; round < 300; round++) {
    for (const q of Quiz.allQuestions().filter((x) => x.category === 'tabela')) {
      let slot = 0;
      q.cells.forEach((row, r) => {
        const blanks = row.filter((cell) => cell === null).length;
        const expected = q.slots.slice(slot, slot + blanks).map((s) => s.answer);
        slot += blanks;
        assert.deepEqual(fillings(q, row), [expected], `${q.id}: ред ${r + 1}`);
      });
      assert.equal(slot, q.slots.length, q.id);
      layouts.add(q.cells.map((row) => row.findIndex((cell) => cell !== null)).join(''));
    }
  }
  assert.equal(layouts.size, 36, 'every column must sometimes be the one shown in two rows');
});

test('every endowment can be found on a map by its letter', (t) => {
  useSeededRandom(t, 1198);
  for (let round = 0; round < 20; round++) {
    const questions = Quiz.allQuestions().filter((q) => q.category === 'mesto');
    assert.deepEqual(questions.map((q) => q.subject).sort(), Object.keys(M).sort());
    for (const q of questions) {
      assert.equal(q.map.id, q.subject === 'hilandar' ? 'balkan' : 'raska', q.id);
      assert.deepEqual(q.options, q.map.marks.map((m) => m.label), q.id);
      assert.equal(q.map.marks.find((m) => m.label === q.answer).coords, M[q.subject].coords, q.id);
      assert.ok(q.explanation.includes(`слово ${q.answer}.`), q.id);
    }
  }
});

test('tasks with several answers, true/false statements and sorting agree with the data', (t) => {
  useSeededRandom(t, 1371);
  const TITLE_OF = { 'великог жупана': 'велики жупан', 'краља': 'краљ', 'цара': 'цар', car: 'цар', zupan: 'велики жупан', kralj: 'краљ' };
  const multiTruth = {
    'vise-sinovi': (o, f) => P[person.get(o)].father === f,
    'vise-zad': (o, r) => P[r].zaduzbine.includes(monastery.get(o)),
    'vise-titula': (o, key) => held(person.get(o), TITLE_OF[key]),
    'vise-vekv': (o, c) => century(reignFrom(person.get(o))) === Number(c),
    'vise-vekm': (o, c) => century(M[monastery.get(o)].builtYear) === Number(c)
  };
  // Искази у задацима Т/Н; утврђени искази о појединим догађајима проверавају се у тексту задатка.
  const statements = [
    [/^(.+) је носио титулу (.+)\.$/, (a, b) => held(person.get(a), TITLE_OF[b])],
    [/^(.+) је подигао (.+)\.$/, (a, b) => M[monasteryAcc.get(b)].ktitor.includes(person.get(a))],
    [/^(.+) је отац (.+)\.$/, (a, b) => P[personGen.get(b)].father === person.get(a)],
    [/^(.+) је почео да влада (\d+)\. године\.$/, (a, y) => reignFrom(person.get(a)) === Number(y)]
  ];
  const gridTruth = {
    'razv-vekm': (label) => `${century(M[monastery.get(label)].builtYear)}. век`,
    'razv-titula': (label) => highestTitle(person.get(label)),
    'razv-loza': (label) => Quiz.relation(person.get(label), 'nemanja')
  };
  const checkedStatements = new Set();
  for (let round = 0; round < 20; round++) {
    for (const q of Quiz.allQuestions()) {
      const type = q.id.split('-').slice(0, 2).join('-');
      if (q.kind === 'multi') {
        const param = q.id.slice(type.length + 1);
        for (const o of q.options) assert.equal(multiTruth[type](o, param), q.answers.includes(o), `${q.id}: ${o}`);
      } else if (q.kind === 'grid' && q.category === 'tn') {
        for (const row of q.rows) {
          const match = statements.find(([re]) => re.test(row.label));
          if (!match) continue;
          const [, a, b] = row.label.match(match[0]);
          assert.equal(match[1](a, b) ? 'Т' : 'Н', row.answer, `${q.id}: ${row.label}`);
          checkedStatements.add(row.label);
        }
      } else if (q.kind === 'grid') {
        for (const row of q.rows) assert.equal(gridTruth[type](row.label), row.answer, `${q.id}: ${row.label}`);
      }
    }
  }
  assert.ok(checkedStatements.size > 100, 'true/false statements must be checked');
});

test('typed answers agree with the data and only ask about a single century', () => {
  const questions = Quiz.allQuestions().filter((q) => q.category === 'upisi');
  for (const q of questions) {
    const id = q.id.replace(/^upis-\w+-/, '');
    let expected;
    if (q.id.startsWith('upis-pocetak-')) expected = reignFrom(id);
    else if (q.id.startsWith('upis-vekm-')) expected = century(M[id].builtYear);
    else if (q.id.startsWith('upis-vekv-')) {
      expected = century(reignFrom(id));
      assert.equal(century(reignTo(id)), expected, q.id);
    } else if (q.id.startsWith('upis-vrem-')) {
      expected = Vremeplov.byId(id).y;
      assert.match(q.explanation, new RegExp(`${expected}\\.`), q.id);
    } else {
      assert.match(q.id, /^upis-fix-\d+$/);
      expected = Number(id);
      assert.match(q.explanation, new RegExp(`${id}\\.`), q.id);
    }
    assert.equal(q.accept[0], String(expected), q.id);
    assert.equal(Tasks.grade(q, q.answer).points, 1, q.id);
  }
  const fixed = (year) => questions.find((q) => q.id === 'upis-fix-' + year);
  assert.ok(P.stefan.titles.some((x) => x.title === 'краљ' && x.from === 1217) && fixed(1217));
  assert.ok(P.dusan.titles.some((x) => x.title === 'цар' && x.from === 1346) && fixed(1346));
  assert.ok(reignTo('uros5') === 1371 && fixed(1371));
  assert.deepEqual(questions.find((q) => q.id === 'upis-pocetak-decanski').accept, ['1322', '1321']);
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
      const m = M[q.subject];
      assert.equal(q.image, m.image, q.id);
      assert.equal(q.answer, q.id.startsWith('slika-ktitor-') ? P[m.ktitor[0]].name : m.name, q.id);
    } else if (Tasks.kindOf(q) !== 'choice') {
      assert.equal(q.image, null, q.id);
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
  const images = Object.entries(P).map(([id, p]) => [id, p.image]);
  t.after(() => {
    for (const [id, image] of images) {
      if (image === undefined) delete P[id].image;
      else P[id].image = image;
    }
  });
  for (const p of Object.values(P)) p.image = null;
  assert.throws(() => Quiz.generateGame(), /Препознај на фресци/);
});
