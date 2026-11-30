// Заједнички део за све врсте задатака: прављење задатака, оцењивање одговора
// и слагање рунде од 10 питања. Користе га квиз о Немањићима и бонус питања.
//
// Врсте задатака (поље `kind`; ако га нема, задатак је `choice`):
//   choice – бира се један од 4 понуђена одговора: { answer, options }
//   multi  – више тачних одговора: { options, answers }
//   grid   – за сваки ред бира се једна колона (Т/Н, разврставање): { columns, rows: [{ label, answer }] }
//   slots  – празна поља се попуњавају понуђеним појмовима: { layout, slots: [{ label, answer }], bank }
//            layout: pairs (повежи), timeline (лента времена), order (поређај), table (табела: headers, cells)
//   input  – уписује се кратак бројчани одговор (година, век, број): { answer, accept, unit }
(function (root) {
  'use strict';

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const kindOf = (q) => q.kind || 'choice';

  // Називи нових врста задатака, заједнички за квиз о Немањићима и бонус рунду.
  const TASK_LABELS = {
    tn: { icon: '⚖️', label: 'Означи Т или Н' },
    vise: { icon: '☑️', label: 'Више тачних одговора' },
    povezi: { icon: '🔗', label: 'Повежи' },
    tabela: { icon: '📋', label: 'Попуни табелу' },
    razvrstaj: { icon: '🗂️', label: 'Разврстај' },
    lenta: { icon: '📅', label: 'Лента времена' },
    redosled: { icon: '🔢', label: 'Поређај по реду' },
    upisi: { icon: '✏️', label: 'Упиши одговор' }
  };

  // ---------- Прављење задатака ----------

  function makeMulti(base, answers, wrong) {
    return Object.assign({}, base, { kind: 'multi', options: shuffle(answers.concat(wrong)), answers: answers.slice() });
  }

  // rows: [[ознака реда, тачна колона], ...]
  function makeGrid(base, columns, rows) {
    return Object.assign({}, base, {
      kind: 'grid',
      columns: columns.slice(),
      rows: rows.map(([label, answer]) => ({ label, answer }))
    });
  }

  // pairs: [[ознака поља, тачан појам], ...]; extra: понуђени појмови који не припадају ниједном пољу.
  function makeSlots(base, layout, pairs, extra) {
    return Object.assign({}, base, {
      kind: 'slots',
      layout,
      slots: pairs.map(([label, answer]) => ({ label, answer })),
      bank: shuffle(pairs.map((p) => p[1]).concat(extra || []))
    });
  }

  // Празно поље у табели је низ са тачним одговором: ['Јустинијан', ['Византија'], '6. век'].
  // Ознака празног поља наводи видљива поља реда са називом колоне: „Држава (Владар: Јустинијан)“.
  function makeTable(base, headers, rows, extra) {
    const pairs = [];
    const cells = rows.map((row) => row.map((cell, col) => {
      if (!Array.isArray(cell)) return cell;
      const known = row.map((c, j) => (Array.isArray(c) ? null : `${headers[j]}: ${c}`)).filter(Boolean);
      pairs.push([`${headers[col]} (${known.join(', ')})`, cell[0]]);
      return null;
    }));
    return Object.assign(makeSlots(base, 'table', pairs, extra), { headers: headers.slice(), cells });
  }

  // У сваком реду остаје видљиво једно поље, а остала постају празна. Видљива поља су у
  // различитим колонама, па кад има бар онолико редова колико колона, свака колона се и попуњава.
  function showOnePerRow(rows) {
    const columns = shuffle(rows[0].map((_, j) => j));
    const shown = shuffle(rows.map((_, i) => columns[i % columns.length]));
    return rows.map((row, i) => row.map((cell, j) => (j === shown[i] ? cell : [cell])));
  }

  // unit: 'година' (1217.), 'век' (13. век) или 'број' (162); also: други прихватљиви одговори.
  function makeInput(base, answer, unit, also) {
    const n = String(Number(answer));
    const shown = unit === 'година' ? `${n}.` : unit === 'век' ? `${n}. век` : n;
    return Object.assign({}, base, {
      kind: 'input',
      answer: shown,
      accept: [n].concat((also || []).map((a) => String(Number(a)))),
      unit
    });
  }

  // ---------- Оцењивање ----------

  const ROMAN = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

  function romanToNumber(s) {
    let total = 0;
    for (let i = 0; i < s.length; i++) {
      const v = ROMAN[s[i]];
      total += v < (ROMAN[s[i + 1]] || 0) ? -v : v;
    }
    return total;
  }

  // Своди уписани одговор на исти облик: „1217. године“ → „1217“, „XIII век“ → „13“, „13-ти“ → „13“.
  function normalizeAnswer(value) {
    let s = String(value === null || value === undefined ? '' : value)
      .trim()
      .toUpperCase()
      .replace(/Х/g, 'X') // ћирилично Х уместо латиничног X
      .replace(/\s+/g, ' ');
    s = s.replace(/[\s.,]*(ГОДИНЕ|ГОДИНА|ГОДИНУ|ГОД|ВЕКА|ВЕКУ|ВЕК|GODINE|GODINA|GODINU|GOD|VEKA|VEKU|VEK)\.?$/, '');
    // Скраћеница од једног слова скида се иза арапског броја, а иза римског само ако је одвојена
    // размаком или тачком, да „XV“ не би постало „X“.
    s = s.replace(/(\d)[\s.,]*(Г|В|G|V)\.?$/, '$1').replace(/([IVXLCDM])[\s.,]+(Г|В|G|V)\.?$/, '$1');
    // Наставци редних бројева: „13-ти“, „13-ог“, „1217-те“.
    s = s.replace(/^(\d+)\s*-?\s*(ВИ|ГИ|ЋИ|ТИ|МИ|ТЕ|ГЕ|ЋЕ|МЕ|ОГ|ОМ|И|Е|VI|GI|ĆI|TI|MI|TE|GE|ĆE|ME|OG|OM)$/, '$1');
    s = s.replace(/(\d)[\s.](?=\d)/g, '$1').replace(/[.,]+$/, '').trim();
    if (/^\d+$/.test(s)) return String(Number(s));
    if (/^[IVXLCDM]+$/.test(s)) return String(romanToNumber(s));
    return s;
  }

  function partsResult(items) {
    const correct = items.filter((x) => x.ok).length;
    return { score: correct / items.length, correct, total: items.length, wrongPicks: 0, items };
  }

  // Оцењује одговор. Резултат: { score (0–1), correct, total, wrongPicks, items: [{ label, yours, right, ok }] }.
  // response: choice – изабрани одговор; input – уписани текст; multi – низ означених одговора;
  // grid и slots – низ одговора по редовима, односно пољима (null за празно).
  function grade(q, response) {
    const kind = kindOf(q);
    if (kind === 'choice' || kind === 'input') {
      const yours = response === null || response === undefined ? '' : String(response).trim();
      const ok = kind === 'choice' ? yours === q.answer : q.accept.includes(normalizeAnswer(yours));
      return partsResult([{ label: q.text, yours, right: q.answer, ok }]);
    }
    if (kind === 'multi') {
      const chosen = new Set(response || []);
      const hits = q.answers.filter((a) => chosen.has(a)).length;
      const wrongPicks = q.options.filter((o) => chosen.has(o) && !q.answers.includes(o)).length;
      return {
        // Погрешно означен одговор поништава један тачан, да не би исплатило означити све.
        score: Math.max(0, hits - wrongPicks) / q.answers.length,
        correct: hits,
        total: q.answers.length,
        wrongPicks,
        items: q.options.map((o) => ({
          label: o, yours: chosen.has(o), right: q.answers.includes(o), ok: chosen.has(o) === q.answers.includes(o)
        }))
      };
    }
    const parts = kind === 'grid' ? q.rows : q.slots;
    const given = response || [];
    return partsResult(parts.map((p, i) => ({
      label: p.label,
      yours: given[i] === null || given[i] === undefined ? '' : given[i],
      right: p.answer,
      ok: given[i] === p.answer
    })));
  }

  // 7.5 → „7,5“; 6.3333 → „6,33“; 8 → „8“.
  function formatScore(x) {
    return String(Math.round(x * 100) / 100).replace('.', ',');
  }

  // ---------- Да ли једно питање одаје одговор другог ----------

  const visibleCache = new WeakMap();

  // Текст који се види док се на питање одговара (без објашњења).
  function visibleText(q) {
    if (visibleCache.has(q)) return visibleCache.get(q);
    const parts = [q.text].concat(q.options || [], q.bank || [], q.columns || [], q.headers || []);
    (q.rows || []).forEach((r) => parts.push(r.label));
    (q.cells || []).forEach((row) => row.forEach((c) => parts.push(c)));
    // Ознаке у табели су састављене од ћелија, а у редоследу су то само редни бројеви.
    if (q.layout !== 'table' && q.layout !== 'order') (q.slots || []).forEach((s) => parts.push(s.label));
    const texts = parts.filter((p) => typeof p === 'string' && p);
    visibleCache.set(q, texts);
    return texts;
  }

  // Бројчани одговор (година, век, број) или null.
  function numericAnswer(q) {
    if (kindOf(q) === 'input') return q.accept[0];
    if (kindOf(q) === 'choice' && /^\d+\.?$/.test(q.answer)) return q.answer.replace('.', '');
    return null;
  }

  const numberPatterns = new Map();

  function mentionsNumber(texts, n) {
    if (!numberPatterns.has(n)) numberPatterns.set(n, new RegExp(`(^|[^\\d])${n}(?!\\d)`));
    const re = numberPatterns.get(n);
    return texts.some((t) => re.test(t));
  }

  // Да ли питање `a` (његов текст, а са `withExplanation` и објашњење) открива бројчани одговор питања `b`.
  function reveals(a, b, withExplanation) {
    const n = numericAnswer(b);
    if (n === null || a === b) return false;
    const texts = withExplanation ? visibleText(a).concat(a.explanation || '') : visibleText(a);
    return mentionsNumber(texts, n);
  }

  // ---------- Слагање рунде ----------

  // План је низ ставки; ставка је категорија или низ категорија од којих се бира једна.
  // Питања са уписивањем бирају се последња и никад тако да им друго питање из рунде
  // открива одговор. Питање има тему `subject` или, ако говори о више ствари, низ `subjects`.
  // Питање може да наведе и чињенице (нпр. 'ktitor:studenica'): `asks` – шта се њиме проверава,
  // `shows` – шта се види у његовом тексту. Рунда избегава питање чији одговор види у другом.
  // options: { uniqueSubjects, typeOf, label }
  //   uniqueSubjects – свако питање мора бити о другој теми (иначе се то само претпоставља);
  //   typeOf – по чему се препознају исте врсте питања, да се не понављају;
  //   label – назив категорије за поруку о грешци.
  function pickRound(plan, questions, options) {
    const opts = options || {};
    const byCat = {};
    questions.forEach((q) => (byCat[q.category] = byCat[q.category] || []).push(q));
    const slots = plan.map((s) => [].concat(s));
    slots.forEach((s) => {
      if (!s.some((cat) => (byCat[cat] || []).length)) {
        throw new Error(`Нема довољно питања за категорију „${opts.label ? opts.label(s[0]) : s[0]}“.`);
      }
    });
    const typed = (s) => s.every((cat) => (byCat[cat] || []).every((q) => kindOf(q) === 'input'));
    // Задаци о више тема бирају се први, да би остала питања лакше заобишла њихове теме.
    const broad = (s) => !typed(s) && s.some((cat) => (byCat[cat] || []).some((q) => subjectsOf(q).length > 1));
    const groups = [slots.filter(broad), slots.filter((s) => !broad(s) && !typed(s)), slots.filter(typed)];
    const ordered = [].concat(...groups);
    // Ако рунда мора да споји питања која одају једно другом одговор, слаже се поново,
    // а ако ниједан покушај не успе без тога, узима се најбољи.
    let best = null;
    for (let attempt = 0; attempt < 50; attempt++) {
      const result = tryRound(ordered, byCat, opts);
      if (result && (!best || result.cost < best.cost)) best = result;
      if (best && !best.strong) break;
    }
    if (!best) throw new Error('Није успело слагање рунде без понављања тема.');
    return shuffle(best.round);
  }

  const subjectsOf = (q) => q.subjects || [q.subject];
  const asksOf = (q) => q.asks || [];
  const showsOf = (q) => q.shows || [];

  function tryRound(slots, byCat, opts) {
    const round = [];
    const ids = new Set();
    const subjects = new Set();
    const asked = new Set();
    const shown = new Set();
    const types = new Set();
    let total = 0;
    let strong = 0;
    const cost = (q) => {
      const repeated = subjectsOf(q).filter((s) => subjects.has(s)).length;
      if (ids.has(q.id) || (opts.uniqueSubjects && repeated)) return Infinity;
      const typed = kindOf(q) === 'input';
      const numberShown = round.some((c) => reveals(c, q) || reveals(q, c));
      if (numberShown && typed) return Infinity;
      let total = numberShown ? 1000 : 0;
      total += 1000 * (asksOf(q).filter((f) => shown.has(f)).length + showsOf(q).filter((f) => asked.has(f)).length);
      // Објашњење (и слика уз њега) види се тек после одговора, па је то мањи проблем,
      // као и кад се иста чињеница проверава два пута: само се избегава кад може.
      if (typed && round.some((c) => reveals(c, q, true) || reveals(q, c, true))) total += 100;
      if (round.some((c) => (q.image && c.explainImage === q.image) || (c.image && c.image === q.explainImage))) total += 100;
      total += 100 * asksOf(q).filter((f) => asked.has(f)).length;
      total += 10 * repeated;
      if (opts.typeOf && types.has(opts.typeOf(q))) total += 1;
      return total;
    };
    for (const slot of slots) {
      // Категорија се бира насумично; друга се проба само ако у изабраној свако питање
      // проверава исто што и неко из рунде или му одаје одговор, и тада се узима најбоље.
      let best = null;
      let bestCost = Infinity;
      for (const cat of shuffle(slot)) {
        for (const q of shuffle(byCat[cat] || [])) {
          const c = cost(q);
          if (c < bestCost) {
            best = q;
            bestCost = c;
            if (c === 0) break;
          }
        }
        if (bestCost < 100) break;
      }
      if (!best) return null;
      total += bestCost;
      if (bestCost >= 1000) strong++;
      round.push(best);
      ids.add(best.id);
      subjectsOf(best).forEach((s) => subjects.add(s));
      asksOf(best).forEach((f) => asked.add(f));
      showsOf(best).forEach((f) => shown.add(f));
      if (opts.typeOf) types.add(opts.typeOf(best));
    }
    return { round, cost: total, strong };
  }

  const api = {
    shuffle, kindOf, TASK_LABELS, makeMulti, makeGrid, makeSlots, makeTable, showOnePerRow, makeInput,
    normalizeAnswer, grade, formatScore, visibleText, numericAnswer, reveals, pickRound
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Tasks = api;
})(typeof window !== 'undefined' ? window : globalThis);
