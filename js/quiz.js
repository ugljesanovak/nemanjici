// Генератор питања за квиз о Немањићима.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : root;
  const P = D.PERSONS;
  const M = D.MONASTERIES;
  const RULERS = D.RULER_ORDER;
  const PEOPLE = RULERS.concat('sava');
  const TITLES = ['велики жупан', 'краљ', 'цар'];
  const RELATIONS = ['отац', 'син', 'брат', 'деда', 'унук', 'стриц', 'синовац', 'прадеда', 'праунук'];

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // Прави питање са 4 понуђена одговора. `must` су погрешни одговори који сигурно улазе,
  // остали се насумично бирају из `pool`.
  function q(o) {
    const wrong = [];
    const add = (x) => {
      if (x && x !== o.answer && !wrong.includes(x) && wrong.length < 3) wrong.push(x);
    };
    shuffle(o.must || []).forEach(add);
    shuffle(o.pool || []).forEach(add);
    if (wrong.length < 3) return null;
    return {
      id: o.id,
      category: o.category,
      subject: o.subject,
      text: o.text,
      image: o.image || null,
      answer: o.answer,
      options: shuffle([o.answer].concat(wrong)),
      explanation: o.explanation,
      explainImage: o.explainImage || null
    };
  }

  const name = (id) => P[id].name;
  const gen = (id) => P[id].gen;
  const reignText = (titles) => titles.map((t) => `${t.title} (${t.from}–${t.to})`).join(', затим ');
  const fatherLabel = (id) => `${P[id].mainTitle} ${P[id].name}`;
  const ktitorNames = (m) => m.ktitor.map(name).join(' и ');

  function wrongTitleVariants(titles) {
    if (titles.length === 1) {
      return TITLES.filter((t) => t !== titles[0].title).map((t) => reignText([{ ...titles[0], title: t }]));
    }
    return [reignText(titles.map((t) => ({
      ...t, title: TITLES[(TITLES.indexOf(t.title) + 1) % TITLES.length]
    })))];
  }

  function ancestors(id) {
    const list = [];
    let f = P[id].father;
    while (f) {
      list.push(f);
      f = P[f].father;
    }
    return list;
  }

  function fullBrothers(a, b) {
    return a !== b && P[a].father && P[a].father === P[b].father && P[a].mother === P[b].mother;
  }

  // Шта је особа `a` особи `b`.
  function relation(a, b) {
    const up = ancestors(b).indexOf(a);
    if (up >= 0 && up < 3) return ['отац', 'деда', 'прадеда'][up];
    const down = ancestors(a).indexOf(b);
    if (down >= 0 && down < 3) return ['син', 'унук', 'праунук'][down];
    if (fullBrothers(a, b)) return 'брат';
    if (P[b].father && fullBrothers(a, P[b].father)) return 'стриц';
    if (P[a].father && fullBrothers(P[a].father, b)) return 'синовац';
    return null;
  }

  function lineage(top, bottom) {
    const chain = [bottom].concat(ancestors(bottom));
    const cut = chain.slice(0, chain.indexOf(top) + 1).reverse();
    return cut.map(name).join(' → ');
  }

  function explainRelation(a, b, rel) {
    const fa = P[a].father;
    const fb = P[b].father;
    switch (rel) {
      case 'отац':
      case 'син':
        return `${name(a)} је ${rel} ${gen(b)}.`;
      case 'деда':
      case 'прадеда':
        return `${name(a)} је ${rel} ${gen(b)}. Лоза: ${lineage(a, b)}.`;
      case 'унук':
      case 'праунук':
        return `${name(a)} је ${rel} ${gen(b)}. Лоза: ${lineage(b, a)}.`;
      case 'брат':
        return `${name(a)} и ${name(b)} су браћа – обојица су синови ${gen(fa)}.`;
      case 'стриц':
        return `${name(a)} је брат ${gen(fb)}, а ${name(fb)} је отац ${gen(b)}. Очев брат је стриц.`;
      case 'синовац':
        return `${name(a)} је син ${gen(fa)}, а ${name(fa)} је брат ${gen(b)}. Братов син је синовац.`;
      default:
        return '';
    }
  }

  // ---------- 1. Владавина и титуле ----------
  function vlastQuestions() {
    const out = [];
    RULERS.forEach((id) => {
      const p = P[id];
      out.push(q({
        id: 'vlast-kada-' + id,
        category: 'vlast',
        subject: id,
        text: `Када је владао ${p.name} и коју је титулу имао?`,
        answer: reignText(p.titles),
        must: [pick(wrongTitleVariants(p.titles))],
        pool: RULERS.filter((r) => r !== id).map((r) => reignText(P[r].titles)),
        explanation: `${p.name} је био ${reignText(p.titles)}.`,
        explainImage: p.image
      }));
      p.titles.forEach((t, i) => {
        out.push(q({
          id: `vlast-ko-${id}-${i}`,
          category: 'vlast',
          subject: id,
          text: `Ко је био ${t.title} од ${t.from}. до ${t.to}. године?`,
          answer: p.name,
          pool: RULERS.filter((r) => r !== id).map(name),
          explanation: `${p.name} је био ${reignText(p.titles)}.`,
          explainImage: p.image
        }));
      });
    });

    const fixed = [
      ['prvi-kralj', 'Ко је био први краљ из династије Немањића?', 'stefan',
        ['nemanja', 'radoslav', 'uros1', 'dusan', 'milutin'],
        'Стефан Првовенчани је крунисан за краља 1217. године – зато се зове Првовенчани.'],
      ['prvi-car', 'Ко је био први српски цар?', 'dusan',
        ['uros5', 'milutin', 'decanski', 'stefan', 'uros1'],
        'Стефан Душан је крунисан за цара 1346. године у Скопљу.'],
      ['poslednji', 'Ко је био последњи владар из династије Немањића?', 'uros5',
        ['dusan', 'decanski', 'milutin', 'dragutin'],
        'Стефан Урош V (Урош Нејаки) владао је до 1371. године и био је последњи Немањић на престолу.'],
      ['arhiepiskop', 'Ко је био први српски архиепископ?', 'sava',
        ['nemanja', 'stefan', 'vladislav', 'radoslav'],
        'Свети Сава је постао први српски архиепископ 1219. године.'],
      ['zakonik', 'Који владар је донео чувени законик 1349. године?', 'dusan',
        ['milutin', 'uros5', 'decanski', 'stefan'],
        'Душанов законик донет је 1349. године у Скопљу.']
    ];
    fixed.forEach(([key, text, ans, others, expl]) => {
      out.push(q({
        id: 'vlast-' + key, category: 'vlast', subject: ans, text,
        answer: name(ans), pool: others.map(name), explanation: expl, explainImage: P[ans].image
      }));
    });

    out.push(q({
      id: 'vlast-titula-nemanja', category: 'vlast', subject: 'nemanja',
      text: 'Коју титулу је имао Стефан Немања?',
      answer: 'велики жупан', pool: ['краљ', 'цар', 'кнез', 'деспот'],
      explanation: 'Стефан Немања је био велики жупан (1166–1196). Први краљ из династије Немањића био је његов син Стефан.',
      explainImage: P.nemanja.image
    }));
    out.push(q({
      id: 'vlast-godina-kralj', category: 'vlast', subject: 'stefan',
      text: 'Које године је Стефан Првовенчани крунисан за краља?',
      answer: '1217.', pool: ['1196.', '1219.', '1228.', '1166.', '1243.'],
      explanation: 'Стефан је 1217. године постао први краљ из династије Немањића.', explainImage: P.stefan.image
    }));
    out.push(q({
      id: 'vlast-godina-car', category: 'vlast', subject: 'dusan',
      text: 'Које године је Стефан Душан крунисан за цара?',
      answer: '1346.', pool: ['1331.', '1349.', '1355.', '1371.', '1321.'],
      explanation: 'Душан је био краљ од 1331, а 1346. године крунисан је за цара у Скопљу.', explainImage: P.dusan.image
    }));
    return out;
  }

  // ---------- 2. Рођење ----------
  function rodjenjeQuestions() {
    const out = [];
    const known = PEOPLE.filter((id) => P[id].bornYear);
    const far = (id) => known.filter((o) => Math.abs(P[o].bornYear - P[id].bornYear) >= 10);
    known.forEach((id) => {
      const p = P[id];
      out.push(q({
        id: 'rodj-kada-' + id, category: 'rodjenje', subject: id,
        text: `Када је рођен ${p.name}?`,
        answer: p.born,
        pool: far(id).map((o) => P[o].born),
        explanation: `${p.name} је рођен ${p.born} године.`,
        explainImage: p.image
      }));
      out.push(q({
        id: 'rodj-ko-' + id, category: 'rodjenje', subject: id,
        text: `Ко је рођен ${p.born} године?`,
        answer: p.name,
        pool: far(id).map(name),
        explanation: `${p.name} је рођен ${p.born} године.`,
        explainImage: p.image
      }));
    });
    // Ко је најстарији од четворице?
    for (let k = 0; k < 6; k++) {
      const group = [];
      shuffle(known).forEach((id) => {
        if (group.length < 4 && group.every((g) => Math.abs(P[g].bornYear - P[id].bornYear) >= 10)) group.push(id);
      });
      if (group.length < 4) continue;
      const oldest = group.reduce((a, b) => (P[a].bornYear < P[b].bornYear ? a : b));
      out.push(q({
        id: 'rodj-najstariji-' + group.slice().sort().join('-'), category: 'rodjenje', subject: oldest,
        text: 'Ко је од њих рођен најраније?',
        answer: name(oldest),
        must: group.filter((g) => g !== oldest).map(name),
        explanation: group
          .slice()
          .sort((a, b) => P[a].bornYear - P[b].bornYear)
          .map((g) => `${name(g)} – ${P[g].born}`)
          .join('; '),
        explainImage: P[oldest].image
      }));
    }
    return out;
  }

  // ---------- 3. Отац и његова титула ----------
  function otacQuestions() {
    const fathers = RULERS.filter((id) => PEOPLE.some((c) => P[c].father === id));
    return PEOPLE.filter((id) => P[id].father).map((id) => {
      const f = P[id].father;
      const held = P[f].titles.map((t) => t.title);
      const wrongTitle = TITLES.filter((t) => !held.includes(t)).map((t) => `${t} ${name(f)}`);
      return q({
        id: 'otac-' + id, category: 'otac', subject: id,
        text: `Ко је био отац ${gen(id)} и коју је титулу имао?`,
        answer: fatherLabel(f),
        must: [pick(wrongTitle)],
        pool: fathers.filter((x) => x !== f && x !== id).map(fatherLabel),
        explanation: `${name(id)} је син ${gen(f)}, који је био ${reignText(P[f].titles)}.`,
        explainImage: P[f].image
      });
    });
  }

  // ---------- 4. Задужбине ----------
  function zaduzbinaQuestions() {
    const out = [];
    const mIds = Object.keys(M);
    RULERS.forEach((id) => {
      const own = P[id].zaduzbine;
      if (!own.length) return;
      const m = pick(own);
      out.push(q({
        id: 'zad-koja-' + id, category: 'zaduzbina', subject: id,
        text: `Коју задужбину је подигао ${name(id)}?`,
        answer: M[m].name,
        pool: mIds.filter((x) => !own.includes(x)).map((x) => M[x].name),
        explanation: `Задужбине ${gen(id)}: ${own.map((x) => `${M[x].name} (${M[x].built})`).join(', ')}.`,
        explainImage: M[m].image || P[id].image
      }));
    });

    const withRuler = mIds.filter((x) => M[x].ktitor.length);
    withRuler.forEach((x) => {
      const m = M[x];
      const plural = m.ktitor.length > 1;
      const verb = plural ? (m.verbPl || 'подигли') : (m.verb || 'подигао');
      const farYears = withRuler.filter((o) => Math.abs(M[o].builtYear - m.builtYear) >= 8);
      const others = withRuler.filter((o) => !M[o].ktitor.some((k) => m.ktitor.includes(k)));
      const combo = (k, b) => `${k}, ${b}`;
      out.push(q({
        id: 'zad-ko-kada-' + x, category: 'zaduzbina', subject: x,
        text: `Ко је ${m.verb || 'подигао'} ${m.acc} и када?`,
        answer: combo(ktitorNames(m), m.built),
        must: [
          combo(ktitorNames(m), M[pick(farYears)].built),
          combo(ktitorNames(M[pick(others)]), m.built)
        ],
        pool: others.map((o) => combo(ktitorNames(M[o]), M[o].built)),
        explanation: `${ktitorNames(m)} ${plural ? 'су' : 'је'} ${verb} ${m.acc} ${m.built} године. ${m.fact}`,
        explainImage: m.image
      }));
      out.push(q({
        id: 'zad-kada-' + x, category: 'zaduzbina', subject: x,
        text: `Када ${plural ? 'су' : 'је'} ${ktitorNames(m)} ${verb} ${m.acc}?`,
        answer: m.built,
        pool: farYears.map((o) => M[o].built),
        explanation: `${m.name} (${m.place}) – ${m.built} ${m.fact}`,
        explainImage: m.image
      }));
    });
    return out;
  }

  // ---------- 5. Владарско стабло и родбина ----------
  function stabloQuestions() {
    const out = [];
    PEOPLE.forEach((a) => {
      PEOPLE.forEach((b) => {
        const rel = relation(a, b);
        if (!rel) return;
        out.push(q({
          id: `stablo-rel-${a}-${b}`, category: 'stablo', subject: a,
          text: `Допуни реченицу: ${name(a)} је ___ ${gen(b)}.`,
          answer: rel,
          pool: RELATIONS,
          explanation: explainRelation(a, b, rel),
          explainImage: P[a].image
        }));
      });
    });

    PEOPLE.forEach((id) => {
      const anc = ancestors(id);
      if (anc.length >= 2) {
        out.push(q({
          id: 'stablo-deda-' + id, category: 'stablo', subject: id,
          text: `Ко је био деда ${gen(id)}?`,
          answer: name(anc[1]),
          must: [name(anc[0])],
          pool: PEOPLE.filter((x) => x !== id && x !== anc[1]).map(name),
          explanation: `Лоза: ${lineage(anc[1], id)}.`,
          explainImage: P[anc[1]].image
        }));
      }
      const sons = PEOPLE.filter((c) => P[c].father === id);
      if (sons.length) {
        const son = pick(sons);
        out.push(q({
          id: 'stablo-sin-' + id, category: 'stablo', subject: id,
          text: `Ко је од њих био син ${gen(id)}?`,
          answer: name(son),
          pool: PEOPLE.filter((x) => x !== id && !sons.includes(x)).map(name),
          explanation: `Синови ${gen(id)}: ${Object.keys(P).filter((x) => P[x].father === id).map(name).join(', ')}.`,
          explainImage: P[son].image
        }));
      }
      const s = P[id].successor;
      if (s) {
        out.push(q({
          id: 'stablo-naslednik-' + id, category: 'stablo', subject: id,
          text: `Ко је наследио ${P[id].acc || gen(id)} на престолу?`,
          answer: name(s),
          pool: RULERS.filter((x) => x !== id && x !== s).map(name),
          explanation: `После ${gen(id)} владао је ${name(s)} – ${reignText(P[s].titles)}.`,
          explainImage: P[s].image
        }));
      }
    });

    const fixed = [
      ['jelena', 'Краљица Јелена Анжујска, која је подигла манастир Градац, била је супруга ког краља?', 'uros1',
        ['milutin', 'dragutin', 'stefan', 'dusan'],
        'Јелена Анжујска била је супруга краља Уроша I и мајка краљева Драгутина и Милутина.', 'manastiri/gradac'],
      ['simonida', 'Симонида, ћерка византијског цара, била је супруга ког краља?', 'milutin',
        ['dragutin', 'decanski', 'uros1', 'dusan'],
        'Симонида, ћерка цара Андроника II, била је супруга краља Милутина.', null],
      ['dandolo', 'Ана Дандоло, унука млетачког дужда, била је мајка ког краља?', 'uros1',
        ['radoslav', 'vladislav', 'dragutin', 'milutin'],
        'Ана Дандоло је била супруга Стефана Првовенчаног и мајка краља Уроша I.', null],
      ['dragutin-milutin', 'Браћа Драгутин и Милутин били су синови ког краља?', 'uros1',
        ['stefan', 'vladislav', 'decanski', 'radoslav'],
        'Драгутин и Милутин су синови краља Уроша I и краљице Јелене Анжујске.', null]
    ];
    fixed.forEach(([key, text, ans, others, expl, img]) => {
      out.push(q({
        id: 'stablo-' + key, category: 'stablo', subject: ans, text,
        answer: name(ans), pool: others.map(name), explanation: expl, explainImage: img || P[ans].image
      }));
    });
    out.push(q({
      id: 'stablo-rastko', category: 'stablo', subject: 'sava',
      text: 'Како се звао Свети Сава пре него што се замонашио?',
      answer: 'Растко', pool: ['Вукан', 'Стефан', 'Урош', 'Владислав'],
      explanation: 'Свети Сава се пре монашења звао Растко (Растислав) Немањић.', explainImage: P.sava.image
    }));
    out.push(q({
      id: 'stablo-simeon', category: 'stablo', subject: 'nemanja',
      text: 'Које монашко име је добио Стефан Немања?',
      answer: 'Симеон', pool: ['Сава', 'Арсеније', 'Јован', 'Никола'],
      explanation: 'Немања се замонашио 1196. и добио име Симеон. Црква га слави као Светог Симеона Мироточивог.',
      explainImage: P.nemanja.image
    }));
    out.push(q({
      id: 'stablo-najmladji', category: 'stablo', subject: 'sava',
      text: 'Који је по реду син Стефана Немање био Свети Сава?',
      answer: 'најмлађи', pool: ['најстарији', 'средњи', 'једини'],
      explanation: 'Немања је имао три сина: Вукана (најстарији), Стефана (средњи) и Растка – Саву (најмлађи).',
      explainImage: P.sava.image
    }));
    return out;
  }

  // ---------- 6. Слике ----------
  function slikaQuestions() {
    const rulersWithImg = PEOPLE.filter((id) => P[id].image);
    const out = rulersWithImg.map((id) => q({
      id: 'slika-vladar-' + id, category: 'slika-vladar', subject: id,
      text: 'Ко је приказан на овој фресци?',
      image: P[id].image,
      answer: name(id),
      pool: rulersWithImg.filter((x) => x !== id).map(name),
      explanation: `Ово је ${name(id)} – ${P[id].imageNote}.`
    }));

    const mWithImg = Object.keys(M).filter((x) => M[x].image);
    mWithImg.forEach((x) => {
      const m = M[x];
      const who = m.ktitor.length ? ktitorNames(m) : m.ktitorText;
      out.push(q({
        id: 'slika-manastir-' + x, category: 'slika-manastir', subject: x,
        text: 'Која светиња је на слици?',
        image: m.image,
        answer: m.name,
        pool: mWithImg.filter((o) => o !== x).map((o) => M[o].name),
        explanation: `Ово је ${m.name} (${m.place}). Задужбина: ${who}, ${m.built} ${m.fact}`
      }));
      if (m.ktitor.length === 1) {
        out.push(q({
          id: 'slika-ktitor-' + x, category: 'slika-manastir', subject: x,
          text: 'Који владар је подигао ову задужбину?',
          image: m.image,
          answer: name(m.ktitor[0]),
          pool: RULERS.filter((r) => r !== m.ktitor[0]).map(name),
          explanation: `Ово је ${m.name} (${m.place}), задужбина коју је ${name(m.ktitor[0])} подигао ${m.built} ${m.fact}`
        }));
      }
    });
    return out;
  }

  const CATEGORY_LABELS = {
    vlast: { icon: '👑', label: 'Владавина и титуле' },
    rodjenje: { icon: '🍼', label: 'Рођење' },
    otac: { icon: '👨‍👦', label: 'Отац и његова титула' },
    zaduzbina: { icon: '⛪', label: 'Задужбине' },
    stablo: { icon: '🌳', label: 'Родбина и стабло' },
    'slika-vladar': { icon: '🖼️', label: 'Препознај на фресци' },
    'slika-manastir': { icon: '🏛️', label: 'Препознај задужбину' }
  };

  // Распоред категорија у једној игри од 10 питања.
  const GAME_PLAN = ['vlast', 'vlast', 'rodjenje', 'otac', 'zaduzbina', 'zaduzbina', 'stablo', 'stablo', 'slika-vladar', 'slika-manastir'];

  function allQuestions() {
    return [].concat(vlastQuestions(), rodjenjeQuestions(), otacQuestions(), zaduzbinaQuestions(), stabloQuestions(), slikaQuestions())
      .filter(Boolean);
  }

  function generateGame() {
    const pool = allQuestions();
    const byCat = {};
    pool.forEach((x) => (byCat[x.category] = byCat[x.category] || []).push(x));
    const usedSubjects = new Set();
    const usedTypes = new Set();
    const usedIds = new Set();
    const typeOf = (x) => x.id.split('-').slice(0, 2).join('-');
    const game = [];
    shuffle(GAME_PLAN).forEach((cat) => {
      const candidates = shuffle(byCat[cat] || []).filter((x) => !usedIds.has(x.id));
      const fresh = (x) => !usedSubjects.has(x.subject);
      const chosen = candidates.find((x) => fresh(x) && !usedTypes.has(typeOf(x)))
        || candidates.find(fresh)
        || candidates[0];
      if (!chosen) throw new Error(`Нема довољно питања за категорију „${CATEGORY_LABELS[cat].label}“.`);
      usedIds.add(chosen.id);
      usedSubjects.add(chosen.subject);
      usedTypes.add(typeOf(chosen));
      game.push(chosen);
    });
    return game;
  }

  const api = { generateGame, allQuestions, relation, CATEGORY_LABELS, GAME_PLAN };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Quiz = api;
})(typeof window !== 'undefined' ? window : globalThis);
