const assert = require('node:assert/strict');
const test = require('node:test');
const server = require('../server/dvoboj.js');
const Dvoboj = require('../js/dvoboj.js');
const Scores = require('../js/scores.js');
const Tasks = require('../js/tasks.js');
const Quiz = require('../js/quiz.js');
const Bonus = require('../js/bonus.js');
const { useSeededRandom, checkQuestion } = require('./check.js');

const API = 'https://nemanjici.example/api/dvoboj';
const DAY = 24 * 60 * 60 * 1000;
const MARKO = 'a'.repeat(32);
const ANA = 'b'.repeat(32);
const LAZA = 'c'.repeat(32);

async function send(store, request, now) {
  const response = await server.handle(request, store, now);
  return { status: response.status, data: await response.json(), headers: response.headers };
}
const post = (store, body, now) =>
  send(store, new Request(API, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }), now);
const get = (store, code, now) => send(store, new Request(`${API}?code=${code}`), now);
const create = (store, mode = 'main', now) => post(store, { action: 'create', mode, name: 'Марко', token: MARKO }, now);

// Upstash REST у малом: SET (са PX и NX) и MGET над мапом, уз проверу кључа базе.
function fakeUpstash() {
  const data = new Map();
  const calls = [];
  const fetchImpl = async (url, init) => {
    const args = JSON.parse(init.body);
    calls.push({ url, auth: init.headers.Authorization, args });
    if (init.headers.Authorization !== 'Bearer tajna') {
      return Response.json({ error: 'WRONGPASS invalid password' }, { status: 401 });
    }
    const [command, ...rest] = args;
    if (command === 'SET') {
      const [k, value, ...opts] = rest;
      if (opts.includes('NX') && data.has(k)) return Response.json({ result: null });
      data.set(k, value);
      return Response.json({ result: 'OK' });
    }
    if (command === 'MGET') return Response.json({ result: rest.map((k) => (data.has(k) ? data.get(k) : null)) });
    return Response.json({ error: 'ERR unknown command' }, { status: 400 });
  };
  return { data, calls, fetchImpl };
}

test('two players get the same test, see only names and results, and the first result of each counts', async () => {
  const store = server.memoryStore();
  const created = await post(store, { action: 'create', mode: 'main', name: '  Марко  ', token: MARKO });
  assert.equal(created.status, 201);
  assert.equal(created.headers.get('cache-control'), 'no-store');
  const { code } = created.data;
  assert.match(code, /^\d{6}$/);
  assert.equal(created.data.seat, 0);
  assert.equal(created.data.duel.max, 30);
  assert.deepEqual(created.data.duel.players, [{ name: 'Марко', result: null }, null]);

  const invite = await get(store, code);
  assert.equal(invite.status, 200);
  assert.deepEqual(invite.data.duel.players, [{ name: 'Марко', result: null }, null]);
  assert.equal(invite.data.questions, undefined);
  assert.ok(!JSON.stringify(invite.data).includes(MARKO));

  assert.equal((await post(store, { action: 'join', code, name: 'Марко', token: MARKO })).status, 409);
  const joined = await post(store, { action: 'join', code, name: 'Ана', token: ANA });
  assert.equal(joined.status, 200);
  assert.equal(joined.data.seat, 1);
  assert.deepEqual(joined.data.questions, created.data.questions);
  // Ко је већ ушао може поново (нпр. кад се прекине веза), а нико трећи не може.
  const again = await post(store, { action: 'join', code: Dvoboj.formatCode(code), name: 'Ана', token: ANA });
  assert.equal(again.status, 200);
  assert.deepEqual(again.data.questions, created.data.questions);
  const third = await post(store, { action: 'join', code, name: 'Лаза', token: LAZA });
  assert.equal(third.status, 409);
  assert.equal(third.data.error, 'Овај двобој је већ прихватио неко други.');

  const first = await post(store, { action: 'result', code, token: ANA, points: 21, ms: 400000.4, timeUp: false });
  assert.equal(first.status, 200);
  assert.deepEqual(first.data.duel.players[1], { name: 'Ана', result: { points: 21, max: 30, ms: 400000, timeUp: false } });
  const resent = await post(store, { action: 'result', code, token: ANA, points: 30, ms: 1000 });
  assert.equal(resent.data.duel.players[1].result.points, 21);
  await post(store, { action: 'result', code, token: MARKO, points: 25, ms: Scores.TIME_LIMIT_MS, timeUp: true });

  const end = await get(store, code);
  assert.deepEqual(end.data.duel.players, [
    { name: 'Марко', result: { points: 25, max: 30, ms: Scores.TIME_LIMIT_MS, timeUp: true } },
    { name: 'Ана', result: { points: 21, max: 30, ms: 400000, timeUp: false } }
  ]);
  assert.ok(![MARKO, ANA].some((token) => JSON.stringify(end.data).includes(token)));
});

test('the test sent to players is complete after the trip through JSON and is worth 30 points', async (t) => {
  useSeededRandom(t, 2024);
  const store = server.memoryStore();
  for (const [mode, labels] of [['main', Quiz.CATEGORY_LABELS], ['bonus', Bonus.CATEGORY_LABELS]]) {
    for (let i = 0; i < 10; i++) {
      const { data } = await create(store, mode);
      assert.equal(data.duel.mode, mode);
      data.questions.forEach((q) => checkQuestion(q, labels));
      assert.equal(data.questions.reduce((sum, q) => sum + Tasks.maxPoints(q), 0), 30);
      assert.equal(data.duel.max, 30);
    }
  }
});

test('the server refuses bad requests with a message the player can understand', async (t) => {
  const store = server.memoryStore();
  const { data: { code } } = await create(store);
  const bad = [
    [{ action: 'create', mode: 'шах', name: 'Марко', token: MARKO }, 400, 'Непозната игра.'],
    [{ action: 'create', mode: 'main', name: 'Марко', token: 'кратко' }, 400, 'Неисправан захтев.'],
    [{ action: 'join', code: '12345', name: 'Ана', token: ANA }, 400, 'Код двобоја има шест цифара.'],
    [{ action: 'result', code, token: LAZA, points: 5, ms: 1000 }, 403, 'Овај уређај не учествује у двобоју.'],
    [{ action: 'result', code, token: MARKO, points: 31, ms: 1000 }, 400, 'Неисправан резултат.'],
    [{ action: 'result', code, token: MARKO, points: 5, ms: Scores.TIME_LIMIT_MS + 1 }, 400, 'Неисправан резултат.'],
    [{ action: 'brisanje', code }, 400, 'Непозната радња.'],
    [{ action: 'constructor', code }, 400, 'Непозната радња.'],
    [[1, 2, 3], 400, 'Неисправан захтев.'],
    ['ово није JSON', 400, 'Неисправан захтев.'],
    [JSON.stringify({ action: 'create', name: 'М'.repeat(server.BODY_MAX) }), 413, 'Захтев је превелик.']
  ];
  for (const [body, status, error] of bad) {
    const res = await post(store, body);
    assert.deepEqual([res.status, res.data], [status, { error }], JSON.stringify(body).slice(0, 60));
  }
  const missing = { error: 'Двобој са тим кодом не постоји или је истекао.', missing: true };
  const other = code === '999999' ? '999998' : '999999';
  assert.deepEqual((await get(store, other)).data, missing);
  assert.deepEqual((await post(store, { action: 'join', code: other, name: 'Ана', token: ANA })).data, missing);
  assert.deepEqual((await post(store, { action: 'result', code: other, token: ANA, points: 1, ms: 1 })).data, missing);
  assert.equal((await get(store, 'abc')).status, 400);
  assert.equal((await send(store, new Request(API, { method: 'PUT', body: '{}' }))).status, 405);
  const off = await get(null, code);
  assert.deepEqual([off.status, off.data], [503, { error: 'Двобој још није подешен на серверу.' }]);
  // Резултат који није прошао провере не уписује се.
  assert.deepEqual((await get(store, code)).data.duel.players[0].result, null);
  t.mock.method(console, 'error', () => {});
  const broken = { set: async () => { throw new Error('база не ради'); }, mget: async () => { throw new Error('база не ради'); } };
  assert.deepEqual((await get(broken, code)).data, { error: 'Сервер тренутно не ради. Покушај мало касније.' });
});

test('a duel and everything in it disappears after 30 days', async () => {
  let now = Date.UTC(2025, 2, 1);
  const store = server.memoryStore(() => now);
  const { data } = await create(store, 'bonus', now);
  assert.equal(data.duel.expires - data.duel.created, Dvoboj.DAYS * DAY);
  now += 29 * DAY;
  assert.equal((await post(store, { action: 'join', code: data.code, name: 'Ана', token: ANA }, now)).status, 200);
  await post(store, { action: 'result', code: data.code, token: ANA, points: 10, ms: 1000 }, now);
  now = data.duel.expires - 1;
  assert.equal((await get(store, data.code, now)).data.duel.players[1].result.points, 10);
  now = data.duel.expires;
  assert.equal((await get(store, data.code, now)).status, 404);
  assert.equal((await post(store, { action: 'join', code: data.code, name: 'Лаза', token: LAZA }, now)).status, 404);
});

test('with Upstash every step is one Redis command, written only if missing and deleted after 30 days', async (t) => {
  const redis = fakeUpstash();
  const store = server.upstashStore('https://baza.upstash.example', 'tajna', redis.fetchImpl);
  const now = Date.UTC(2025, 5, 1);
  const { data } = await create(store, 'main', now);
  const key = `dvoboj:${data.code}`;
  assert.deepEqual(redis.calls[0], {
    url: 'https://baza.upstash.example', auth: 'Bearer tajna',
    args: ['SET', key, redis.data.get(key), 'PX', Dvoboj.DAYS * DAY, 'NX']
  });
  assert.deepEqual(JSON.parse(redis.data.get(`${key}:q`)), data.questions);
  const joined = await post(store, { action: 'join', code: data.code, name: 'Ана', token: ANA }, now + DAY);
  assert.deepEqual(joined.data.questions, data.questions);
  await post(store, { action: 'result', code: data.code, token: ANA, points: 12, ms: 5000 }, now + DAY);
  assert.deepEqual(redis.calls.filter((c) => c.args[0] === 'SET').map((c) => [c.args[1], c.args.slice(3)]), [
    [key, ['PX', 30 * DAY, 'NX']],
    [`${key}:q`, ['PX', 30 * DAY]],
    [`${key}:p1`, ['PX', 29 * DAY, 'NX']],
    [`${key}:r1`, ['PX', 29 * DAY, 'NX']]
  ]);
  assert.equal((await get(store, data.code)).data.duel.players[1].result.points, 12);
  assert.deepEqual(redis.calls.at(-1).args, ['MGET', key, `${key}:p1`, `${key}:r0`, `${key}:r1`]);

  t.mock.method(console, 'error', () => {});
  const wrongKey = server.upstashStore('https://baza.upstash.example', 'pogresno', redis.fetchImpl);
  const failed = await get(wrongKey, data.code);
  assert.deepEqual([failed.status, failed.data], [500, { error: 'Сервер тренутно не ради. Покушај мало касније.' }]);
});

test('the database address and key come from the variables Vercel and Upstash set', async () => {
  assert.equal(server.storeFromEnv({}), null);
  assert.equal(server.storeFromEnv({ KV_REST_API_URL: 'https://baza.upstash.example' }), null);
  for (const env of [
    { KV_REST_API_URL: 'https://baza.upstash.example', KV_REST_API_TOKEN: 'tajna' },
    { UPSTASH_REDIS_REST_URL: 'https://baza.upstash.example', UPSTASH_REDIS_REST_TOKEN: 'tajna' }
  ]) {
    const redis = fakeUpstash();
    await server.storeFromEnv(env, redis.fetchImpl).mget(['dvoboj:482913']);
    assert.deepEqual(redis.calls, [{ url: 'https://baza.upstash.example', auth: 'Bearer tajna', args: ['MGET', 'dvoboj:482913'] }]);
  }
});

test('the Vercel function answers with a clear message before the database is connected', async (t) => {
  const names = ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN'];
  const saved = names.map((name) => process.env[name]);
  names.forEach((name) => delete process.env[name]);
  t.after(() => names.forEach((name, i) => { if (saved[i] !== undefined) process.env[name] = saved[i]; }));
  const { default: fn } = await import('../api/dvoboj.mjs');
  const response = await fn.fetch(new Request(`${API}?code=482913`));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Двобој још није подешен на серверу.' });
});

test('a duel code is six digits and may be typed with spaces or a dash', () => {
  assert.equal(Dvoboj.normalizeCode(' 482 913 '), '482913');
  assert.equal(Dvoboj.normalizeCode('482-913'), '482913');
  assert.equal(Dvoboj.normalizeCode('012345'), '012345');
  for (const bad of ['48291', '4829134', '48а913', '', null, undefined, {}]) assert.equal(Dvoboj.normalizeCode(bad), '', String(bad));
  assert.equal(Dvoboj.formatCode('012345'), '012 345');
});

test('more points win; with equal points the faster player wins, counted in whole seconds as shown', () => {
  const r = (points, ms) => ({ points, ms });
  assert.equal(Dvoboj.outcome(r(20, 899000), r(19, 1000)), 1);
  assert.equal(Dvoboj.outcome(r(19, 1000), r(20, 899000)), -1);
  assert.equal(Dvoboj.outcome(r(20, 61999), r(20, 62000)), 1);
  assert.equal(Dvoboj.outcome(r(20, 62000), r(20, 61999)), -1);
  assert.equal(Dvoboj.outcome(r(20, 61000), r(20, 61999)), 0);
});

test('saved duels keep only valid ones that have not expired, newest first', () => {
  const now = Date.UTC(2025, 4, 1);
  const duel = (code, extra) => Object.assign({
    code, token: MARKO, seat: 0, mode: 'main', max: 30, created: now - DAY, expires: now + DAY, added: now - DAY,
    players: [{ name: 'Марко', result: null }, null], questions: [{ id: 'q1' }],
    progress: { index: 3, points: 5, started: now - 60000, ended: 0 }
  }, extra);
  const list = Dvoboj.parseDuels(JSON.stringify([
    duel('111111', { added: now - 2 * DAY }),
    duel('222222', { progress: { index: 9, points: 12, started: now - 60000, ended: now - 1000 } }),
    duel('333333', { expires: now }),
    duel('44444'),
    duel('555555', { token: 'кратко' }),
    duel('666666', { seat: 1 }),
    duel('777777', { mode: 'шах' }),
    duel('888888', { progress: { index: 1, points: 31, started: now }, questions: [] }),
    duel('999999', { progress: { index: 1, points: 3, started: now, ended: now - 1 } }),
    null
  ]), now);
  assert.deepEqual(list.map((d) => d.code), ['222222', '888888', '999999', '111111']);
  assert.deepEqual(list[0].progress, { index: 9, points: 12, started: now - 60000, ended: now - 1000 });
  assert.equal(list[1].progress, null);
  assert.equal(list[1].questions, null);
  assert.equal(list[2].progress.ended, 0);

  const many = Array.from({ length: 35 }, (_, i) => duel(String(100000 + i), { added: now - i }));
  const kept = Dvoboj.parseDuels(JSON.stringify(many), now);
  assert.equal(kept.length, 30);
  assert.equal(kept.at(-1).code, '100029');
  assert.deepEqual(Dvoboj.parseDuels('покварено', now), []);
});

test('news from the server fills in the rival, keeps a result not yet sent and marks a new rival result once', () => {
  const mine = { points: 20, max: 30, ms: 300000, timeUp: false };
  const theirs = { points: 22, max: 30, ms: 500000, timeUp: false };
  const d = { seat: 0, max: 30, players: [{ name: 'Марко', result: null }, null], sent: false, news: false };

  Dvoboj.applyView(d, { players: [{ name: 'Марко', result: null }, { name: 'Ана', result: null }] });
  assert.deepEqual(d.players[1], { name: 'Ана', result: null });
  assert.equal(d.news, false);

  d.players[0].result = mine;
  Dvoboj.applyView(d, { players: [{ name: 'Марко', result: null }, { name: 'Ана', result: theirs }] });
  assert.deepEqual(d.players, [{ name: 'Марко', result: mine }, { name: 'Ана', result: theirs }]);
  assert.deepEqual([d.sent, d.news], [false, true]);

  d.news = false;
  Dvoboj.applyView(d, { players: [{ name: 'Марко', result: mine }, { name: 'Ана', result: theirs }] });
  assert.deepEqual([d.sent, d.news], [true, false]);

  // Ако противник заврши пре мене, његов резултат се види тек на крају моје игре, без посебне вести.
  const early = { seat: 1, max: 30, players: [{ name: 'Марко', result: null }, { name: 'Ана', result: null }], sent: false, news: false };
  Dvoboj.applyView(early, { players: [{ name: 'Марко', result: theirs }, { name: 'Ана', result: null }] });
  assert.deepEqual([early.players[0].result, early.news], [theirs, false]);
});

test('the duel table keeps the game, the duel code and the rival with a valid result', () => {
  const entry = {
    name: 'Марко', avatar: null, points: 20, max: 30, ms: 300000, date: 5, timeUp: false,
    mode: 'bonus', code: '482913', opponent: '  Ана ', theirs: { points: 22, max: 30, ms: 1000, timeUp: false }
  };
  const broken = Object.assign({}, entry, { mode: 'шах', code: 'x', opponent: 5, theirs: { points: 99, ms: 1 } });
  assert.deepEqual(Dvoboj.parseScores(JSON.stringify([entry, broken])), [
    Object.assign({}, entry, { opponent: 'Ана' }),
    Object.assign({}, entry, { mode: 'main', code: '', opponent: null, theirs: null })
  ]);
});
