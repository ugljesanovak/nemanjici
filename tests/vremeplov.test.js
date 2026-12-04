const assert = require('node:assert/strict');
const test = require('node:test');
const V = require('../js/vremeplov.js');
const Bonus = require('../js/bonus.js');
const Quiz = require('../js/quiz.js');
const { PERSONS: P, RULER_ORDER } = require('../js/data.js');
const { useSeededRandom } = require('./check.js');

const QUIZ = V.EVENTS.filter((e) => e.quiz !== false);
const phrase = (e) => V.capitalize(V.shortText(e));
const byPhrase = new Map(QUIZ.map((e) => [phrase(e), e]));
const byWho = new Map(QUIZ.filter((e) => e.who).map((e) => [e.who, e]));
const span = (e) => `${e.y}–${e.to}.`;
const year = (s) => Number(s.match(/^\d+/)[0]);
const ruling = (y) => RULER_ORDER.filter((id) => P[id].titles.some((t) => t.from <= y && y <= t.to));
const rulerByName = new Map(RULER_ORDER.map((id) => [P[id].name, id]));
// Годинe које важе за догађај: тачна, спорне и крај периода.
const allYears = (e) => V.accepted(e).concat(V.isRange(e) ? [e.to] : []);

test('the timeline lists every event once, by century, without years inside the descriptions', () => {
  assert.ok(V.EVENTS.length > 150);
  assert.equal(new Set(V.EVENTS.map((e) => e.id)).size, V.EVENTS.length, 'ids must be unique');
  assert.equal(byPhrase.size, QUIZ.length, 'task texts must be unique');
  assert.equal(new Set(QUIZ.filter((e) => e.who).map((e) => e.who)).size, byWho.size, 'rulers must be unique');
  const centuries = V.sections().map((s) => s.c);
  assert.deepEqual(centuries, Array.from({ length: 13 }, (_, i) => i + 4), 'sections go from the 4th to the 16th century');
  for (const e of V.EVENTS) {
    for (const text of [e.text, e.short].filter(Boolean)) assert.doesNotMatch(text, /\d{3,4}/, e.id);
    assert.ok(e.topic, e.id);
    if (!V.dated(e)) {
      assert.ok(e.c && e.when, e.id);
      continue;
    }
    if (V.isRange(e)) assert.ok(e.y < e.to, e.id);
    assert.ok(!(e.also || []).includes(e.y), e.id);
    assert.ok(V.describe(e).startsWith(V.capitalize(V.label(e))), e.id);
    const c = V.centuryOf(e);
    if (c) for (const y of allYears(e)) assert.equal(V.century(y), c, e.id);
  }
  for (const e of QUIZ) {
    assert.ok(V.dated(e) ? e.exact !== false || V.centuryOf(e) : V.centuryOf(e), `${e.id} must be usable in some question`);
  }
});

test('bonus timeline questions agree with the list and together ask about every event', (t) => {
  useSeededRandom(t, 1371);
  const asked = new Set();
  const types = new Set();
  for (let round = 0; round < 40; round++) {
    for (const q of Bonus.allBonusQuestions().filter((x) => x.id.startsWith('vr-'))) {
      const type = q.id.split('-')[1];
      const e = V.byId(q.id.slice(type.length + 4));
      types.add(type);
      (q.asks || []).forEach((f) => asked.add(f));
      const others = (q.options || []).filter((o) => o !== q.answer);
      switch (type) {
        case 'god':
          assert.ok(V.sure(e) && !V.isRange(e), q.id);
          assert.equal(q.answer, `${e.y}.`, q.id);
          for (const o of others) assert.ok(!V.accepted(e).includes(year(o)), q.id);
          break;
        case 'sta':
          assert.equal(q.answer, phrase(e), q.id);
          assert.ok(q.text.includes(`${e.y}.`), q.id);
          for (const o of others) assert.ok(!V.accepted(byPhrase.get(o)).includes(e.y), `${q.id}: ${o}`);
          break;
        case 'raspon':
          assert.equal(q.answer, span(e), q.id);
          break;
        case 'ko':
          assert.equal(q.answer, e.who, q.id);
          assert.ok(q.text.includes(`${e.y}.`) && q.text.includes(`${e.to}.`), q.id);
          for (const o of others) assert.notEqual(span(byWho.get(o)), span(e), q.id);
          break;
        case 'vek':
          assert.equal(q.answer, `${V.centuryOf(e)}. век`, q.id);
          break;
        case 'upis':
          assert.deepEqual(q.accept, V.accepted(e).map(String), q.id);
          break;
        case 'upisvek':
          assert.ok(q.text.startsWith(`${e.y}. године`), q.id);
          assert.deepEqual(q.accept, [String(V.century(e.y))], q.id);
          break;
        case 'vekupis':
          assert.deepEqual(q.accept, [String(V.centuryOf(e))], q.id);
          break;
        case 'koliko': {
          const [a, b] = q.shows.map((f) => V.byId(f.slice(3)));
          assert.ok(b.y > a.y, q.id);
          assert.deepEqual(q.accept, [String(b.y - a.y)], q.id);
          q.shows.forEach((f) => asked.add(f));
          break;
        }
        case 'lenta': {
          const placed = q.slots.map((s) => byPhrase.get(s.answer));
          q.slots.forEach((s, i) => assert.equal(s.label, `${placed[i].y}.`, q.id));
          const extra = q.bank.filter((x) => !q.slots.some((s) => s.answer === x)).map((x) => byPhrase.get(x));
          assert.equal(extra.length, 1, q.id);
          for (const s of q.slots) assert.ok(!V.accepted(extra[0]).includes(year(s.label)), q.id);
          break;
        }
        case 'redosled': {
          const years = q.slots.map((s) => byPhrase.get(s.answer).y);
          assert.ok(years.every((y, i) => i === 0 || y > years[i - 1]), q.id);
          break;
        }
        case 'tn':
          for (const row of q.rows) {
            const cut = row.label.lastIndexOf(' – ');
            const event = byPhrase.get(row.label.slice(0, cut));
            const shown = year(row.label.slice(cut + 3));
            assert.equal(row.answer, V.accepted(event).includes(shown) ? 'Т' : 'Н', `${q.id}: ${row.label}`);
          }
          break;
        case 'vise': {
          const c = Number(q.text.match(/(\d+)\. веку/)[1]);
          for (const o of q.options) assert.equal(V.centuryOf(byPhrase.get(o)) === c, q.answers.includes(o), `${q.id}: ${o}`);
          break;
        }
        case 'razvrstaj':
          for (const row of q.rows) assert.equal(row.answer, `${V.centuryOf(byPhrase.get(row.label))}. век`, `${q.id}: ${row.label}`);
          break;
        case 'povezi': {
          for (const s of q.slots) assert.equal(s.answer, span(byWho.get(s.label)), q.id);
          const extra = q.bank.filter((x) => !q.slots.some((s) => s.answer === x));
          assert.equal(extra.length, 1, q.id);
          assert.ok([...byWho.values()].some((r) => span(r) === extra[0]), q.id);
          break;
        }
        default:
          assert.fail(`unknown timeline question ${q.id}`);
      }
    }
  }
  assert.deepEqual([...types].sort(), ['god', 'ko', 'koliko', 'lenta', 'povezi', 'raspon', 'razvrstaj', 'redosled', 'sta',
    'tn', 'upis', 'upisvek', 'vek', 'vekupis', 'vise']);
  const missing = QUIZ.filter((e) => !asked.has('vr:' + e.id)).map((e) => e.id);
  assert.deepEqual(missing, [], 'every event that may be asked about appears in some question');
});

test('main game timeline questions ask about Nemanjić years and who ruled Serbia at the time', () => {
  const questions = Quiz.allQuestions();
  const god = questions.filter((q) => q.id.startsWith('vrem-god-'));
  const ko = questions.filter((q) => q.id.startsWith('vrem-ko-'));
  assert.equal(god.length, 20);
  assert.ok(ko.length >= 10);
  for (const q of god) {
    const e = V.byId(q.id.slice('vrem-god-'.length));
    assert.ok(e.y >= 1166 && e.y <= 1371, q.id);
    assert.equal(q.answer, `${e.y}.`, q.id);
    for (const o of q.options) if (o !== q.answer) assert.ok(!V.accepted(e).includes(year(o)), q.id);
  }
  for (const q of ko) {
    const e = V.byId(q.id.slice('vrem-ko-'.length));
    const r = rulerByName.get(q.answer);
    for (const y of [e.y - 1, e.y, e.y + 1]) assert.deepEqual(ruling(y), [r], `${q.id}: ${y}`);
    for (const o of q.options) assert.ok(rulerByName.has(o), q.id);
    if (e.y >= 1282 && e.y <= 1316) assert.ok(!q.options.includes(P.dragutin.name), q.id);
  }
  const ids = new Set(questions.filter((q) => q.id.startsWith('vrem-ko-')).map((q) => q.id.slice('vrem-ko-'.length)));
  for (const id of ['decji', 'magna-carta', 'sveta-loza', 'tvrtko']) assert.ok(ids.has(id), id);
  for (const q of questions) {
    for (const f of [].concat(q.asks || [], q.shows || []).filter((x) => x.startsWith('dog:'))) {
      assert.ok(V.byId(f.slice(4)), `${q.id}: ${f}`);
    }
  }
});
