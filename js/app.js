// Кориснички интерфејс квиза о Немањићима.
(function () {
  'use strict';

  const P = window.PERSONS;
  const M = window.MONASTERIES;
  const CREDITS = window.IMAGE_CREDITS;
  const RULERS = window.RULER_ORDER;
  const Quiz = window.Quiz;
  const Bonus = window.Bonus;
  const BEST_KEYS = { main: 'nemanjici-best', bonus: 'nemanjici-bonus-best' };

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

  function readBest(mode) {
    try {
      const v = parseInt(localStorage.getItem(BEST_KEYS[mode]), 10);
      return Number.isFinite(v) ? v : null;
    } catch (e) {
      return null;
    }
  }

  function writeBest(mode, v) {
    try {
      localStorage.setItem(BEST_KEYS[mode], String(v));
    } catch (e) { /* localStorage није доступан */ }
  }

  // ---------- Навигација ----------

  const SCREENS = ['home', 'quiz', 'end', 'learn', 'credits'];
  let current = 'home';

  function show(name) {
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
    show(s === 'learn' || s === 'credits' ? s : 'home');
  });

  function renderHome() {
    const best = readBest('main');
    const bonusBest = readBest('bonus');
    const node = $('best-score');
    node.hidden = best === null && bonusBest === null;
    node.textContent = [
      best !== null ? `🏅 Твој најбољи резултат: ${best}/10` : '',
      bonusBest !== null ? `⭐ Бонус питања: ${bonusBest}/10` : ''
    ].filter(Boolean).join(' · ');
  }

  // ---------- Игра ----------

  const state = { mode: 'main', questions: [], index: 0, score: 0, answered: false, wrong: [] };
  const labelsFor = (mode) => (mode === 'bonus' ? Bonus : Quiz).CATEGORY_LABELS;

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
    state.score = 0;
    state.wrong = [];
    state.questions.forEach((q) => {
      [q.image, q.explainImage].filter(Boolean).forEach((k) => { new Image().src = imgSrc(k); });
    });
    go('quiz');
    renderQuestion();
  }

  function renderQuestion() {
    const q = state.questions[state.index];
    const total = state.questions.length;
    state.answered = false;

    $('q-number').textContent = `${state.mode === 'bonus' ? '⭐ Бонус' : 'Питање'} ${state.index + 1}/${total}`;
    $('q-score').textContent = `⭐ ${state.score}`;
    $('q-progress').style.width = `${(state.index / total) * 100}%`;

    const cat = labelsFor(state.mode)[q.category];
    $('q-category').textContent = `${cat.icon} ${cat.label}`;

    const fig = $('q-figure');
    fig.hidden = !q.image;
    if (q.image) {
      $('q-image').src = imgSrc(q.image);
      $('q-credit').replaceChildren(credit(q.image, false) || '');
    } else {
      $('q-image').removeAttribute('src');
    }

    $('q-text').textContent = q.text;

    const opts = $('q-options');
    // Дугачки одговори (реченице, низови догађаја) лакше се читају један испод другог.
    opts.classList.toggle('long', q.options.some((o) => o.length > 34));
    opts.replaceChildren(...q.options.map((o, i) =>
      el('button', { class: 'option', 'data-index': i, onclick: () => answer(i) },
        el('span', { class: 'key', 'aria-hidden': 'true' }, String(i + 1)),
        el('span', null, o))
    ));

    $('q-feedback').hidden = true;
    $('q-next').textContent = state.index + 1 < total ? 'Следеће питање →' : 'Погледај резултат 🏁';
    window.scrollTo(0, 0);
  }

  const PRAISE = ['Тачно! 🎉', 'Браво! ⭐', 'Одлично! 👏', 'Тако је! ✅', 'Супер! 🌟'];

  function answer(i) {
    if (state.answered) return;
    state.answered = true;
    const q = state.questions[state.index];
    const chosen = q.options[i];
    const ok = chosen === q.answer;
    if (ok) state.score++;
    else state.wrong.push({ q, chosen });

    $('q-options').querySelectorAll('.option').forEach((b, j) => {
      b.disabled = true;
      if (q.options[j] === q.answer) b.classList.add('correct');
      else if (j === i) b.classList.add('wrong');
      else b.classList.add('dim');
    });

    const verdict = $('q-verdict');
    verdict.className = 'verdict ' + (ok ? 'ok' : 'bad');
    verdict.textContent = ok
      ? PRAISE[Math.floor(Math.random() * PRAISE.length)]
      : `Нетачно 😕 Тачан одговор је: ${q.answer}`;
    $('q-explanation').textContent = q.explanation;

    const exImg = $('q-explain-img');
    const showEx = q.explainImage && q.explainImage !== q.image;
    exImg.hidden = !showEx;
    if (showEx) exImg.src = imgSrc(q.explainImage);
    if (q.image) $('q-credit').replaceChildren(credit(q.image, true) || '');

    $('q-score').textContent = `⭐ ${state.score}`;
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

  function endGame() {
    const total = state.questions.length;
    const score = state.score;
    const bonus = state.mode === 'bonus';
    go('end');

    $('end-title').textContent = bonus ? 'Крај бонус рунде!' : 'Крај игре!';
    $('end-menu-main').hidden = bonus;
    $('end-menu-bonus').hidden = !bonus;
    $('end-score').textContent = score;
    $('end-total').textContent = total;
    $('end-message').textContent = (bonus ? bonusEndMessage : endMessage)(score / total);

    const filled = Math.floor((score / total) * 5);
    $('end-stars').replaceChildren(...Array.from({ length: 5 }, (_, i) =>
      el('span', { class: i < filled ? '' : 'off', style: `animation-delay:${i * 0.12}s` }, '⭐')));

    const best = readBest(state.mode);
    const record = $('end-record');
    record.hidden = false;
    if (best === null || score > best) {
      writeBest(state.mode, score);
      record.textContent = best === null ? '' : '🌟 Нови рекорд!';
      record.hidden = best === null;
    } else {
      record.textContent = `Твој најбољи резултат${bonus ? ' у бонус питањима' : ''}: ${best}/10`;
    }

    const review = $('end-review');
    review.hidden = state.wrong.length === 0;
    $('end-review-list').replaceChildren(...state.wrong.map(({ q, chosen }) => {
      const img = q.image || q.explainImage;
      return el('li', null,
        img ? el('img', { src: imgSrc(img), alt: '' }) : null,
        el('p', { class: 'rq' }, q.text),
        el('p', { class: 'ra' },
          el('span', { class: 'yours' }, chosen), ' → ', el('span', { class: 'right' }, q.answer)),
        el('p', { class: 'rx' }, q.explanation));
    }));
  }

  function quitGame() {
    if (state.index === 0 && !state.answered) return go('home');
    if (window.confirm('Да ли желиш да прекинеш игру?')) go('home');
  }

  document.addEventListener('keydown', (e) => {
    if (current !== 'quiz' || state.answered || e.altKey || e.ctrlKey || e.metaKey) return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= 4) answer(n - 1);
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
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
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

  // ---------- Догађаји ----------

  const ACTIONS = {
    start: () => startGame('main'),
    bonus: () => startGame('bonus'),
    learn: openLearn,
    credits: openCredits,
    home: () => go('home'),
    quit: quitGame,
    next: nextQuestion
  };

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (btn && ACTIONS[btn.dataset.action]) ACTIONS[btn.dataset.action]();
    const tab = e.target.closest('[data-tab]');
    if (tab) selectTab(tab.dataset.tab);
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
