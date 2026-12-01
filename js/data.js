// Подаци о Немањићима преузети са српске Википедије (sr.wikipedia.org).

var PERSONS = {
  nemanja: {
    name: 'Стефан Немања',
    gen: 'Стефана Немање',
    acc: 'Стефана Немању',
    other: 'монашко име Симеон, Свети Симеон Мироточиви',
    father: null,
    mother: null,
    titles: [{ title: 'велики жупан', from: 1166, to: 1196 }],
    mainTitle: 'велики жупан',
    born: 'око 1113.',
    bornYear: 1113,
    successor: 'stefan',
    zaduzbine: ['djurdjevi-stupovi', 'studenica', 'hilandar'],
    image: 'vladari/nemanja',
    imageNote: 'фреска из манастира Студенице',
    facts: [
      'Родоначелник је династије Немањића.',
      'Године 1196. одрекао се престола у корист сина Стефана и замонашио се као Симеон.',
      'Умро је у Хиландару 1199. године, а његове мошти су пренете у Студеницу.'
    ]
  },
  stefan: {
    name: 'Стефан Првовенчани',
    gen: 'Стефана Првовенчаног',
    other: 'Стефан Немањић',
    father: 'nemanja',
    mother: 'Ана',
    titles: [
      { title: 'велики жупан', from: 1196, to: 1202 },
      { title: 'велики жупан', from: 1204, to: 1217 },
      { title: 'краљ', from: 1217, to: 1228 }
    ],
    mainTitle: 'краљ',
    born: 'око 1166.',
    bornYear: 1166,
    successor: 'radoslav',
    zaduzbine: ['zica'],
    image: 'vladari/stefan-prvovencani',
    imageNote: 'фреска из манастира Милешеве',
    facts: [
      'Био је први краљ из династије Немањића – крунисан је 1217. године, па га зовемо Првовенчани.',
      'Средњи је син Стефана Немање и брат Светог Саве.',
      'Владавина му је била прекинута од 1202. до 1204, када је престо преузео његов брат Вукан.'
    ]
  },
  sava: {
    name: 'Свети Сава',
    gen: 'Светог Саве',
    other: 'Растко Немањић',
    father: 'nemanja',
    mother: 'Ана',
    titles: [],
    mainTitle: 'архиепископ',
    born: 'око 1175.',
    bornYear: 1175,
    zaduzbine: ['hilandar'],
    image: 'vladari/sava',
    imageNote: 'фреска из манастира Милешеве',
    facts: [
      'Пре монашења звао се Растко. Најмлађи је син Стефана Немање.',
      'Постао је први српски архиепископ 1219. године, када је Српска црква постала самостална.'
    ]
  },
  vukan: {
    name: 'Вукан',
    gen: 'Вукана',
    father: 'nemanja',
    mother: 'Ана',
    minor: true,
    note: 'најстарији Немањин син; владао Зетом, велики жупан 1202–1204'
  },
  radoslav: {
    name: 'Стефан Радослав',
    gen: 'Стефана Радослава',
    father: 'stefan',
    mother: 'Евдокија',
    titles: [{ title: 'краљ', from: 1227, to: 1234 }],
    mainTitle: 'краљ',
    born: 'око 1195.',
    bornYear: 1195,
    successor: 'vladislav',
    zaduzbine: [],
    image: 'vladari/radoslav',
    imageNote: 'фреска из манастира Милешеве',
    facts: [
      'Најстарији је син Стефана Првовенчаног.',
      'Круну му је 1234. године преотео брат Владислав.'
    ]
  },
  vladislav: {
    name: 'Стефан Владислав',
    gen: 'Стефана Владислава',
    father: 'stefan',
    mother: 'Евдокија',
    titles: [{ title: 'краљ', from: 1234, to: 1243 }],
    mainTitle: 'краљ',
    born: 'око 1198.',
    bornYear: 1198,
    successor: 'uros1',
    zaduzbine: ['mileseva'],
    image: 'vladari/vladislav',
    imageNote: 'фреска из манастира Милешеве',
    facts: [
      'Подигао је манастир Милешеву, у коме је био сахрањен Свети Сава.'
    ]
  },
  uros1: {
    name: 'Стефан Урош I',
    gen: 'Стефана Уроша I',
    other: 'Урош Велики',
    father: 'stefan',
    mother: 'Ана Дандоло',
    titles: [{ title: 'краљ', from: 1243, to: 1276 }],
    mainTitle: 'краљ',
    born: 'око 1223.',
    bornYear: 1223,
    successor: 'dragutin',
    zaduzbine: ['sopocani'],
    image: 'vladari/uros1',
    imageNote: 'фреска из манастира Сопоћана',
    facts: [
      'Мајка му је била Ана Дандоло, унука млетачког дужда.',
      'Супруга му је била краљица Јелена Анжујска, а синови краљеви Драгутин и Милутин.'
    ]
  },
  dragutin: {
    name: 'Стефан Драгутин',
    gen: 'Стефана Драгутина',
    father: 'uros1',
    mother: 'Јелена Анжујска',
    titles: [{ title: 'краљ', from: 1276, to: 1282 }],
    mainTitle: 'краљ',
    born: 'око 1252.',
    bornYear: 1252,
    successor: 'milutin',
    zaduzbine: ['arilje'],
    image: 'vladari/dragutin',
    imageNote: 'фреска из цркве Светог Ахилија у Ариљу',
    facts: [
      'Године 1282. препустио је престо брату Милутину.',
      'Од 1282. до 1316. владао је Сремском земљом на северу (са Београдом и Мачвом).'
    ]
  },
  milutin: {
    name: 'Стефан Милутин',
    gen: 'Стефана Милутина',
    other: 'Стефан Урош II Милутин',
    father: 'uros1',
    mother: 'Јелена Анжујска',
    titles: [{ title: 'краљ', from: 1282, to: 1321 }],
    mainTitle: 'краљ',
    born: 'око 1253.',
    bornYear: 1253,
    successor: 'decanski',
    zaduzbine: ['gracanica', 'ljeviska', 'banjska'],
    image: 'vladari/milutin',
    imageNote: 'фреска из Краљеве цркве у Студеници',
    facts: [
      'Један од најмоћнијих српских владара средњег века и ктитор многих цркава.',
      'Супруга му је била Симонида, ћерка византијског цара Андроника II.'
    ]
  },
  decanski: {
    name: 'Стефан Дечански',
    gen: 'Стефана Дечанског',
    other: 'Стефан Урош III',
    father: 'milutin',
    mother: 'Јелена',
    titles: [{ title: 'краљ', from: 1322, to: 1331 }],
    mainTitle: 'краљ',
    born: 'око 1275. или око 1284.',
    bornYear: null,
    successor: 'dusan',
    zaduzbine: ['decani'],
    image: 'vladari/decanski',
    imageNote: 'фреска из манастира Високи Дечани',
    facts: [
      'Надимак Дечански добио је по својој задужбини – манастиру Високи Дечани.'
    ]
  },
  dusan: {
    name: 'Стефан Душан',
    gen: 'Стефана Душана',
    other: 'Стефан Урош IV Душан, Душан Силни',
    father: 'decanski',
    mother: 'Теодора',
    titles: [
      { title: 'краљ', from: 1331, to: 1346 },
      { title: 'цар', from: 1346, to: 1355 }
    ],
    mainTitle: 'цар',
    born: 'око 1308. или 1312.',
    bornYear: null,
    successor: 'uros5',
    zaduzbine: ['arhangeli'],
    image: 'vladari/dusan',
    imageNote: 'фреска из манастира Леснова',
    facts: [
      'Први српски цар – крунисан је за цара 1346. године у Скопљу.',
      'Године 1349. донео је Душанов законик.'
    ]
  },
  uros5: {
    name: 'Стефан Урош V',
    gen: 'Стефана Уроша V',
    other: 'Урош Нејаки',
    father: 'dusan',
    mother: 'Јелена',
    titles: [{ title: 'цар', from: 1355, to: 1371 }],
    mainTitle: 'цар',
    born: 'око 1336.',
    bornYear: 1336,
    zaduzbine: [],
    image: 'vladari/uros5',
    imageNote: 'фреска из манастира Светог Николе у Псачи',
    facts: [
      'Последњи владар из династије Немањића. Звали су га Урош Нејаки.',
      'За време његове владавине Српско царство је ослабило због сукоба обласних господара.'
    ]
  }
};

// Редослед владара (без Светог Саве и Вукана).
var RULER_ORDER = ['nemanja', 'stefan', 'radoslav', 'vladislav', 'uros1', 'dragutin', 'milutin', 'decanski', 'dusan', 'uros5'];

var MONASTERIES = {
  'djurdjevi-stupovi': {
    name: 'Ђурђеви ступови',
    acc: 'манастир Ђурђеви ступови',
    ktitor: ['nemanja'],
    built: '1171.',
    builtYear: 1171,
    place: 'код Новог Пазара',
    image: 'manastiri/djurdjevi-stupovi',
    coords: [43.1656, 20.4939],
    fact: 'Један је од најстаријих српских манастира, на брду изнад Новог Пазара.'
  },
  studenica: {
    name: 'Студеница',
    acc: 'манастир Студеницу',
    ktitor: ['nemanja'],
    built: '1186.',
    builtYear: 1186,
    place: 'код Краљева',
    image: 'manastiri/studenica',
    coords: [43.4867, 20.5316],
    fact: 'У Студеници почивају мошти Стефана Немање, а Свети Сава је ту био игуман.'
  },
  hilandar: {
    name: 'Хиландар',
    acc: 'манастир Хиландар',
    verb: 'обновио',
    verbPl: 'обновили',
    ktitor: ['nemanja', 'sava'],
    built: '1198.',
    builtYear: 1198,
    place: 'на Светој гори у Грчкој',
    image: 'manastiri/hilandar',
    coords: [40.3399, 24.1209],
    fact: 'Обновили су га Стефан Немања (монах Симеон) и његов син Сава 1198. године.'
  },
  zica: {
    name: 'Жича',
    acc: 'манастир Жичу',
    ktitor: ['stefan'],
    built: '1206–1221.',
    builtYear: 1206,
    place: 'код Краљева',
    image: 'manastiri/zica',
    coords: [43.6963, 20.6457],
    fact: 'Жича је 1219. године постала седиште самосталне српске архиепископије.'
  },
  mileseva: {
    name: 'Милешева',
    acc: 'манастир Милешеву',
    ktitor: ['vladislav'],
    built: 'око 1234–1236.',
    builtYear: 1234,
    place: 'код Пријепоља',
    image: 'manastiri/mileseva',
    coords: [43.3717, 19.7093],
    fact: 'Ту се налази чувена фреска Бели анђео, а у Милешеви је био сахрањен Свети Сава.'
  },
  sopocani: {
    name: 'Сопоћани',
    acc: 'манастир Сопоћани',
    ktitor: ['uros1'],
    built: 'око 1260.',
    builtYear: 1260,
    place: 'код Новог Пазара',
    image: 'manastiri/sopocani',
    coords: [43.1181, 20.3739],
    fact: 'Фреске Сопоћана сматрају се ремек-делом уметности и налазе се на Унесковој листи светске баштине.'
  },
  gradac: {
    name: 'Градац',
    acc: 'манастир Градац',
    ktitor: [],
    ktitorText: 'краљица Јелена Анжујска, супруга краља Уроша I',
    built: '1277–1282.',
    builtYear: 1277,
    place: 'код Рашке',
    image: 'manastiri/gradac',
    coords: [43.3689, 20.5478],
    fact: 'Подигла га је краљица Јелена Анжујска, супруга краља Уроша I.'
  },
  arilje: {
    name: 'Црква Светог Ахилија у Ариљу',
    acc: 'цркву Светог Ахилија у Ариљу',
    ktitor: ['dragutin'],
    built: 'око 1296.',
    builtYear: 1296,
    place: 'у Ариљу',
    image: 'manastiri/arilje',
    coords: [43.7537, 20.0963],
    fact: 'Живопис цркве завршен је 1296. године, а на фрескама су Драгутин, његова супруга Каталина и брат Милутин.'
  },
  ljeviska: {
    name: 'Богородица Љевишка',
    acc: 'цркву Богородицу Љевишку',
    ktitor: ['milutin'],
    built: '1306–1307.',
    builtYear: 1306,
    place: 'у Призрену',
    image: 'manastiri/ljeviska',
    coords: [42.2114, 20.7358],
    fact: 'Вековима је била саборни храм призренских епископа.'
  },
  banjska: {
    name: 'Бањска',
    acc: 'манастир Бањску',
    ktitor: ['milutin'],
    built: '1313–1317.',
    builtYear: 1313,
    place: 'код Звечана',
    image: 'manastiri/banjska',
    coords: [42.9714, 20.7825],
    fact: 'Милутин ју је подигао по узору на Студеницу, као своју гробну цркву.'
  },
  gracanica: {
    name: 'Грачаница',
    acc: 'манастир Грачаницу',
    ktitor: ['milutin'],
    built: 'око 1315.',
    builtYear: 1315,
    place: 'код Приштине',
    image: 'manastiri/gracanica',
    coords: [42.5983, 21.1933],
    fact: 'Једна је од најлепших цркава српског средњег века и налази се на Унесковој листи светске баштине.'
  },
  decani: {
    name: 'Високи Дечани',
    acc: 'манастир Високи Дечани',
    ktitor: ['decanski'],
    built: '1327–1335.',
    builtYear: 1327,
    place: 'у Метохији',
    image: 'manastiri/decani',
    coords: [42.5469, 20.2661],
    fact: 'Градњу је завршио Душан, а главни неимар био је мајстор Вито Которанин.'
  },
  arhangeli: {
    name: 'Свети арханђели',
    acc: 'манастир Светих арханђела',
    ktitor: ['dusan'],
    built: '1343–1352.',
    builtYear: 1343,
    place: 'код Призрена',
    coords: [42.2003, 20.7625],
    image: null,
    fact: 'Ту је био сахрањен цар Душан. Манастир је срушен 1615. године.'
  }
};

// Карте за задатке са картом (images/karte/<id>.svg). Направљене су из података Natural Earth,
// у правоугаоној пројекцији: географска дужина је скраћена косинусом средње ширине карте.
// coords у задацима су [ширина, дужина], као MONASTERIES.studenica.coords.
var MAPS = {
  raska: { name: 'Рашка, Косово и Метохија', lon: [18.6, 22.4], lat: [41.75, 44.15], width: 600 },
  zemlje: { name: 'Српске земље', lon: [15.6, 23.2], lat: [40.9, 45.5], width: 660 },
  balkan: { name: 'Балканско полуострво', lon: [12, 30.5], lat: [37.3, 47.5], width: 720 },
  evropa: { name: 'Европа и Средоземље', lon: [-11, 52], lat: [20, 61], width: 760 }
};

// Аутори и лиценце слика (Wikimedia Commons / Википедија).
var PD = 'јавно власништво';
var UNKNOWN_PAINTER = 'непознати средњовековни сликар';
var IMAGE_CREDITS = {
  'vladari/nemanja': { author: UNKNOWN_PAINTER, license: PD, page: 'https://commons.wikimedia.org/wiki/File:Stefan_Nemanja.jpg' },
  'vladari/stefan-prvovencani': { author: UNKNOWN_PAINTER, license: PD, page: 'https://commons.wikimedia.org/wiki/File:Stefan_the_First-Crowned,_fresco_from_Mile%C5%A1eva.jpg' },
  'vladari/radoslav': { author: UNKNOWN_PAINTER, license: PD, page: 'https://sr.wikipedia.org/wiki/%D0%94%D0%B0%D1%82%D0%BE%D1%82%D0%B5%D0%BA%D0%B0:Radoslav.jpg' },
  'vladari/vladislav': { author: UNKNOWN_PAINTER, license: PD, page: 'https://commons.wikimedia.org/wiki/File:Fresco_of_Stefan_Vladislav,_Mile%C5%A1eva.jpg' },
  'vladari/uros1': { author: UNKNOWN_PAINTER, license: PD, page: 'https://commons.wikimedia.org/wiki/File:Stefan_Uro%C5%A1_I,_Sopo%C4%87ani.jpg' },
  'vladari/dragutin': { author: UNKNOWN_PAINTER, license: PD, page: 'https://commons.wikimedia.org/wiki/File:Fresco_of_Stefan_Dragutin,_Arilje.jpg' },
  'vladari/milutin': { author: UNKNOWN_PAINTER, license: PD, page: 'https://commons.wikimedia.org/wiki/File:Milutin_Kraljeva_crkva.jpg' },
  'vladari/decanski': { author: UNKNOWN_PAINTER, license: PD, page: 'https://commons.wikimedia.org/wiki/File:Stefan_Decanski_ktitor.jpg' },
  'vladari/dusan': { author: 'Orjen (фотографија); непознати сликар из 14. века (фреска)', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: 'https://commons.wikimedia.org/wiki/File:Stefan_Uro%C5%A1_IV_Du%C5%A1an_of_Serbia_Lesnovo_fresco.JPG' },
  'vladari/uros5': { author: UNKNOWN_PAINTER, license: PD, page: 'https://commons.wikimedia.org/wiki/File:UrosV.jpg' },
  'vladari/sava': { author: UNKNOWN_PAINTER, license: PD, page: 'https://commons.wikimedia.org/wiki/File:SvetiSavaMileseva.jpg' },
  'manastiri/studenica': { author: 'Pudelek (Marcin Szala)', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: 'https://commons.wikimedia.org/wiki/File:Studenica_monastery_(Manastir_Studenica)_-_by_Pudelek.jpg' },
  'manastiri/zica': { author: 'BrankaVV', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0', page: 'https://commons.wikimedia.org/wiki/File:Manastir_%C5%BDi%C4%8Da_04.jpg' },
  'manastiri/mileseva': { author: 'NenaMat', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0', page: 'https://commons.wikimedia.org/wiki/File:%D0%9C%D0%B8%D0%BB%D0%B5%D1%88%D0%B5%D0%B2%D0%B0_%D0%BC%D0%B0%D0%BD%D0%B0%D1%81%D1%82%D0%B8%D1%80_003.jpg' },
  'manastiri/sopocani': { author: 'Pudelek (Marcin Szala)', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: 'https://commons.wikimedia.org/wiki/File:Manastir_Sopo%C4%87ani_(by_Pudelek).jpg' },
  'manastiri/djurdjevi-stupovi': { author: 'Radmilo Djurovic', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0', page: 'https://commons.wikimedia.org/wiki/File:Manastir_%C4%90ur%C4%91rvi_stupovi_-_Monastery_The_Tracts_of_Saint_George.jpg' },
  'manastiri/decani': { author: 'Pudelek (Marcin Szala)', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: 'https://commons.wikimedia.org/wiki/File:Manastir_Visoki_De%C4%8Dani_(%D0%9C%D0%B0%D0%BD%D0%B0%D1%81%D1%82%D0%B8%D1%80_%D0%92%D0%B8%D1%81%D0%BE%D0%BA%D0%B8_%D0%94%D0%B5%D1%87%D0%B0%D0%BD%D0%B8)_-_by_Pudelek..jpg' },
  'manastiri/hilandar': { author: 'Саша Шљукић', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0', page: 'https://commons.wikimedia.org/wiki/File:View_of_the_Hilandar_monastery,_Mount_Athos,_Greece.jpg' },
  'manastiri/gracanica': { author: 'Robot8A', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0', page: 'https://commons.wikimedia.org/wiki/File:Kosovo_Feb_2020_22_00_49_969000.jpeg' },
  'manastiri/gradac': { author: 'M.radosavljevic', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: 'https://commons.wikimedia.org/wiki/File:Manastir_Gradac_kod_Ra%C5%A1ke_2.jpg' },
  'manastiri/ljeviska': { author: 'Photo Balkan', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: 'https://commons.wikimedia.org/wiki/File:Our_Lady_of_Ljevi%C5%A1,_Prizren,_2010._View_from_clock_tower.jpg' },
  'manastiri/arilje': { author: 'BrankaVV', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0', page: 'https://commons.wikimedia.org/wiki/File:Crkva_Svetog_Ahilija_u_Arilju_(4).jpg' },
  'manastiri/banjska': { author: 'Konstantin Novakovic', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: 'https://commons.wikimedia.org/wiki/File:Banjska_Monastery,_2012.jpg' },
  'srednji-vek/aja-sofija': { label: 'Аја Софија', author: 'Arild Vågen', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: 'https://commons.wikimedia.org/wiki/File:Hagia_Sophia_Mars_2013.jpg' },
  'srednji-vek/justinijan': { label: 'Јустинијан (мозаик у Равени)', author: 'непознати мајстор из 6. века', license: PD, page: 'https://commons.wikimedia.org/wiki/File:Meister_von_San_Vitale_in_Ravenna_003.jpg' },
  'srednji-vek/karlo-veliki': { label: 'Карло Велики', author: 'Албрехт Дирер', license: PD, page: 'https://commons.wikimedia.org/wiki/File:Albrecht_D%C3%BCrer_-_Emperor_Charlemagne.jpg' },
  'srednji-vek/miroslavljevo-jevandjelje': { label: 'Мирослављево јеванђеље', author: 'непознати писар из 12. века', license: PD, page: 'https://commons.wikimedia.org/wiki/File:Miroslav%27s_Gospel_002.jpg' },
  'srednji-vek/glagoljica': { label: 'Глагољица (Кијевски листићи)', author: 'непознати писар', license: PD, page: 'https://commons.wikimedia.org/wiki/File:Kiev_Missal_1.jpg' },
  'srednji-vek/notr-dam': { label: 'Богородичина црква у Паризу', author: 'P e z i', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: 'https://commons.wikimedia.org/wiki/File:Notre-Dame_de_Paris_2013-07-24.jpg' },
  'srednji-vek/kordoba': { label: 'Џамија у Кордоби', author: 'Emarinizquierdo', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: 'https://commons.wikimedia.org/wiki/File:Arcos_Mezquita_de_C%C3%B3rdoba.jpg' }
};

if (typeof module !== 'undefined') {
  module.exports = { PERSONS: PERSONS, RULER_ORDER: RULER_ORDER, MONASTERIES: MONASTERIES, MAPS: MAPS, IMAGE_CREDITS: IMAGE_CREDITS };
}
