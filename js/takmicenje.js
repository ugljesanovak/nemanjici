// Такмичење: тест као на општинском такмичењу из историје за 6. разред основне школе.
// Задаци (js/takmicenje-zadaci.js) су задаци са такмичења 2010–2026 испричани нашим речима,
// са истим садржајем, поенима и правилима бодовања као у кључу.
//
// Тест има 15 задатака: узме се распоред поена неке године за коју постоји кључ, а на свако место
// дође задатак са истим бројем поена из било које године. Збир је исти као те године, па важи и
// њен кључ за I, II и III место.
//
// Задатак: { id: 'ГГГГ-ББ' (година и број задатка на том такмичењу), scoring, topics, text, kind, … }
//   write  – fields: [[питање, одговор], …]; offer: [понуђени појмови] по жељи
//   table  – columns: [наслови], rows: [[ћелија, …]]; ћелија '?одговор' или [листа] је поље за упис,
//            остале су дате; by: 'row' (подразумевано), 'column' или 'field' – шта носи поене
//   tf     – rows: [[тврдња, 'Т' или 'Н'], …]; options: [...] ако се не бира између Т и Н,
//            а трећи члан реда су изборе само за тај ред
//   choice – answer: 'тачан одговор', wrong: [...]
//   multi  – answers: [...], wrong: [...]
//   order  – events: [...] поређани по времену, од најстаријег; поред сваког се упише 1, 2, 3…
//   match  – pairs: [[појам, опис], …], extra: [сувишни појмови]; поред описа се упише број појма;
//            timeline: true – описи (векови на ленти времена) остају редом како су записани
//   map    – map: кључ у MAPS, places: [[појам, [ширина, дужина], 'area'?], …], extra: [...];
//            поред слова на карти се упише број појма
// Задатак може да има и images: ['кључ слике', …], а сви осим `map` и карту са словима
// (map + places: [[назив, [ширина, дужина], 'area'?], …]; слова иду редом А, Б, В…).
// Одговор у пољу: број (година, век, број испред појма), текст са варијантама одвојеним цртом
// ('Душан|Стефан Душан'), листа ['Пољаци', 'Словаци'] (треба навести све, без сувишних) или
// избор { options: ['краљ', 'цар'], answer: 'цар' }, кад се у делу задатка заокружује.
// Бодовање `scoring`: '1+1+1' – сваки део носи наведене поене (део је поље, ред табеле, тврдња,
// пар или место на карти); '3/0' – 3 поена само ако је цео задатак тачан. У задатку `write`,
// groups: [4, 1, 1] спаја узастопна поља у један део (прва четири поља носе поене само заједно,
// као „4/0 + 1 + 1“ у кључу).
// `topics` су кратке ознаке тема: у једном тесту нема два задатка са истом темом, да један не
// би одао одговор другом. `note` је кратко објашњење које се види у прегледу после теста.
(function (root) {
  'use strict';

  const Tasks = typeof module !== 'undefined' ? require('./tasks.js') : root.Tasks;

  const COUNT = 15;
  const MAX_MAPS = 2;
  const KINDS = ['write', 'table', 'tf', 'choice', 'multi', 'order', 'match', 'map'];

  // Поени задатака 1–15 по кључу те године и најмање поена за I, II и III место.
  const YEARS = {
    2026: { points: [4, 3, 3, 5, 2, 1, 3, 4, 2, 2, 4, 4, 2, 4, 2], places: [43, 40, 36] },
    2024: { points: [3, 3, 5, 2, 1, 3, 2, 4, 2, 4, 2, 3, 4, 4, 3], places: [43, 40, 36] },
    2022: { points: [4, 3, 4, 1, 1, 3, 3, 2, 2, 3, 1, 3, 4, 3, 3], places: [38, 35, 32] },
    2020: { points: [3, 3, 4, 1, 1, 3, 1, 4, 1, 3, 1, 3, 4, 5, 3], places: [38, 35, 32] },
    2019: { points: [4, 3, 4, 1, 1, 3, 2, 4, 1, 3, 2, 3, 4, 2, 3], places: [38, 35, 32] },
    2018: { points: [3, 3, 4, 1, 3, 3, 2, 3, 2, 2, 2, 1, 3, 1, 1], places: [33, 30, 27] },
    2017: { points: [2, 4, 3, 4, 1, 1, 3, 2, 1, 1, 2, 2, 3, 3, 2], places: [33, 30, 27] },
    2016: { points: [5, 4, 3, 4, 1, 1, 3, 2, 4, 1, 1, 2, 3, 4, 2], places: [38, 35, 32] },
    2015: { points: [3, 6, 3, 1, 4, 1, 3, 5, 3, 1, 3, 2, 3, 1, 4], places: [41, 38, 34] },
    2014: { points: [3, 5, 4, 3, 4, 1, 3, 5, 3, 4, 3, 2, 3, 2, 3], places: [46, 43, 38] },
    2013: { points: [5, 7, 3, 4, 4, 8, 4, 4, 2, 5, 2, 3, 4, 4, 1], places: [57, 53, 48] },
    2012: { points: [5, 4, 4, 4, 5, 9, 4, 4, 3, 4, 4, 3, 3, 6, 1], places: [60, 55, 50] }
  };

  const sum = (list) => list.reduce((s, x) => s + x, 0);
  const maxPoints = (year) => sum(YEARS[year].points);

  // 1, 2 или 3 за место по кључу те године, 0 ако нема пласмана.
  function place(points, year) {
    return YEARS[year].places.findIndex((min) => points >= min) + 1;
  }

  // ---------- Мешање ----------

  // Исто семе увек даје исти распоред, па започет тест после паузе изгледа исто.
  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(list, random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const newSeed = (random) => Math.floor((random || Math.random)() * 4294967296);

  // ---------- Провера уписаних одговора ----------

  const LATIN = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'dj', е: 'e', ж: 'z', з: 'z', и: 'i', ј: 'j', к: 'k', л: 'l',
    љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'c', у: 'u', ф: 'f', х: 'h',
    ц: 'c', ч: 'c', џ: 'dz', ш: 's'
  };
  const ORDINALS = { prvi: '1', drugi: '2', treci: '3', cetvrti: '4', peti: '5', sesti: '6' };
  const ROMAN = { I: 1, V: 5, X: 10 };

  function romanToNumber(s) {
    let total = 0;
    for (let i = 0; i < s.length; i++) {
      const v = ROMAN[s[i]];
      total += v < (ROMAN[s[i + 1]] || 0) ? -v : v;
    }
    return total;
  }

  // Своди текст на исти облик: латиница без квачица, мала слова, без интерпункције, а римски
  // и редни бројеви постају цифре („Урош II“, „Uroš drugi“ → „uros 2“). Римски бројеви се
  // препознају само као велика латинична слова, да везник „и“ не постане број.
  function normalize(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/(^|[^A-Za-z])([IVX]+)(?![A-Za-z])/g, (m, before, r) => before + romanToNumber(r))
      .toLowerCase()
      .replace(/[\u0400-\u04ff]/g, (c) => LATIN[c] || c)
      .replace(/đ/g, 'dj')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .split(' ')
      .map((w) => ORDINALS[w] || w)
      .join(' ');
  }

  // Најмањи број измена (слово више, мање, друго или два суседна замењена) од `a` до `b`.
  function distance(a, b) {
    const d = [];
    for (let i = 0; i <= a.length; i++) {
      d[i] = [i];
      for (let j = 1; j <= b.length; j++) {
        if (i === 0) {
          d[i][j] = j;
          continue;
        }
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
      }
    }
    return d[a.length][b.length];
  }

  const numbersIn = (s) => (s.match(/\d+/g) || []).join(' ');

  // Блага провера правописа: у дужем одговору прихвата се једно погрешно, сувишно или
  // изостављено слово (или два замењена), али бројеви морају да буду исти („Урош 1“ није „Урош 2“).
  const nearly = (v, a) => a.replace(/[^a-z]/g, '').length >= 5 && numbersIn(v) === numbersIn(a) && distance(v, a) <= 1;

  // Да ли текст одговара некој варијанти одговора: { typo } или null. Ако је уписан неки други
  // понуђени појам (`offer`) или нешто што личи на њега, одговор није тачан.
  function matchText(value, answers, offer) {
    const v = normalize(value);
    if (!v) return null;
    const alts = answers.map(normalize);
    if (alts.includes(v)) return { typo: false };
    const others = (offer || []).map(normalize).filter((o) => !alts.includes(o));
    if (others.some((o) => o === v || nearly(v, o))) return null;
    return alts.some((a) => nearly(v, a)) ? { typo: true } : null;
  }

  // Набрајање: појмови одвојени зарезом, тачком и зарезом, новим редом, цртом са размацима или
  // речју „и“; распон бројева („10–11. век“, „X–XI век“) се рачуна као два броја.
  function splitList(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/([\dIVXХ])\.?\s*[-–—]\s*(?=[\dIVXХ])/g, '$1,')
      .split(/[,;\n]+|\s+[-–—]+\s+|\s+(?:и|i)\s+/)
      .map((s) => s.trim())
      .filter((s) => normalize(s));
  }

  // Листа је тачна ако су наведени сви тражени појмови и ниједан други. Број у листи може да
  // буде уписан и као „11. век“ или „XI“.
  function matchList(field, value) {
    const which = (item) => {
      const v = normalize(item);
      const n = Tasks.normalizeAnswer(item);
      const exact = field.items.findIndex((it) => it.answers.some((a) => normalize(a) === v || (/^\d+$/.test(a) && String(Number(a)) === n)));
      if (exact >= 0) return { i: exact, typo: false };
      const near = field.items.map((it, i) => (matchText(item, it.answers, field.offer) ? i : -1)).filter((i) => i >= 0);
      return near.length === 1 ? { i: near[0], typo: true } : null;
    };
    // Речи уписане без зареза („Стефан Немања Свети Сава“) деле се на узастопне делове од
    // којих је сваки неки од појмова.
    const segments = (words) => {
      const memo = new Map();
      const from = (i) => {
        if (i === words.length) return [];
        if (memo.has(i)) return memo.get(i);
        let out = null;
        for (let j = words.length; j > i && !out; j--) {
          const hit = which(words.slice(i, j).join(' '));
          const rest = hit && from(j);
          if (rest) out = [hit].concat(rest);
        }
        memo.set(i, out);
        return out;
      };
      return from(0);
    };
    const found = new Set();
    let wrong = 0;
    let typo = false;
    splitList(value).forEach((item) => {
      let hits = [which(item)];
      const words = normalize(item).split(' ');
      if (!hits[0] && words.length > 1) hits = segments(words) || hits;
      hits.forEach((h) => {
        if (!h) {
          wrong++;
          return;
        }
        found.add(h.i);
        typo = typo || h.typo;
      });
    });
    return { ok: wrong === 0 && found.size === field.items.length, typo };
  }

  const isEmpty = (v) => v === undefined || v === null || (Array.isArray(v) ? v.length === 0 : String(v).trim() === '');

  // Провера једног поља: { ok, typo (тачно, али са грешком у слову), empty }.
  function checkField(field, value) {
    if (isEmpty(value)) return { ok: false, typo: false, empty: true };
    let ok = false;
    let typo = false;
    if (field.type === 'num') {
      ok = field.answers.includes(Tasks.normalizeAnswer(value));
    } else if (field.type === 'text') {
      const m = matchText(value, field.answers, field.offer);
      ok = !!m;
      typo = !!m && m.typo;
    } else if (field.type === 'list') {
      ({ ok, typo } = matchList(field, value));
    } else if (field.type === 'one') {
      ok = value === field.answers[0];
    } else if (field.type === 'many') {
      const picked = new Set(Array.isArray(value) ? value : [value]);
      ok = picked.size === field.answers.length && field.answers.every((a) => picked.has(a));
    }
    return { ok, typo: ok && typo, empty: false };
  }

  // ---------- Задатак ----------

  const variants = (spec) => String(spec).split('|').map((s) => s.trim()).filter(Boolean);
  const isChoiceSpec = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

  // Поље из записа одговора: број, текст са варијантама, листа или избор { options, answer }
  // (кад се на такмичењу у делу задатка заокружује).
  function inputField(spec, label, offer) {
    if (isChoiceSpec(spec)) {
      return { type: 'one', label, options: spec.options.slice(), answers: [spec.answer], show: spec.answer };
    }
    if (Array.isArray(spec)) {
      const items = spec.map((s) => ({ answers: variants(s) }));
      return { type: 'list', label, items, offer, show: items.map((it) => it.answers[0]).join(', ') };
    }
    const answers = variants(spec);
    if (answers.length && answers.every((a) => /^\d+$/.test(a))) {
      return { type: 'num', label, answers: answers.map((a) => String(Number(a))), show: answers[0] };
    }
    return { type: 'text', label, answers, offer, show: answers[0] };
  }

  const cellSpec = (cell) => {
    if (Array.isArray(cell) || isChoiceSpec(cell)) return cell;
    return typeof cell === 'string' && cell.startsWith('?') ? cell.slice(1) : null;
  };

  const marksFor = (places) =>
    places.map(([, coords, area], i) => ({ label: Tasks.MARK_LETTERS[i], coords, area: area === 'area' }));

  const pts = (n) => `${n} ${Tasks.pointsWord(n)}`;
  const UNIT = {
    write: 'сваки тачан одговор', tf: 'сваку тачну тврдњу', order: 'сваки тачан број', match: 'сваки тачан пар',
    map: 'свако тачно место', choice: 'тачан одговор', multi: 'тачан одговор'
  };
  const TABLE_UNIT = { row: 'сваки тачно попуњен ред', column: 'сваку тачно попуњену колону', field: 'свако тачно поље' };

  // Правило бодовања речима, као у кључу.
  function rule(t, by) {
    if (/\/0$/.test(t.scoring)) {
      const p = pts(t.points);
      if (t.kind === 'multi') return `${p} само ако су означени сви тачни одговори и ниједан нетачан`;
      if (t.fields.length === 1 && t.fields[0].type === 'list') return `${p} само ако су наведени сви тачни појмови и ниједан погрешан`;
      if (t.fields.length === 1) return `${p} за тачан одговор`;
      return `${p} само ако је цео задатак тачан`;
    }
    const statements = t.kind === 'tf' && t.fields.every((f) => f.options.join() === 'Т,Н');
    const unit = t.kind === 'table' ? TABLE_UNIT[by || 'row'] : t.kind === 'tf' && !statements ? UNIT.write : UNIT[t.kind];
    const first = t.parts[0].points;
    const groups = t.kind === 'write' ? t.parts.filter((p) => p.fields.length > 1) : [];
    const singles = t.parts.filter((p) => p.fields.length === 1);
    if (groups.length && singles.every((p) => p.points === singles[0].points)) {
      const label = (key) => t.fields.find((f) => f.key === key).label;
      const words = groups.map((p) => `${pts(p.points)} ако су тачни сви одговори ${p.fields.map(label).join(', ')}`);
      if (singles.length) words.push(`по ${pts(singles[0].points)} за сваки од осталих одговора`);
      return words.join(', а ');
    }
    if (t.parts.length === 1) return `${pts(first)} за ${unit}`;
    if (t.parts.every((p) => p.points === first)) return `по ${pts(first)} за ${unit}`;
    return `${t.parts.map((p) => p.points).join(' + ')} поена`;
  }

  // Задатак спреман за приказ и оцењивање. Са семеном се мешају понуђени одговори, догађаји,
  // парови (на ленти времена само појмови) и места на карти, увек исто за исто семе; без семена све остаје како је записано.
  function instance(raw, seed) {
    const random = Number.isInteger(seed) ? seeded(seed) : null;
    const mix = (list) => (random ? shuffle(list, random) : list.slice());
    const t = {
      id: raw.id,
      year: Number(String(raw.id).slice(0, 4)),
      no: Number(String(raw.id).slice(5)),
      seed: random ? seed : null,
      kind: raw.kind,
      scoring: String(raw.scoring),
      text: raw.text,
      note: raw.note || null,
      topics: raw.topics || [],
      images: raw.images || [],
      map: null,
      legend: null,
      offer: null,
      columns: null,
      rows: null,
      fields: [],
      parts: [],
      points: 0,
      rule: ''
    };
    const add = (field) => {
      field.key = `f${t.fields.length + 1}`;
      t.fields.push(field);
      return field.key;
    };
    const legendNumber = (term) => t.legend.indexOf(term) + 1;
    // Numbered offers ("1. …") are answered by their numbers, so they keep their order.
    const offerOf = (list) => (list.every((item) => /^\d+\.\s/.test(item)) ? list.slice() : mix(list));
    let parts;
    switch (raw.kind) {
      case 'write':
        if (raw.offer) t.offer = offerOf(raw.offer);
        parts = raw.fields.map(([label, spec]) => [add(inputField(spec, label, raw.offer))]);
        break;
      case 'table': {
        if (raw.offer) t.offer = offerOf(raw.offer);
        t.columns = raw.columns.slice();
        const rows = [];
        const columns = raw.columns.map(() => []);
        t.rows = raw.rows.map((row, r) => {
          const given = row.find((cell) => cellSpec(cell) === null && String(cell).trim());
          const name = given === undefined ? `${r + 1}. ред` : String(given);
          const keys = [];
          const cells = row.map((cell, c) => {
            const spec = cellSpec(cell);
            if (spec === null) return { text: String(cell) };
            const key = add(inputField(spec, [name, raw.columns[c]].filter(Boolean).join(' – '), raw.offer));
            keys.push(key);
            columns[c].push(key);
            return { field: key };
          });
          rows.push(keys);
          return cells;
        });
        const by = raw.by || 'row';
        parts = (by === 'column' ? columns : by === 'field' ? t.fields.map((f) => [f.key]) : rows).filter((k) => k.length);
        break;
      }
      case 'tf':
        parts = raw.rows.map(([statement, answer, options]) => [add({
          type: 'one', label: statement, options: (options || raw.options || ['Т', 'Н']).slice(), answers: [answer], show: answer
        })]);
        break;
      case 'choice':
        parts = [[add({ type: 'one', label: '', options: mix([raw.answer].concat(raw.wrong)), answers: [raw.answer], show: raw.answer })]];
        break;
      case 'multi':
        parts = [[add({
          type: 'many', label: '', options: mix(raw.answers.concat(raw.wrong)), answers: raw.answers.slice(), show: raw.answers.join('; ')
        })]];
        break;
      case 'order':
        parts = mix(raw.events.map((e, i) => i)).map((i) => [add({
          type: 'num', label: raw.events[i], answers: [String(i + 1)], show: String(i + 1)
        })]);
        break;
      case 'match':
        t.legend = mix(raw.pairs.map((p) => p[0]).concat(raw.extra || []));
        parts = (raw.timeline ? raw.pairs.slice() : mix(raw.pairs)).map(([term, description]) => {
          const n = legendNumber(term);
          return [add({ type: 'num', label: description, answers: [String(n)], show: `${n} (${term})` })];
        });
        break;
      case 'map': {
        const places = mix(raw.places);
        t.legend = mix(raw.places.map((p) => p[0]).concat(raw.extra || []));
        t.map = { id: raw.map, marks: marksFor(places) };
        parts = places.map((p, i) => {
          const n = legendNumber(p[0]);
          return [add({ type: 'num', label: Tasks.MARK_LETTERS[i], answers: [String(n)], show: `${n} (${p[0]})` })];
        });
        break;
      }
      default:
        throw new Error(`${raw.id}: непозната врста задатка „${raw.kind}“`);
    }
    if (raw.groups !== undefined) {
      const ok = raw.kind === 'write' && Array.isArray(raw.groups)
        && raw.groups.every((n) => Number.isInteger(n) && n >= 1) && sum(raw.groups) === parts.length;
      if (!ok) throw new Error(`${raw.id}: групе „${raw.groups}“ не одговарају задатку (само write, збир ${parts.length})`);
      let next = 0;
      parts = raw.groups.map((n) => [].concat(...parts.slice(next, (next += n))));
    }
    if (raw.kind !== 'map' && raw.map) t.map = { id: raw.map, marks: marksFor(raw.places || []) };
    if (!t.fields.length) throw new Error(`${raw.id}: задатак нема ниједно поље за одговор`);

    const all = /^(\d+)\/0$/.exec(t.scoring);
    if (all) {
      t.parts = [{ fields: t.fields.map((f) => f.key), points: Number(all[1]) }];
    } else {
      const terms = t.scoring.split('+').map(Number);
      if (terms.length !== parts.length || terms.some((x) => !Number.isInteger(x) || x < 1)) {
        throw new Error(`${raw.id}: бодовање „${t.scoring}“ не одговара задатку са ${parts.length} делова`);
      }
      t.parts = parts.map((fields, i) => ({ fields, points: terms[i] }));
    }
    t.points = sum(t.parts.map((p) => p.points));
    if (t.points < 1) throw new Error(`${raw.id}: задатак мора да носи бар један поен`);
    t.rule = rule(t, raw.by);
    return t;
  }

  // Део задатка доноси своје поене само ако су сва његова поља тачна.
  function grade(t, answers) {
    const fields = {};
    t.fields.forEach((f) => {
      fields[f.key] = checkField(f, answers ? answers[f.key] : undefined);
    });
    const parts = t.parts.map((p) => {
      const ok = p.fields.every((k) => fields[k].ok);
      return { ok, points: ok ? p.points : 0, max: p.points };
    });
    return { points: sum(parts.map((p) => p.points)), max: t.points, fields, parts };
  }

  // Одговори који доносе све поене.
  function perfectAnswers(t) {
    const answers = {};
    t.fields.forEach((f) => {
      answers[f.key] = f.type === 'many' ? f.answers.slice()
        : f.type === 'list' ? f.items.map((it) => it.answers[0]).join(', ') : f.answers[0];
    });
    return answers;
  }

  // Колико је поља попуњено: 'empty', 'partial' или 'full'.
  function filled(t, answers) {
    const n = t.fields.filter((f) => !isEmpty(answers && answers[f.key])).length;
    return n === 0 ? 'empty' : n < t.fields.length ? 'partial' : 'full';
  }

  // ---------- Тест ----------

  // Сви задаци, без мешања: за састављање теста и проверу. `raw` је запис задатка.
  function load(list) {
    return list.map((raw) => Object.assign(instance(raw), { raw }));
  }

  function tryCompose(layout, byPoints, random) {
    const slots = layout.map((p, i) => ({ i, pool: shuffle(byPoints.get(p) || [], random) }));
    if (slots.some((s) => !s.pool.length)) return null;
    const used = new Set();
    const topics = new Set();
    const list = [];
    let maps = 0;
    let cost = 0;
    const costOf = (t) => t.topics.filter((x) => topics.has(x)).length + (t.map && maps >= MAX_MAPS ? 1 : 0);
    const open = slots.slice();
    while (open.length) {
      // Прво место чији број поена има најмање задатака који се још уклапају по слободном месту,
      // да задаци са тим бројем поена не остану без места.
      const fits = new Map();
      const left = new Map();
      open.forEach((s) => {
        const p = layout[s.i];
        left.set(p, (left.get(p) || 0) + 1);
        if (!fits.has(p)) fits.set(p, s.pool.filter((t) => !used.has(t.id) && !costOf(t)).length);
      });
      let at = 0;
      open.forEach((s, k) => {
        const p = layout[s.i];
        const q = layout[open[at].i];
        if (fits.get(p) / left.get(p) < fits.get(q) / left.get(q)) at = k;
      });
      const slot = open.splice(at, 1)[0];
      let pick = null;
      let pickCost = Infinity;
      for (const t of slot.pool) {
        if (used.has(t.id)) continue;
        const c = costOf(t);
        if (c < pickCost) {
          pick = t;
          pickCost = c;
          if (c === 0) break;
        }
      }
      if (!pick) return null;
      used.add(pick.id);
      pick.topics.forEach((x) => topics.add(x));
      if (pick.map) maps++;
      cost += pickCost;
      list[slot.i] = pick;
    }
    return { list, cost };
  }

  // Нови тест: распоред поена једне године, а на сваком месту задатак са истим бројем поена из
  // било које године. Задаци у тесту немају заједничких тема и највише две имају карту; ако то
  // не може, узима се распоред са најмање поклапања. Година се бира насумично, а ако за њен
  // распоред нема довољно задатака, узима се друга. Резултат: { year, tasks: [{ id, seed }] }.
  function compose(bank, options) {
    const o = options || {};
    const random = o.random || Math.random;
    const years = o.year ? [o.year] : shuffle(Object.keys(YEARS).map(Number), random);
    const byPoints = new Map();
    bank.forEach((t) => {
      if (!byPoints.has(t.points)) byPoints.set(t.points, []);
      byPoints.get(t.points).push(t);
    });
    for (const year of years) {
      let best = null;
      for (let attempt = 0; attempt < 40 && !(best && best.cost === 0); attempt++) {
        const tried = tryCompose(YEARS[year].points, byPoints, random);
        if (tried && (!best || tried.cost < best.cost)) best = tried;
      }
      if (best) return { year, tasks: best.list.map((t) => ({ id: t.id, seed: newSeed(random) })) };
    }
    throw new Error(`Нема довољно задатака за распоред поена из ${years.length === 1 ? `${years[0]}. године` : 'ниједне године'}`);
  }

  // Започет тест сачуван у прегледачу, или null ако није исправан или неки задатак више не постоји.
  function parseSaved(json, ids) {
    let s;
    try {
      s = JSON.parse(json);
    } catch (e) {
      return null;
    }
    if (!s || typeof s !== 'object' || !YEARS[s.year] || !Array.isArray(s.tasks) || s.tasks.length !== COUNT) return null;
    if (!s.tasks.every((x) => x && ids.has(x.id) && Number.isInteger(x.seed) && x.seed >= 0)) return null;
    const value = (v) => typeof v === 'string' || (Array.isArray(v) && v.every((x) => typeof x === 'string'));
    const answers = Array.from({ length: COUNT }, (_, i) => {
      const a = Array.isArray(s.answers) ? s.answers[i] : null;
      const out = {};
      if (a && typeof a === 'object') {
        Object.keys(a).filter((k) => /^f\d+$/.test(k) && value(a[k])).forEach((k) => { out[k] = a[k]; });
      }
      return out;
    });
    const flags = (list) => Array.from({ length: COUNT }, (_, i) => Array.isArray(list) && list[i] === true);
    return {
      year: Number(s.year),
      tasks: s.tasks.map((x) => ({ id: x.id, seed: x.seed })),
      answers,
      unknown: flags(s.unknown),
      seen: flags(s.seen),
      index: Number.isInteger(s.index) && s.index >= 0 && s.index < COUNT ? s.index : 0,
      ms: Number.isFinite(s.ms) && s.ms >= 0 ? s.ms : 0,
      started: Number.isFinite(s.started) ? s.started : 0
    };
  }

  // ---------- Провера записа задатака ----------

  const ID = /^20(1\d|2[0-6])-(0[1-9]|1[0-5])$/;
  const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  const isText = (x) => typeof x === 'string' && x.trim() !== '';
  const isTexts = (x, min) => Array.isArray(x) && x.length >= min && x.every(isText);
  const distinct = (list) => new Set(list.map(normalize)).size === list.length;
  const isSpec = (x) => (typeof x === 'number' && Number.isInteger(x) && x >= 0) || isText(x)
    || (Array.isArray(x) && x.length > 0 && x.every((y) => isText(y) || (Number.isInteger(y) && y >= 0)))
    || (isChoiceSpec(x) && isTexts(x.options, 2) && distinct(x.options) && x.options.includes(x.answer));
  const isPlace = (p) => Array.isArray(p) && isText(p[0]) && Array.isArray(p[1]) && p[1].length === 2
    && p[1].every(Number.isFinite) && (p[2] === undefined || p[2] === 'area');

  const SHAPES = {
    write: (z) => Array.isArray(z.fields) && z.fields.length > 0
      && z.fields.every((f) => Array.isArray(f) && f.length === 2 && typeof f[0] === 'string' && isSpec(f[1]))
      && (z.offer === undefined || (isTexts(z.offer, 2) && distinct(z.offer))),
    // Ред без поља би у бодовању по редовима увек био „тачан“, па га тада не сме бити.
    table: (z) => Array.isArray(z.columns) && z.columns.length >= 2 && z.columns.every((c) => typeof c === 'string')
      && Array.isArray(z.rows) && z.rows.length > 0
      && z.rows.every((row) => Array.isArray(row) && row.length === z.columns.length
        && row.every((c) => typeof c === 'string' || isSpec(c))
        && (z.by === 'column' || z.by === 'field' || row.some((c) => cellSpec(c) !== null)))
      && [undefined, 'row', 'column', 'field'].includes(z.by)
      && (z.offer === undefined || (isTexts(z.offer, 2) && distinct(z.offer))),
    tf: (z) => Array.isArray(z.rows) && z.rows.length > 0 && (z.options === undefined || isTexts(z.options, 2))
      && z.rows.every((r) => Array.isArray(r) && isText(r[0]) && isText(r[1])
        && (r[2] === undefined || isTexts(r[2], 2)) && (r[2] || z.options || ['Т', 'Н']).includes(r[1])),
    choice: (z) => isText(z.answer) && isTexts(z.wrong, 1) && distinct([z.answer].concat(z.wrong)),
    multi: (z) => isTexts(z.answers, 1) && isTexts(z.wrong, 1) && distinct(z.answers.concat(z.wrong)),
    order: (z) => isTexts(z.events, 2) && distinct(z.events),
    match: (z) => Array.isArray(z.pairs) && z.pairs.length >= 2 && z.pairs.every((p) => Array.isArray(p) && p.length === 2 && p.every(isText))
      && (z.extra === undefined || isTexts(z.extra, 1)) && (z.timeline === undefined || z.timeline === true)
      && distinct(z.pairs.map((p) => p[0]).concat(z.extra || [])) && distinct(z.pairs.map((p) => p[1])),
    map: (z) => isText(z.map) && Array.isArray(z.places) && z.places.length >= 1 && z.places.every(isPlace)
      && (z.extra === undefined || isTexts(z.extra, 1)) && distinct(z.places.map((p) => p[0]).concat(z.extra || []))
  };

  // Текст који се види уз поље, сведен на исти облик (за проверу да одговор не пише у задатку).
  // У табели се гледа само ред тог поља: у родословним табелама син из једног реда је отац у
  // другом, као и у задацима са такмичења.
  function visibleText(t, field) {
    const parts = [t.text].concat(t.columns || [], t.legend || []);
    if (t.rows) {
      const row = t.rows.find((r) => r.some((cell) => cell.field === field.key)) || [];
      row.forEach((cell) => {
        if (cell.text) parts.push(cell.text);
      });
    } else {
      t.fields.forEach((f) => parts.push(f.label || '', ...(f.options || [])));
    }
    return ` ${parts.map(normalize).join(' | ')} `;
  }

  // Грешке у запису задатка (празан низ ако је све у реду).
  function validate(raw) {
    if (!raw || typeof raw !== 'object') return ['задатак није објекат'];
    const errors = [];
    const fail = (msg) => errors.push(`${raw.id}: ${msg}`);
    if (!ID.test(String(raw.id))) fail('id мора да буде облика ГГГГ-ББ (2010–2026, задатак 01–15)');
    if (!/^(\d+\/0|\d+(\+\d+)*)$/.test(String(raw.scoring))) fail(`бодовање „${raw.scoring}“ није облика 1+1+1 или 3/0`);
    if (!isText(raw.text)) fail('нема текста задатка');
    if (!Array.isArray(raw.topics) || !raw.topics.length || !raw.topics.every((x) => typeof x === 'string' && SLUG.test(x))) {
      fail('теме морају да буду кратке ознаке малим латиничним словима, нпр. kosovska-bitka');
    }
    if (raw.images !== undefined && !(Array.isArray(raw.images) && raw.images.length > 0
      && raw.images.every((x) => typeof x === 'string' && /^[a-z0-9-]+\/[a-z0-9-]+$/.test(x)))) fail('слике');
    if (raw.note !== undefined && !isText(raw.note)) fail('објашњење');
    if (raw.kind !== 'map' && raw.map !== undefined
      && !(isText(raw.map) && Array.isArray(raw.places) && raw.places.length >= 1 && raw.places.every(isPlace))) {
      fail('карта уз задатак мора да има места');
    }
    if (!KINDS.includes(raw.kind)) {
      fail(`непозната врста задатка „${raw.kind}“`);
      return errors;
    }
    if (!SHAPES[raw.kind](raw)) {
      fail(`запис задатка врсте „${raw.kind}“ није исправан`);
      return errors;
    }
    let t;
    try {
      t = instance(raw, 12345);
      instance(raw);
    } catch (e) {
      fail(e.message);
      return errors;
    }
    if (grade(t, perfectAnswers(t)).points !== t.points) fail('тачни одговори не доносе све поене');
    if (grade(t, {}).points !== 0) fail('празан задатак доноси поене');
    t.fields.forEach((f) => {
      if (f.offer) {
        const offered = new Set(f.offer.map(normalize));
        const items = f.type === 'list' ? f.items.map((it) => it.answers) : f.type === 'text' ? [f.answers] : [];
        items.forEach((alts) => {
          if (!alts.some((a) => offered.has(normalize(a)))) fail(`одговор „${alts[0]}“ није међу понуђеним појмовима`);
        });
        return;
      }
      const seen = visibleText(t, f);
      const alts = f.type === 'text' ? f.answers : f.type === 'list' ? [].concat(...f.items.map((it) => it.answers)) : [];
      alts.map(normalize).filter((a) => a.replace(/[^a-z]/g, '').length >= 4).forEach((a) => {
        if (seen.includes(` ${a} `)) fail(`одговор „${a}“ се види у задатку`);
      });
    });
    return errors;
  }

  const api = {
    COUNT, MAX_MAPS, KINDS, YEARS, maxPoints, place, seeded, newSeed, normalize, distance, splitList,
    isEmpty, checkField, instance, grade, perfectAnswers, filled, load, compose, parseSaved, validate
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Takmicenje = api;
})(typeof window !== 'undefined' ? window : globalThis);
