// Генератор питања за квиз о Немањићима.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : root;
  const Tasks = typeof module !== 'undefined' ? require('./tasks.js') : root.Tasks;
  const V = typeof module !== 'undefined' ? require('./vremeplov.js') : root.Vremeplov;
  const P = D.PERSONS;
  const M = D.MONASTERIES;
  const RULERS = D.RULER_ORDER;
  const PEOPLE = RULERS.concat('sava');
  const TITLES = ['велики жупан', 'краљ', 'цар'];
  const RELATIONS = ['отац', 'син', 'брат', 'полубрат', 'деда', 'унук', 'стриц', 'синовац', 'прадеда', 'праунук'];
  const shuffle = Tasks.shuffle;

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // Чињенице које питање проверава (`asks`) или открива у тексту који се види (`shows`).
  // По њима tasks.js у истој рунди не спаја питање са оним које му одаје одговор.
  const F = {
    vlada: (id) => 'vlada:' + id, // када је владао (године, век, редослед владара)
    vek: (id) => 'vek:' + id, // отприлике када је владао (нпр. види се његово име уз неку годину)
    titula: (id) => 'titula:' + id,
    rod: (id) => 'rod:' + id,
    otac: (id) => 'otac:' + id, // ко му је отац, тј. где је у породичном стаблу
    ktitor: (m) => 'ktitor:' + m,
    godina: (m) => 'godina:' + m,
    mesto: (m) => 'mesto:' + m // где се задужбина налази (карта)
  };
  // Име уз годину само наговештава век, па се то не рачуна као провера тог знања.
  const notVek = (f) => !f.startsWith('vek:');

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
      asks: o.asks || [],
      shows: o.shows || [],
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

  // Браћа по оцу. Полубраћа имају различите мајке: Радослав и Владислав (мајка Евдокија)
  // и Урош I (мајка Ана Дандоло).
  function brothers(a, b) {
    return a !== b && P[a].father && P[a].father === P[b].father;
  }

  function fullBrothers(a, b) {
    return brothers(a, b) && P[a].mother === P[b].mother;
  }

  // Шта је особа `a` особи `b`. Очев брат је стриц и кад му је полубрат.
  function relation(a, b) {
    const up = ancestors(b).indexOf(a);
    if (up >= 0 && up < 3) return ['отац', 'деда', 'прадеда'][up];
    const down = ancestors(a).indexOf(b);
    if (down >= 0 && down < 3) return ['син', 'унук', 'праунук'][down];
    if (fullBrothers(a, b)) return 'брат';
    if (brothers(a, b)) return 'полубрат';
    if (P[b].father && brothers(a, P[b].father)) return 'стриц';
    if (P[a].father && brothers(P[a].father, b)) return 'синовац';
    return null;
  }

  // Од чијих очева зависи сродство a и b: сви на путу између њих, осим заједничког претка.
  function familyFacts(a, b) {
    const pa = [a].concat(ancestors(a));
    const pb = [b].concat(ancestors(b));
    const common = pa.find((x) => pb.includes(x));
    const below = (chain) => (common ? chain.slice(0, chain.indexOf(common)) : chain);
    return below(pa).concat(below(pb)).map(F.otac);
  }

  function lineage(top, bottom) {
    const chain = [bottom].concat(ancestors(bottom));
    const cut = chain.slice(0, chain.indexOf(top) + 1).reverse();
    return cut.map(name).join(' → ');
  }

  function explainRelation(a, b, rel) {
    const fa = P[a].father;
    const fb = P[b].father;
    // „брат“ или „полубрат (брат по оцу)“
    const bro = (x, y) => (fullBrothers(x, y) ? 'брат' : 'полубрат (брат по оцу)');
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
      case 'полубрат':
        return `${name(a)} и ${name(b)} су полубраћа – обојица су синови ${gen(fa)}, али немају исту мајку `
          + `(мајка ${gen(a)} је ${P[a].mother}, а ${gen(b)} ${P[b].mother}).`;
      case 'стриц':
        return `${name(a)} је ${bro(a, fb)} ${gen(fb)}, а ${name(fb)} је отац ${gen(b)}. Очев брат је стриц.`;
      case 'синовац':
        return `${name(a)} је син ${gen(fa)}, а ${name(fa)} је ${bro(fa, b)} ${gen(b)}. Братов син је синовац.`;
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
        // Године тачног одговора виде се у два понуђена одговора.
        asks: [F.vlada(id), F.vek(id), F.titula(id)],
        shows: [F.vlada(id)],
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
          asks: [F.vlada(id), F.vek(id), F.titula(id)],
          explanation: `${p.name} је био ${reignText(p.titles)}.`,
          explainImage: p.image
        }));
      });
    });

    // [кључ, питање, одговор, остали, објашњење, чињенице које се проверавају, чињенице из текста]
    const fixed = [
      ['prvi-kralj', 'Ко је био први краљ из династије Немањића?', 'stefan',
        ['nemanja', 'radoslav', 'uros1', 'dusan', 'milutin'],
        'Стефан Првовенчани је крунисан за краља 1217. године – зато се зове Првовенчани.', ['prvi-kralj'], []],
      ['prvi-car', 'Ко је био први српски цар?', 'dusan',
        ['uros5', 'milutin', 'decanski', 'stefan', 'uros1'],
        'Стефан Душан је крунисан за цара 1346. године у Скопљу.', ['prvi-car', F.titula('dusan')], []],
      ['poslednji', 'Ко је био последњи владар из династије Немањића?', 'uros5',
        ['dusan', 'decanski', 'milutin', 'dragutin'],
        'Стефан Урош V (Урош Нејаки) владао је до 1371. године и био је последњи Немањић на престолу.', ['poslednji'], []],
      ['arhiepiskop', 'Ко је био први српски архиепископ?', 'sava',
        ['nemanja', 'stefan', 'vladislav', 'radoslav'],
        'Свети Сава је постао први српски архиепископ 1219. године.', ['arhiepiskop'], []],
      ['zakonik', 'Који владар је донео чувени законик 1349. године?', 'dusan',
        ['milutin', 'uros5', 'decanski', 'stefan'],
        'Душанов законик донет је 1349. године у Скопљу.', ['zakonik'], ['zakonik']]
    ];
    fixed.forEach(([key, text, ans, others, expl, asks, shows]) => {
      out.push(q({
        id: 'vlast-' + key, category: 'vlast', subject: ans, text, asks, shows,
        answer: name(ans), pool: others.map(name), explanation: expl, explainImage: P[ans].image
      }));
    });

    out.push(q({
      id: 'vlast-titula-nemanja', category: 'vlast', subject: 'nemanja',
      text: 'Коју титулу је имао Стефан Немања?',
      answer: 'велики жупан', pool: ['краљ', 'цар', 'кнез', 'деспот'],
      asks: [F.titula('nemanja')],
      explanation: 'Стефан Немања је био велики жупан (1166–1196). Први краљ из династије Немањића био је његов син Стефан.',
      explainImage: P.nemanja.image
    }));
    out.push(q({
      id: 'vlast-godina-kralj', category: 'vlast', subject: 'stefan',
      text: 'Које године је Стефан Првовенчани крунисан за краља?',
      answer: '1217.', pool: ['1196.', '1219.', '1228.', '1166.', '1243.'],
      asks: ['prvi-kralj'], shows: ['prvi-kralj', F.titula('stefan')],
      explanation: 'Стефан је 1217. године постао први краљ из династије Немањића.', explainImage: P.stefan.image
    }));
    out.push(q({
      id: 'vlast-godina-car', category: 'vlast', subject: 'dusan',
      text: 'Које године је Стефан Душан крунисан за цара?',
      answer: '1346.', pool: ['1331.', '1349.', '1355.', '1371.', '1321.'],
      asks: ['prvi-car'], shows: ['prvi-car', F.titula('dusan')],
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
        asks: [F.rod(id)],
        explanation: `${p.name} је рођен ${p.born} године.`,
        explainImage: p.image
      }));
      out.push(q({
        id: 'rodj-ko-' + id, category: 'rodjenje', subject: id,
        text: `Ко је рођен ${p.born} године?`,
        answer: p.name,
        pool: far(id).map(name),
        asks: [F.rod(id)],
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
        asks: group.map(F.rod),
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
        // Име оца види се у два понуђена одговора (са тачном и са погрешном титулом).
        asks: [F.otac(id), F.titula(f)],
        shows: [F.otac(id)],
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
        asks: [F.ktitor(m)],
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
      const ask = q({
        id: 'zad-ko-kada-' + x, category: 'zaduzbina', subject: x,
        text: `Ко је ${m.verb || 'подигао'} ${m.acc} и када?`,
        answer: combo(ktitorNames(m), m.built),
        must: [
          combo(ktitorNames(m), M[pick(farYears)].built),
          combo(ktitorNames(M[pick(others)]), m.built)
        ],
        pool: others.map((o) => combo(ktitorNames(M[o]), M[o].built)),
        // Тачан ктитор и тачна година виде се у по два понуђена одговора.
        asks: [F.ktitor(x), F.godina(x)],
        shows: [F.ktitor(x), F.godina(x)],
        explanation: `${ktitorNames(m)} ${plural ? 'су' : 'је'} ${verb} ${m.acc} ${m.built} године. ${m.fact}`,
        explainImage: m.image
      });
      if (ask) {
        // Сваки понуђени одговор спаја владара са годином, а погрешан може да буде
        // тачан пар (ктитор, година) друге задужбине.
        ask.options.forEach((opt) => {
          RULERS.filter((r) => opt.includes(name(r))).forEach((r) => ask.shows.push(F.vek(r)));
          withRuler.filter((o) => o !== x && combo(ktitorNames(M[o]), M[o].built) === opt)
            .forEach((o) => ask.shows.push(F.godina(o)));
        });
        ask.shows = Array.from(new Set(ask.shows));
      }
      out.push(ask);
      out.push(q({
        id: 'zad-kada-' + x, category: 'zaduzbina', subject: x,
        text: `Када ${plural ? 'су' : 'је'} ${ktitorNames(m)} ${verb} ${m.acc}?`,
        answer: m.built,
        pool: farYears.map((o) => M[o].built),
        asks: [F.godina(x)],
        shows: [F.ktitor(x)],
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
          // Полубрат је и брат, па „брат“ тада није понуђен као погрешан одговор.
          pool: rel === 'полубрат' ? RELATIONS.filter((r) => r !== 'брат') : RELATIONS,
          asks: familyFacts(a, b),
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
          asks: familyFacts(anc[1], id),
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
          asks: [F.otac(son)],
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
          asks: [F.vlada(id), F.vlada(s)],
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
    // Текст последњег питања открива да су Драгутин и Милутин браћа.
    const brothers = familyFacts('dragutin', 'milutin');
    fixed.forEach(([key, text, ans, others, expl, img]) => {
      const facts = key === 'dragutin-milutin' ? brothers : [];
      out.push(q({
        id: 'stablo-' + key, category: 'stablo', subject: ans, text, asks: facts, shows: facts,
        answer: name(ans), pool: others.map(name), explanation: expl, explainImage: img || P[ans].image
      }));
    });
    out.push(q({
      id: 'stablo-rastko', category: 'stablo', subject: 'sava',
      text: 'Како се звао Свети Сава пре него што се замонашио?',
      answer: 'Растко', pool: ['Вукан', 'Стефан', 'Урош', 'Владислав'],
      asks: ['rastko'],
      explanation: 'Свети Сава се пре монашења звао Растко (Растислав) Немањић.', explainImage: P.sava.image
    }));
    out.push(q({
      id: 'stablo-simeon', category: 'stablo', subject: 'nemanja',
      text: 'Које монашко име је добио Стефан Немања?',
      answer: 'Симеон', pool: ['Сава', 'Арсеније', 'Јован', 'Никола'],
      asks: ['simeon'],
      explanation: 'Немања се замонашио 1196. и добио име Симеон. Црква га слави као Светог Симеона Мироточивог.',
      explainImage: P.nemanja.image
    }));
    out.push(q({
      id: 'stablo-najmladji', category: 'stablo', subject: 'sava',
      text: 'Који је по реду син Стефана Немање био Свети Сава?',
      answer: 'најмлађи', pool: ['најстарији', 'средњи', 'једини'],
      asks: ['najmladji'], shows: [F.otac('sava')],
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
          asks: [F.ktitor(x)],
          explanation: `Ово је ${m.name} (${m.place}), задужбина коју је ${name(m.ktitor[0])} подигао ${m.built} ${m.fact}`
        }));
      }
    });
    return out;
  }

  // ======================================================================
  // Задаци као на такмичењу (праве се помоћу tasks.js). Задатак који говори о више
  // особа или задужбина има низ `subjects`, да у истој игри не би било питања на које
  // тај задатак већ одговара.
  // ======================================================================

  const TITLE_GEN = { 'велики жупан': 'великог жупана', 'краљ': 'краља', 'цар': 'цара' };
  // Владари који су у туђој задужбини нешто подигли или довршили (Милутин Краљеву цркву
  // у Студеници, Драгутин гробну цркву у Ђурђевим ступовима, Душан Дечане), па не смеју
  // да буду понуђени као погрешан ктитор те задужбине.
  const ALSO_BUILT = { milutin: ['studenica', 'hilandar', 'zica'], dragutin: ['djurdjevi-stupovi'], dusan: ['decani'] };
  const SINGLE_KTITOR = Object.keys(M).filter((x) => M[x].ktitor.length === 1);
  // Хиландар је 1198. обновљен, а не подигнут, па се не ређа са осталима по години градње.
  const DATED = Object.keys(M).filter((x) => x !== 'hilandar');

  const century = (y) => Math.ceil(y / 100);
  const reignFrom = (id) => P[id].titles[0].from;
  const reignTo = (id) => P[id].titles[P[id].titles.length - 1].to;
  const span = (id) => `${reignFrom(id)}–${reignTo(id)}`;
  const year = (x) => M[x].built.replace(/\.$/, '');
  const byPerson = (a, b) => PEOPLE.indexOf(a) - PEOPLE.indexOf(b);
  const byBuilt = (a, b) => M[a].builtYear - M[b].builtYear;
  const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const listed = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} и ${items[items.length - 1]}` : items[0]);
  const sample = (arr, k) => shuffle(arr).slice(0, k);
  // Синови од најстаријег; Вукан нема годину рођења, а био је најстарији Немањин син.
  const sonsOf = (f) => Object.keys(P).filter((id) => P[id].father === f).sort((a, b) => (P[a].bornYear || 0) - (P[b].bornYear || 0));
  const highestTitle = (id) => P[id].titles.map((t) => t.title).sort((a, b) => TITLES.indexOf(b) - TITLES.indexOf(a))[0];
  const titlesOf = (id) => (P[id].titles.length ? Array.from(new Set(P[id].titles.map((t) => t.title))).join(' и ') : P[id].mainTitle);

  function task(o) {
    return {
      id: o.id,
      category: o.category,
      subject: o.subjects[0],
      subjects: o.subjects,
      asks: Array.from(new Set(o.asks || [])),
      shows: Array.from(new Set(o.shows || [])),
      text: o.text,
      image: null,
      explanation: o.explanation,
      explainImage: o.explainImage || null
    };
  }

  // k насумичних чланова низа чије се вредности (`val`) међусобно разликују бар за `gap`.
  function spread(list, k, gap, val) {
    const out = [];
    shuffle(list).forEach((x) => {
      if (out.length < k && out.every((y) => Math.abs(val(x) - val(y)) >= gap)) out.push(x);
    });
    return out.length === k ? out : null;
  }

  // До `count` различитих насумичних задатака; `make` враћа задатак или null.
  function variants(count, make) {
    const found = new Map();
    for (let i = 0; i < count * 10 && found.size < count; i++) {
      const t = make();
      if (t && !found.has(t.id)) found.set(t.id, t);
    }
    return Array.from(found.values());
  }

  // Четири задужбине са различитим ктиторима.
  function fourBuilders() {
    const ms = [];
    shuffle(SINGLE_KTITOR).forEach((x) => {
      if (ms.length < 4 && !ms.some((y) => M[y].ktitor[0] === M[x].ktitor[0])) ms.push(x);
    });
    return ms.sort(byBuilt);
  }

  // Владари који нису подигли ниједну од задужбина `ms`, ни нешто у њима.
  const notBuilders = (ms) => RULERS.filter((r) => !ms.some((x) => M[x].ktitor.includes(r) || (ALSO_BUILT[r] || []).includes(x)));

  // ---------- 7. Поређај по реду ----------
  function redosledQuestions() {
    const order = (o, items) => Tasks.makeSlots(task(o), 'order', items.map((x, i) => [`${i + 1}.`, x]));
    const born = PEOPLE.filter((id) => P[id].bornYear);
    return [].concat(
      variants(3, () => {
        const ids = sample(RULERS, 5).sort(byPerson);
        return order({
          id: 'red-vladari-' + ids.join('-'), category: 'redosled', subjects: ids, asks: ids.map(F.vlada),
          text: 'Поређај владаре по реду како су владали, од првог до последњег.',
          explanation: ids.map((id) => `${name(id)} (${span(id)})`).join(', ') + '.'
        }, ids.map(name));
      }),
      variants(2, () => {
        const ids = spread(born, 4, 10, (id) => P[id].bornYear);
        if (!ids) return null;
        ids.sort((a, b) => P[a].bornYear - P[b].bornYear);
        return order({
          id: 'red-rodj-' + ids.join('-'), category: 'redosled', subjects: ids, asks: ids.map(F.rod),
          text: 'Поређај их по години рођења, од најстаријег.',
          explanation: ids.map((id) => `${name(id)} (${P[id].born.replace(/\.$/, '')})`).join(', ') + '.'
        }, ids.map(name));
      }),
      variants(3, () => {
        const ids = spread(DATED, 5, 8, (x) => M[x].builtYear);
        if (!ids) return null;
        ids.sort(byBuilt);
        return order({
          id: 'red-zad-' + ids.join('-'), category: 'redosled', subjects: ids, asks: ids.map(F.godina),
          text: 'Поређај задужбине по томе када су подигнуте, од најстарије.',
          explanation: ids.map((x) => `${M[x].name} (${year(x)})`).join(', ') + '.'
        }, ids.map((x) => M[x].name));
      })
    );
  }

  // ---------- 8. Лента времена ----------
  // [година, догађај, о коме говори, чињенице које опис догађаја открива или проверава]
  // 'dog:<id>' је догађај из времеплова (js/vremeplov.js) за који постоје и питања у категорији „Времеплов“.
  const EVENTS = [
    [1166, 'Стефан Немања постаје велики жупан', ['nemanja'], [F.titula('nemanja'), F.vlada('nemanja'), 'dog:nemanja']],
    [1172, 'Немања постаје вазал Византије', ['nemanja'], [F.vek('nemanja'), 'dog:vazal']],
    [1189, 'Немања дочекује Фридриха Барбаросу у Нишу', ['nemanja'], [F.vek('nemanja')]],
    [1190, 'Немања губи битку на Морави', ['nemanja'], [F.vek('nemanja'), 'dog:morava']],
    [1196, 'Немања се одриче престола и замонашује', ['nemanja'], [F.vlada('nemanja'), 'dog:stefan']],
    [1198, 'Немања и Сава обнављају Хиландар', ['nemanja', 'sava', 'hilandar'], [F.ktitor('hilandar'), F.godina('hilandar'), F.vek('nemanja')]],
    [1199, 'Немања умире у Хиландару', ['nemanja'], [F.vek('nemanja'), 'dog:nemanja-smrt']],
    [1217, 'Стефан Првовенчани постаје краљ', ['stefan'], ['prvi-kralj', F.vek('stefan'), 'dog:kraljevina']],
    [1219, 'Сава постаје први српски архиепископ', ['sava'], ['arhiepiskop', 'dog:autokefalnost']],
    [1234, 'Владислав преотима круну од Радослава', ['vladislav', 'radoslav'], [F.vlada('vladislav'), F.vlada('radoslav')]],
    [1276, 'Драгутин збацује оца Уроша I код Гацка', ['dragutin', 'uros1'], [F.vlada('dragutin'), F.vlada('uros1'), 'dog:gacko']],
    [1282, 'Драгутин препушта престо Милутину', ['dragutin', 'milutin'], [F.vlada('dragutin'), F.vlada('milutin'), 'dog:dezevo']],
    [1299, 'Милутин склапа мир са Византијом', ['milutin'], [F.vek('milutin'), 'dog:milutin-vizantija']],
    [1330, 'Битка код Велбужда', ['decanski', 'dusan'], ['dog:velbuzd']],
    [1331, 'Душан постаје краљ', ['dusan'], [F.vlada('dusan'), F.titula('dusan'), 'dog:dusan-kralj']],
    [1340, 'Насликана Света лоза у Дечанима', ['decani'], ['dog:sveta-loza']],
    [1346, 'Душан се крунише за цара', ['dusan'], ['prvi-car', F.titula('dusan'), F.vek('dusan'), 'dog:dusan-car']],
    [1349, 'Душан доноси законик', ['dusan'], ['zakonik', F.vek('dusan'), 'dog:zakonik']],
    [1355, 'Урош V постаје цар', ['uros5'], [F.vlada('uros5'), F.titula('uros5'), 'dog:uros-car']],
    [1365, 'Вукашин постаје савладар цара Уроша', ['uros5'], [F.vek('uros5'), F.titula('uros5'), 'dog:vukasin']],
    [1371, 'Умире Урош V, последњи Немањић', ['uros5'], ['poslednji', F.vlada('uros5')]]
  ];

  function lentaQuestions() {
    const timeline = (o, events, extra) => Tasks.makeSlots(task(o), 'timeline', events, [extra]);
    return [].concat(
      variants(3, () => {
        const picked = sample(EVENTS, 5);
        const extra = picked.pop();
        picked.sort((a, b) => a[0] - b[0]);
        const all = picked.concat([extra]);
        const facts = all.flatMap((e) => e[3]);
        return timeline({
          id: 'lenta-dog-' + picked.map((e) => e[0]).join('-'), category: 'lenta',
          subjects: Array.from(new Set(all.flatMap((e) => e[2]))), asks: facts.filter(notVek), shows: facts,
          text: 'Постави догађаје на ленту времена.',
          explanation: picked.map(([y, e]) => `${y}. ${e}`).join('; ') + `. Вишак: ${extra[1]} (${extra[0]}).`
        }, picked.map(([y, e]) => [`${y}.`, e]), extra[1]);
      }),
      variants(3, () => {
        const ids = spread(DATED, 5, 8, (x) => M[x].builtYear);
        if (!ids) return null;
        const extra = ids.pop();
        ids.sort(byBuilt);
        return timeline({
          id: 'lenta-zad-' + ids.join('-'), category: 'lenta', subjects: ids.concat(extra),
          asks: ids.concat(extra).map(F.godina),
          text: 'Постави задужбине на ленту времена, према томе када су подигнуте.',
          explanation: ids.map((x) => `${M[x].built} ${M[x].name}`).join('; ') + `. Вишак: ${M[extra].name} (${year(extra)}).`
        }, ids.map((x) => [M[x].built, M[x].name]), M[extra].name);
      })
    );
  }

  // ---------- 9. Повежи ----------
  function poveziQuestions() {
    const pairs = (o, list, extra) => Tasks.makeSlots(task(o), 'pairs', shuffle(list), extra);
    return [].concat(
      variants(3, () => {
        const ms = fourBuilders();
        const builders = ms.map((x) => M[x].ktitor[0]);
        const extra = pick(notBuilders(ms));
        const own = P[extra].zaduzbine;
        const ownText = own.length
          ? ` (${own.length > 1 ? 'његове задужбине су' : 'његова задужбина је'} ${listed(own.map((x) => M[x].name))})`
          : '';
        return pairs({
          id: 'povezi-ktitor-' + ms.join('-'), category: 'povezi', subjects: ms.concat(builders, extra), asks: ms.map(F.ktitor),
          text: 'Повежи задужбину са владарем који ју је подигао.',
          explanation: ms.map((x) => `${M[x].name} – ${name(M[x].ktitor[0])}`).join('; ') + `. Вишак: ${name(extra)}${ownText}.`
        }, ms.map((x) => [M[x].name, name(M[x].ktitor[0])]), [name(extra)]);
      }),
      variants(3, () => {
        const ids = sample(RULERS, 5);
        const extra = ids.pop();
        ids.sort(byPerson);
        return pairs({
          id: 'povezi-vlada-' + ids.join('-'), category: 'povezi', subjects: ids.concat(extra), asks: ids.concat(extra).map(F.vlada),
          text: 'Повежи владара са годинама његове владавине.',
          explanation: ids.map((id) => `${name(id)}: ${span(id)}`).join('; ') + `. Вишак: ${span(extra)} – то је владавина ${gen(extra)}.`
        }, ids.map((id) => [name(id), span(id)]), [span(extra)]);
      }),
      variants(3, () => {
        const all = [];
        PEOPLE.forEach((a) => PEOPLE.forEach((b) => {
          const rel = relation(a, b);
          if (rel) all.push([a, b, rel]);
        }));
        const chosen = [];
        shuffle(all).forEach((p) => {
          if (chosen.length < 4 && !chosen.some((c) => c[2] === p[2] || c[0] === p[0])) chosen.push(p);
        });
        if (chosen.length < 4) return null;
        const used = chosen.map((c) => c[2]);
        const extra = pick(RELATIONS.filter((r) => !used.includes(r) && !(r === 'брат' && used.includes('полубрат'))));
        return pairs({
          id: 'povezi-rod-' + chosen.map((c) => `${c[0]}_${c[1]}`).sort().join('-'), category: 'povezi',
          subjects: Array.from(new Set(chosen.flatMap((c) => [c[0], c[1]]))),
          asks: chosen.flatMap(([a, b]) => familyFacts(a, b)),
          text: 'Допуни реченице понуђеним речима.',
          explanation: chosen.map(([a, b, rel]) => explainRelation(a, b, rel)).join(' ') + ` Вишак: ${extra}.`
        }, chosen.map(([a, b, rel]) => [`${name(a)} је ___ ${gen(b)}.`, rel]), [extra]);
      })
    );
  }

  // ---------- 10. Попуни табелу ----------
  // У сваком реду види се само једно поље, у различитим колонама, а остала се попуњавају
  // (празно поље је низ са тачним одговором).
  const blanksOf = (rows) => rows.flatMap((r) => r.filter(Array.isArray).map((c) => c[0]));

  // Чињенице табеле: проверава се оно што је у празним пољима, а види се оно што пише у осталим.
  // facts[i][j] је чињеница j-те колоне i-тог реда. Прва колона само каже о коме је ред, па кад
  // је она празна, проверавају се све чињенице тог реда, а не открива се ниједна.
  function tableFacts(rows, facts) {
    const asks = [];
    const shows = [];
    rows.forEach((row, i) => facts[i].forEach((f, j) => {
      if (f) (Array.isArray(row[0]) || Array.isArray(row[j]) ? asks : shows).push(f);
    }));
    return { asks, shows };
  }

  // Два понуђена појма вишка, исте врсте као нека од празних поља; makers[колона]() прави један.
  function extrasFor(rows, makers) {
    const taken = new Set(rows.flat().map((c) => (Array.isArray(c) ? c[0] : c)));
    const cols = shuffle(rows.flatMap((r) => r.map((c, j) => (Array.isArray(c) ? j : -1)).filter((j) => j >= 0)));
    const out = [];
    for (let i = 0; out.length < 2 && i < 20; i++) {
      const value = makers[cols[i % cols.length]]();
      if (!taken.has(value) && !out.includes(value)) out.push(value);
    }
    return out;
  }

  // Да ли се сваки ред може попунити само на један начин: једино тачни појмови из понуде
  // (сваки појам једном) дају истинит ред.
  function onlyOneWay(rows, bank, rowIsTrue) {
    return rows.every((row) => {
      const blanks = row.map((c, j) => (Array.isArray(c) ? j : -1)).filter((j) => j >= 0);
      let ways = 0;
      const fill = (k, cells) => {
        if (k === blanks.length) {
          if (rowIsTrue(cells)) ways++;
          return;
        }
        bank.forEach((item) => {
          if (cells.includes(item)) return;
          const next = cells.slice();
          next[blanks[k]] = item;
          fill(k + 1, next);
        });
      };
      fill(0, row.map((c) => (Array.isArray(c) ? null : c)));
      return ways === 1;
    });
  }

  // Табела од целих редова `full`: у сваком реду остаје видљиво једно поље. Пробају се разни
  // распореди и појмови вишка док табела не буде могла да се попуни само на један начин.
  function fillTable(full, makers, rowIsTrue) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const rows = Tasks.showOnePerRow(full);
      const answers = blanksOf(rows);
      if (new Set(answers).size !== answers.length) continue;
      const extra = extrasFor(rows, makers);
      if (onlyOneWay(rows, answers.concat(extra), rowIsTrue)) return { rows, extra };
    }
    return null;
  }

  function tabelaQuestions() {
    const leftover = (extra) => ` Вишак: ${extra.map((e) => e.replace(/\.$/, '')).join(', ')}.`;
    const monastery = new Map(Object.keys(M).map((x) => [M[x].name, x]));
    const person = new Map(Object.keys(P).map((id) => [P[id].name, id]));
    return [].concat(
      variants(3, () => {
        const ms = fourBuilders();
        const otherM = Object.keys(M).filter((x) => !ms.includes(x));
        const table = fillTable(ms.map((x) => [M[x].name, name(M[x].ktitor[0]), M[x].built]), [
          () => M[pick(otherM)].name,
          () => name(pick(notBuilders(ms))),
          () => M[pick(otherM)].built
        ], ([m, k, built]) => monastery.has(m) && M[monastery.get(m)].ktitor.includes(person.get(k)) && M[monastery.get(m)].built === built);
        if (!table) return null;
        const { rows, extra } = table;
        return Tasks.makeTable(task({
          id: 'tabela-zad-' + ms.join('-'), category: 'tabela', subjects: ms.concat(ms.map((x) => M[x].ktitor[0])),
          ...tableFacts(rows, ms.map((x) => [null, F.ktitor(x), F.godina(x)])),
          text: 'Попуни табелу о задужбинама Немањића.',
          explanation: ms.map((x) => `${M[x].name} – ${name(M[x].ktitor[0])}, ${year(x)}`).join('; ') + '.' + leftover(extra)
        }), ['Задужбина', 'Ктитор', 'Подигнута'], rows, extra);
      }),
      variants(3, () => {
        const ids = [];
        shuffle(RULERS.filter((id) => P[id].father)).forEach((id) => {
          if (ids.length < 4 && !ids.some((x) => P[x].father === P[id].father)) ids.push(id);
        });
        ids.sort(byPerson);
        const shown = Array.from(new Set(ids.concat(ids.map((id) => P[id].father))));
        const otherP = PEOPLE.filter((x) => !shown.includes(x));
        const otherR = RULERS.filter((x) => !ids.includes(x));
        const table = fillTable(ids.map((id) => [name(id), name(P[id].father), span(id)]),
          [() => name(pick(otherP)), () => name(pick(otherP)), () => span(pick(otherR))],
          ([r, f, s]) => RULERS.includes(person.get(r)) && P[person.get(r)].father === person.get(f) && span(person.get(r)) === s);
        if (!table) return null;
        const { rows, extra } = table;
        return Tasks.makeTable(task({
          id: 'tabela-otac-' + ids.join('-'), category: 'tabela', subjects: shown,
          ...tableFacts(rows, ids.map((id) => [null, F.otac(id), F.vlada(id)])),
          text: 'Попуни табелу о владарима из династије Немањића.',
          explanation: ids.map((id) => `${name(id)}, син ${gen(P[id].father)}, владао је ${span(id)}.`).join(' ') + leftover(extra)
        }), ['Владар', 'Отац', 'Владао'], rows, extra);
      })
    );
  }

  // ---------- 11. Више тачних одговора ----------
  function viseQuestions() {
    const multi = (o, answers, wrong) => Tasks.makeMulti(task(o), answers, wrong);
    const out = [];
    ['nemanja', 'stefan', 'uros1'].forEach((f) => {
      const sons = sonsOf(f);
      const wrong = sample(PEOPLE.filter((id) => id !== f && !sons.includes(id)), 6 - sons.length);
      out.push(multi({
        id: 'vise-sinovi-' + f, category: 'vise', subjects: [f].concat(sons), asks: sons.concat(wrong).map(F.otac),
        text: `Ко су били синови ${gen(f)}?`,
        explanation: `Синови ${gen(f)} били су ${listed(sons.map(name))}.`,
        explainImage: P[f].image
      }, sons.map(name), wrong.map(name)));
    });

    ['nemanja', 'milutin'].forEach((r) => {
      const own = P[r].zaduzbine;
      const wrong = sample(Object.keys(M).filter((x) => !own.includes(x) && !(ALSO_BUILT[r] || []).includes(x) && x !== 'gradac'), 6 - own.length);
      out.push(multi({
        id: 'vise-zad-' + r, category: 'vise', subjects: [r].concat(own), asks: own.concat(wrong).map(F.ktitor),
        text: `Које од ових задужбина је ${own.some((x) => M[x].verb) ? 'подигао или обновио' : 'подигао'} ${name(r)}?`,
        explanation: `Задужбине ${gen(r)}: ${own.map((x) => `${M[x].name} (${year(x)})`).join(', ')}. Остале: ` +
          wrong.map((x) => `${M[x].name} – ${ktitorNames(M[x])}`).join('; ') + '.',
        explainImage: P[r].image
      }, own.map((x) => M[x].name), wrong.map((x) => M[x].name)));
    });

    const holders = (t) => RULERS.filter((id) => P[id].titles.some((x) => x.title === t));
    [['car', 'цар'], ['zupan', 'велики жупан'], ['kralj', 'краљ']].forEach(([key, t]) => {
      // Урош V је као Душанов савладар био и краљ, па се не нуди као погрешан одговор.
      const answers = t === 'краљ' ? sample(holders(t), 4) : holders(t);
      const wrong = t === 'краљ' ? ['nemanja', 'sava'] : sample(RULERS.filter((id) => !answers.includes(id)), 4);
      out.push(multi({
        id: 'vise-titula-' + key, category: 'vise', subjects: answers.concat(wrong), asks: answers.concat(wrong).map(F.titula),
        text: `Ко је од њих носио титулу ${TITLE_GEN[t]}?`,
        explanation: answers.concat(wrong).sort(byPerson).map((id) => `${name(id)} – ${titlesOf(id)}`).join('; ') + '.'
      }, answers.map(name), wrong.map(name)));
    });

    const centuryText = (c) => `${c}. век траје од ${(c - 1) * 100 + 1}. до ${c * 100}. године.`;
    [12, 13, 14].forEach((c) => {
      // Стефан је почео да влада 1196, али је после прекида поново владао од 1204.
      const pool = RULERS.filter((id) => !(c === 13 && id === 'stefan'));
      const yes = pool.filter((id) => century(reignFrom(id)) === c);
      const answers = sample(yes, 3);
      const wrong = sample(pool.filter((id) => !yes.includes(id)), 6 - answers.length);
      out.push(multi({
        id: 'vise-vekv-' + c, category: 'vise', subjects: answers.concat(wrong),
        asks: answers.concat(wrong).flatMap((id) => [F.vlada(id), F.vek(id)]),
        text: `Ко је од њих почео да влада у ${c}. веку?`,
        explanation: `${centuryText(c)} Почетак владавине: ` +
          answers.concat(wrong).sort(byPerson).map((id) => `${name(id)} (${reignFrom(id)})`).join(', ') + '.'
      }, answers.map(name), wrong.map(name)));
    });
    [12, 13, 14].forEach((c) => {
      const yes = DATED.filter((x) => century(M[x].builtYear) === c);
      const answers = sample(yes, 3);
      const wrong = sample(DATED.filter((x) => !yes.includes(x)), 6 - answers.length);
      out.push(multi({
        id: 'vise-vekm-' + c, category: 'vise', subjects: answers.concat(wrong), asks: answers.concat(wrong).map(F.godina),
        text: `Које од ових задужбина су подигнуте у ${c}. веку?`,
        explanation: `${centuryText(c)} ` + answers.concat(wrong).sort(byBuilt).map((x) => `${M[x].name} – ${year(x)}`).join('; ') + '.'
      }, answers.map((x) => M[x].name), wrong.map((x) => M[x].name)));
    });
    return out;
  }

  // ---------- 12. Тачно или нетачно (Т/Н) ----------
  // Искази { key, text, ok, why, about, facts }. Из исте групе (key) у задатак улази највише један
  // исказ, а `about` спречава да два исказа говоре о истој особи или задужбини. `facts` су
  // чињенице о којима исказ говори (за обичне групе изводе се из кључа).
  function tnStatements() {
    const out = [];
    const FACT_OF = { titula: F.titula, ktitor: F.ktitor, otac: F.otac, pocetak: F.vlada };
    const add = (key, text, ok, why, about, facts) => {
      const kind = key.split('-')[0];
      out.push({ key, text, ok, why, about, facts: facts || [FACT_OF[kind](key.slice(kind.length + 1))] });
    };
    RULERS.forEach((id) => {
      const held = P[id].titles.map((t) => t.title);
      TITLES.forEach((t) => {
        if (id === 'uros5' && t === 'краљ') return; // као Душанов савладар био је и краљ
        add('titula-' + id, `${name(id)} је носио титулу ${TITLE_GEN[t]}.`, held.includes(t),
          `${name(id)} је био ${reignText(P[id].titles)}.`, [id]);
      });
    });
    SINGLE_KTITOR.forEach((x) => {
      const m = M[x];
      const k = m.ktitor[0];
      const why = `${capitalize(m.acc)} је подигао ${name(k)} (${year(x)}).`;
      add('ktitor-' + x, `${name(k)} је подигао ${m.acc}.`, true, why, [x, k]);
      // Погрешан ктитор је владао бар 30 година пре или после градње.
      notBuilders([x])
        .filter((r) => m.builtYear < reignFrom(r) - 30 || m.builtYear > reignTo(r) + 30)
        .forEach((r) => add('ktitor-' + x, `${name(r)} је подигао ${m.acc}.`, false, why, [x, r]));
    });
    PEOPLE.filter((id) => P[id].father).forEach((id) => {
      const f = P[id].father;
      add('otac-' + id, `${name(f)} је отац ${gen(id)}.`, true, '', [id, f]);
      PEOPLE.forEach((x) => {
        const rel = relation(x, id);
        if (['деда', 'прадеда', 'стриц', 'брат', 'полубрат'].includes(rel)) {
          add('otac-' + id, `${name(x)} је отац ${gen(id)}.`, false, `Отац ${gen(id)} је ${name(f)}, а ${name(x)} му је ${rel}.`, [id, x]);
        }
      });
    });
    // Радослав је владао уз оца од 1227, а сам од 1228; Урош V уз Душана од 1346, а сам од 1355.
    RULERS.filter((id) => id !== 'radoslav' && id !== 'uros5').forEach((id) => {
      const from = reignFrom(id);
      const why = `${name(id)} је почео да влада ${from}. године.`;
      add('pocetak-' + id, why, true, why, [id]);
      RULERS.map(reignFrom).filter((y) => Math.abs(y - from) >= 10)
        .forEach((y) => add('pocetak-' + id, `${name(id)} је почео да влада ${y}. године.`, false, why, [id]));
    });
    [
      ['sava-1219', 'Свети Сава је постао први српски архиепископ 1219. године.', true, '', ['sava'], ['arhiepiskop']],
      ['sava-rastko', 'Свети Сава се пре монашења звао Растко.', true, '', ['sava'], ['rastko']],
      ['nemanja-simeon', 'Стефан Немања се као монах звао Симеон.', true, '', ['nemanja'], ['simeon']],
      ['zakonik', 'Стефан Душан је донео законик 1349. године.', true, '', ['dusan'], ['zakonik', F.vek('dusan')]],
      ['poslednji', 'Стефан Урош V је био последњи владар из династије Немањића.', true, '', ['uros5'], ['poslednji']],
      ['prvi-kralj', 'Стефан Немања је био први краљ из династије Немањића.', false,
        'Први краљ из династије Немањића био је Стефан Првовенчани, крунисан 1217. године.', ['nemanja', 'stefan'], ['prvi-kralj']],
      ['sava-najstariji', 'Свети Сава је био најстарији син Стефана Немање.', false,
        'Свети Сава је био најмлађи Немањин син, а најстарији је био Вукан.', ['sava', 'nemanja'], ['najmladji', F.otac('sava')]],
      ['dusan-poslednji', 'Стефан Душан је био последњи владар из династије Немањића.', false,
        'Последњи Немањић на престолу био је Душанов син Стефан Урош V.', ['dusan', 'uros5'], ['poslednji']],
      ['uros5-car', 'Стефан Урош V је био први српски цар.', false,
        'Први српски цар био је Стефан Душан, отац Уроша V.', ['uros5', 'dusan'], ['prvi-car', F.titula('uros5')]],
      ['zakonik-1217', 'Душанов законик донет је 1217. године.', false,
        'Душанов законик донет је 1349. године, а 1217. Стефан Првовенчани је постао краљ.', ['dusan', 'stefan'], ['zakonik', F.vek('dusan')]]
    ].forEach(([key, text, ok, why, about, facts]) => add('fix-' + key, text, ok, why, about, facts));
    return out;
  }

  function tnQuestions() {
    const groups = {};
    tnStatements().forEach((s) => (groups[s.key] = groups[s.key] || []).push(s));
    return variants(4, () => {
      const trueCount = pick([1, 2, 2, 3]);
      const chosen = [];
      const about = new Set();
      const kinds = {};
      for (const key of shuffle(Object.keys(groups))) {
        if (chosen.length === 4) break;
        const kind = key.split('-')[0];
        if ((kinds[kind] || 0) >= 2) continue;
        const nTrue = chosen.filter((s) => s.ok).length;
        const wantTrue = nTrue < trueCount;
        const wantFalse = chosen.length - nTrue < 4 - trueCount;
        let options = groups[key].filter((s) => (s.ok ? wantTrue : wantFalse) && !s.about.some((a) => about.has(a)));
        if (options.some((s) => s.ok) && options.some((s) => !s.ok)) {
          const truth = Math.random() < 0.5;
          options = options.filter((s) => s.ok === truth);
        }
        if (!options.length) continue;
        const s = pick(options);
        chosen.push(s);
        s.about.forEach((a) => about.add(a));
        kinds[kind] = (kinds[kind] || 0) + 1;
      }
      if (chosen.length < 4) return null;
      // Искази се виде, па задатак открива (или бар наговештава) све о чему говори.
      const facts = chosen.flatMap((s) => s.facts);
      return Tasks.makeGrid(task({
        id: 'tn-mix-' + chosen.map((s) => s.key).sort().join('_'), category: 'tn', subjects: Array.from(about),
        asks: facts.filter(notVek), shows: facts,
        text: 'Означи да ли је исказ тачан (Т) или нетачан (Н).',
        explanation: chosen.filter((s) => !s.ok).map((s) => s.why).join(' ')
      }), ['Т', 'Н'], chosen.map((s) => [s.text, s.ok ? 'Т' : 'Н']));
    });
  }

  // ---------- 13. Разврстај ----------
  function razvrstajQuestions() {
    const grid = (o, columns, rows) => Tasks.makeGrid(task(o), columns, shuffle(rows));
    return [].concat(
      variants(3, () => {
        const ids = [12, 13, 14].flatMap((c) => sample(DATED.filter((x) => century(M[x].builtYear) === c), 2)).sort(byBuilt);
        return grid({
          id: 'razv-vekm-' + ids.join('-'), category: 'razvrstaj', subjects: ids, asks: ids.map(F.godina),
          text: 'Разврстај задужбине по веку у коме су подигнуте.',
          explanation: ids.map((x) => `${M[x].name} – ${year(x)}`).join('; ') + '.'
        }, ['12. век', '13. век', '14. век'], ids.map((x) => [M[x].name, `${century(M[x].builtYear)}. век`]));
      }),
      variants(3, () => {
        const kings = RULERS.filter((id) => highestTitle(id) === 'краљ');
        const ids = ['nemanja', pick(['dusan', 'uros5'])].concat(sample(kings, 3)).sort(byPerson);
        return grid({
          id: 'razv-titula-' + ids.join('-'), category: 'razvrstaj', subjects: ids, asks: ids.map(F.titula),
          text: 'Разврстај владаре по највишој титули коју су носили.',
          explanation: ids.map((id) => `${name(id)} – ${titlesOf(id)}`).join('; ') + '.'
        }, TITLES.slice(), ids.map((id) => [name(id), highestTitle(id)]));
      }),
      variants(2, () => {
        const groups = { 'син': sonsOf('nemanja'), 'унук': sonsOf('stefan'), 'праунук': sonsOf('uros1') };
        const ids = Object.keys(groups).flatMap((rel) => sample(groups[rel], 2));
        return grid({
          id: 'razv-loza-' + ids.slice().sort().join('-'), category: 'razvrstaj', subjects: ['nemanja'].concat(ids),
          asks: ids.flatMap((id) => familyFacts(id, 'nemanja')),
          text: 'Разврстај: ко је Стефану Немањи син, ко унук, а ко праунук?',
          explanation: `Синови Стефана Немање: ${listed(groups['син'].map(name))}. ` +
            `Унуци (синови ${gen('stefan')}): ${listed(groups['унук'].map(name))}. ` +
            `Праунуци (синови ${gen('uros1')}): ${listed(groups['праунук'].map(name))}.`
        }, Object.keys(groups), ids.map((id) => [name(id), relation(id, 'nemanja')]));
      })
    );
  }

  // ---------- 14. Упиши одговор (година или век) ----------
  function upisiQuestions() {
    const typed = (o, answer, unit, also) => Tasks.makeInput(task(o), answer, unit, also);
    const out = [];
    // [одговор, о коме је, питање, објашњење, чињенице које се проверавају, чињенице које открива текст питања]
    [
      ['1217', 'stefan', 'Које године је Стефан Првовенчани крунисан за краља?',
        'Стефан Првовенчани је 1217. године постао први краљ из династије Немањића.',
        ['prvi-kralj'], ['prvi-kralj', F.titula('stefan')]],
      ['1219', 'sava', 'Које године је Свети Сава постао први српски архиепископ?',
        'Свети Сава је 1219. године постао први архиепископ самосталне српске цркве.',
        ['arhiepiskop'], ['arhiepiskop']],
      ['1346', 'dusan', 'Које године је Стефан Душан крунисан за цара?',
        'Стефан Душан је 1346. године у Скопљу крунисан за првог српског цара.',
        ['prvi-car'], ['prvi-car', F.titula('dusan')]],
      ['1349', 'dusan', 'Које године је Стефан Душан донео законик?',
        'Душанов законик донет је 1349. године.',
        ['zakonik'], ['zakonik']],
      ['1371', 'uros5', 'Које године је умро Стефан Урош V, последњи владар из династије Немањића?',
        'Стефан Урош V умро је 1371. године и са њим се завршила владавина Немањића.',
        ['poslednji', F.vlada('uros5')], ['poslednji']]
    ].forEach(([answer, id, text, explanation, asks, shows]) => out.push(typed({
      id: 'upis-fix-' + answer, category: 'upisi', subjects: [id], asks, shows, text, explanation, explainImage: P[id].image
    }, answer, 'година')));

    // Радослав и Урош V су почели као савладари, па година почетка није једнозначна.
    // Дечански је крунисан 1322, али је власт преузео већ после Милутинове смрти 1321.
    RULERS.filter((id) => id !== 'radoslav' && id !== 'uros5').forEach((id) => out.push(typed({
      id: 'upis-pocetak-' + id, category: 'upisi', subjects: [id], asks: [F.vlada(id)],
      text: `Које године је ${name(id)} почео да влада?`,
      explanation: `${name(id)} је био ${reignText(P[id].titles)}.`,
      explainImage: P[id].image
    }, reignFrom(id), 'година', id === 'decanski' ? [1321] : [])));

    Object.keys(M).filter((x) => M[x].ktitor.length).forEach((x) => {
      const m = M[x];
      const plural = m.ktitor.length > 1;
      const aux = plural ? 'су' : 'је';
      const verb = plural ? (m.verbPl || 'подигли') : (m.verb || 'подигао');
      const c = century(m.builtYear);
      out.push(typed({
        id: 'upis-vekm-' + x, category: 'upisi', subjects: [x].concat(m.ktitor),
        asks: [F.godina(x)], shows: [F.ktitor(x)],
        text: `У ком веку ${aux} ${ktitorNames(m)} ${verb} ${m.acc}?`,
        explanation: `${ktitorNames(m)} ${aux} ${verb} ${m.acc} ${m.built} године, а то је ${c}. век.`,
        explainImage: m.image
      }, c, 'век'));
    });

    // Само владари чија је цела владавина у једном веку.
    RULERS.filter((id) => century(reignFrom(id)) === century(reignTo(id))).forEach((id) => {
      const c = century(reignFrom(id));
      out.push(typed({
        id: 'upis-vekv-' + id, category: 'upisi', subjects: [id], asks: [F.vlada(id), F.vek(id)],
        text: `У ком веку је владао ${name(id)}?`,
        explanation: `${name(id)} је био ${reignText(P[id].titles)}, а то је ${c}. век.`,
        explainImage: P[id].image
      }, c, 'век'));
    });
    return out;
  }

  // ---------- 11. Карта ----------
  // Задужбине су на карти Рашке, Косова и Метохије, а Хиландар (на Светој гори) на карти Балкана.
  const MAPS = D.MAPS;
  const ON_RASKA = Object.keys(M).filter((x) => x !== 'hilandar');
  const plural = (s) => /и$/.test(s); // Дечани, Ђурђеви ступови, Свети арханђели

  // k насумичних задужбина (прва је `first`, ако је задата) чија су слова на карти довољно размакнута.
  function apart(map, list, k, first) {
    const out = first ? [first] : [];
    shuffle(list).forEach((x) => {
      if (out.length < k && !out.includes(x)
        && out.every((y) => Tasks.mapGap(map, M[x].coords, M[y].coords) >= Tasks.MAP_MIN_GAP)) out.push(x);
    });
    return out.length === k ? out : null;
  }

  // Шта је које слово на карти (осим слова `skip`): „Б – Жича; В – Сопоћани“.
  // places су исти низови [назив, coords] од којих је направљена карта.
  function letterList(marks, places, skip) {
    return marks.filter((m) => m.label !== skip)
      .map((m) => `${m.label} – ${places.find((p) => p[1] === m.coords)[0]}`).join('; ');
  }

  // „Студеница (код Краљева)“, али само „Црква Светог Ахилија у Ариљу“.
  const withPlace = (x) => (M[x].name.endsWith(M[x].place) ? M[x].name : `${M[x].name} (${M[x].place})`);

  function kartaQuestions() {
    return variants(8, () => {
      const ms = apart(MAPS.raska, ON_RASKA, 4);
      if (!ms) return null;
      const extra = pick(ON_RASKA.filter((x) => !ms.includes(x)));
      const t = Tasks.makeMap(task({
        id: 'karta-zad-' + ms.slice().sort().join('-'), category: 'karta', subjects: ms.concat(extra),
        asks: ms.concat(extra).map(F.mesto),
        text: 'На карти су словима означене задужбине Немањића. Повежи свако слово са задужбином која се ту налази.'
      }), 'raska', ms.map((x) => [M[x].name, M[x].coords]), [M[extra].name]);
      t.explanation = letterList(t.map.marks, ms.map((x) => [withPlace(x), M[x].coords]))
        + `. Вишак: ${withPlace(extra)}.`;
      return t;
    });
  }

  // Места за погрешна слова на карти Балкана (довољно далеко од Хиландара и једно од другог).
  const BALKAN_SPOTS = [
    ['манастир Студеница', M.studenica.coords],
    ['Охрид', [41.1169, 20.8017]],
    ['Цариград', [41.0125, 28.98]],
    ['Дубровник', [42.6403, 18.1083]]
  ];

  function mestoQuestions() {
    const out = ON_RASKA.map((x) => {
      const ms = apart(MAPS.raska, ON_RASKA, 4, x);
      if (!ms) return null;
      const places = ms.map((y) => [M[y].name, M[y].coords]);
      const verb = plural(M[x].name) ? 'се налазе' : 'се налази';
      const where = M[x].name.endsWith(M[x].place) ? M[x].name : `${M[x].name} ${verb} ${M[x].place}`;
      const t = Tasks.makeMapChoice({
        id: 'mesto-' + x, category: 'mesto', subject: x, asks: [F.mesto(x)], shows: [],
        text: `Којим словом је на карти означено где ${verb} ${M[x].name}?`,
        image: null, explainImage: M[x].image
      }, 'raska', places);
      t.explanation = `${where} – на карти је то слово ${t.answer}. `
        + `Остала слова: ${letterList(t.map.marks, places, t.answer)}.`;
      return t;
    });
    const places = [['Хиландар', M.hilandar.coords]].concat(shuffle(BALKAN_SPOTS).slice(0, 3));
    const h = Tasks.makeMapChoice({
      id: 'mesto-hilandar', category: 'mesto', subject: 'hilandar', asks: [F.mesto('hilandar')], shows: [],
      text: 'Којим словом је на карти означено где се налази манастир Хиландар?',
      image: null, explainImage: M.hilandar.image
    }, 'balkan', places);
    h.explanation = `Хиландар је на Светој гори (полуострво Атос у Грчкој) – на карти је то слово ${h.answer}. `
      + `Обновили су га 1198. Стефан Немања (монах Симеон) и његов син Сава. Остала слова: ${letterList(h.map.marks, places, h.answer)}.`;
    return out.concat(h);
  }

  // ---------- 15. Времеплов ----------
  // Догађаји о Немањићима са листе у js/vremeplov.js:
  // [о коме говоре, чињенице које се проверавају, чињенице које открива текст питања].
  const VREM = {
    nemanja: [['nemanja'], [F.vlada('nemanja')], [F.vek('nemanja')]],
    vazal: [['nemanja'], [], [F.vek('nemanja')]],
    morava: [['nemanja'], [], [F.vek('nemanja')]],
    stefan: [['stefan', 'nemanja'], [F.vlada('stefan'), F.vlada('nemanja')], [F.titula('stefan'), F.vek('stefan')]],
    'nemanja-smrt': [['nemanja'], [], [F.vek('nemanja')]],
    kraljevina: [['stefan'], ['prvi-kralj'], []],
    autokefalnost: [['sava'], ['arhiepiskop'], []],
    gacko: [['dragutin', 'uros1'], [F.vlada('dragutin'), F.vlada('uros1')], []],
    dezevo: [['milutin', 'dragutin'], [F.vlada('milutin'), F.vlada('dragutin')], [F.titula('milutin'), F.vek('milutin')]],
    'milutin-vizantija': [['milutin'], [], [F.vek('milutin')]],
    velbuzd: [['decanski', 'dusan'], [], []],
    'dusan-kralj': [['dusan', 'decanski'], [F.vlada('dusan'), F.vlada('decanski')], [F.titula('dusan'), F.vek('dusan')]],
    ston: [['dusan'], [], [F.vek('dusan')]],
    'sveta-loza': [['decani'], [], []],
    patrijarsija: [['dusan'], [], []],
    'dusan-car': [['dusan'], ['prvi-car'], ['prvi-car', F.titula('dusan'), F.vek('dusan')]],
    zakonik: [['dusan'], ['zakonik'], ['zakonik', F.vek('dusan')]],
    'uros-car': [['uros5', 'dusan'], [F.vlada('uros5'), F.vlada('dusan')], [F.titula('uros5'), F.vek('uros5')]],
    vukasin: [['uros5'], [], [F.titula('uros5'), F.vek('uros5')]],
    marica: [['uros5'], [], []]
  };
  // Иста питања већ постоје међу питањима за уписивање (почетак владавине, upis-fix).
  const VREM_NOT_TYPED = ['nemanja', 'stefan', 'kraljevina', 'autokefalnost', 'dezevo', 'dusan-kralj', 'dusan-car', 'zakonik'];
  // Догађаји у којима се помиње неки Немањић не питају ко је тада владао.
  const NAMES_RULER = /Немањ(?!ић)|Првовенчан|Радослав|Владислав|Урош|Драгутин|Милутин|Дечанск|Душан|Вукан/;
  const rulersIn = (y) => RULERS.filter((id) => P[id].titles.some((t) => t.from <= y && y <= t.to));
  // Владар Србије у години y, ако је једини владао и годину пре и годину после ње (иначе null).
  function onlyRuler(y) {
    const around = [y - 1, y, y + 1].map(rulersIn);
    return around.every((list) => list.length === 1 && list[0] === around[1][0]) ? around[1][0] : null;
  }

  function vremeplovQuestions() {
    const out = [];
    Object.entries(VREM).forEach(([id, [subjects, asks, shows]]) => {
      const e = V.byId(id);
      const person = subjects.find((s) => P[s]);
      const facts = { asks: ['dog:' + id].concat(asks), explainImage: person ? P[person].image : null };
      out.push(q(Object.assign({
        id: 'vrem-god-' + id, category: 'vremeplov', subject: subjects[0], shows,
        text: `${e.text} – које године?`, answer: `${e.y}.`,
        pool: V.nearYears(e, 6).map((y) => `${y}.`), explanation: V.describe(e)
      }, facts)));
      if (!VREM_NOT_TYPED.includes(id)) {
        out.push(Tasks.makeInput(task(Object.assign({
          id: 'upis-vrem-' + id, category: 'upisi', subjects, shows: shows.filter(notVek),
          text: `${e.text} – које године?`, explanation: V.describe(e)
        }, facts)), e.y, 'година', e.also));
      }
    });
    // Упоредни времеплов: шта се у свету догађало док је владао неки Немањић.
    V.EVENTS.filter((e) => V.sure(e) && !V.isRange(e) && !NAMES_RULER.test(e.text)).forEach((e) => {
      const r = onlyRuler(e.y);
      if (!r) return;
      const near = RULERS.filter((x) => x !== r && Math.abs(RULERS.indexOf(x) - RULERS.indexOf(r)) <= 2);
      // Драгутин је после 1282. владао само Сремом.
      const notRuling = (x) => !(x === 'dragutin' && e.y >= 1282 && e.y <= 1316);
      out.push(q({
        id: 'vrem-ko-' + e.id, category: 'vremeplov', subject: r,
        asks: [F.vlada(r), F.vek(r)], shows: ['dog:' + e.id],
        text: `${e.y}. године: ${V.sentence(e.text)} Ко је тада владао Србијом?`,
        answer: name(r), must: near.filter(notRuling).map(name), pool: RULERS.filter(notRuling).map(name),
        explanation: `${V.describe(e)} Србијом је тада владао ${name(r)}: ${reignText(P[r].titles)}.`,
        explainImage: P[r].image
      }));
    });
    return out;
  }

  const CATEGORY_LABELS = Object.assign({
    vlast: { icon: '👑', label: 'Владавина и титуле' },
    rodjenje: { icon: '🍼', label: 'Рођење' },
    otac: { icon: '👨‍👦', label: 'Отац и његова титула' },
    zaduzbina: { icon: '⛪', label: 'Задужбине' },
    stablo: { icon: '🌳', label: 'Родбина и стабло' },
    'slika-vladar': { icon: '🖼️', label: 'Препознај на фресци' },
    'slika-manastir': { icon: '🏛️', label: 'Препознај задужбину' },
    mesto: { icon: '🧭', label: 'Где се налази?' },
    vremeplov: { icon: '🕰️', label: 'Времеплов' }
  }, Tasks.TASK_LABELS);

  // Распоред једне игре од 10 питања: 5 питања са избором (владавина, рођење, отац или
  // времеплов, задужбина или стабло, фреска и задужбина на слици или на карти), 3 задатка као на
  // такмичењу (један може бити карта) и 2 питања у која се уписује година или век.
  // Ставка са више категорија узима једну од њих.
  const GAME_PLAN = [
    'vlast', ['rodjenje', 'otac', 'vremeplov'], ['zaduzbina', 'stablo'], 'slika-vladar', ['slika-manastir', 'mesto'],
    ['redosled', 'lenta'], ['povezi', 'tabela', 'karta'], ['vise', 'tn', 'razvrstaj'], 'upisi', 'upisi'
  ];

  function allQuestions() {
    const unique = new Map();
    [].concat(
      vlastQuestions(), rodjenjeQuestions(), otacQuestions(), zaduzbinaQuestions(), stabloQuestions(), slikaQuestions(),
      mestoQuestions(), redosledQuestions(), lentaQuestions(), poveziQuestions(), tabelaQuestions(), kartaQuestions(),
      viseQuestions(), tnQuestions(), razvrstajQuestions(), upisiQuestions(), vremeplovQuestions()
    ).forEach((x) => x && !unique.has(x.id) && unique.set(x.id, x));
    return Array.from(unique.values());
  }

  function generateGame() {
    return Tasks.pickRound(GAME_PLAN, allQuestions(), {
      typeOf: (x) => x.id.split('-').slice(0, 2).join('-'),
      label: (cat) => CATEGORY_LABELS[cat].label
    });
  }

  // Догађаји из времеплова који се питају и у главној игри.
  const TIMELINE_IDS = Object.keys(VREM);
  const api = { generateGame, allQuestions, relation, CATEGORY_LABELS, GAME_PLAN, TIMELINE_IDS };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Quiz = api;
})(typeof window !== 'undefined' ? window : globalThis);
