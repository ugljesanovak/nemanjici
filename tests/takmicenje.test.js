const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const T = require('../js/takmicenje.js');
const ZADACI = require('../js/takmicenje-zadaci.js');
const { IMAGE_CREDITS } = require('../js/data.js');
const { checkMarks } = require('./check.js');

const bank = T.load(ZADACI);
const byId = new Map(bank.map((t) => [t.id, t]));
const years = Object.keys(T.YEARS).map(Number);

// Задатак за проверу оцењивања, независан од садржаја збирке.
const task = (raw) => T.instance(Object.assign({ id: '2010-01', topics: ['proba'], text: 'Задатак за проверу.' }, raw));

test('every task is valid and unique, and its pictures and map letters can be shown', () => {
  assert.equal(byId.size, ZADACI.length, 'ids must be unique');
  for (const raw of ZADACI) {
    assert.deepEqual(T.validate(raw), [], raw.id);
    const t = byId.get(raw.id);
    for (const key of t.images) {
      const file = readFileSync(path.join(__dirname, '..', 'images', ...key.split('/')) + '.jpg');
      assert.equal(file.subarray(0, 3).toString('hex'), 'ffd8ff', `${t.id}: ${key}`);
      const credit = IMAGE_CREDITS[key];
      assert.ok(credit && credit.author && credit.license, `${t.id}: ${key}`);
      assert.match(credit.page, /^https:\/\/(commons\.wikimedia\.org|sr\.wikipedia\.org)\//, key);
      if (credit.license.startsWith('CC ')) assert.match(credit.licenseUrl, /^https:\/\/creativecommons\.org\//, key);
    }
    if (t.map) checkMarks(t.id, t.map.id, t.map.marks);
    if (t.kind === 'map') assert.deepEqual(t.fields.map((f) => f.label), t.map.marks.map((m) => m.label), t.id);
  }
});

test('a task looks the same every time it is opened with the same seed', () => {
  for (const raw of ZADACI.filter((z) => ['order', 'match', 'map', 'choice', 'multi'].includes(z.kind))) {
    const t = T.instance(raw, 7);
    assert.deepEqual(T.instance(raw, 7), t, raw.id);
    assert.equal(T.grade(t, T.perfectAnswers(t)).points, t.points, raw.id);
  }
  const raw = ZADACI.find((z) => z.kind === 'order');
  assert.deepEqual(T.instance(raw).fields.map((f) => f.label), raw.events);
  const orders = new Set(Array.from({ length: 40 }, (_, seed) => T.instance(raw, seed).fields.map((f) => f.label).join('|')));
  assert.ok(orders.size > 10, raw.id);
});

test('offered terms are shuffled, but numbered offers keep their order because the answer is their number', () => {
  const shown = (offer) => new Set(Array.from({ length: 20 }, (_, seed) => {
    const raw = { id: '2010-01', topics: ['proba'], text: 'Задатак за проверу.', kind: 'write', scoring: '1', offer, fields: [['Одговор', offer[0]]] };
    return T.instance(raw, seed).offer.join('|');
  }));
  const numbered = ['1. Настала је у 7. веку.', '2. Примила је хришћанство.', '3. Постала је царство.'];
  assert.deepEqual([...shown(numbered)], [numbered.join('|')]);
  assert.ok(shown(['Бугарска', 'Угарска', 'Србија']).size > 1);
});

test('a timeline match keeps its centuries in order and shuffles only the numbered terms', () => {
  const raw = { id: '2010-01', topics: ['proba'], text: 'Задатак за проверу.', kind: 'match', scoring: '1+1+1',
    pairs: [['Хиџра', 'VII век'], ['Мисија Ћирила и Методија', 'IX век'], ['Битка код Велбужда', 'XIV век']] };
  const opened = (timeline) => Array.from({ length: 20 }, (_, seed) => T.instance(Object.assign({}, raw, { timeline }), seed));
  const slots = (list) => new Set(list.map((t) => t.fields.map((f) => f.label).join('|')));
  assert.deepEqual([...slots(opened(true))], ['VII век|IX век|XIV век']);
  assert.ok(new Set(opened(true).map((t) => t.legend.join('|'))).size > 1);
  assert.ok(slots(opened(undefined)).size > 1);
  assert.deepEqual(T.validate(Object.assign({}, raw, { timeline: true })), []);
  assert.equal(T.validate(Object.assign({}, raw, { timeline: 'да' })).length, 1);
});

test('tasks from a year with a key carry the points and places from that key', () => {
  for (const year of years) {
    const { points, places } = T.YEARS[year];
    assert.equal(points.length, T.COUNT, year);
    assert.ok(places[0] > places[1] && places[1] > places[2] && places[0] <= T.maxPoints(year), year);
    bank.filter((t) => t.year === year).forEach((t) => assert.equal(t.points, points[t.no - 1], t.id));
  }
});

test('a test for any year with a key has its points, different tasks and topics, and at most two maps', () => {
  const random = T.seeded(20260315);
  const used = new Set();
  let mixed = 0;
  let total = 0;
  for (const year of years) {
    for (let i = 0; i < 40; i++) {
      const plan = T.compose(bank, { year, random });
      const tasks = plan.tasks.map((x) => byId.get(x.id));
      const where = `${year}: ${plan.tasks.map((x) => x.id).join(', ')}`;
      assert.equal(plan.year, year);
      assert.deepEqual(tasks.map((t) => t.points), T.YEARS[year].points, where);
      assert.equal(new Set(tasks.map((t) => t.id)).size, T.COUNT, where);
      const topics = tasks.flatMap((t) => t.topics);
      assert.equal(new Set(topics).size, topics.length, where);
      assert.ok(tasks.filter((t) => t.map).length <= T.MAX_MAPS, where);
      assert.ok(plan.tasks.every((x) => Number.isInteger(x.seed) && x.seed >= 0 && x.seed < 2 ** 32), where);
      tasks.forEach((t) => used.add(t.id));
      if (new Set(tasks.map((t) => t.year)).size > 1) mixed++;
      total++;
    }
  }
  assert.ok(mixed > total * 0.9, `only ${mixed} of ${total} tests mix tasks from different years`);
  assert.deepEqual(bank.filter((t) => !used.has(t.id)).map((t) => t.id), [], 'tasks that never appear in a test');
});

test('without a chosen year, a test uses the layout of a year the tasks can fill', () => {
  const random = T.seeded(5);
  const only2026 = bank.filter((t) => t.year === 2026);
  for (let i = 0; i < 20; i++) assert.equal(T.compose(only2026, { random }).year, 2026);
  assert.throws(() => T.compose(only2026, { year: 2024, random }), /2024/);
  const fours = only2026.filter((t) => t.points === 4);
  assert.throws(() => T.compose(only2026.filter((t) => t !== fours[0]), { random }), /ниједне године/);
  const chosen = new Set(Array.from({ length: 200 }, () => T.compose(bank, { random }).year));
  assert.deepEqual([...chosen].sort(), years.slice().sort());
});

test('typed answers may use Cyrillic or Latin, Roman numerals and one wrong letter in a longer word', () => {
  assert.equal(T.normalize('Стефан Урош II'), 'stefan uros 2');
  assert.equal(T.normalize('Stefan Uroš drugi'), 'stefan uros 2');
  assert.equal(T.normalize('Ђурађ Бранковић'), T.normalize('Đurađ Branković'));
  assert.equal(T.normalize('Сава и Немања'), 'sava i nemanja');

  const t = task({ kind: 'write', scoring: '1+1+1+1', fields: [['Манастир', 'Хиландар'], ['Краљ', 'Урош I|Стефан Урош I'], ['Поглавар', 'папа'], ['Век', 13]] });
  const [monastery, king, head, century] = t.fields;
  assert.deepEqual(T.checkField(monastery, ' hilandar '), { ok: true, typo: false, empty: false });
  assert.deepEqual(T.checkField(monastery, 'Хилендар'), { ok: true, typo: true, empty: false });
  assert.equal(T.checkField(monastery, 'Хилендр').ok, false);
  assert.equal(T.checkField(king, 'Uroš prvi').ok, true);
  assert.equal(T.checkField(king, 'Стефан Урош II').ok, false);
  assert.equal(T.checkField(head, 'Папа').ok, true);
  assert.equal(T.checkField(head, 'папе').ok, false);
  assert.deepEqual(T.checkField(head, '  '), { ok: false, typo: false, empty: true });
  for (const value of ['13', 'XIII', 'ХIII', '13. век', 'XIII век', '13-ти']) assert.equal(T.checkField(century, value).ok, true, value);
  assert.equal(T.checkField(century, '12').ok, false);

  // Уз понуђене појмове, одговор који личи и на неки други понуђени појам није тачан.
  const offered = task({ kind: 'write', scoring: '1', offer: ['Бугарска', 'Угарска', 'Србија'], fields: [['Држава', 'Бугарска']] });
  const country = offered.fields[0];
  assert.equal(T.checkField(country, 'Бугарка').typo, true);
  assert.equal(T.checkField(country, 'Угарска').ok, false);
  assert.equal(T.checkField(country, 'Вугарска').ok, false);
  assert.equal(T.checkField(task({ kind: 'write', scoring: '1', fields: [['Држава', 'Бугарска']] }).fields[0], 'Вугарска').ok, true);
});

test('a list answer needs every item and nothing else, in any order and with or without commas', () => {
  const t = task({ kind: 'write', scoring: '1+1', fields: [['Западни Словени', ['Пољаци', 'Словаци']], ['Векови', [10, 11]]] });
  const [peoples, centuries] = t.fields;
  for (const value of ['Пољаци, Словаци', 'Словаци и Пољаци', 'Poljaci; Slovaci', 'Пољаци Словаци', 'Пољаци\nСловаци']) {
    assert.equal(T.checkField(peoples, value).ok, true, value);
  }
  for (const value of ['Пољаци', 'Пољаци, Словаци, Руси', 'Руси']) assert.equal(T.checkField(peoples, value).ok, false, value);
  for (const value of ['10–11. век', 'X–XI', '10. и 11. век']) assert.equal(T.checkField(centuries, value).ok, true, value);
  assert.equal(T.checkField(centuries, '11. и 12. век').ok, false);
});

test('each part of a task gives its points only when all its fields are right', () => {
  const table = task({
    kind: 'table', scoring: '2+2', columns: ['Слика', 'Манастир', 'Ктитор'],
    rows: [['1.', '?Студеница', '?Стефан Немања|Немања'], ['2.', '?Жича', '?Стефан Првовенчани|Првовенчани']]
  });
  const answers = { f1: 'Студеница', f2: 'Немања', f3: 'Жича', f4: 'Милутин' };
  assert.deepEqual(T.grade(table, answers).parts.map((p) => p.points), [2, 0]);
  assert.equal(T.filled(table, {}), 'empty');
  assert.equal(T.filled(table, { f1: 'Студеница' }), 'partial');
  assert.equal(T.filled(table, answers), 'full');

  const order = task({ kind: 'order', scoring: '3/0', events: ['Пад Рима', 'Крунисање Карла Великог', 'Велики раскол'] });
  const right = T.perfectAnswers(order);
  assert.equal(T.grade(order, right).points, 3);
  assert.equal(T.grade(order, Object.assign({}, right, { f1: right.f2, f2: right.f1 })).points, 0);
  assert.match(order.rule, /^3 поена само ако је цео задатак тачан$/);

  const multi = task({ kind: 'multi', scoring: '2/0', answers: ['Повеље', 'Законици'], wrong: ['Путописи'] });
  assert.equal(T.grade(multi, { f1: ['Законици', 'Повеље'] }).points, 2);
  assert.equal(T.grade(multi, { f1: ['Законици', 'Повеље', 'Путописи'] }).points, 0);
  assert.equal(T.grade(multi, { f1: ['Законици'] }).points, 0);

  // Као „4/0 + 1“ у кључу: прва два поља носе своја 4 поена само заједно.
  const grouped = task({
    kind: 'write', scoring: '4+1', groups: [2, 1],
    fields: [['А', 'Франци'], ['Б', 'Визиготи'], ['Којој групи народа припадају?', 'Германи']]
  });
  assert.equal(grouped.rule, '4 поена ако су тачни сви одговори А, Б, а по 1 поен за сваки од осталих одговора');
  assert.equal(T.grade(grouped, { f1: 'Франци', f2: 'Визиготи', f3: 'Германи' }).points, 5);
  assert.equal(T.grade(grouped, { f1: 'Франци', f2: 'Вандали', f3: 'Германи' }).points, 1);
  assert.equal(T.grade(grouped, { f1: 'Франци', f2: 'Визиготи' }).points, 4);
  assert.throws(() => task({ kind: 'write', scoring: '4+1', groups: [1, 1], fields: grouped.fields.map((f) => [f.label, f.answers[0]]) }), /групе/);
  assert.throws(() => task({ kind: 'tf', scoring: '2', groups: [2], rows: [['Тврдња', 'Т'], ['Друга тврдња', 'Н']] }), /групе/);
});

test('the place follows the key of the year whose layout the test uses', () => {
  assert.deepEqual([45, 43, 42, 40, 39, 36, 35, 0].map((p) => T.place(p, 2026)), [1, 1, 2, 2, 3, 3, 0, 0]);
  assert.deepEqual([38, 35, 34, 32, 31].map((p) => T.place(p, 2016)), [1, 2, 3, 3, 0]);
  assert.deepEqual([33, 30, 27, 26].map((p) => T.place(p, 2018)), [1, 2, 3, 0]);
});

test('a started test is restored only from a valid record, without foreign answers', () => {
  const ids = new Set(bank.map((t) => t.id));
  const plan = T.compose(bank, { year: 2026, random: T.seeded(1) });
  const saved = {
    year: 2026, tasks: plan.tasks, index: 14, ms: 61000, started: 5,
    answers: [{ f1: 'Хиландар', f2: ['Законици'], f3: 5, x: 'стара ставка', f4: [1] }],
    unknown: [false, true], seen: [true, 'да']
  };
  const restored = T.parseSaved(JSON.stringify(saved), ids);
  assert.equal(restored.answers.length, T.COUNT);
  assert.deepEqual(restored.answers[0], { f1: 'Хиландар', f2: ['Законици'] });
  assert.deepEqual(restored.answers[1], {});
  assert.deepEqual(restored.unknown.slice(0, 3), [false, true, false]);
  assert.deepEqual(restored.seen.slice(0, 3), [true, false, false]);
  assert.deepEqual([restored.index, restored.ms, restored.year], [14, 61000, 2026]);
  assert.deepEqual(restored.tasks, plan.tasks);

  const damaged = T.parseSaved(JSON.stringify(Object.assign({}, saved, { index: 15, ms: -1 })), ids);
  assert.deepEqual([damaged.index, damaged.ms], [0, 0]);

  const swap = (i, x) => plan.tasks.map((y, j) => (j === i ? x : y));
  for (const bad of [
    { year: 2025 },
    { tasks: plan.tasks.slice(1) },
    { tasks: swap(3, { id: '2026-99', seed: 1 }) },
    { tasks: swap(3, { id: plan.tasks[3].id, seed: -1 }) },
    { tasks: swap(3, { id: plan.tasks[3].id, seed: 1.5 }) }
  ]) {
    assert.equal(T.parseSaved(JSON.stringify(Object.assign({}, saved, bad)), ids), null, JSON.stringify(bad).slice(0, 40));
  }
  assert.equal(T.parseSaved('није JSON', ids), null);
  assert.equal(T.parseSaved(null, ids), null);
});

test('the task check catches an answer that is visible, not offered or scored wrongly', () => {
  const raw = { id: '2010-01', kind: 'write', scoring: '1', topics: ['studenica'], text: 'Који манастир је подигао Немања?', fields: [['Манастир', 'Студеница']] };
  assert.deepEqual(T.validate(raw), []);
  assert.match(T.validate(Object.assign({}, raw, { text: 'Студеница: ко ју је подигао?' })).join(), /се види у задатку/);
  assert.match(T.validate(Object.assign({}, raw, { offer: ['Жича', 'Пећ'] })).join(), /није међу понуђеним/);
  assert.match(T.validate(Object.assign({}, raw, { scoring: '1+1' })).join(), /бодовање/);
  assert.match(T.validate(Object.assign({}, raw, { id: '2026-16' })).join(), /ГГГГ-ББ/);
  assert.match(T.validate(Object.assign({}, raw, { topics: ['Студеница'] })).join(), /теме/);
});
