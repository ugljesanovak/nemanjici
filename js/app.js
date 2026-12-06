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
  const pts = (n) => `${n} ${Tasks.pointsWord(n)}`;
  const SCORE_KEYS = { main: 'nemanjici-scores', bonus: 'nemanjici-bonus-scores' };
  const PLAYER_KEY = 'nemanjici-player';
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

  const readScores = (mode) => Scores.parseScores(load(SCORE_KEYS[mode]));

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

  // Табела најбољих резултата; `mark` је нови резултат који се истиче.
  function scoreTable(table, mark) {
    if (!table.length) return el('p', { class: 'hint' }, 'Још нема резултата. Одиграј игру и упиши се на табелу!');
    return el('ol', { class: 'board' }, table.map((x, i) =>
      el('li', { class: x === mark ? 'me' : null },
        el('span', { class: 'rank' }, ['🥇', '🥈', '🥉'][i] || `${i + 1}.`),
        avatarNode(x.avatar),
        el('span', { class: 'who' }, playerName(x.name),
          el('small', null, new Date(x.date).toLocaleDateString('sr-Cyrl'))),
        el('span', { class: 'pts' }, `${x.points}/${x.max}`),
        el('span', { class: 'time', title: x.timeUp ? 'Време је истекло' : null },
          `${x.timeUp ? '⏰' : '⏱'} ${Scores.formatTime(x.ms)}`))));
  }

  // ---------- Навигација ----------

  const SCREENS = ['home', 'quiz', 'end', 'learn', 'vremeplov', 'credits', 'scores', 'profile'];
  let current = 'home';

  function show(name) {
    // Игра напуштена пре краја (дугметом „назад“ или „прекини“) се не бележи.
    if (name !== 'quiz') stopTimer();
    SCREENS.forEach((s) => $('screen-' + s).classList.toggle('active', s === name));
    current = name;
    if (name === 'home') renderHome();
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
    show(['learn', 'vremeplov', 'credits', 'scores', 'profile'].includes(s) ? s : 'home');
  });

  function renderHome() {
    $('player-card').replaceChildren(avatarNode(player.avatar),
      el('span', { class: 'player-text' },
        player.name ? [el('small', null, 'Играш као'), el('strong', null, player.name)]
          : el('strong', null, 'Упиши своје име или надимак'),
        el('small', null, player.name ? 'Додирни да промениш име или слику.' : 'Ако желиш, додај и слику.')),
      el('span', { class: 'player-edit', 'aria-hidden': 'true' }, '✏️'));
  }

  // ---------- Игра ----------

  const state = {
    mode: 'main', questions: [], index: 0, points: 0, answered: false, review: [], view: null, map: null,
    started: 0, ended: 0, timeUp: false, timer: null
  };
  const labelsFor = (mode) => (mode === 'bonus' ? Bonus : Quiz).CATEGORY_LABELS;
  const kindOf = Tasks.kindOf;

  function startGame(mode) {
    try {
      state.questions = mode === 'bonus' ? Bonus.generateBonusRound() : Quiz.generateGame();
    } catch (error) {
      console.error('Неуспешно покретање квиза:', error);
      window.alert('Игра не може да се покрене јер нема довољно исправних питања. Провери податке о питањима.');
      return;
    }
    state.mode = mode;
    state.index = 0;
    state.points = 0;
    state.review = [];
    state.ended = 0;
    state.timeUp = false;
    state.questions.forEach((q) => {
      [q.image, q.explainImage].filter(Boolean).forEach((k) => { new Image().src = imgSrc(k); });
    });
    go('quiz');
    renderQuestion();
    startTimer();
  }

  // ---------- Време ----------

  // Време се рачуна од почетка игре, па је тачно и кад прегледач успори тајмер у позадини.
  const elapsed = () => Math.min(Scores.TIME_LIMIT_MS, (state.ended || Date.now()) - state.started);
  const timeLeft = () => Scores.TIME_LIMIT_MS - elapsed();

  function startTimer() {
    stopTimer();
    state.started = Date.now();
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

    $('q-number').textContent = `${state.mode === 'bonus' ? '⭐ Бонус' : 'Питање'} ${state.index + 1}/${total}`;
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
    if (pct >= 0.4) return '🙂 Добро је! Прочитај објашњења испод и пробај нову рунду.';
    return '💪 Не одустај! Свака нова рунда доноси нова питања.';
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
    go('end');

    $('end-title').textContent = state.timeUp ? '⏰ Време је истекло!' : bonus ? 'Крај бонус рунде!' : 'Крај игре!';
    $('end-menu-main').hidden = bonus;
    $('end-menu-bonus').hidden = !bonus;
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

    const { table, rank } = Scores.addScore(readScores(state.mode), entry);
    writeScores(state.mode, table);
    $('end-record').textContent = rank === 1 ? '🥇 Прво место на табели најбољих!'
      : rank ? `🏅 Твој резултат је на табели најбољих: ${rank}. место!`
        : `Овај резултат није међу ${Scores.TOP} најбољих. Покушај поново!`;
    $('end-board-title').textContent = `🏆 Најбољи резултати – ${bonus ? 'средњи век' : 'Немањићи'}`;
    $('end-board').replaceChildren(scoreTable(table, entry));

    const review = $('end-review');
    review.hidden = state.review.length === 0;
    $('end-review-list').replaceChildren(...state.review.map(reviewItem));
  }

  function quitGame() {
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

  function renderBoard() {
    document.querySelectorAll('[data-board]').forEach((b) => b.classList.toggle('active', b.dataset.board === board));
    $('scores-board').replaceChildren(scoreTable(readScores(board)));
  }

  function openScores() {
    renderBoard();
    go('scores');
  }

  // ---------- Име и слика играча ----------

  let draftAvatar = null;

  function renderDraft() {
    $('profile-avatar').replaceChildren(avatarNode(draftAvatar));
    $('profile-remove').hidden = !draftAvatar;
  }

  function openProfile() {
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
    go('home');
  }

  // ---------- Догађаји ----------

  const ACTIONS = {
    start: () => startGame('main'),
    bonus: () => startGame('bonus'),
    learn: openLearn,
    timeline: openTimeline,
    credits: openCredits,
    scores: openScores,
    profile: openProfile,
    'pick-photo': () => $('profile-file').click(),
    'remove-photo': () => {
      draftAvatar = null;
      renderDraft();
    },
    'save-profile': saveProfile,
    home: () => go('home'),
    quit: quitGame,
    next: nextQuestion,
    check: checkAnswer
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

  // ---------- Игра без интернета ----------

  // Service worker ради само преко http(s), не кад се index.html отвори као фајл.
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(() => { $('offline-ready').hidden = false; })
      .catch((error) => console.warn('Игра није сачувана за рад без интернета:', error));
  }
})();
