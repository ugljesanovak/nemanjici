// Кориснички интерфејс квиза о Немањићима.
(function () {
  'use strict';

  const P = window.PERSONS;
  const M = window.MONASTERIES;
  const CREDITS = window.IMAGE_CREDITS;
  const RULERS = window.RULER_ORDER;
  const MAPS = window.MAPS;
  const Quiz = window.Quiz;
  const Bonus = window.Bonus;
  const Tasks = window.Tasks;
  const Scores = window.Scores;
  const Dvoboj = window.Dvoboj;
  const Takmicenje = window.Takmicenje;
  const pts = (n) => `${n} ${Tasks.pointsWord(n)}`;
  const SCORE_KEYS = {
    main: 'nemanjici-scores', bonus: 'nemanjici-bonus-scores', duel: 'nemanjici-duel-scores', takmicenje: 'nemanjici-takmicenje-scores'
  };
  const PLAYER_KEY = 'nemanjici-player';
  const DUELS_KEY = 'nemanjici-duels';
  const DUEL_API = 'api/dvoboj';
  // Игра „Средњи век“ је некада била бонус рунда, па у коду, сачуваним табелама и двобојима на серверу има назив 'bonus'.
  const MODE_LABELS = { main: '👑 Немањићи', bonus: '⭐ Средњи век' };
  // Ранији рекорди нису бележили време, па не могу да уђу у табелу и бришу се.
  const OLD_BEST_KEYS = ['nemanjici-best', 'nemanjici-bonus-best', 'nemanjici-best-points', 'nemanjici-bonus-best-points'];

  const $ = (id) => document.getElementById(id);

  // Прави DOM елемент: el('p', {class: 'x'}, 'текст', childEl, ...)
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    });
    children.flat(Infinity).forEach((c) => {
      if (c === null || c === undefined || c === false) return;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    });
    return node;
  }

  const imgSrc = (key) => `images/${key}.jpg`;
  const reignText = (titles) => titles.map((t) => `${t.title} (${t.from}–${t.to})`).join(', затим ');
  const ktitorText = (m) => (m.ktitor.length ? m.ktitor.map((k) => P[k].name).join(' и ') : m.ktitorText);

  // Меке цртице (U+00AD) између слогова дужих речи, да се у уским колонама табеле реч
  // прелама као „Прво-венчани“, а не насумично. Цртица се види само тамо где се реч преломи.
  const VOWEL = /[аеиоуАЕИОУ]/;
  const hyph = (text) => String(text).replace(/\p{L}{6,}/gu, (w) => {
    const cuts = new Set();
    const canMove = (k) => k > 2 && !VOWEL.test(w[k - 1]) && VOWEL.test(w.slice(0, k - 1));
    for (let i = 2; i <= w.length - 2; i++) {
      if (VOWEL.test(w[i]) || !VOWEL.test(w[i + 1]) || !VOWEL.test(w.slice(0, i))) continue;
      let cut = i;
      // Сугласничке групе прелазе заједно у нови ред: „Ан-дро-ник“, „Бу-гар-ска“, „хри-шћан-ство“.
      if (/[лљрвЛЉРВ]/.test(w[cut]) && canMove(cut) && !/[јлљмнњрвЈЛЉМНЊРВ]/.test(w[cut - 1])) cut--;
      if (canMove(cut) && /[жзсшЖЗСШ]/.test(w[cut - 1])) cut--;
      cuts.add(cut);
    }
    let out = '';
    for (let i = 0; i < w.length; i++) out += (cuts.has(i) ? '\u00AD' : '') + w[i];
    return out;
  });

  // Потпис испод слике (аутор и лиценца). Линк ка извору се приказује само када
  // `withSource` – у питању би назив фајла могао да ода одговор.
  function credit(key, withSource) {
    const c = CREDITS[key];
    if (!c) return null;
    const host = c.page.includes('commons.wikimedia.org') ? 'Wikimedia Commons' : 'Википедија';
    return el('span', null,
      `Слика: ${c.author} · `,
      c.licenseUrl ? el('a', { href: c.licenseUrl, target: '_blank', rel: 'noopener' }, c.license) : c.license,
      withSource ? [' · ', el('a', { href: c.page, target: '_blank', rel: 'noopener' }, host)] : null
    );
  }

  // ---------- Чување у прегледачу ----------

  function load(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (e) {
      return false;
    }
  }

  // Тестови са такмичења немају исти највећи број поена и време им није ограничено, па се
  // резултати пореде по уделу освојених поена; уз резултат се памте место и година кључа.
  const contestEntry = (x) => ({
    place: [1, 2, 3].includes(x.place) ? x.place : 0,
    year: Number.isInteger(x.year) && Object.prototype.hasOwnProperty.call(Takmicenje.YEARS, x.year) ? x.year : null
  });
  const PLACE_NAMES = ['', 'I', 'II', 'III'];
  const MEDALS = ['', '🥇', '🥈', '🥉'];
  const placeLine = (x) => (x.place ? `${MEDALS[x.place]} ${PLACE_NAMES[x.place]} место` : 'без пласмана')
    + (x.year ? ` · кључ ${x.year}.` : '');

  function readScores(mode) {
    const json = load(SCORE_KEYS[mode]);
    if (mode === 'duel') return Dvoboj.parseScores(json);
    if (mode === 'takmicenje') return Scores.parseScores(json, contestEntry, { limit: Infinity, compare: Scores.compareShare });
    return Scores.parseScores(json);
  }

  function writeScores(mode, table) {
    const key = SCORE_KEYS[mode];
    // Ако у прегледачу нема места за слике, табела се чува без њих.
    if (!save(key, JSON.stringify(table))) save(key, JSON.stringify(table.map((x) => Object.assign({}, x, { avatar: null }))));
    try {
      OLD_BEST_KEYS.forEach((k) => localStorage.removeItem(k));
    } catch (e) { /* localStorage није доступан */ }
  }

  let player = Scores.parsePlayer(load(PLAYER_KEY));
  const playerName = (name) => name || 'Играч';

  function avatarNode(src) {
    return src
      ? el('img', { class: 'avatar', src, alt: '' })
      : el('span', { class: 'avatar empty', 'aria-hidden': 'true' }, '👤');
  }

  // Противник и исход у табели двобоја; резултат противника стиже кад заврши своју игру.
  function rivalLine(x) {
    const game = x.mode === 'bonus' ? '⭐' : '👑';
    if (!x.opponent) return `${game} ⚔️ чека се противник`;
    if (!x.theirs) return `${game} ⚔️ ${x.opponent} · ⏳ чека се резултат`;
    const o = Dvoboj.outcome(x, x.theirs);
    return `${game} ⚔️ ${x.opponent} ${x.theirs.points}/${x.theirs.max} · ${o > 0 ? '🏆 победа' : o < 0 ? 'пораз' : '🤝 нерешено'}`;
  }

  // Табела најбољих резултата; `mark` је нови резултат који се истиче.
  function scoreTable(table, mark, empty) {
    if (!table.length) return el('p', { class: 'hint' }, empty || 'Још нема резултата. Одиграј игру и упиши се на табелу!');
    return el('ol', { class: 'board' }, table.map((x, i) =>
      el('li', { class: x === mark ? 'me' : null },
        el('span', { class: 'rank' }, ['🥇', '🥈', '🥉'][i] || `${i + 1}.`),
        avatarNode(x.avatar),
        el('span', { class: 'who' }, playerName(x.name),
          el('small', null, new Date(x.date).toLocaleDateString('sr-Cyrl')),
          x.code ? el('small', { class: 'rival' }, rivalLine(x)) : null,
          x.place !== undefined ? el('small', { class: 'rival' }, placeLine(x)) : null),
        el('span', { class: 'pts' }, `${x.points}/${x.max}`),
        el('span', { class: 'time', title: x.timeUp ? 'Време је истекло' : null },
          `${x.timeUp ? '⏰' : '⏱'} ${Scores.formatTime(x.ms)}`))));
  }

  // ---------- Навигација ----------

  const SCREENS = ['home', 'quiz', 'end', 'learn', 'vremeplov', 'credits', 'scores', 'profile', 'duel', 'tk-start', 'tk', 'tk-end'];
  let current = 'home';

  function show(name) {
    // Игра напуштена пре краја (дугметом „назад“ или „прекини“) се не бележи,
    // а започет двобој може да се настави док не истекне време.
    if (name !== 'quiz') stopTimer();
    // Започет тест са такмичења се чува, а време му стоји док се не врати на њега.
    if (name !== 'tk') pauseContest();
    SCREENS.forEach((s) => $('screen-' + s).classList.toggle('active', s === name));
    current = name;
    if (name === 'home') renderHome();
    if (name === 'duel') renderDuels();
    if (name === 'tk-start') renderContestStart();
    window.scrollTo(0, 0);
  }

  // Историја прегледача има највише два нивоа (почетна → екран), да би дугме
  // „назад“ на телефону враћало на почетну уместо да затвори страницу.
  function go(name) {
    const inSub = history.state && history.state.screen && history.state.screen !== 'home';
    if (name === 'home') {
      if (inSub) history.back();
      else show('home');
      return;
    }
    if (inSub) history.replaceState({ screen: name }, '');
    else history.pushState({ screen: name }, '');
    show(name);
  }

  window.addEventListener('popstate', (e) => {
    const s = e.state && e.state.screen;
    // Двобој у коме је одговорено на сва питања бележи се и кад се изађе дугметом „назад“.
    if (current === 'quiz' && state.duel && gameDone()) return endGame();
    show(['learn', 'vremeplov', 'credits', 'scores', 'profile', 'duel', 'tk-start'].includes(s) ? s : 'home');
  });

  function renderHome() {
    $('player-card').replaceChildren(avatarNode(player.avatar),
      el('span', { class: 'player-text' },
        player.name ? [el('small', null, 'Играш као'), el('strong', null, player.name)]
          : el('strong', null, 'Упиши своје име или надимак'),
        el('small', null, player.name ? 'Додирни да промениш име или слику.' : 'Ако желиш, додај и слику.')),
      el('span', { class: 'player-edit', 'aria-hidden': 'true' }, '✏️'));
    const waiting = duelsToSee();
    $('duel-badge').hidden = !waiting;
    $('duel-badge').textContent = waiting;
  }

  // ---------- Игра ----------

  const state = {
    mode: 'main', questions: [], index: 0, points: 0, answered: false, review: [], view: null, map: null,
    started: 0, ended: 0, timeUp: false, timer: null, duel: null
  };
  const labelsFor = (mode) => (mode === 'bonus' ? Bonus : Quiz).CATEGORY_LABELS;
  const kindOf = Tasks.kindOf;
  const gameDone = () => state.answered && state.index + 1 === state.questions.length;

  // `duel` (код, питања и докле се стигло) када се игра двобој.
  function startGame(mode, duel) {
    try {
      state.questions = duel ? duel.questions : mode === 'bonus' ? Bonus.generateBonusRound() : Quiz.generateGame();
    } catch (error) {
      console.error('Неуспешно покретање квиза:', error);
      window.alert('Игра не може да се покрене јер нема довољно исправних питања. Провери податке о питањима.');
      return;
    }
    state.mode = mode;
    state.duel = duel ? duel.code : null;
    state.index = duel ? duel.progress.index : 0;
    state.points = duel ? duel.progress.points : 0;
    state.review = [];
    state.ended = 0;
    state.timeUp = false;
    state.questions.forEach((q) => {
      [q.image, q.explainImage].filter(Boolean).forEach((k) => { new Image().src = imgSrc(k); });
    });
    go('quiz');
    renderQuestion();
    startTimer(duel ? duel.progress.started : Date.now());
  }

  // ---------- Време ----------

  // Време се рачуна од почетка игре, па је тачно и кад прегледач успори тајмер у позадини.
  const elapsed = () => Math.min(Scores.TIME_LIMIT_MS, (state.ended || Date.now()) - state.started);
  const timeLeft = () => Scores.TIME_LIMIT_MS - elapsed();

  function startTimer(started) {
    stopTimer();
    state.started = started;
    state.timer = setInterval(tick, 250);
    renderTimer();
  }

  function stopTimer() {
    clearInterval(state.timer);
    state.timer = null;
  }

  function renderTimer() {
    const left = timeLeft();
    const node = $('q-timer');
    node.textContent = `⏱ ${Scores.formatTime(left, true)}`;
    node.classList.toggle('low', left <= 60 * 1000);
  }

  function tick() {
    renderTimer();
    if (timeLeft() <= 0) timeUp();
  }

  // Рачунају се поени освојени до тада; започето питање се не оцењује.
  function timeUp() {
    if (current !== 'quiz' || state.ended) return;
    state.ended = state.started + Scores.TIME_LIMIT_MS;
    state.timeUp = true;
    endGame();
  }

  // Кратко упутство испод питања, према врсти задатка.
  function taskHint(q) {
    const kind = kindOf(q);
    if (kind === 'multi') {
      const n = q.answers.length;
      const count = n === 1 ? 'Тачан је 1 одговор' : n <= 4 ? `Тачна су ${n} одговора` : `Тачних одговора има ${n}`;
      return `Означи све тачне одговоре. ${count}. Пази: сваки погрешно означен одговор поништава један тачан.`;
    }
    if (kind === 'grid') {
      return q.category === 'tn'
        ? 'За сваки исказ изабери Т (тачно) или Н (нетачно).'
        : 'За сваки ред изабери где припада.';
    }
    if (kind === 'slots') {
      const clear = 'Ако погрешиш, додирни попуњено поље да га испразниш.';
      if (q.layout === 'order') return `Додирни појмове редом, од првог до последњег. ${clear}`;
      const extra = q.bank.length - q.slots.length;
      const extraText = extra === 0 ? ''
        : extra === 1 ? ' Један понуђени појам је вишак.'
          : extra === 2 ? ' Два понуђена појма су вишак.'
            : ' Неки понуђени појмови су вишак.';
      const tap = q.layout === 'map'
        ? 'Додирни слово на карти или поље испод ње, па појам који ту иде.'
        : 'Додирни поље, па појам који иде у њега.';
      return `${tap}${extraText} ${clear}`;
    }
    if (kind === 'input') {
      return { година: 'Упиши годину бројем.', век: 'Упиши век арапским или римским бројем.' }[q.unit]
        || 'Упиши одговор бројем.';
    }
    return '';
  }

  // Сваки приказ задатка враћа { response(), complete(), reveal(result, response) }.
  // Код питања са једним тачним одговором додир одмах предаје одговор, а код осталих дугме „Провери“.

  function renderChoice(q, area) {
    area.className = 'options' + (q.map ? ' letters' : q.options.some((o) => o.length > 34) ? ' long' : '');
    // Код питања са картом понуђена су слова са карте, у истом кругу (или квадрату за област) као на карти.
    const buttons = q.options.map((o, i) => (q.map
      ? el('button', { class: 'option letter', type: 'button', 'aria-label': 'Слово ' + o, onclick: () => submit(o) },
        el('span', { class: 'mark-badge' + (q.map.marks[i].area ? ' area' : '') }, o))
      : el('button', { class: 'option', type: 'button', onclick: () => submit(o) },
        el('span', { class: 'key', 'aria-hidden': 'true' }, String(i + 1)),
        el('span', null, o))));
    area.replaceChildren(...buttons);
    return {
      response: () => null,
      complete: () => false,
      reveal(result, response) {
        buttons.forEach((b, j) => {
          b.disabled = true;
          if (q.options[j] === q.answer) b.classList.add('correct');
          else if (q.options[j] === response) b.classList.add('wrong');
          else b.classList.add('dim');
        });
      }
    };
  }

  function renderMulti(q, area) {
    area.className = 'options' + (q.options.some((o) => o.length > 34) ? ' long' : '');
    const chosen = new Set();
    const buttons = q.options.map((o, i) => el('button', {
      class: 'option box',
      type: 'button',
      'aria-pressed': 'false',
      onclick: (e) => {
        if (state.answered) return;
        if (chosen.has(i)) chosen.delete(i);
        else chosen.add(i);
        e.currentTarget.classList.toggle('on', chosen.has(i));
        e.currentTarget.setAttribute('aria-pressed', String(chosen.has(i)));
        updateCheck();
      }
    }, el('span', { class: 'tick', 'aria-hidden': 'true' }), el('span', null, o)));
    area.replaceChildren(...buttons);
    return {
      response: () => q.options.filter((_, i) => chosen.has(i)),
      complete: () => chosen.size > 0,
      reveal() {
        buttons.forEach((b, i) => {
          const right = q.answers.includes(q.options[i]);
          b.disabled = true;
          if (chosen.has(i)) b.classList.add(right ? 'correct' : 'wrong');
          else b.classList.add(right ? 'missed' : 'dim');
        });
      }
    };
  }

  // Т/Н и разврставање: у сваком реду бира се једна колона.
  function renderGrid(q, area) {
    area.className = 'grid-task' + (q.columns.every((c) => c.length <= 3) ? ' compact' : '');
    const picks = q.rows.map(() => null);
    const rows = q.rows.map((r, i) => {
      const buttons = q.columns.map((c) => el('button', {
        class: 'seg-btn',
        type: 'button',
        'aria-pressed': 'false',
        onclick: () => {
          if (state.answered) return;
          picks[i] = c;
          buttons.forEach((b, j) => {
            b.classList.toggle('on', q.columns[j] === c);
            b.setAttribute('aria-pressed', String(q.columns[j] === c));
          });
          updateCheck();
        }
      }, c));
      const node = el('div', { class: 'grid-row' },
        el('div', { class: 'grid-label' }, r.label),
        el('div', { class: 'seg', role: 'group', 'aria-label': r.label }, buttons));
      return { node, buttons };
    });
    area.replaceChildren(...rows.map((r) => r.node));
    return {
      response: () => picks.slice(),
      complete: () => picks.every((p) => p !== null),
      reveal() {
        rows.forEach(({ node, buttons }, i) => {
          const right = q.rows[i].answer;
          node.classList.add(picks[i] === right ? 'ok' : 'bad');
          buttons.forEach((b, j) => {
            const c = q.columns[j];
            b.disabled = true;
            if (c === picks[i]) b.classList.add(c === right ? 'correct' : 'wrong');
            else if (c === right) b.classList.add('missed');
          });
        });
      }
    };
  }

  // Карта са местима означеним словима: круг је град или манастир, квадрат је област.
  // У задатку „повежи на карти“ слова су дугмад која бирају поље испод карте.
  function buildMap(q, interactive) {
    const map = MAPS[q.map.id];
    const marks = q.map.marks.map((m) => {
      const p = Tasks.mapPoint(map, m.coords);
      return el(interactive ? 'button' : 'span', {
        class: 'mark' + (m.area ? ' area' : ''),
        type: interactive ? 'button' : null,
        tabindex: interactive ? '-1' : null,
        'aria-hidden': 'true',
        style: `left:${(p.x * 100).toFixed(2)}%;top:${(p.y * 100).toFixed(2)}%`
      }, m.label);
    });
    const letters = q.map.marks.map((m) => m.label).join(', ');
    const node = el('div', { class: 'map', style: `aspect-ratio:${map.width}/${Tasks.mapHeight(map)}` },
      el('img', { src: `images/karte/${q.map.id}.svg`, alt: `Карта (${map.name}) са местима означеним словима ${letters}` }),
      marks);
    return { node, marks };
  }

  function slotsLayout(q, slots) {
    if (q.layout === 'table') {
      let k = 0;
      return el('div', { class: 'table-wrap' }, el('table', { class: 'fill-table' },
        el('thead', null, el('tr', null, q.headers.map((h) => el('th', { scope: 'col' }, hyph(h))))),
        el('tbody', null, q.cells.map((row) => el('tr', null,
          row.map((cell) => el('td', null, cell === null ? slots[k++] : hyph(cell))))))));
    }
    if (q.layout === 'timeline' || q.layout === 'order') {
      const [list, item, mark] = q.layout === 'timeline'
        ? ['timeline', 'tl-item', 'tl-year']
        : ['order-list', 'ord-item', 'ord-num'];
      return el('ol', { class: list }, q.slots.map((s, i) =>
        el('li', { class: item }, el('span', { class: mark }, s.label), slots[i])));
    }
    if (q.layout === 'map') {
      return el('div', { class: 'pairs map-pairs' }, q.slots.map((s, i) =>
        el('div', { class: 'pair' },
          el('div', { class: 'pair-label mark-badge' + (q.map.marks[i].area ? ' area' : '') }, s.label), slots[i])));
    }
    return el('div', { class: 'pairs' }, q.slots.map((s, i) =>
      el('div', { class: 'pair' }, el('div', { class: 'pair-label' }, s.label), slots[i])));
  }

  // Повежи, лента времена, поређај и табела: појам из понуде иде у означено (активно) поље.
  // Памте се индекси појмова, јер исти појам може да буде понуђен и више пута.
  function renderSlots(q, area) {
    area.className = 'slots-task';
    const filled = q.slots.map(() => null);
    let active = 0;
    const show = q.layout === 'table' ? hyph : (s) => s;

    const slots = q.slots.map((s, i) => el('button', { class: 'slot', type: 'button', onclick: () => tapSlot(i) }));
    const chips = q.bank.map((b, j) => el('button', { class: 'chip-btn', type: 'button', onclick: () => tapChip(j) }, b));

    // Понуђени појмови стоје одмах испод реда са пољем које се попуњава, да би се и на малом
    // телефону видели заједно. Кад су сва поља попуњена, нестају.
    const bank = el('div', { class: 'bank' },
      el('p', { class: 'bank-title' }, 'Понуђено:'),
      el('div', { class: 'chips' }, chips));
    const holder = q.layout === 'table'
      ? el('tr', { class: 'bank-row' }, el('td', { colspan: q.headers.length }, bank))
      : q.layout === 'pairs' || q.layout === 'map' ? bank : el('li', { class: 'bank-item' }, bank);
    // Слова на карти бирају исто поље као и поље испод карте (marks[i] је поље i).
    const marks = q.layout === 'map' && state.map ? state.map.marks : [];
    marks.forEach((m, i) => m.addEventListener('click', () => tapSlot(i)));

    function tapSlot(i) {
      if (state.answered) return;
      filled[i] = null;
      active = i;
      paint();
      // Ако понуђени појмови испадну испод екрана, помери страну колико сме, а да поље остане видљиво.
      const below = bank.getBoundingClientRect().bottom + 12 - window.innerHeight;
      const room = slots[i].getBoundingClientRect().top - 12;
      if (below > 0 && room > 0) window.scrollBy(0, Math.min(below, room));
    }

    function tapChip(j) {
      if (state.answered || filled.includes(j)) return;
      if (active < 0 || filled[active] !== null) active = filled.indexOf(null);
      if (active < 0) return;
      const bankTop = bank.getBoundingClientRect().top;
      filled[active] = j;
      const n = filled.length;
      let next = -1;
      for (let k = 1; k <= n && next < 0; k++) {
        if (filled[(active + k) % n] === null) next = (active + k) % n;
      }
      active = next;
      paint();
      // Понуђени појмови остају на истом месту на екрану, а следеће поље дође одмах изнад њих.
      if (holder.isConnected) window.scrollBy(0, bank.getBoundingClientRect().top - bankTop);
    }

    function paint() {
      slots.forEach((b, i) => {
        const j = filled[i];
        b.classList.toggle('filled', j !== null);
        b.classList.toggle('active', i === active);
        b.replaceChildren(j !== null
          ? el('span', { class: 'val' }, show(q.bank[j]))
          : el('span', { class: 'ph' }, i !== active ? '…' : q.layout === 'table' ? '↓' : 'изабери ↓'));
        b.setAttribute('aria-label', `${q.slots[i].label}: ${j !== null ? q.bank[j] : 'празно'}`);
      });
      marks.forEach((m, i) => {
        m.classList.toggle('active', i === active);
        m.classList.toggle('filled', filled[i] !== null);
      });
      chips.forEach((c, j) => { c.disabled = filled.includes(j); });
      if (active < 0) holder.remove();
      else slots[active].closest('tr, li, .pair').after(holder);
      updateCheck();
    }

    area.replaceChildren(slotsLayout(q, slots));
    paint();

    return {
      response: () => filled.map((j) => (j === null ? null : q.bank[j])),
      complete: () => filled.every((j) => j !== null),
      reveal(result) {
        holder.remove();
        slots.forEach((b, i) => {
          const it = result.items[i];
          b.disabled = true;
          b.classList.remove('active');
          b.classList.add(it.ok ? 'ok' : 'bad');
          b.replaceChildren(el('span', { class: 'val' }, it.yours ? show(it.yours) : '—'));
          if (!it.ok) b.append(el('span', { class: 'fix' }, `✓ ${show(it.right)}`));
          b.setAttribute('aria-label', `${it.label}: ${it.yours || 'празно'}${it.ok ? ' – тачно' : `, тачно је: ${it.right}`}`);
        });
        marks.forEach((m, i) => {
          m.disabled = true;
          m.classList.remove('active', 'filled');
          m.classList.add(result.items[i].ok ? 'ok' : 'bad');
        });
        chips.forEach((c) => { c.disabled = true; });
      }
    };
  }

  function renderInput(q, area) {
    area.className = 'typed';
    const input = el('input', {
      type: 'text',
      inputmode: 'numeric',
      autocomplete: 'off',
      autocorrect: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      enterkeyhint: 'done',
      maxlength: '12',
      'aria-label': 'Твој одговор',
      oninput: updateCheck,
      onkeydown: (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        checkAnswer();
      }
    });
    const unit = { година: '. године', век: '. век' }[q.unit];
    area.replaceChildren(el('div', { class: 'typed-row' }, input, unit ? el('span', { class: 'unit' }, unit) : null));
    // На телефону би тастатура одмах прекрила питање, па се поље бира додиром.
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      setTimeout(() => input.focus({ preventScroll: true }), 0);
    }
    return {
      response: () => input.value,
      complete: () => input.value.trim() !== '',
      reveal(result) {
        input.disabled = true;
        input.classList.add(result.points === result.max ? 'ok' : 'bad');
      }
    };
  }

  const RENDERERS = { choice: renderChoice, multi: renderMulti, grid: renderGrid, slots: renderSlots, input: renderInput };

  function renderQuestion() {
    const q = state.questions[state.index];
    const total = state.questions.length;
    state.answered = false;
    state.view = null;

    $('q-number').textContent = `${state.duel ? '⚔️ ' : ''}Питање ${state.index + 1}/${total}`;
    $('q-score').textContent = `⭐ ${state.points} / ${Tasks.ROUND_POINTS}`;
    $('q-progress').style.width = `${(state.index / total) * 100}%`;

    const cat = labelsFor(state.mode)[q.category];
    $('q-category').textContent = `${cat.icon} ${cat.label} · ${pts(Tasks.maxPoints(q))}`;

    const fig = $('q-figure');
    fig.hidden = !q.image;
    if (q.image) {
      $('q-image').src = imgSrc(q.image);
      $('q-credit').replaceChildren(credit(q.image, false) || '');
    } else {
      $('q-image').removeAttribute('src');
    }

    const mapBox = $('q-map');
    state.map = q.map ? buildMap(q, kindOf(q) === 'slots') : null;
    mapBox.hidden = !state.map;
    mapBox.replaceChildren(...(state.map ? [state.map.node] : []));

    $('q-text').textContent = q.text;
    const hint = taskHint(q);
    $('q-hint').hidden = !hint;
    $('q-hint').textContent = hint;

    state.view = RENDERERS[kindOf(q)](q, $('q-options'));
    $('q-check').hidden = kindOf(q) === 'choice';
    updateCheck();

    $('q-feedback').hidden = true;
    $('q-next').textContent = state.index + 1 < total ? 'Следеће питање →' : 'Погледај резултат 🏁';
    window.scrollTo(0, 0);
  }

  function updateCheck() {
    $('q-check').disabled = !(state.view && state.view.complete());
  }

  function checkAnswer() {
    if (!state.answered && state.view && state.view.complete()) submit(state.view.response());
  }

  const PRAISE = ['Тачно! 🎉', 'Браво! ⭐', 'Одлично! 👏', 'Тако је! ✅', 'Супер! 🌟'];

  function verdictFor(q, result) {
    const won = ` (+${pts(result.points)})`;
    if (result.points === result.max) return { cls: 'ok', text: PRAISE[Math.floor(Math.random() * PRAISE.length)] + won };
    if (result.points > 0) {
      const wrong = result.wrongPicks ? `, погрешно означено: ${result.wrongPicks}` : '';
      return { cls: 'part', text: `Делимично тачно: ${result.points} од ${pts(result.max)}${wrong}` };
    }
    const kind = kindOf(q);
    if (kind === 'choice' || kind === 'input') return { cls: 'bad', text: `Нетачно 😕 Тачан одговор је: ${q.answer}` };
    if (kind === 'multi' && result.correct > 0) {
      return { cls: 'bad', text: 'Нетачно 😕 Погрешно означени одговори поништили су тачне. Погледај тачне одговоре изнад.' };
    }
    return { cls: 'bad', text: 'Нетачно 😕 Погледај тачне одговоре изнад.' };
  }

  // Оцењује одговор (сваки тачан део задатка доноси поен) и приказује објашњење.
  function submit(response) {
    if (state.answered) return;
    if (timeLeft() <= 0) return timeUp();
    state.answered = true;
    const q = state.questions[state.index];
    const result = Tasks.grade(q, response);
    state.points += result.points;
    if (result.points < result.max) state.review.push({ q, result });
    // Време стаје чим се одговори на последње питање.
    if (state.index + 1 === state.questions.length) {
      state.ended = Date.now();
      stopTimer();
      renderTimer();
    }
    // Двобој се чува после сваког одговора, да би могао да се настави (или забележи) и ако се страница затвори.
    if (state.duel) {
      const progress = { index: state.index + 1, points: state.points, started: state.started, ended: state.ended };
      updateDuel(state.duel, (d) => { if (d.progress) d.progress = progress; });
    }
    state.view.reveal(result, response);
    if (state.map && kindOf(q) === 'choice') {
      state.map.marks.forEach((m, i) => {
        const letter = q.map.marks[i].label;
        if (letter === q.answer) m.classList.add('ok');
        else if (letter === response) m.classList.add('bad');
      });
    }
    $('q-check').hidden = true;

    const v = verdictFor(q, result);
    const verdict = $('q-verdict');
    verdict.className = 'verdict ' + v.cls;
    verdict.textContent = v.text;
    $('q-explanation').textContent = q.explanation;

    const exImg = $('q-explain-img');
    const showEx = q.explainImage && q.explainImage !== q.image;
    exImg.hidden = !showEx;
    if (showEx) exImg.src = imgSrc(q.explainImage);
    if (q.image) $('q-credit').replaceChildren(credit(q.image, true) || '');

    $('q-score').textContent = `⭐ ${state.points} / ${Tasks.ROUND_POINTS}`;
    $('q-progress').style.width = `${((state.index + 1) / state.questions.length) * 100}%`;

    const fb = $('q-feedback');
    fb.hidden = false;
    $('q-next').focus({ preventScroll: true });
    fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function nextQuestion() {
    if (!state.answered) return;
    state.index++;
    if (state.index < state.questions.length) renderQuestion();
    else endGame();
  }

  function endMessage(pct) {
    if (pct === 1) return '🏆 Савршено! Свака част – знаш све о Немањићима!';
    if (pct >= 0.8) return '🎉 Одлично! Још мало и биће савршено!';
    if (pct >= 0.6) return '👏 Врло добро! Само тако настави!';
    if (pct >= 0.4) return '🙂 Добро је! Уз мало вежбе биће још боље.';
    return '💪 Не одустај! Погледај „Упознај Немањиће“ и покушај поново.';
  }

  function bonusEndMessage(pct) {
    if (pct === 1) return '🏆 Савршено! Такмичење може да почне!';
    if (pct >= 0.8) return '🎉 Одлично! Средњи век ти добро иде!';
    if (pct >= 0.6) return '👏 Врло добро! Још мало вежбе и биће савршено.';
    if (pct >= 0.4) return '🙂 Добро је! Прочитај објашњења испод и играј поново.';
    return '💪 Не одустај! Свака нова игра доноси нова питања.';
  }

  // Шта је требало одговорити: код задатака са више делова само делови који нису били тачни.
  function reviewItem({ q, result }) {
    const kind = kindOf(q);
    const img = q.image || q.explainImage;
    let body;
    if (kind === 'choice' || kind === 'input') {
      body = el('p', { class: 'ra' },
        el('span', { class: 'yours' }, result.items[0].yours || '—'), ' → ', el('span', { class: 'right' }, q.answer));
    } else if (kind === 'multi') {
      const wrong = result.items.filter((x) => x.yours && !x.right).map((x) => x.label);
      body = [
        el('p', { class: 'ra' }, 'Тачни одговори: ', el('span', { class: 'right' }, q.answers.join(', '))),
        wrong.length ? el('p', { class: 'ra' }, 'Погрешно означено: ', el('span', { class: 'yours' }, wrong.join(', '))) : null
      ];
    } else {
      body = el('ul', { class: 'ritems' }, result.items.filter((x) => !x.ok).map((x) =>
        el('li', null, `${x.label} – `,
          x.yours ? [el('span', { class: 'yours' }, x.yours), ' → '] : null,
          el('span', { class: 'right' }, x.right))));
    }
    return el('li', null,
      img ? el('img', { src: imgSrc(img), alt: '' }) : null,
      el('p', { class: 'rq' }, q.text),
      q.map ? el('div', { class: 'review-map' }, buildMap(q, false).node) : null,
      body,
      result.points > 0 ? el('p', { class: 'rs' }, `Освојено ${result.points} од ${pts(result.max)} ⭐`) : null,
      el('p', { class: 'rx' }, q.explanation));
  }

  function endGame() {
    stopTimer();
    if (!state.ended) state.ended = Date.now();
    // Највећи број поена је збир свих питања у партији (30), и кад време истекне пре краја.
    const max = state.questions.reduce((sum, q) => sum + Tasks.maxPoints(q), 0);
    const entry = {
      name: player.name, avatar: player.avatar, points: state.points, max, ms: elapsed(), date: Date.now(), timeUp: state.timeUp
    };
    const pct = max ? entry.points / max : 0;
    const bonus = state.mode === 'bonus';
    const duel = state.duel;
    go('end');

    $('end-title').textContent = state.timeUp ? '⏰ Време је истекло!' : duel ? '⚔️ Крај двобоја!' : 'Крај игре!';
    $('end-menu-main').hidden = bonus || !!duel;
    $('end-menu-bonus').hidden = !bonus || !!duel;
    $('end-menu-duel').hidden = !duel;
    $('end-score').textContent = entry.points;
    $('end-total').textContent = max;
    $('end-unit').textContent = Tasks.pointsWord(max);
    const answered = state.index + (state.answered ? 1 : 0);
    $('end-time').textContent = state.timeUp
      ? `Одговорено је на ${answered} од ${state.questions.length} питања. Рачунају се поени освојени до тада.`
      : `⏱ Време: ${Scores.formatTime(entry.ms)}`;
    $('end-message').textContent = (bonus ? bonusEndMessage : endMessage)(pct);

    const filled = Math.floor(pct * 5 + 1e-9);
    $('end-stars').replaceChildren(...Array.from({ length: 5 }, (_, i) =>
      el('span', { class: i < filled ? '' : 'off', style: `animation-delay:${i * 0.12}s` }, '⭐')));

    let saved;
    if (duel) {
      saved = recordResult(duel, entry);
    } else {
      saved = Scores.addScore(readScores(state.mode), entry);
      saved.mark = entry;
      writeScores(state.mode, saved.table);
    }
    const { table, rank, mark } = saved;
    $('end-record').textContent = rank === 1 ? '🥇 Прво место на табели најбољих!'
      : rank ? `🏅 Твој резултат је на табели најбољих: ${rank}. место!`
        : `Овај резултат није међу ${Scores.TOP} најбољих. Покушај поново!`;
    $('end-board-title').textContent = duel ? '⚔️ Најбољи резултати – двобој'
      : `🏆 Најбољи резултати – ${bonus ? 'средњи век' : 'Немањићи'}`;
    $('end-board').replaceChildren(scoreTable(table, mark));
    if (duel) syncDuels();
    renderEndDuel();

    const review = $('end-review');
    review.hidden = state.review.length === 0;
    $('end-review-list').replaceChildren(...state.review.map(reviewItem));
  }

  // Изласком из двобоја игра се само паузира: време тече, а игра може да се настави док не истекне.
  function quitGame() {
    if (state.duel) {
      if (gameDone()) return endGame();
      const ok = window.confirm('Изађи из двобоја? Време и даље тече – игру можеш да наставиш у „⚔️ Двобој“ док не истекне 15 минута.');
      if (ok) go('duel');
      return;
    }
    if (state.index === 0 && !state.answered) return go('home');
    if (window.confirm('Да ли желиш да прекинеш игру?')) go('home');
  }

  // Тастери 1–4 бирају одговор код питања са четири понуђена одговора.
  document.addEventListener('keydown', (e) => {
    if (current !== 'quiz' || state.answered || e.altKey || e.ctrlKey || e.metaKey) return;
    const q = state.questions[state.index];
    if (kindOf(q) !== 'choice') return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= q.options.length) submit(q.options[n - 1]);
  });

  // ---------- Такмичење ----------

  const CONTEST_KEY = 'nemanjici-takmicenje-test';
  const OPTION_KEYS = 'абвгдђежзи';

  // Задаци се спремају кад први пут затребају. Неисправан запис се прескаче, да због једног
  // задатка не стане цела игра (tests/takmicenje.test.js проверава да таквих нема).
  let contestBank = null;
  function contestTasks() {
    if (!contestBank) {
      contestBank = new Map();
      (window.TAKMICENJE_ZADACI || []).forEach((raw) => {
        try {
          contestBank.set(raw.id, Object.assign(Takmicenje.instance(raw), { raw }));
        } catch (error) {
          console.error('Неисправан задатак за такмичење:', error);
        }
      });
    }
    return contestBank;
  }

  // test: { year, tasks: [{ id, seed }], answers, unknown, seen, index, ms, started }, као у Takmicenje.parseSaved;
  // items: задаци теста; since: од када тече време (0 кад време стоји).
  const tk = { test: null, items: [], since: 0, timer: null, savedAt: 0, result: null };

  const contestElapsed = () => (tk.test ? tk.test.ms + (tk.since ? Date.now() - tk.since : 0) : 0);
  const savedContest = () => tk.test || Takmicenje.parseSaved(load(CONTEST_KEY), new Set(contestTasks().keys()));

  function saveContest() {
    if (!tk.test) return;
    tk.savedAt = Date.now();
    save(CONTEST_KEY, JSON.stringify(Object.assign({}, tk.test, { ms: contestElapsed() })));
  }

  function renderContestTime() {
    $('tk-timer').textContent = `⏱ ${Scores.formatTime(contestElapsed())}`;
  }

  // Време тече само док је тест на екрану, а успут се чува, ако се прегледач изненада затвори.
  function runContest() {
    if (!tk.test || tk.since || current !== 'tk' || document.visibilityState === 'hidden') return;
    tk.since = Date.now();
    clearInterval(tk.timer);
    tk.timer = setInterval(() => {
      renderContestTime();
      if (Date.now() - tk.savedAt >= 10 * 1000) saveContest();
    }, 1000);
    renderContestTime();
  }

  function pauseContest() {
    clearInterval(tk.timer);
    tk.timer = null;
    if (!tk.test || !tk.since) return;
    tk.test.ms = contestElapsed();
    tk.since = 0;
    saveContest();
  }

  const hasAnswer = (answers) => Object.values(answers).some((v) => !Takmicenje.isEmpty(v));

  function renderContestStart() {
    const saved = savedContest();
    $('tk-saved').hidden = !saved;
    $('tk-resume').hidden = !saved;
    $('tk-new').textContent = saved ? '🆕 Почни нови тест' : '▶ Почни тест';
    $('tk-new').className = saved ? 'btn btn-secondary' : 'btn btn-contest btn-big';
    if (saved) {
      const done = saved.answers.filter((a, i) => saved.unknown[i] || hasAnswer(a)).length;
      $('tk-saved').textContent = `📝 Имаш започет тест: одговорено је на ${done} од ${saved.tasks.length} задатака, `
        + `а време је ⏱ ${Scores.formatTime(saved.ms)}.`;
    }
  }

  function openContestTest(test) {
    const bank = contestTasks();
    tk.test = test;
    tk.items = test.tasks.map(({ id, seed }) => Takmicenje.instance(bank.get(id).raw, seed));
    tk.since = 0;
    tk.items.forEach((t) => t.images.forEach((key) => { new Image().src = imgSrc(key); }));
    go('tk');
    renderContestTask();
    runContest();
  }

  function newContest() {
    if (savedContest() && !window.confirm('Започети тест ће бити обрисан. Да ли желиш да почнеш нови тест?')) return;
    let plan;
    try {
      plan = Takmicenje.compose(Array.from(contestTasks().values()));
    } catch (error) {
      console.error('Тест не може да се састави:', error);
      window.alert('Тест не може да се састави јер нема довољно исправних задатака.');
      return;
    }
    const none = () => plan.tasks.map(() => false);
    openContestTest({
      year: plan.year, tasks: plan.tasks, answers: plan.tasks.map(() => ({})), unknown: none(), seen: none(),
      index: 0, ms: 0, started: Date.now()
    });
    saveContest();
  }

  function resumeContest() {
    const saved = savedContest();
    if (saved) openContestTest(saved);
    else renderContestStart();
  }

  function goToTask(i) {
    if (!tk.test || i < 0 || i >= tk.items.length) return;
    tk.test.index = i;
    renderContestTask();
    saveContest();
  }

  const taskStatus = (i) => (tk.test.unknown[i] ? 'unknown' : Takmicenje.filled(tk.items[i], tk.test.answers[i]));
  const STATUS_TEXT = { empty: 'без одговора', partial: 'делимично урађен', full: 'урађен', unknown: 'не знам' };

  // Бројеви задатака: боја показује шта је урађено, а испрекидан оквир задатак који је прескочен.
  function renderContestNav() {
    const at = tk.test.index;
    $('tk-nav').replaceChildren(...tk.items.map((t, i) => {
      const status = taskStatus(i);
      const skipped = status === 'empty' && tk.test.seen[i] && i !== at;
      return el('button', {
        class: ['tk-dot', status, skipped && 'skipped', i === at && 'current'].filter(Boolean).join(' '),
        type: 'button',
        'aria-label': `Задатак ${i + 1}: ${skipped ? 'прескочен' : STATUS_TEXT[status]}`,
        'aria-current': i === at ? 'step' : null,
        onclick: () => goToTask(i)
      }, String(i + 1));
    }));
  }

  const fieldByKey = (t, key) => t.fields.find((f) => f.key === key);

  // Табела са такмичења; `cellNode(f)` је садржај поља (за упис или у прегледу). На телефону
  // се сваки ред приказује као картица у којој уз сваку ћелију пише наслов њене колоне.
  function contestTable(t, cellNode) {
    return el('div', { class: 'table-wrap' }, el('table', { class: 'fill-table tk-table' },
      el('thead', null, el('tr', null, t.columns.map((c) => el('th', { scope: 'col' }, hyph(c))))),
      el('tbody', null, t.rows.map((row) => el('tr', null, row.map((cell, c) =>
        el('td', { 'data-label': t.columns[c] || null }, cell.field ? cellNode(fieldByKey(t, cell.field)) : hyph(cell.text))))))));
  }

  function focusNext(input) {
    const all = Array.from($('tk-body').querySelectorAll('input, textarea'));
    const next = all[all.indexOf(input) + 1];
    if (next) next.focus();
    else input.blur();
  }

  // Поље за одговор у тесту; сваки упис се одмах чува.
  function contestControl(t, f, answers) {
    const changed = () => {
      saveContest();
      renderContestNav();
    };
    if (f.type === 'one' || f.type === 'many') {
      const picked = () => new Set(f.type === 'one' ? [answers[f.key]] : answers[f.key] || []);
      const pick = (o) => {
        if (f.type === 'one') {
          if (answers[f.key] === o) delete answers[f.key];
          else answers[f.key] = o;
        } else {
          const set = picked();
          if (set.has(o)) set.delete(o);
          else set.add(o);
          answers[f.key] = f.options.filter((x) => set.has(x));
        }
        paint();
        changed();
      };
      const choice = t.kind === 'choice';
      const buttons = f.options.map((o, j) => el('button', {
        class: f.type === 'many' ? 'option box' : choice ? 'option' : 'seg-btn',
        type: 'button',
        onclick: () => pick(o)
      },
      f.type === 'many' ? el('span', { class: 'tick', 'aria-hidden': 'true' }) : null,
      choice ? el('span', { class: 'key', 'aria-hidden': 'true' }, OPTION_KEYS[j]) : null,
      f.type === 'many' || choice ? el('span', null, o) : o));
      const paint = () => {
        const set = picked();
        buttons.forEach((b, j) => {
          b.classList.toggle('on', set.has(f.options[j]));
          b.setAttribute('aria-pressed', String(set.has(f.options[j])));
        });
      };
      paint();
      return f.type === 'many' || choice
        ? el('div', { class: 'options long tk-options' }, buttons)
        : el('div', { class: 'seg', role: 'group', 'aria-label': f.label || 'Избор' }, buttons);
    }
    // Бројеви испред појмова уписују се на нумеричкој тастатури, а године и векови на обичној,
    // да би могао да се упише и римски број.
    const small = ['order', 'match', 'map'].includes(t.kind);
    const attrs = {
      class: 'tk-in' + (small ? ' small' : ''),
      'aria-label': small ? null : f.label || 'Одговор',
      autocomplete: 'off',
      autocorrect: 'off',
      spellcheck: 'false',
      inputmode: small ? 'numeric' : null,
      maxlength: small ? '2' : '300',
      enterkeyhint: 'next',
      oninput: (e) => {
        answers[f.key] = e.target.value;
        changed();
      },
      onkeydown: (e) => {
        if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
        e.preventDefault();
        focusNext(e.target);
      }
    };
    if (f.type === 'list') {
      return el('textarea', Object.assign(attrs, { rows: '2', placeholder: 'одвоји зарезом' }), answers[f.key] || '');
    }
    return el('input', Object.assign(attrs, { type: 'text', value: answers[f.key] || null }));
  }

  // Нумерисани појмови (повезивање и карта) и понуђени појмови за упис.
  function contestLegend(t) {
    if (t.legend) {
      return el('ol', { class: 'tk-legend' }, t.legend.map((term, j) => el('li', null, el('b', null, `${j + 1}.`), ' ', term)));
    }
    if (t.offer) {
      return el('div', { class: 'tk-offer' }, el('p', { class: 'bank-title' }, 'Понуђено:'),
        el('ul', { class: 'tk-offer-list' }, t.offer.map((o) => el('li', null, o))));
    }
    return null;
  }

  function contestBody(t, answers, disabled) {
    const control = (f) => contestControl(t, f, answers);
    const isInput = (f) => f.type !== 'one' && f.type !== 'many';
    let body;
    if (t.kind === 'table') {
      body = contestTable(t, control);
    } else if (t.kind === 'choice' || t.kind === 'multi') {
      body = control(t.fields[0]);
    } else if (t.kind === 'tf') {
      const short = t.fields.every((f) => f.options.every((o) => o.length <= 3));
      body = el('div', { class: 'grid-task' + (short ? ' compact' : '') }, t.fields.map((f) =>
        el('div', { class: 'grid-row' }, el('div', { class: 'grid-label' }, f.label), control(f))));
    } else if (t.kind === 'map') {
      body = el('div', { class: 'tk-letters' }, t.fields.map((f, k) => el('label', { class: 'tk-letter' },
        el('span', { class: 'mark-badge' + (t.map.marks[k].area ? ' area' : '') }, f.label), control(f))));
    } else if (t.kind === 'order' || t.kind === 'match') {
      body = el('div', { class: 'tk-ranks' }, t.fields.map((f) => el('label', { class: 'tk-rank' }, control(f), el('span', null, f.label))));
    } else {
      body = el('div', { class: 'tk-fields' }, t.fields.map((f) => el(isInput(f) ? 'label' : 'div', { class: 'tk-field' },
        f.label ? el('span', { class: 'tk-label' }, f.label) : null, control(f))));
    }
    return el('fieldset', { class: 'tk-set', disabled }, contestLegend(t), body);
  }

  function contestFigures(t) {
    const many = t.images.length > 1;
    return t.images.map((key, k) => el('figure', { class: 'tk-figure' },
      el('img', { src: imgSrc(key), alt: many ? `Слика ${k + 1}` : 'Слика уз задатак' }),
      el('figcaption', { class: 'credit' }, many ? el('strong', null, `${k + 1}. `) : null, credit(key, false))));
  }

  function renderContestTask(keepScroll) {
    const i = tk.test.index;
    const t = tk.items[i];
    const unknown = tk.test.unknown[i];
    const last = i + 1 === tk.items.length;
    tk.test.seen[i] = true;

    $('tk-number').textContent = `Задатак ${i + 1}/${tk.items.length}`;
    renderContestTime();
    renderContestNav();
    $('tk-chip').textContent = `${i + 1}. задатак · ${pts(t.points)}`;
    $('tk-source').textContent = `са такмичења ${t.year}.`;

    const figures = $('tk-images');
    figures.hidden = !t.images.length;
    figures.replaceChildren(...contestFigures(t));

    const mapBox = $('tk-map');
    const map = t.map ? buildMap(t, false) : null;
    mapBox.hidden = !map;
    mapBox.replaceChildren(...(map ? [map.node] : []));

    $('tk-text').textContent = t.text;
    $('tk-rule').textContent = `Бодовање: ${t.rule}.`;
    $('tk-body').replaceChildren(contestBody(t, tk.test.answers[i], unknown));
    $('tk-unknown').hidden = !unknown;
    $('tk-dont-know').hidden = unknown;
    $('tk-prev').disabled = i === 0;
    $('tk-next').textContent = last ? '📝 Предај тест' : 'Следећи →';
    $('tk-submit').hidden = last;
    if (!keepScroll) window.scrollTo(0, 0);
  }

  // „Не знам“ брише уписане одговоре у задатку и прелази на следећи.
  function markUnknown() {
    const i = tk.test.index;
    if (hasAnswer(tk.test.answers[i])
      && !window.confirm('Уписани одговори у овом задатку биће обрисани. Да ли желиш да наставиш?')) return;
    tk.test.answers[i] = {};
    tk.test.unknown[i] = true;
    if (i + 1 < tk.items.length) return goToTask(i + 1);
    renderContestTask(true);
    saveContest();
  }

  function answerAnyway() {
    tk.test.unknown[tk.test.index] = false;
    renderContestTask(true);
    saveContest();
  }

  function submitContest() {
    const empty = [];
    const partial = [];
    tk.items.forEach((t, i) => {
      const status = taskStatus(i);
      if (status === 'empty') empty.push(i + 1);
      if (status === 'partial') partial.push(i + 1);
    });
    const lines = [];
    if (empty.length) lines.push(`Задаци без одговора: ${empty.join(', ')}.`);
    if (partial.length) lines.push(`Делимично урађени задаци: ${partial.join(', ')}.`);
    lines.push(lines.length ? 'Да ли ипак предајеш тест?' : 'Да ли предајеш тест? После тога одговори не могу да се мењају.');
    if (window.confirm(lines.join('\n'))) finishContest();
  }

  function finishContest() {
    pauseContest();
    const test = tk.test;
    const results = tk.items.map((t, i) => Takmicenje.grade(t, test.unknown[i] ? {} : test.answers[i]));
    const points = results.reduce((s, r) => s + r.points, 0);
    const entry = {
      name: player.name,
      avatar: player.avatar,
      points,
      max: results.reduce((s, r) => s + r.max, 0),
      ms: test.ms,
      date: Date.now(),
      place: Takmicenje.place(points, test.year),
      year: test.year
    };
    tk.result = { test, items: tk.items, results, entry };
    tk.test = null;
    try {
      localStorage.removeItem(CONTEST_KEY);
    } catch (e) { /* localStorage није доступан */ }
    const saved = Scores.addScore(readScores('takmicenje'), entry, Scores.compareShare);
    writeScores('takmicenje', saved.table);
    go('tk-end');
    renderContestEnd(saved.table, saved.rank);
  }

  const PLACE_WORDS = ['', 'прво', 'друго', 'треће'];

  function renderContestEnd(table, rank) {
    const { test, items, results, entry } = tk.result;
    const places = Takmicenje.YEARS[test.year].places;
    $('tk-medal').textContent = MEDALS[entry.place] || '📜';
    $('tk-score').textContent = entry.points;
    $('tk-max').textContent = entry.max;
    $('tk-unit').textContent = Tasks.pointsWord(entry.max);
    $('tk-place').textContent = entry.place
      ? `Браво, ${PLACE_WORDS[entry.place]} место! 🎉`
      : `Овај пут без пласмана: за III место требало је још ${pts(places[2] - entry.points)}. Погледај задатке испод и покушај поново!`;
    $('tk-time').textContent = `⏱ Време: ${Scores.formatTime(entry.ms)}`;
    const count = { full: 0, part: 0, zero: 0, blank: 0, unknown: 0 };
    items.forEach((t, i) => { count[reviewStatus(t, results[i], test, i)]++; });
    const stats = [
      `✅ тачно ${count.full}`,
      count.part ? `◐ делимично ${count.part}` : null,
      count.zero ? `❌ нетачно ${count.zero}` : null,
      count.blank ? `⬜ без одговора ${count.blank}` : null,
      count.unknown ? `❓ не знам ${count.unknown}` : null
    ].filter(Boolean);
    $('tk-stats').replaceChildren(el('span', null, 'Задаци: ',
      stats.map((s, k) => [k ? ' · ' : null, el('span', { class: 'tk-stat' }, s)])));
    $('tk-key').textContent = `Кључ са такмичења ${test.year}. године: I место од ${places[0]}, II од ${places[1]}, `
      + `III од ${pts(places[2])}.`;
    $('tk-record').textContent = rank === 1 ? '🏅 Најбољи резултат до сада!'
      : rank ? `🏅 Твој резултат је ${rank}. на табели најбољих!` : `Овај резултат није међу ${Scores.TOP} најбољих.`;
    $('tk-board').replaceChildren(scoreTable(table, entry));
    $('tk-review-list').replaceChildren(...items.map((t, i) => contestReview(t, i, results[i], test)));
  }

  function reviewStatus(t, r, test, i) {
    if (test.unknown[i]) return 'unknown';
    if (r.points === r.max) return 'full';
    if (r.points > 0) return 'part';
    return Takmicenje.filled(t, test.answers[i]) === 'empty' ? 'blank' : 'zero';
  }

  // Уписан одговор у прегледу; код повезивања и карте уз број пише и појам.
  function answerText(t, value) {
    if (Takmicenje.isEmpty(value)) return '';
    const s = Array.isArray(value) ? value.join('; ') : String(value).trim();
    const n = /^\d+$/.test(s) ? Number(s) : 0;
    return t.legend && n >= 1 && n <= t.legend.length ? `${n} (${t.legend[n - 1]})` : s;
  }

  // Тачан одговор зелено са ✓, а погрешан прецртан и уз њега тачан.
  function answerNode(t, f, value, check) {
    const yours = answerText(t, value);
    if (check.ok) {
      return el('span', { class: 'tk-a' }, el('span', { class: 'right' }, `✓ ${yours}`),
        check.typo ? el('small', { class: 'tk-typo' }, ` (мала грешка у слову – пише се: ${f.show})`) : null);
    }
    return el('span', { class: 'tk-a' }, yours ? el('span', { class: 'yours' }, yours) : '—', ' → ', el('span', { class: 'right' }, f.show));
  }

  function contestAnswers(t, answers, r) {
    const node = (f) => answerNode(t, f, answers[f.key], r.fields[f.key]);
    if (t.kind === 'table') return contestTable(t, node);
    if (t.kind === 'choice') return el('p', { class: 'ra' }, node(t.fields[0]));
    if (t.kind === 'multi') {
      const f = t.fields[0];
      const picked = new Set(answers[f.key] || []);
      return el('ul', { class: 'ritems tk-multi' }, f.options.map((o) => {
        const right = f.answers.includes(o);
        if (picked.has(o)) return el('li', null, el('span', { class: right ? 'right' : 'yours' }, `${right ? '✓' : '✗'} ${o}`));
        return el('li', { class: right ? null : 'tk-dim' }, right ? [el('span', { class: 'right' }, o), ' – требало је означити'] : o);
      }));
    }
    return el('ul', { class: 'ritems' }, t.fields.map((f, k) => el('li', null,
      t.kind === 'map' ? [el('span', { class: 'mark-badge' + (t.map.marks[k].area ? ' area' : '') }, f.label), ' ']
        : f.label ? `${f.label}${/[.?!:…]$/.test(f.label) ? '' : ':'} ` : null,
      node(f))));
  }

  const REVIEW_ICONS = { full: '✅', part: '◐', zero: '❌', blank: '⬜', unknown: '❓' };

  function contestReview(t, i, r, test) {
    const status = reviewStatus(t, r, test, i);
    const answers = test.unknown[i] ? {} : test.answers[i];
    let map = null;
    if (t.map) {
      map = buildMap(t, false);
      if (t.kind === 'map') map.marks.forEach((m, k) => m.classList.add(r.fields[t.fields[k].key].ok ? 'ok' : 'bad'));
    }
    return el('li', { class: `tk-ri ${status}` }, el('details', { open: status !== 'full' },
      el('summary', null,
        el('span', { class: 'tk-ri-head' }, el('span', null, `${i + 1}. задатак`),
          el('span', { class: 'tk-ri-pts' }, `${REVIEW_ICONS[status]} ${r.points}/${pts(r.max)}`)),
        el('span', { class: 'tk-ri-text' }, t.text)),
      t.images.length ? el('div', { class: 'tk-figures small' }, contestFigures(t)) : null,
      map ? el('div', { class: 'review-map' }, map.node) : null,
      status === 'unknown' ? el('p', { class: 'ra' }, '❓ Означено „Не знам“. Тачни одговори:')
        : status === 'blank' ? el('p', { class: 'ra' }, 'Без одговора. Тачни одговори:') : null,
      contestAnswers(t, answers, r),
      el('p', { class: 'rs' }, `Бодовање: ${t.rule}.`),
      t.note ? el('p', { class: 'rx' }, t.note) : null,
      el('p', { class: 'tk-src' }, `${t.no}. задатак са такмичења ${t.year}. године`)));
  }

  document.addEventListener('visibilitychange', () => {
    if (current !== 'tk') return;
    if (document.visibilityState === 'hidden') pauseContest();
    else runContest();
  });
  window.addEventListener('pagehide', () => {
    if (current === 'tk') pauseContest();
  });

  // ---------- Упознај Немањиће ----------

  const children = (id) => Object.keys(P)
    .filter((k) => P[k].father === id)
    .sort((a, b) => (P[a].bornYear || 0) - (P[b].bornYear || 0));

  function treeNode(id) {
    const p = P[id];
    const order = RULERS.indexOf(id);
    let node;
    if (p.minor) {
      node = el('div', { class: 'node minor' },
        el('span', null, el('span', { class: 'nn' }, p.name), el('span', { class: 'nt' }, p.note)));
    } else {
      node = el('button', { class: 'node' + (order >= 0 ? ' ruler' : ''), onclick: () => openCard(id) },
        order >= 0 ? el('span', { class: 'badge', title: `${order + 1}. владар` }, order + 1) : null,
        p.image ? el('img', { src: imgSrc(p.image), alt: '', loading: 'lazy' }) : null,
        el('span', null,
          el('span', { class: 'nn' }, p.name),
          el('span', { class: 'nt' }, p.titles.length
            ? p.titles.map((t, i) => [i ? ', ' : '', el('span', { class: 'nowrap' }, `${t.title} ${t.from}–${t.to}`)])
            : `први српски ${p.mainTitle}`)));
    }
    const kids = children(id);
    return el('li', null, node, kids.length ? el('ul', null, kids.map(treeNode)) : null);
  }

  function personCard(id) {
    const p = P[id];
    const order = RULERS.indexOf(id);
    const rows = [];
    if (p.titles.length) rows.push(['Владао:', reignText(p.titles)]);
    else rows.push(['Звање:', `први српски ${p.mainTitle} (од 1219.)`]);
    rows.push(['Рођен:', p.born || 'није поуздано познато']);
    if (p.father) rows.push(['Отац:', `${P[p.father].mainTitle} ${P[p.father].name}`]);
    if (p.mother) rows.push(['Мајка:', p.mother]);
    if (p.zaduzbine.length) {
      const list = p.zaduzbine.slice().sort((a, b) => M[a].builtYear - M[b].builtYear);
      rows.push(['Задужбине:', list.map((z) => `${M[z].name} (${M[z].built})`).join(', ')]);
    }
    if (p.successor) rows.push(['Наследник:', P[p.successor].name]);

    return el('article', { class: 'card info-card', id: 'card-' + id },
      p.image ? el('img', { src: imgSrc(p.image), alt: `${p.name} – ${p.imageNote}`, loading: 'lazy' }) : null,
      el('div', null,
        el('h3', null, order >= 0 ? el('span', { class: 'badge' }, order + 1) : null, p.name),
        p.other ? el('p', { class: 'other' }, p.other) : null,
        el('dl', null, rows.map(([k, v]) => [el('dt', null, k), el('dd', null, v)])),
        p.facts && p.facts.length ? el('ul', null, p.facts.map((f) => el('li', null, f))) : null,
        p.image ? el('p', { class: 'credit' }, `${p.imageNote[0].toUpperCase()}${p.imageNote.slice(1)}. `, credit(p.image, true)) : null));
  }

  function monasteryCard(id) {
    const m = M[id];
    return el('article', { class: 'card info-card wide', id: 'card-m-' + id },
      m.image ? el('img', { src: imgSrc(m.image), alt: m.name, loading: 'lazy' }) : null,
      el('div', null,
        el('h3', null, m.name),
        el('dl', null,
          el('dt', null, 'Где:'), el('dd', null, m.place),
          el('dt', null, 'Ктитор:'), el('dd', null, ktitorText(m)),
          el('dt', null, 'Време градње:'), el('dd', null, m.built)),
        el('ul', null, el('li', null, m.fact)),
        m.image ? el('p', { class: 'credit' }, credit(m.image, true)) : null));
  }

  let learnBuilt = false;
  function buildLearn() {
    if (learnBuilt) return;
    learnBuilt = true;
    $('family-tree').replaceChildren(el('ul', null, treeNode('nemanja')));
    $('tab-rulers').replaceChildren(...RULERS.concat('sava').map(personCard));
    $('tab-monasteries').replaceChildren(...Object.keys(M)
      .sort((a, b) => M[a].builtYear - M[b].builtYear)
      .map(monasteryCard));
  }

  function selectTab(name) {
    document.querySelectorAll('[data-tab]').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
  }

  function openLearn() {
    buildLearn();
    selectTab('tree');
    go('learn');
  }

  function openCard(id) {
    selectTab('rulers');
    const card = $('card-' + id);
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    card.classList.remove('flash');
    void card.offsetWidth;
    card.classList.add('flash');
  }

  // ---------- Времеплов ----------

  const Vremeplov = window.Vremeplov;
  // Црвеном се истичу догађаји из времена Немањића (и сви о којима се пита у главној игри).
  const nemanjic = (e) => ['nemanjici', 'dusan'].includes(e.topic) || Quiz.TIMELINE_IDS.includes(e.id);

  let timelineBuilt = false;
  function buildTimeline() {
    if (timelineBuilt) return;
    timelineBuilt = true;
    const sections = Vremeplov.sections();
    // Скок на век, тако да наслов века не остане испод траке са вековима (која може имати два реда).
    const jump = (c) => window.scrollTo({
      top: $('vek-' + c).getBoundingClientRect().top + window.scrollY - $('timeline-jump').offsetHeight - 8,
      behavior: 'smooth'
    });
    $('timeline-jump').replaceChildren(...sections.map(({ c }) =>
      el('button', { class: 'chip-btn', 'aria-label': `${c}. век`, onclick: () => jump(c) }, Vremeplov.ROMAN[c])));
    $('timeline').replaceChildren(...sections.map(({ c, events }) =>
      el('section', { class: 'card timeline-century', id: 'vek-' + c },
        el('h3', null, `${Vremeplov.ROMAN[c]} век `, el('span', { class: 'timeline-span' }, `${(c - 1) * 100 + 1}–${c * 100}.`)),
        el('ol', { class: 'timeline-list' }, events.map((e) =>
          el('li', { class: ['timeline-item', e.band && 'band', nemanjic(e) && 'nemanjic'].filter(Boolean).join(' ') },
            el('span', { class: 'timeline-year' }, Vremeplov.label(e)),
            el('span', { class: 'timeline-text' },
              Vremeplov.capitalize(e.text),
              e.note ? el('small', { class: 'timeline-note' }, Vremeplov.sentence(e.note)) : null)))))));
  }

  function openTimeline() {
    buildTimeline();
    go('vremeplov');
  }

  // ---------- Извори ----------

  function openCredits() {
    const labels = {};
    Object.values(P).forEach((p) => { if (p.image) labels[p.image] = p.name; });
    Object.values(M).forEach((m) => { if (m.image) labels[m.image] = m.name; });
    Object.entries(CREDITS).forEach(([key, c]) => { if (c.label) labels[key] = c.label; });
    $('credits-list').replaceChildren(...Object.keys(CREDITS).map((key) =>
      el('li', null,
        el('img', { src: imgSrc(key), alt: '', loading: 'lazy' }),
        el('span', null, el('strong', null, labels[key] || key), credit(key, true)))));
    go('credits');
  }

  // ---------- Најбољи резултати ----------

  let board = 'main';

  const BOARD_HINTS = {
    takmicenje: 'Тестови са такмичења немају сви исти највећи број поена, па је боље место са већим делом освојених поена, '
      + 'а кад је он исти – брже урађен тест. Резултати се чувају само на овом уређају.'
  };
  const BOARD_EMPTY = {
    duel: 'Још нема резултата из двобоја. Изазови некога на ⚔️ двобој!',
    takmicenje: 'Још нема резултата са такмичења. Реши први тест!'
  };

  function renderBoard() {
    document.querySelectorAll('[data-board]').forEach((b) => b.classList.toggle('active', b.dataset.board === board));
    $('scores-hint').textContent = BOARD_HINTS[board]
      || 'Боље је место са више поена, а кад је поена исто – брже урађена игра. Резултати се чувају само на овом уређају.';
    $('scores-board').replaceChildren(scoreTable(readScores(board), null, BOARD_EMPTY[board]));
  }

  function openScores() {
    renderBoard();
    go('scores');
  }

  // ---------- Име и слика играча ----------

  let draftAvatar = null;
  let profileBack = 'home';

  function renderDraft() {
    $('profile-avatar').replaceChildren(avatarNode(draftAvatar));
    $('profile-remove').hidden = !draftAvatar;
  }

  // `back` је екран на који се враћа после чувања (нпр. двобој, кад је име потребно).
  function openProfile(back) {
    profileBack = back || 'home';
    draftAvatar = player.avatar;
    $('profile-name').value = player.name;
    renderDraft();
    go('profile');
  }

  // Слика се исече у квадрат и умањи, да у прегледачу заузме само неколико килобајта.
  function readAvatar(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const size = Scores.AVATAR_SIZE;
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Слика не може да се учита.'));
      };
      img.src = url;
    });
  }

  $('profile-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    readAvatar(file)
      .then((src) => {
        draftAvatar = src;
        renderDraft();
      })
      .catch(() => window.alert('Ова слика не може да се отвори. Изабери другу слику.'));
  });

  $('profile-name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveProfile();
  });

  function saveProfile() {
    player = { name: Scores.cleanName($('profile-name').value), avatar: draftAvatar };
    if (!save(PLAYER_KEY, JSON.stringify(player))) {
      window.alert('Име и слика не могу да се сачувају на овом уређају, па важе само док је игра отворена.');
    }
    go(profileBack);
  }

  // ---------- Двобој ----------
  // Играч прави тест на серверу и шаље код другом играчу. Свако игра кад стигне,
  // а резултат противника види се кад и сам заврши. Питања и започета игра чувају се
  // у прегледачу док се игра не заврши, па игра може да се настави и после затварања странице.

  const readDuels = () => Dvoboj.parseDuels(load(DUELS_KEY), Date.now());
  const writeDuels = (list) => save(DUELS_KEY, JSON.stringify(list));
  const findDuel = (code) => readDuels().find((d) => d.code === code) || null;
  const rivalOf = (d) => d.players[1 - d.seat];
  const playable = (d) => !d.players[d.seat].result && !!d.questions;

  // Мења двобој и одмах га чува; враћа измењени двобој или null ако га више нема.
  function updateDuel(code, change) {
    const list = readDuels();
    const d = list.find((x) => x.code === code);
    if (!d) return null;
    change(d);
    writeDuels(list);
    return d;
  }

  function removeDuel(code) {
    writeDuels(readDuels().filter((d) => d.code !== code));
  }

  // Нов двобој из одговора сервера (направљен или прихваћен), са питањима за игру.
  function addDuel(data, token) {
    const v = data.duel;
    const d = {
      code: data.code, token, seat: data.seat, mode: v.mode, max: v.max, created: v.created, expires: v.expires,
      added: Date.now(), players: v.players, questions: data.questions, progress: null, sent: false, news: false
    };
    return writeDuels([d].concat(readDuels().filter((x) => x.code !== d.code))) && !!findDuel(d.code);
  }

  // Свој резултат у двобоју: важи први који се забележи, а улази и на табелу најбољих из двобоја.
  function recordResult(code, entry) {
    let fresh = false;
    const d = updateDuel(code, (x) => {
      const mine = x.players[x.seat];
      if (!mine.result) {
        mine.result = Dvoboj.cleanResult(entry, x.max);
        fresh = !!mine.result;
      }
      if (mine.result) {
        x.progress = null;
        x.questions = null;
      }
    });
    const table = readScores('duel');
    if (!fresh) {
      const mark = table.find((x) => x.code === code) || null;
      return { table, rank: table.indexOf(mark) + 1, mark };
    }
    const rival = rivalOf(d);
    const mark = Object.assign({}, entry, {
      mode: d.mode, code, opponent: rival ? rival.name : null, theirs: rival ? rival.result : null
    });
    const added = Scores.addScore(table, mark);
    writeScores('duel', added.table);
    return { table: added.table, rank: added.rank, mark };
  }

  // Кад се сазна ко је противник и колико је освојио, допуњује се и табела најбољих из двобоја.
  function updateDuelScore(d) {
    const rival = rivalOf(d);
    const table = readScores('duel');
    const x = table.find((s) => s.code === d.code);
    if (!x || !rival) return;
    const theirs = rival.result || null;
    if (x.opponent === rival.name && JSON.stringify(x.theirs) === JSON.stringify(theirs)) return;
    x.opponent = rival.name;
    x.theirs = theirs;
    writeScores('duel', table);
  }

  // Започет двобој добија резултат и кад се не заврши на екрану: кад је одговорено на сва
  // питања, а страница затворена, или кад истекне 15 минута (рачунају се поени освојени до тада).
  function settleDuels() {
    const now = Date.now();
    const playing = current === 'quiz' ? state.duel : null;
    readDuels().forEach((d) => {
      const p = d.progress;
      if (!p || d.code === playing || !playable(d)) return;
      const end = p.ended || p.started + Scores.TIME_LIMIT_MS;
      if (!p.ended && now < end) return;
      recordResult(d.code, {
        name: player.name, avatar: player.avatar, points: p.points, max: d.max,
        ms: Math.min(Scores.TIME_LIMIT_MS, end - p.started), date: end, timeUp: !p.ended
      });
    });
  }

  // Захтев серверу; грешка има `offline`, `status` и `missing` (двобоја више нема на серверу).
  async function duelApi(body, code) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    let response;
    let data = null;
    try {
      response = await fetch(body ? DUEL_API : `${DUEL_API}?code=${code}`, body
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal }
        : { cache: 'no-store', signal: ctrl.signal });
      data = await response.json().catch(() => null);
    } catch (e) {
      throw Object.assign(new Error('Нема интернета или сервер не одговара. Покушај поново.'), { offline: true });
    } finally {
      clearTimeout(timer);
    }
    if (response.ok && data) return data;
    throw Object.assign(new Error((data && data.error) || 'Сервер тренутно не ради. Покушај мало касније.'),
      { status: response.status, missing: !!(data && data.missing) });
  }

  let syncing = null;
  let syncAgain = false;

  // Шаље свој резултат ако још није стигао на сервер и проверава шта је урадио противник.
  function syncDuels() {
    settleDuels();
    if (syncing) {
      syncAgain = true;
      return syncing;
    }
    syncing = (async () => {
      for (const d of readDuels()) {
        const mine = d.players[d.seat].result;
        const rival = rivalOf(d);
        const send = mine && !d.sent;
        if (!send && rival && rival.result) continue;
        try {
          const data = await duelApi(send ? Object.assign({ action: 'result', code: d.code, token: d.token }, mine) : null, d.code);
          const next = updateDuel(d.code, (x) => Dvoboj.applyView(x, data.duel));
          if (next) updateDuelScore(next);
        } catch (error) {
          if (error.missing) removeDuel(d.code);
          // Резултат који сервер одбије не шаље се поново.
          else if (send && (error.status === 400 || error.status === 403)) updateDuel(d.code, (x) => { x.sent = true; });
          else break;
        }
      }
    })().finally(() => {
      syncing = null;
      if (syncAgain) {
        syncAgain = false;
        syncDuels();
      }
      refreshDuelViews();
    });
    return syncing;
  }

  // Освежава оно што је на екрану кад стигну нови подаци са сервера.
  function refreshDuelViews() {
    if (current === 'home') renderHome();
    else if (current === 'duel') renderDuels();
    else if (current === 'scores' && board === 'duel') renderBoard();
    else if (current === 'end' && state.duel) {
      renderEndDuel();
      const table = readScores('duel');
      $('end-board').replaceChildren(scoreTable(table, table.find((x) => x.code === state.duel)));
    }
  }

  let invite = null;
  let duelBusy = false;

  function duelMsg(text, cls) {
    const box = $('duel-msg');
    box.hidden = !text;
    box.textContent = text || '';
    box.className = `duel-msg${cls ? ` ${cls}` : ''}`;
  }

  // Противник треба да зна с ким игра, па двобој тражи име.
  function needName() {
    if (player.name) return true;
    window.alert('Пре двобоја упиши своје име или надимак, да противник зна с ким игра.');
    openProfile('duel');
    return false;
  }

  function openDuel() {
    invite = null;
    duelMsg('');
    go('duel');
    syncDuels();
  }

  async function createDuel(mode) {
    if (duelBusy || !needName()) return;
    duelBusy = true;
    duelMsg('⏳ Прави се тест…');
    const token = Dvoboj.newToken();
    try {
      const data = await duelApi({ action: 'create', mode, name: player.name, token });
      if (!addDuel(data, token)) return duelMsg('Двобој не може да се сачува у овом прегледачу.', 'bad');
      duelMsg(`✅ Двобој је спреман! Пошаљи код ${Dvoboj.formatCode(data.code)} ономе кога изазиваш, па играј кад желиш.`, 'ok');
      renderDuels(data.code);
    } catch (error) {
      duelMsg(error.message, 'bad');
    } finally {
      duelBusy = false;
    }
  }

  // Код откуцан на екрану или стигао у линку ?dvoboj=КОД.
  async function openCode(text) {
    const code = Dvoboj.normalizeCode(text);
    if (!code) return duelMsg('Код двобоја има шест цифара, нпр. 482 913.', 'bad');
    if (findDuel(code)) {
      invite = null;
      duelMsg('');
      return renderDuels(code);
    }
    if (duelBusy) return;
    duelBusy = true;
    duelMsg('⏳ Тражи се двобој…');
    try {
      const data = await duelApi(null, code);
      // Тајни знак се прави једном по позиву, да поновљен покушај (нпр. кад пукне веза) уђе на исто место.
      invite = { duel: data.duel, token: Dvoboj.newToken() };
      duelMsg('');
      $('duel-code').value = '';
      renderInvite();
      $('duel-invite').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (error) {
      duelMsg(error.message, 'bad');
    } finally {
      duelBusy = false;
    }
  }

  function renderInvite() {
    const box = $('duel-invite');
    box.hidden = !invite;
    if (!invite) return box.replaceChildren();
    const v = invite.duel;
    box.replaceChildren(...[
      el('h3', null, `⚔️ ${v.players[0].name} те изазива на двобој!`),
      el('p', { class: 'duel-meta' }, `${MODE_LABELS[v.mode]} · код ${Dvoboj.formatCode(v.code)}`),
      v.players[1]
        ? el('p', { class: 'duel-verdict bad' }, 'Овај двобој је већ прихватио неко други.')
        : [
          el('p', null, 'Имаш један покушај и 15 минута. Кад обоје завршите, видећете ко има бољи резултат.'),
          el('button', { class: 'btn btn-primary btn-big', type: 'button', onclick: joinDuel }, '⚔️ Прихвати и играј')
        ],
      el('button', { class: 'btn btn-link', type: 'button', onclick: () => { invite = null; renderInvite(); } }, 'Не сада')
    ].flat());
  }

  async function joinDuel() {
    if (!invite || duelBusy || !needName()) return;
    duelBusy = true;
    duelMsg('⏳ Улази се у двобој…');
    try {
      const data = await duelApi({ action: 'join', code: invite.duel.code, name: player.name, token: invite.token });
      if (!addDuel(data, invite.token)) return duelMsg('Двобој не може да се сачува у овом прегледачу.', 'bad');
      invite = null;
      renderInvite();
      duelMsg('');
      playDuel(data.code);
    } catch (error) {
      duelMsg(error.message, 'bad');
      if (error.missing || error.status === 409) {
        invite = null;
        renderInvite();
      }
    } finally {
      duelBusy = false;
    }
  }

  // Почиње или наставља игру; време тече од првог почетка, и кад се игра напусти.
  function playDuel(code) {
    settleDuels();
    const d = findDuel(code);
    if (!d || !playable(d)) return renderDuels(code);
    const progress = d.progress || { index: 0, points: 0, started: Date.now(), ended: 0 };
    if (progress.index >= d.questions.length) return renderDuels(code);
    if (!d.progress) updateDuel(code, (x) => { x.progress = progress; });
    startGame(d.mode, { code, questions: d.questions, progress });
  }

  // Позив иде као линк са кодом; где дељење не постоји, позив се копира.
  async function shareDuel(code) {
    const d = findDuel(code);
    if (!d) return;
    const url = `${location.origin}${location.pathname}?dvoboj=${code}`;
    const text = `⚔️ ${d.players[0].name} те изазива на двобој у квизу „Немањићи“ (${MODE_LABELS[d.mode]}). Код двобоја: ${Dvoboj.formatCode(code)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Двобој – Немањићи', text, url });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      if (current === 'duel') duelMsg('📋 Позив је копиран – налепи га у поруку.', 'ok');
      else window.alert('📋 Позив је копиран – налепи га у поруку.');
    } catch (e) {
      window.prompt('Копирај позив и пошаљи га:', `${text} ${url}`);
    }
  }

  function side(name, result, note, win) {
    return el('div', { class: `side${win ? ' win' : ''}` },
      el('strong', null, name),
      result
        ? [el('span', { class: 'side-pts' }, `${result.points}/${result.max}`),
          el('span', { class: 'side-time' }, `${result.timeUp ? '⏰' : '⏱'} ${Scores.formatTime(result.ms)}`)]
        : el('span', { class: 'side-note' }, note));
  }

  // Ти и противник једно поред другог; резултат противника види се тек кад и сам завршиш.
  function versus(d) {
    const mine = d.players[d.seat].result;
    const rival = rivalOf(d);
    const o = mine && rival && rival.result ? Dvoboj.outcome(mine, rival.result) : 0;
    const myNote = !d.questions ? '⚠️ Тест није сачуван на овом уређају' : d.progress ? '⏸ Игра је започета' : '▶ Твој ред';
    let theirNote = '⏳ Чека се да неко прихвати позив';
    if (rival) theirNote = rival.result ? '✅ Завршено – резултат видиш кад и ти завршиш' : '⏳ Још није завршено';
    return el('div', { class: 'versus' },
      side('Ти', mine, myNote, o > 0),
      el('span', { class: 'vs', 'aria-hidden': 'true' }, '⚔️'),
      side(rival ? rival.name : '?', mine && rival ? rival.result : null, theirNote, o < 0));
  }

  function verdict(d) {
    const mine = d.players[d.seat].result;
    const rival = rivalOf(d);
    if (!mine || !rival || !rival.result) return null;
    const o = Dvoboj.outcome(mine, rival.result);
    const why = o && mine.points === rival.result.points ? ' Поена је исто, па одлучује брже време.' : '';
    if (o > 0) return el('p', { class: 'duel-verdict ok' }, `🏆 Победа! Имаш бољи резултат.${why}`);
    if (o < 0) return el('p', { class: 'duel-verdict bad' }, `💪 Бољи резултат има ${rival.name}.${why} Следећи пут ће бити боље!`);
    return el('p', { class: 'duel-verdict part' }, '🤝 Нерешено – исто поена и исто време!');
  }

  const shareButton = (d) => el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => shareDuel(d.code) },
    '📤 Пошаљи позив');

  function duelItem(d, focus) {
    const p = d.progress;
    const actions = [];
    if (playable(d)) {
      const left = p ? Scores.TIME_LIMIT_MS - (Date.now() - p.started) : 0;
      actions.push(el('button', { class: 'btn btn-primary', type: 'button', onclick: () => playDuel(d.code) },
        p ? `▶ Настави (још ${Scores.formatTime(left, true)})` : '▶ Играј'));
    }
    if (d.seat === 0 && !rivalOf(d)) actions.push(shareButton(d));
    return el('li', { class: `duel-item${d.news ? ' new' : ''}${focus ? ' flash' : ''}` },
      el('p', { class: 'duel-meta' },
        `${MODE_LABELS[d.mode]} · код ${Dvoboj.formatCode(d.code)} · ${new Date(d.added).toLocaleDateString('sr-Cyrl')}`),
      versus(d),
      verdict(d),
      actions.length ? el('div', { class: 'duel-actions' }, actions) : null);
  }

  // `focus` је код двобоја који се истиче (нпр. управо направљен).
  function renderDuels(focus) {
    settleDuels();
    renderInvite();
    $('duel-player').replaceChildren(player.name
      ? el('p', null, 'Играш као ', el('strong', null, player.name), ' · ',
        el('button', { class: 'btn-inline', type: 'button', 'data-action': 'duel-profile' }, 'промени'))
      : el('p', null, 'Пре двобоја ',
        el('button', { class: 'btn-inline', type: 'button', 'data-action': 'duel-profile' }, 'упиши своје име'),
        ', да противник зна с ким игра.'));
    const list = readDuels();
    $('duel-list').replaceChildren(list.length
      ? el('ul', { class: 'duel-list' }, list.map((d) => duelItem(d, d.code === focus)))
      : el('p', { class: 'hint' }, 'Још немаш ниједан двобој. Направи нови и изазови некога!'));
    const item = focus && $('duel-list').querySelector('.flash');
    if (item) item.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // Нов резултат противника је виђен чим се прикаже.
    if (list.some((d) => d.news)) {
      list.forEach((d) => { d.news = false; });
      writeDuels(list);
    }
  }

  // Двобој на екрану после игре: ко је бољи, или ко још није завршио.
  function renderEndDuel() {
    const box = $('end-duel');
    const d = state.duel ? findDuel(state.duel) : null;
    box.hidden = !d;
    if (!d) return box.replaceChildren();
    const rival = rivalOf(d);
    let note = null;
    if (!rival) note = 'Кад неко прихвати позив и заврши игру, видећеш ко има бољи резултат.';
    else if (!rival.result) note = `Чим ${rival.name} заврши игру, видећеш ко има бољи резултат.`;
    box.replaceChildren(...[
      el('p', { class: 'duel-meta' }, `${MODE_LABELS[d.mode]} · код ${Dvoboj.formatCode(d.code)}`),
      versus(d),
      verdict(d),
      note ? el('p', { class: 'hint' }, note) : null,
      !d.sent && !syncing ? el('p', { class: 'hint' }, '📡 Резултат још није послат. Биће послат сам чим веза са сервером проради.') : null,
      d.seat === 0 && !rival ? el('div', { class: 'duel-actions' }, shareButton(d)) : null
    ].filter(Boolean));
    if (d.news) updateDuel(d.code, (x) => { x.news = false; });
  }

  // Број двобоја који чекају играча: нов резултат противника или игра која може да се игра.
  function duelsToSee() {
    settleDuels();
    return readDuels().filter((d) => d.news || playable(d)).length;
  }

  // Док је на екрану двобој, повремено се провери да ли је противник завршио.
  setInterval(() => {
    if (document.visibilityState === 'visible' && (current === 'duel' || (current === 'end' && state.duel))) syncDuels();
  }, 30 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && current !== 'quiz') syncDuels();
  });
  window.addEventListener('online', () => {
    if (current !== 'quiz') syncDuels();
  });

  $('duel-code').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') openCode($('duel-code').value);
  });

  // ---------- Догађаји ----------

  const ACTIONS = {
    start: () => startGame('main'),
    bonus: () => startGame('bonus'),
    learn: openLearn,
    timeline: openTimeline,
    credits: openCredits,
    scores: openScores,
    profile: () => openProfile(),
    duel: openDuel,
    'duel-main': () => createDuel('main'),
    'duel-bonus': () => createDuel('bonus'),
    'duel-open': () => openCode($('duel-code').value),
    'duel-profile': () => openProfile('duel'),
    'pick-photo': () => $('profile-file').click(),
    'remove-photo': () => {
      draftAvatar = null;
      renderDraft();
    },
    'save-profile': saveProfile,
    home: () => go('home'),
    quit: quitGame,
    next: nextQuestion,
    check: checkAnswer,
    contest: () => go('tk-start'),
    'tk-new': newContest,
    'tk-resume': resumeContest,
    'tk-scores': () => {
      board = 'takmicenje';
      openScores();
    },
    'tk-quit': () => go('home'),
    'tk-prev': () => goToTask(tk.test.index - 1),
    'tk-next': () => (tk.test.index + 1 < tk.items.length ? goToTask(tk.test.index + 1) : submitContest()),
    'tk-unknown': markUnknown,
    'tk-answer': answerAnyway,
    'tk-submit': submitContest
  };

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (btn && ACTIONS[btn.dataset.action]) ACTIONS[btn.dataset.action]();
    const tab = e.target.closest('[data-tab]');
    if (tab) selectTab(tab.dataset.tab);
    const boardTab = e.target.closest('[data-board]');
    if (boardTab) {
      board = boardTab.dataset.board;
      renderBoard();
    }
  });

  history.replaceState({ screen: 'home' }, '');
  show('home');

  // Позив за двобој стиже као линк ?dvoboj=КОД; код се уклања из адресе, да се позив не отвара поново.
  const params = new URLSearchParams(location.search);
  if (params.has('dvoboj')) {
    const code = params.get('dvoboj');
    params.delete('dvoboj');
    const rest = params.toString();
    history.replaceState({ screen: 'home' }, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`);
    openDuel();
    openCode(code);
  } else {
    syncDuels();
  }

  // ---------- Игра без интернета ----------

  // Service worker ради само преко http(s), не кад се index.html отвори као фајл.
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(() => { $('offline-ready').hidden = false; })
      .catch((error) => console.warn('Игра није сачувана за рад без интернета:', error));
  }
})();
