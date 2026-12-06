// Двобој на серверу: прави тест, чува га у бази и размењује резултате двоје играча.
// Исти код покреће Vercel функција (api/dvoboj.mjs) и локални сервер за пробу (server/dev.js).
//
//   GET  ?code=482913                            → { duel }
//   POST { action: 'create', mode, name, token } → { code, seat: 0, duel, questions }
//   POST { action: 'join', code, name, token }   → { code, seat: 1, duel, questions }
//   POST { action: 'result', code, token, points, ms, timeUp } → { duel }
//
// `duel` садржи само имена и резултате; тајни знак (token) играча и питања се не шаљу другима.
'use strict';

const crypto = require('node:crypto');
const Quiz = require('../js/quiz.js');
const Bonus = require('../js/bonus.js');
const Tasks = require('../js/tasks.js');
const Scores = require('../js/scores.js');
const Dvoboj = require('../js/dvoboj.js');

const DAY_MS = 24 * 60 * 60 * 1000;
const BODY_MAX = 4096;
const CODE_TRIES = 5;
const GENERATE = { main: () => Quiz.generateGame(), bonus: () => Bonus.generateBonusRound() };

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const fail = (status, message) => { throw new HttpError(status, message); };

function reply(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

// `missing` говори апликацији да двобоја више нема, па може да га обрише.
const notFound = () => reply(404, { error: 'Двобој са тим кодом не постоји или је истекао.', missing: true });

// У бази: основни подаци (кључ dvoboj:КОД), питања (:q), други играч (:p1) и резултати (:r0, :r1).
// Други играч и резултати уписују се само ако их још нема (NX), па први упис остаје
// и кад два захтева стигну истовремено. Све се брише кад двобој истекне.
const key = (code, part) => `dvoboj:${code}${part ? `:${part}` : ''}`;
const ttl = (base, now) => Math.max(1000, base.expires - now);

function parse(text) {
  try {
    return typeof text === 'string' ? JSON.parse(text) : null;
  } catch (e) {
    return null;
  }
}

async function read(store, code, withQuestions) {
  const parts = ['', 'p1', 'r0', 'r1'].concat(withQuestions ? ['q'] : []);
  const [base, p1, r0, r1, questions] = (await store.mget(parts.map((p) => key(code, p)))).map(parse);
  return base ? { base, p1, results: [r0, r1], questions } : null;
}

const view = (code, duel) => ({
  code,
  mode: duel.base.mode,
  created: duel.base.created,
  expires: duel.base.expires,
  max: duel.base.max,
  players: [
    { name: duel.base.player.name, result: duel.results[0] },
    duel.p1 ? { name: duel.p1.name, result: duel.results[1] } : null
  ]
});

function codeFrom(body) {
  const code = Dvoboj.normalizeCode(body.code);
  if (!code) fail(400, 'Код двобоја има шест цифара.');
  return code;
}

function playerFrom(body) {
  if (!Dvoboj.isToken(body.token)) fail(400, 'Неисправан захтев.');
  return { name: Scores.cleanName(body.name) || 'Играч', token: body.token };
}

async function create(store, body, now) {
  if (!Dvoboj.MODES.includes(body.mode)) fail(400, 'Непозната игра.');
  const player = playerFrom(body);
  const questions = GENERATE[body.mode]();
  const max = questions.reduce((sum, q) => sum + Tasks.maxPoints(q), 0);
  const base = { mode: body.mode, created: now, expires: now + Dvoboj.DAYS * DAY_MS, max, player };
  const px = ttl(base, now);
  for (let i = 0; i < CODE_TRIES; i++) {
    const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    if (await store.set(key(code), JSON.stringify(base), { nx: true, px })) {
      await store.set(key(code, 'q'), JSON.stringify(questions), { px });
      return reply(201, { code, seat: 0, duel: view(code, { base, p1: null, results: [null, null] }), questions });
    }
  }
  return fail(503, 'Сервер је тренутно заузет. Покушај поново.');
}

// Други играч може поново да уђе (нпр. ако му се прекинула веза), а нико трећи не може.
async function join(store, body, now) {
  const code = codeFrom(body);
  const player = playerFrom(body);
  const duel = await read(store, code, true);
  if (!duel || !Array.isArray(duel.questions)) return notFound();
  if (duel.base.player.token === player.token) fail(409, 'Ово је твој двобој. Пошаљи код ономе кога изазиваш.');
  if (!duel.p1) {
    const joined = await store.set(key(code, 'p1'), JSON.stringify(player), { nx: true, px: ttl(duel.base, now) });
    duel.p1 = joined ? player : parse((await store.mget([key(code, 'p1')]))[0]);
  }
  if (!duel.p1 || duel.p1.token !== player.token) fail(409, 'Овај двобој је већ прихватио неко други.');
  return reply(200, { code, seat: 1, duel: view(code, duel), questions: duel.questions });
}

// Рачуна се први послат резултат; поновно слање (нпр. кад се изгуби одговор) ништа не мења.
async function result(store, body, now) {
  const code = codeFrom(body);
  let duel = await read(store, code);
  if (!duel) return notFound();
  const seat = Dvoboj.isToken(body.token) ? [duel.base.player, duel.p1].findIndex((p) => p && p.token === body.token) : -1;
  if (seat < 0) fail(403, 'Овај уређај не учествује у двобоју.');
  const res = Dvoboj.cleanResult(body, duel.base.max);
  if (!res) fail(400, 'Неисправан резултат.');
  if (!duel.results[seat]) {
    if (await store.set(key(code, `r${seat}`), JSON.stringify(res), { nx: true, px: ttl(duel.base, now) })) {
      duel.results[seat] = res;
    } else {
      duel = await read(store, code);
      if (!duel) return notFound();
    }
  }
  return reply(200, { duel: view(code, duel) });
}

async function readBody(request) {
  if (Number(request.headers.get('content-length')) > BODY_MAX) fail(413, 'Захтев је превелик.');
  const text = await request.text();
  if (Buffer.byteLength(text) > BODY_MAX) fail(413, 'Захтев је превелик.');
  const body = parse(text);
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Неисправан захтев.');
  return body;
}

const ACTIONS = { create, join, result };

// Одговара на захтев апликације; `store` је база (null кад није подешена).
async function handle(request, store, now = Date.now()) {
  try {
    if (!store) fail(503, 'Двобој још није подешен на серверу.');
    if (request.method === 'GET') {
      const code = codeFrom({ code: new URL(request.url).searchParams.get('code') });
      const duel = await read(store, code);
      return duel ? reply(200, { duel: view(code, duel) }) : notFound();
    }
    if (request.method !== 'POST') fail(405, 'Дозвољени су само GET и POST захтеви.');
    const body = await readBody(request);
    if (!Object.hasOwn(ACTIONS, body.action)) fail(400, 'Непозната радња.');
    return await ACTIONS[body.action](store, body, now);
  } catch (error) {
    if (error instanceof HttpError) return reply(error.status, { error: error.message });
    console.error('Грешка у двобоју:', error);
    return reply(500, { error: 'Сервер тренутно не ради. Покушај мало касније.' });
  }
}

// ---------- База ----------
// Обе базе имају исто: set(key, value, { nx, px }) → да ли је уписано, и mget(keys) → вредности или null.

// База у меморији, за локални сервер и тестове; `clock` враћа тренутно време.
function memoryStore(clock = Date.now) {
  const data = new Map();
  const get = (k) => {
    const item = data.get(k);
    if (!item) return null;
    if (item.expires > clock()) return item.value;
    data.delete(k);
    return null;
  };
  return {
    async set(k, value, opts = {}) {
      if (opts.nx && get(k) !== null) return false;
      data.set(k, { value, expires: opts.px ? clock() + opts.px : Infinity });
      return true;
    },
    async mget(keys) {
      return keys.map(get);
    }
  };
}

// Upstash Redis преко REST API-ја: сваки захтев је једна Redis команда у облику JSON низа.
function upstashStore(url, token, fetchImpl = fetch) {
  async function command(args) {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args)
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data || data.error) throw new Error(`Upstash ${response.status}: ${data && data.error}`);
    return data.result;
  }
  return {
    async set(k, value, opts = {}) {
      const args = ['SET', k, value].concat(opts.px ? ['PX', opts.px] : [], opts.nx ? ['NX'] : []);
      return (await command(args)) === 'OK';
    },
    mget: (keys) => command(['MGET', ...keys])
  };
}

// Кад се Upstash повеже са пројектом, Vercel упише адресу и кључ базе у променљиве окружења.
function storeFromEnv(env, fetchImpl) {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  return url && token ? upstashStore(url, token, fetchImpl) : null;
}

module.exports = { handle, memoryStore, upstashStore, storeFromEnv, BODY_MAX };
