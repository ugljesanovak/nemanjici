// Заједничке провере питања свих врста за тестове квиза о Немањићима и бонус рунде.
const assert = require('node:assert/strict');
const Tasks = require('../js/tasks.js');

function useSeededRandom(t, seed) {
  const original = Math.random;
  t.after(() => { Math.random = original; });
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function checkText(id, text) {
  assert.equal(typeof text, 'string', id);
  assert.ok(text.trim(), id);
  assert.doesNotMatch(text, /\b(undefined|null|NaN)\b/, id);
}

const unique = (list) => new Set(list).size === list.length;

// Одговор који добија пун број поена.
function perfectResponse(q) {
  switch (Tasks.kindOf(q)) {
    case 'multi': return q.answers.slice();
    case 'grid': return q.rows.map((r) => r.answer);
    case 'slots': return q.slots.map((s) => s.answer);
    default: return q.answer;
  }
}

function checkQuestion(q, labels) {
  const id = q.id;
  assert.ok(labels[q.category], id);
  assert.ok(q.subject, id);
  checkText(id, q.text);
  checkText(id, q.explanation);
  const kind = Tasks.kindOf(q);
  const texts = [];

  if (kind === 'choice') {
    assert.equal(q.options.length, 4, id);
    assert.ok(unique(q.options), id);
    assert.equal(q.options.filter((o) => o === q.answer).length, 1, id);
    texts.push(...q.options);
  } else if (kind === 'multi') {
    assert.ok(q.options.length >= 4 && q.options.length <= 6, id);
    assert.ok(unique(q.options), id);
    assert.ok(q.answers.length >= 2 && q.answers.length < q.options.length, id);
    assert.ok(unique(q.answers), id);
    assert.ok(q.answers.every((a) => q.options.includes(a)), id);
    texts.push(...q.options);
  } else if (kind === 'grid') {
    assert.ok(q.columns.length >= 2 && unique(q.columns), id);
    assert.ok(q.rows.length >= 3 && q.rows.length <= 6, id);
    assert.ok(unique(q.rows.map((r) => r.label)), id);
    assert.ok(q.rows.every((r) => q.columns.includes(r.answer)), id);
    texts.push(...q.columns, ...q.rows.map((r) => r.label));
  } else if (kind === 'slots') {
    assert.ok(['pairs', 'timeline', 'order', 'table'].includes(q.layout), id);
    assert.ok(q.slots.length >= 3 && q.slots.length <= (q.layout === 'table' ? 8 : 5), id);
    assert.ok(unique(q.slots.map((s) => s.label)), id);
    // Сваки понуђени појам је другачији, а сваки тачан одговор је међу понуђенима.
    assert.ok(unique(q.bank), id);
    assert.ok(q.slots.every((s) => q.bank.includes(s.answer)), id);
    assert.ok(unique(q.slots.map((s) => s.answer)), id);
    const extra = q.bank.length - q.slots.length;
    assert.ok(extra >= 0 && extra <= 2, id);
    if (q.layout === 'order') {
      assert.equal(extra, 0, id);
      assert.deepEqual(q.slots.map((s) => s.label), q.slots.map((_, i) => `${i + 1}.`), id);
    }
    if (q.layout === 'timeline') {
      const years = q.slots.map((s) => Number(s.label.match(/\d+/)[0]));
      assert.deepEqual(years, years.slice().sort((a, b) => a - b), id);
    }
    if (q.layout === 'table') {
      assert.ok(q.headers.length >= 2, id);
      assert.ok(q.cells.every((row) => row.length === q.headers.length), id);
      assert.equal(q.cells.flat().filter((c) => c === null).length, q.slots.length, id);
      // У табели са три колоне у сваком реду види се једно поље, а свака колона се бар негде попуњава.
      if (q.headers.length >= 3) {
        assert.ok(q.cells.every((row) => row.filter((c) => c !== null).length === 1), id);
        q.headers.forEach((_, col) => assert.ok(q.cells.some((row) => row[col] === null), `${id}: колона ${col}`));
        q.headers.forEach((_, col) => assert.ok(q.cells.some((row) => row[col] !== null), `${id}: колона ${col}`));
      }
      texts.push(...q.headers, ...q.cells.flat().filter((c) => c !== null));
    }
    texts.push(...q.bank, ...q.slots.map((s) => s.label));
  } else if (kind === 'input') {
    assert.ok(['година', 'век', 'број'].includes(q.unit), id);
    assert.ok(q.accept.length >= 1 && q.accept.every((a) => /^\d+$/.test(a)), id);
    texts.push(q.answer);
  } else {
    assert.fail(`${id}: непозната врста задатка ${kind}`);
  }
  texts.forEach((x) => checkText(id, x));

  const perfect = Tasks.grade(q, perfectResponse(q));
  assert.equal(perfect.score, 1, id);
  assert.equal(Tasks.grade(q, kind === 'multi' || kind === 'grid' || kind === 'slots' ? [] : '').score, 0, id);
}

// Да ли рунда испуњава план: свака ставка плана добија по једно питање из своје категорије.
function matchesPlan(round, plan) {
  const items = plan.map((x) => [].concat(x));
  const used = new Array(round.length).fill(false);
  const assign = (i) => {
    if (i === items.length) return true;
    for (let j = 0; j < round.length; j++) {
      if (!used[j] && items[i].includes(round[j].category)) {
        used[j] = true;
        if (assign(i + 1)) return true;
        used[j] = false;
      }
    }
    return false;
  };
  return round.length === items.length && assign(0);
}

// Чињенице које једно питање проверава (asks), а друго их приказује (shows) или такође проверава.
function factConflicts(round) {
  const conflicts = [];
  round.forEach((a, i) => round.forEach((b, j) => {
    if (i === j) return;
    for (const f of a.asks || []) {
      if ((b.shows || []).includes(f)) conflicts.push(`${a.id} пита „${f}“, а ${b.id} то приказује`);
    }
  }));
  return conflicts;
}

module.exports = { useSeededRandom, checkQuestion, perfectResponse, matchesPlan, factConflicts };
