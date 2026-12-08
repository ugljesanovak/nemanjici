// Упоредни времеплов за 6. разред (4–15. век), по листи из школе.
// Догађај: { id, y, to, when, c, text, short, note, topic, ... }
//   y, to  – година, односно почетак и крај периода (нема их кад листа наводи само век);
//   when   – ознака уместо године („почетак 7. века“, „1391/92.“);
//   c      – век у коме се приказује (рачуна се из године ако није задат);
//   text   – опис као на листи, без година; short – краћи опис за задатке са више догађаја;
//   note   – објашњење или исправка (где се листа не слаже са изворима, то пише у напомени);
//   topic  – тема питања у игри „Средњи век“ (у истој рунди нема два питања о истој теми);
//   band   – владар или период из бочне колоне листе; who – име владара за питања „Ко је владао…“;
//   verb   – глагол за питања о периоду („је трајао“, „је живео“…).
// Ограничења за питања:
//   quiz: false  – догађај се само приказује (нејасно време);
//   also: [...]  – други извори наводе другу годину: она се прихвата кад се година уписује,
//                  а догађај не улази у питања са понуђеним годинама;
//   exact: false – година је приближна, па се пита само век;
//   vek: false   – век се не пита (нпр. „око 1000.“, што може бити и крај 10. и почетак 11. века).
(function (root) {
  const EVENTS = [
    // ---------- 4. век ----------
    { id: 'konstantin', y: 324, to: 337, text: 'Цар Константин Велики', who: 'Константин Велики', topic: 'rim',
      ask: 'Цар Константин Велики – од које до које године је сам владао целим Римским царством?',
      note: 'Цар је постао 306, а целим Римским царством сам је владао од 324. до смрти 337. године.' },
    { id: 'milanski-edikt', y: 313, text: 'Милански едикт', topic: 'rim',
      note: 'Хришћани смеју слободно да исповедају своју веру.' },
    { id: 'carigrad', y: 330, text: 'Изградња Цариграда (Константинопоља)', short: 'Цариград постаје престоница', topic: 'rim',
      note: 'Цариград је 330. свечано проглашен за нову престоницу царства.' },
    { id: 'huni', y: 375, text: 'Пролазак Хуна кроз „Врата народа“', topic: 'nomadi',
      note: 'Тиме почиње Велика сеоба народа.' },
    { id: 'podela-rima', y: 395, text: 'Подела Римског царства', topic: 'rim',
      note: 'Царство је подељено на Западно и Источно.' },
    { id: 'seoba', c: 4, when: '4–7. век', band: true, text: 'Велика сеоба народа', topic: 'seoba', quiz: false },

    // ---------- 5. век ----------
    { id: 'atila', y: 434, to: 453, text: 'Атила „Бич Божји“, вођа Хуна', who: 'Атила', topic: 'nomadi' },
    { id: 'pad-zapada', y: 476, text: 'Пад Западног римског царства', topic: 'rim',
      note: 'Тај догађај се узима као почетак средњег века.' },

    // ---------- 6. век ----------
    { id: 'justinijan', y: 527, to: 565, text: 'Јустинијан, византијски цар', who: 'Јустинијан', topic: 'vizantija' },
    { id: 'sloveni', c: 6, when: '6. век', text: 'Насељавање Словена на Балканско полуострво', topic: 'sloveni', quiz: false,
      note: 'Словени су се на Балкан насељавали у 6. и 7. веку.' },
    { id: 'avari', c: 6, when: '6. век', text: 'Насељавање Авара у Панонију – после Словена', short: 'Авари се насељавају у Панонију', topic: 'nomadi',
      note: 'Авари су у Панонију стигли 567/568. године.' },
    { id: 'muhamed', y: 570, to: 632, text: 'Мухамед, муслимански пророк', verb: 'је живео', topic: 'arabljani',
      note: 'Година рођења је приближна.' },

    // ---------- 7. век ----------
    { id: 'dubrovnik', c: 7, when: 'почетак 7. века', text: 'Настанак Дубровника', topic: 'dubrovnik' },
    { id: 'teme', c: 7, when: 'почетак 7. века', text: 'Настанак тематског уређења у Византији', short: 'настанак тема у Византији', topic: 'vizantija',
      note: 'Теме су области којима управља заповедник војске.' },
    { id: 'hidzra', y: 622, text: 'Прелазак Мухамеда из Меке у Медину (хиџра)', short: 'хиџра', topic: 'arabljani' },
    { id: 'samo', y: 623, to: 658, text: 'Самов племенски савез', verb: 'је постојао', topic: 'sloveni' },
    { id: 'opsada-626', y: 626, text: 'Словени и Авари нападају Цариград', topic: 'sloveni' },
    { id: 'bugari', y: 680, text: 'Бугари се насељавају на Балкан', topic: 'bugari',
      note: 'Византија је 681. признала бугарску државу.' },

    // ---------- 8. век ----------
    { id: 'spanija', y: 711, text: 'Арабљани освајају Визиготску Шпанију', topic: 'arabljani' },
    { id: 'karlo', y: 768, to: 814, text: 'Карло Велики, франачки краљ и цар', who: 'Карло Велики', topic: 'franci',
      note: 'Краљ је постао 768, а цар 800. године.' },
    { id: 'karlo-car', y: 800, text: 'Крунисање Карла Великог за цара', topic: 'franci' },
    { id: 'arabljani-raspad', c: 8, when: 'крај 8. века', text: 'Распад Арабљанске државе', topic: 'arabljani',
      note: 'Од калифата се одвајају самосталне државе, као Кордобски емират у Шпанији.' },

    // ---------- 9. век ----------
    { id: 'ljudevit', y: 819, to: 821, text: 'Устанак Људевита Посавског против Франачке', short: 'устанак Људевита Посавског', topic: 'hrvatska' },
    { id: 'karantanija', y: 820, text: 'Карантанија губи независност', topic: 'sloveni' },
    { id: 'vlastimir', c: 9, when: 'средина 9. века', text: 'Кнез Властимир – настанак прве српске државе', short: 'кнез Властимир', topic: 'srbija' },
    { id: 'verden', y: 843, text: 'Верденски споразум – подела Франачког царства', short: 'Верденски споразум', topic: 'franci' },
    { id: 'moravska', y: 863, text: 'Свети Ћирило и Методије одлазе у Великоморавску кнежевину', short: 'Ћирило и Методије одлазе у Моравску', topic: 'pismenost' },
    { id: 'metodije', y: 885, text: 'Методијева смрт', topic: 'pismenost' },
    { id: 'vasilije1', y: 867, to: 886, text: 'Василије I, византијски цар', who: 'Василије I', topic: 'vizantija' },
    { id: 'primorska-hrvatska', c: 9, when: 'друга половина 9. века', text: 'Настанак Приморске Хрватске', topic: 'hrvatska' },
    { id: 'pokrstavanje', c: 9, when: 'друга половина 9. века', text: 'Покрштавање Срба и Бугара', topic: 'crkva' },
    { id: 'glagoljica', c: 9, when: 'друга половина 9. века', text: 'Настанак глагољице', topic: 'pismenost' },
    { id: 'madjari', c: 9, when: 'друга половина 9. века', text: 'Насељавање Мађара (Угра) у Панонску низију', short: 'Мађари се насељавају у Панонију', topic: 'nomadi' },

    // ---------- 10. век ----------
    { id: 'simeon', c: 10, y: 893, to: 927, text: 'Симеон, бугарски цар', who: 'Симеон', topic: 'bugari',
      note: 'Кнез је постао 893, а царем се прогласио 913. године.' },
    { id: 'tomislav', y: 910, to: 930, text: 'Томислав, краљ Хрватске', who: 'Томислав', topic: 'hrvatska',
      note: 'Године његове владавине су приближне.' },
    { id: 'tomislav-kruna', y: 925, text: 'Томислав се крунише за краља', topic: 'hrvatska' },
    { id: 'caslav', y: 950, text: 'Смрт српског кнеза Часлава', topic: 'srbija', note: 'Часлав је погинуо око 950. године.' },
    { id: 'oton', y: 955, text: 'Немачки краљ Отон I побеђује Угре', topic: 'ugarska',
      note: 'Отон (Ото) I крунисан је за цара тек 962, па је 955. био краљ (на листи пише „немачки цар“).' },
    { id: 'cirilica', c: 10, when: '10. век', text: 'Настанак ћирилице (Свети Климент)', topic: 'pismenost', quiz: false,
      note: 'Ћирилица је настала крајем 9. или почетком 10. века међу ученицима Ћирила и Методија (на листи: средина 10. века).' },
    { id: 'bugarska-pad', y: 971, text: 'Крај Првог бугарског царства', topic: 'bugari',
      note: 'Византија осваја источну Бугарску, а на западу се убрзо диже Самуило.' },
    { id: 'petrova-crkva', c: 10, when: '—', text: 'Црква Светог Петра код Новог Пазара', topic: 'umetnost', quiz: false,
      note: 'Петрова црква је најстарија сачувана црква у Србији.' },
    { id: 'romanika', c: 10, when: '10–12. век', text: 'Романички стил у уметности', topic: 'umetnost', quiz: false },
    { id: 'samuilo-ustanak', y: 976, text: 'Почетак Самуиловог устанка', topic: 'bugari' },
    { id: 'vasilije2', y: 976, to: 1025, band: true, text: 'Василије II, византијски цар', who: 'Василије II', topic: 'vizantija' },
    { id: 'samuilo-band', y: 976, to: 1018, band: true, text: 'Самуилов устанак', topic: 'bugari' },
    { id: 'vladimir-band', y: 978, to: 1015, band: true, text: 'Кнез Јован Владимир', topic: 'srbija', quiz: false,
      note: 'По новијим истраживањима, убијен је 1016. године.' },
    { id: 'brizinski', y: 1000, text: 'Брижински споменици', topic: 'pismenost', vek: false,
      note: 'Најстарији сачувани текстови на словенском језику писани латиницом, из времена око 1000. године.' },

    // ---------- 11. век ----------
    { id: 'teme-vrhunac', c: 11, when: '—', text: 'Врхунац тематског уређења у Византијском царству', topic: 'vizantija', quiz: false },
    { id: 'belasica', y: 1014, text: 'Битка на Беласици', topic: 'bugari' },
    { id: 'vladimir', y: 1015, also: [1016], text: 'Убијен српски кнез Јован Владимир', topic: 'srbija',
      note: 'По новијим истраживањима, то се догодило 1016. године.' },
    { id: 'samuilo-smrt', y: 1015, also: [1014], text: 'Смрт цара Самуила', topic: 'bugari',
      note: 'Многи извори наводе да је Самуило умро у октобру 1014, убрзо после битке на Беласици.' },
    { id: 'vasilije-gusi', y: 1018, text: 'Цар Василије II гуши Самуилов устанак', topic: 'bugari' },
    { id: 'vasilije-smrt', y: 1025, text: 'Смрт византијског цара Василија II', topic: 'vizantija' },
    { id: 'pronija', c: 11, when: '11–12. век', text: 'Установљавање проније у Византији (Комнини)', topic: 'vizantija', quiz: false },
    { id: 'zeta', c: 11, when: '11. век', text: 'Дукља преименована у Зету', topic: 'srbija' },
    { id: 'vojislav', y: 1035, to: 1042, text: 'Устанак Стефана Војислава против Византије', short: 'устанак Стефана Војислава', topic: 'srbija' },
    { id: 'raskol', y: 1054, text: 'Велики раскол у хришћанској цркви', topic: 'crkva' },
    { id: 'grgur', y: 1073, to: 1085, text: 'Папа Гргур VII', verb: 'је био папа', topic: 'crkva',
      note: 'На листи пише „Гргур XII“, али је у то време папа био Гргур VII.' },
    { id: 'mihailo', y: 1077, text: 'Михаило Зетски добија краљевску титулу', topic: 'srbija' },
    { id: 'klermon', y: 1095, text: 'Сабор у Клермону', topic: 'krstaski' },
    { id: 'prvi-krstaski', y: 1096, to: 1099, text: 'Први крсташки рат', topic: 'krstaski' },
    { id: 'seldzuci', c: 11, when: '11. век', text: 'Турци Селџуци оснивају велику државу у Азији', short: 'држава Турака Селџука', topic: 'turci' },

    // ---------- 12. век ----------
    { id: 'hrvatska-ugarska', y: 1102, text: 'Хрватска губи самосталност', topic: 'hrvatska',
      note: 'Хрватска и Угарска добијају заједничког краља.' },
    { id: 'bodin', y: 1102, also: [1101], text: 'Смрт Константина Бодина', topic: 'srbija',
      note: 'Многи извори наводе да је Бодин умро 1101. године.' },
    { id: 'drugi-krstaski', y: 1147, to: 1149, text: 'Други крсташки рат', topic: 'krstaski' },
    { id: 'letopis', c: 12, when: '12. век', text: 'Састављен „Летопис попа Дукљанина“', topic: 'izvori' },
    { id: 'univerziteti', c: 12, when: '12. век', text: 'Први универзитети у западној Европи (Оксфорд у Енглеској)', topic: 'grad', quiz: false,
      note: 'Најстарији универзитети, у Болоњи, Паризу и Оксфорду, настали су крајем 11. и у 12. веку.' },
    { id: 'gotika', c: 12, when: '12. век', text: 'Готика замењује романику у уметности', short: 'готика замењује романику', topic: 'umetnost',
      note: 'Готика се јавља средином 12. века у Француској.' },
    { id: 'nemanja', y: 1166, text: 'Немања постаје владар Рашке – почетак владавине Немањића', short: 'Немања постаје владар Рашке', topic: 'nemanjici' },
    { id: 'nemanja-band', y: 1166, to: 1196, band: true, text: 'Стефан Немања, рашки велики жупан', who: 'Стефан Немања', topic: 'nemanjici' },
    { id: 'vazal', y: 1172, text: 'Немања постаје вазал византијског цара Манојла I Комнина', short: 'Немања постаје вазал Византије', topic: 'nemanjici',
      note: 'На листи пише „Манојла II“, али је тада владао цар Манојло I Комнин.' },
    { id: 'manojlo', y: 1180, text: 'Смрт византијског цара Манојла I Комнина', short: 'умире цар Манојло I Комнин', topic: 'vizantija' },
    { id: 'kulin', y: 1180, text: 'Бан Кулин постаје владар Босне', topic: 'bosna' },
    { id: 'kulin-band', y: 1180, to: 1204, band: true, text: 'Бан Кулин', who: 'бан Кулин', topic: 'bosna' },
    { id: 'treci-krstaski', y: 1189, to: 1192, text: 'Трећи крсташки рат (Фридрих Барбароса и Ричард Лавље Срце)', short: 'Трећи крсташки рат', topic: 'krstaski' },
    { id: 'morava', y: 1190, text: 'Немањин пораз на Морави од византијског цара', short: 'Немањин пораз на Морави', topic: 'nemanjici',
      note: 'Немању је победио цар Исак II Анђео.' },
    { id: 'miroslavljevo', y: 1192, exact: false, text: 'Мирослављево јеванђеље', topic: 'pismenost',
      note: 'Данас се сматра да је написано између 1180. и 1191. године.' },
    { id: 'stefan', y: 1196, text: 'Стефан Немањић постаје рашки велики жупан', short: 'Стефан Немањић постаје велики жупан', topic: 'nemanjici' },
    { id: 'stefan-band', y: 1196, to: 1227, band: true, text: 'Стефан Немањић Првовенчани', topic: 'nemanjici', quiz: false,
      note: 'Неки извори наводе да је владао до 1228. године.' },
    { id: 'nemanja-smrt', y: 1199, text: 'Стефан Немања умире у Хиландару', topic: 'nemanjici' },

    // ---------- 13. век ----------
    { id: 'vukan', y: 1202, to: 1205, text: 'Грађански рат у Србији између Стефана и брата Вукана', short: 'рат Стефана и Вукана', topic: 'nemanjici',
      note: 'Вукан је 1202. збацио Стефана, а Стефан је 1204. повратио власт.' },
    { id: 'cetvrti-krstaski', y: 1202, to: 1204, text: 'Четврти крсташки рат', topic: 'krstaski' },
    { id: 'carigrad-1204', y: 1204, text: 'Крсташи у Четвртом крсташком рату освајају Цариград', short: 'крсташи освајају Цариград', topic: 'krstaski' },
    { id: 'latinsko', y: 1204, to: 1261, band: true, text: 'Латинско царство у Цариграду; Никејско царство', verb: 'је постојало', topic: 'vizantija',
      ask: 'Латинско царство у Цариграду – од које до које године је постојало?',
      note: 'Византинци су у то време имали своју државу са средиштем у Никеји.' },
    { id: 'decji', y: 1212, text: 'Дечји крсташки рат', topic: 'krstaski' },
    { id: 'magna-carta', y: 1215, text: 'Велика повеља слобода краља Јована без Земље', short: 'Велика повеља слобода', topic: 'engleska' },
    { id: 'kraljevina', y: 1217, text: 'Србија постаје краљевина', topic: 'nemanjici',
      note: 'Стефан Немањић крунисан је за краља, па га зовемо Првовенчани.' },
    { id: 'autokefalnost', y: 1219, text: 'Проглашење аутокефалне (самосталне) српске архиепископије', short: 'српска црква постаје самостална', topic: 'crkva',
      note: 'Први архиепископ био је Свети Сава.' },
    { id: 'radoslav', y: 1227, to: 1234, text: 'Радослав Немањић, српски краљ', who: 'Радослав', topic: 'nemanjici' },
    { id: 'vladislav', y: 1234, to: 1243, text: 'Владислав Немањић, српски краљ', who: 'Владислав', topic: 'nemanjici' },
    { id: 'uros1-band', y: 1243, to: 1276, band: true, text: 'Урош I Немањић, српски краљ', who: 'Урош I', topic: 'nemanjici' },
    { id: 'obnova-vizantije', y: 1261, text: 'Обнова Византијског царства', topic: 'vizantija' },
    { id: 'sasi', c: 13, when: '13. век', text: 'Долазак Саса у Србију', topic: 'rudarstvo',
      note: 'Саси, рудари из немачких земаља, дошли су средином 13. века, за владе Уроша I.' },
    { id: 'kraj-krstaskih', y: 1270, text: 'Крај крсташких ратова', topic: 'krstaski' },
    { id: 'gacko', y: 1276, text: 'Битка код Гацка – смена на српском престолу', short: 'битка код Гацка', topic: 'nemanjici',
      note: 'Драгутин збацује оца Уроша I и постаје краљ.' },
    { id: 'dragutin', y: 1276, to: 1282, text: 'Драгутин Немањић, српски краљ', who: 'Драгутин', topic: 'nemanjici',
      note: 'После 1282. владао је Сремом.' },
    { id: 'dezevo', y: 1282, text: 'Сабор у Дежеви – Милутин постаје краљ', short: 'сабор у Дежеви', topic: 'nemanjici' },
    { id: 'milutin-band', y: 1282, to: 1321, band: true, text: 'Милутин Немањић', who: 'Милутин', topic: 'nemanjici' },
    { id: 'milutin-vizantija', y: 1299, text: 'Крај рата између Милутина и Византије', short: 'мир Милутина и Византије', topic: 'nemanjici',
      note: 'Милутин се тада оженио византијском принцезом Симонидом.' },

    // ---------- 14. век ----------
    { id: 'dragutin-milutin', c: 14, when: 'почетак 14. века', text: 'Рат Драгутина и Милутина', topic: 'nemanjici' },
    { id: 'kotromanic-band', y: 1314, to: 1353, band: true, text: 'Стјепан II Котроманић, босански бан', who: 'Стјепан II Котроманић', topic: 'bosna' },
    { id: 'kotromanic', y: 1314, text: 'Долазак Стјепана Котроманића на чело Босанске државе', short: 'Стјепан II Котроманић постаје бан', topic: 'bosna' },
    { id: 'decanski-band', y: 1321, to: 1331, band: true, text: 'Стефан Дечански', who: 'Стефан Дечански', topic: 'nemanjici',
      note: 'Власт је преузео после Милутинове смрти 1321, а крунисан је 1322. године.' },
    { id: 'velbuzd', y: 1330, text: 'Битка код Велбужда (Ћустендила)', short: 'битка код Велбужда', topic: 'nemanjici',
      note: 'Стефан Дечански и млади Душан победили су Бугаре.' },
    { id: 'dusan-kralj', y: 1331, text: 'Душан Немањић постаје краљ Србије', short: 'Душан постаје краљ', topic: 'dusan' },
    { id: 'dusan-band', y: 1331, to: 1355, band: true, text: 'Цар Душан „Силни“, српски краљ и цар', who: 'Душан', topic: 'dusan' },
    { id: 'sveta-loza', y: 1340, text: 'Насликана „Света лоза Немањића“ у Високим Дечанима', short: 'Света лоза у Дечанима', topic: 'umetnost' },
    { id: 'turci-balkan', c: 14, when: '14. век', text: 'Прелазак Турака на Балканско полуострво – Једрене постаје престоница', short: 'Турци прелазе на Балкан', topic: 'turci' },
    { id: 'sat', c: 14, when: '14. век', text: 'Први сат на општинској згради у Фиренци', short: 'први сат у Фиренци', topic: 'nauke' },
    { id: 'ston', y: 1333, text: 'Душан уступа Дубровчанима Стон и Пељешац', short: 'Дубровник добија Стон и Пељешац', topic: 'dubrovnik',
      note: 'На листи пише „цар Душан“, али Душан је тада био краљ – цар је постао 1346.' },
    { id: 'patrijarsija', y: 1346, text: 'Српска архиепископија постаје патријаршија', short: 'српска црква постаје патријаршија', topic: 'crkva' },
    { id: 'dusan-car', y: 1346, text: 'Душаново крунисање за цара – Србија постаје царство', short: 'Душан постаје цар', topic: 'dusan' },
    { id: 'zakonik', y: 1349, text: 'На сабору у Скопљу донет Душанов законик', short: 'Душанов законик', topic: 'zakoni' },
    { id: 'ser', y: 1352, also: [1353, 1354], text: 'На сабору у Серу допуњен Душанов законик', topic: 'zakoni',
      note: 'По многим изворима, законик је допуњен 1353. или 1354. године.' },
    { id: 'tvrtko', y: 1353, text: 'Долазак Твртка Котроманића на чело Босанске државе', short: 'Твртко постаје бан Босне', topic: 'bosna' },
    { id: 'tvrtko-band', y: 1353, to: 1391, band: true, text: 'Твртко Котроманић', who: 'Твртко I', topic: 'bosna' },
    { id: 'uros-car', y: 1355, text: 'Урош „Нејаки“ постаје српски цар', short: 'Урош постаје цар', topic: 'nemanjici' },
    { id: 'uros5-band', y: 1355, to: 1371, band: true, text: 'Урош „Нејаки“, српски цар', who: 'Урош „Нејаки“', topic: 'nemanjici' },
    { id: 'vukasin', y: 1365, text: 'Вукашин Мрњавчевић постаје савладар цара Уроша', short: 'Вукашин постаје савладар', topic: 'nemanjici' },
    { id: 'marica', y: 1371, text: 'Маричка битка код места Черномен', short: 'Маричка битка', topic: 'turci',
      note: 'Битка је била 26. септембра.' },
    { id: 'lazar-band', y: 1371, to: 1389, band: true, text: 'Лазар Хребељановић, кнез Моравске Србије', who: 'кнез Лазар', topic: 'lazar' },
    { id: 'tvrtko-kralj', y: 1377, text: 'Твртко I се крунише у Милешеви за краља (на Митровдан)', short: 'Твртко се крунише за краља', topic: 'bosna' },
    { id: 'berat', y: 1385, text: 'Битка код Берата (на Саври) – Турци побеђују Балшу II', short: 'битка код Берата', topic: 'zeta',
      note: 'Балша II је погинуо у бици. На листи пише да су Турци поражени, али су у овој бици победили Турци.' },
    { id: 'kosovo', y: 1389, text: 'Косовска битка', topic: 'lazar',
      note: '15. јуна по старом, односно 28. јуна по новом календару – Видовдан.' },
    { id: 'stefan-lazarevic', y: 1389, text: 'Стефан Лазаревић постаје владар Српске државе', short: 'Стефан Лазаревић постаје владар', topic: 'despotovina' },
    { id: 'stefan-lazarevic-band', y: 1389, to: 1427, band: true, text: 'Стефан Лазаревић, српски кнез и деспот', who: 'Стефан Лазаревић', topic: 'despotovina' },
    { id: 'skoplje', y: 1391, also: [1392], when: '1391/92.', text: 'Турци освајају Скопље Вука Бранковића', topic: 'turci' },
    { id: 'primorje', y: 1399, when: 'крај 14. века (1399.)', text: 'Босански владар предаје Дубровчанима приморје од града до Стона', short: 'Дубровник добија приморје', topic: 'dubrovnik' },
    { id: 'rovine', y: 1395, text: 'Битка на Ровинама', topic: 'turci' },
    { id: 'nikopolj', y: 1396, text: 'Битка код Никопоља', topic: 'turci' },

    // ---------- 15. век ----------
    { id: 'angora', y: 1402, text: 'Битка код Ангоре', topic: 'turci' },
    { id: 'despotovina', y: 1402, text: 'Стефан Лазаревић добија деспотску титулу од византијског цара – Србија постаје деспотовина', short: 'Србија постаје деспотовина', topic: 'despotovina' },
    { id: 'balsa', y: 1403, text: 'Балша III Балшић постаје владар Зете', short: 'Балша III постаје владар Зете', topic: 'zeta' },
    { id: 'balsa-band', y: 1403, to: 1420, also: [1421], band: true, text: 'Балша III Балшић', who: 'Балша III', topic: 'zeta',
      note: 'Многи извори наводе да је умро 1421. године.' },
    { id: 'konavle', y: 1419, text: 'Дубровник купује жупу Конавле', topic: 'dubrovnik',
      note: 'Дубровачкој републици припадала су и острва Мљет и Ластово.' },
    { id: 'zeta-despotovina', y: 1420, also: [1421], text: 'Зета улази у састав Српске деспотовине', topic: 'zeta',
      note: 'То се догодило после смрти Балше III, која се најчешће наводи у 1421. години.' },
    { id: 'djuradj', y: 1427, text: 'Ђурађ Бранковић постаје српски деспот', short: 'Ђурађ Бранковић постаје деспот', topic: 'despotovina' },
    { id: 'djuradj-band', y: 1427, to: 1456, band: true, text: 'Ђурађ Бранковић, српски деспот', who: 'Ђурађ Бранковић', topic: 'despotovina' },
    { id: 'smederevo', y: 1430, to: 1433, text: 'Изградња Смедерева као нове престонице', short: 'изградња Смедерева', verb: 'је трајала', topic: 'despotovina' },
    { id: 'brasov', y: 1432, text: 'Битка код Брашова – пораз Турака од влашког војводе', short: 'битка код Брашова', topic: 'turci' },
    { id: 'prvi-pad', y: 1439, text: 'Први пад Деспотовине', topic: 'despotovina' },
    { id: 'obnova-despotovine', y: 1444, text: 'Обнова Српске деспотовине', topic: 'despotovina' },
    { id: 'stamparija', y: 1450, when: 'средина 15. века (1450.)', text: 'Прва штампарија у немачком граду Мајнцу', short: 'прва штампарија', topic: 'nauke',
      note: 'Штампарију је направио Јохан Гутенберг.' },
    { id: 'pad-vizantije', y: 1453, text: 'Пад Византијског царства', topic: 'vizantija',
      note: 'Турци освајају Цариград. Та година се узима као крај средњег века.' },
    { id: 'kanalizacija', c: 15, when: '15. век', text: 'Прва канализација', topic: 'grad', quiz: false },
    { id: 'korvin', y: 1458, text: 'Матија Корвин постаје угарски краљ', topic: 'ugarska' },
    { id: 'korvin-band', y: 1458, to: 1490, band: true, text: 'Матија Корвин, угарски краљ', who: 'Матија Корвин', topic: 'ugarska' },
    { id: 'pad-despotovine', y: 1459, text: 'Коначан пад Српске деспотовине под Турке', short: 'пад Српске деспотовине', topic: 'despotovina',
      note: 'Последњи српски деспот био је босански краљ Стефан Томашевић.' },
    { id: 'pad-bosne', y: 1463, text: 'Пад Босне под Турке', topic: 'bosna',
      note: 'Последњи босански краљ био је Стефан Томашевић.' },
    { id: 'hercegovina', y: 1465, text: 'Пад Херцеговине под Турке', topic: 'bosna' },
    { id: 'crnojevic', y: 1465, text: 'Иван Црнојевић постаје владар Зете', topic: 'zeta',
      note: 'Владао је од 1465. до 1490. године.' },
    { id: 'kraj-1490', y: 1490, text: 'Крај владавине Матије Корвина и Ивана Црнојевића', short: 'крај владавине Матије Корвина', topic: 'ugarska' },
    { id: 'pad-zete', y: 1496, text: 'Пад Зете под Турке', topic: 'zeta' },

    // ---------- 16. век ----------
    { id: 'drac', y: 1501, text: 'Турци заузимају Драч од Млечана', topic: 'venecija',
      note: 'На листи је уз 15. век, али 1501. је прва година 16. века.' }
  ];

  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI'];
  const BY_ID = new Map(EVENTS.map((e) => [e.id, e]));

  const century = (y) => Math.ceil(y / 100);
  const dated = (e) => typeof e.y === 'number';
  const isRange = (e) => dated(e) && typeof e.to === 'number';
  // Век у коме се догађај приказује.
  const section = (e) => e.c || century(e.y);
  const label = (e) => e.when || (isRange(e) ? `${e.y}–${e.to}.` : `${e.y}.`);
  // Године које се прихватају кад се упише година догађаја.
  const accepted = (e) => [e.y].concat(e.also || []);
  const sentence = (s) => (/[.!?]$/.test(s) ? s : s + '.');
  const shortText = (e) => e.short || e.text;
  const capitalize = (s) => s[0].toUpperCase() + s.slice(1);

  // Година или период са листе који се сме проверавати и у питањима са понуђеним одговорима.
  const sure = (e) => dated(e) && e.quiz !== false && !e.also && e.exact !== false;

  // Век догађаја за питања, или null кад није једнозначан.
  function centuryOf(e) {
    if (e.quiz === false || e.vek === false) return null;
    if (!dated(e)) return e.c;
    const c = century(e.y);
    const years = accepted(e).concat(isRange(e) ? [e.to] : []);
    return years.every((y) => century(y) === c) ? c : null;
  }

  // Владар или личност, а не догађај (не улази у задатке „Који догађаји…“).
  const isPerson = (e) => Boolean(e.who) || /^је (живео|био)/.test(e.verb || '');

  // „1014. – Битка на Беласици.“ са напоменом, за објашњења уз питања.
  const describe = (e) => `${capitalize(label(e))} – ${sentence(e.text)}` + (e.note ? ' ' + sentence(e.note) : '');

  const YEARS = Array.from(new Set(EVENTS.filter((e) => dated(e) && e.quiz !== false).map((e) => e.y))).sort((a, b) => a - b);

  // n година са листе најближих години догађаја, а да ниједна није тачан одговор (за погрешне одговоре).
  function nearYears(e, n) {
    const ok = accepted(e);
    return YEARS.filter((y) => !ok.includes(y))
      .sort((a, b) => Math.abs(a - e.y) - Math.abs(b - e.y) || a - b)
      .slice(0, n);
  }

  // Одељци екрана: [{ c, events }] редом по вековима.
  function sections() {
    const out = [];
    EVENTS.forEach((e) => {
      const c = section(e);
      if (!out.length || out[out.length - 1].c !== c) out.push({ c, events: [] });
      out[out.length - 1].events.push(e);
    });
    return out;
  }

  const api = {
    EVENTS, ROMAN, byId: (id) => BY_ID.get(id), century, dated, isRange, section, label, accepted,
    sentence, shortText, capitalize, sure, centuryOf, isPerson, describe, nearYears, sections
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Vremeplov = api;
})(typeof window !== 'undefined' ? window : globalThis);
