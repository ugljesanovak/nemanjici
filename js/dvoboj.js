// Двобој: двоје играча решава исти тест, свако кад стигне, а на крају се упореде резултати.
// Заједничко за прегледач (app.js) и сервер (server/dvoboj.js): код двобоја, провера резултата,
// ко је победио и двобоји сачувани у прегледачу.
(function (root) {
  'use strict';
  const Scores = typeof module !== 'undefined' ? require('./scores.js') : root.Scores;

  const DAYS = 30;
  const MODES = ['main', 'bonus'];
  const KEEP = 30;

  // Код је шест цифара, да се лако откуца на свакој тастатури; размаци и цртице се занемарују.
  function normalizeCode(text) {
    const code = String(text === null || text === undefined ? '' : text).replace(/[\s-]/g, '');
    return /^\d{6}$/.test(code) ? code : '';
  }

  const formatCode = (code) => `${code.slice(0, 3)} ${code.slice(3)}`;

  // Тајни знак играча: само уређај који га зна може да пошаље резултат за своје место у двобоју.
  const isToken = (token) => typeof token === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(token);

  function newToken() {
    const bytes = root.crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  // Резултат једног играча (null ако није исправан).
  function cleanResult(x, max) {
    if (!x || !Number.isInteger(max) || max <= 0) return null;
    if (!Number.isInteger(x.points) || x.points < 0 || x.points > max) return null;
    if (!Number.isFinite(x.ms) || x.ms < 0 || x.ms > Scores.TIME_LIMIT_MS) return null;
    return { points: x.points, max, ms: Math.round(x.ms), timeUp: x.timeUp === true };
  }

  // 1 ако је бољи први резултат, -1 ако је бољи други, 0 за нерешено.
  // Више поена је боље, а при истим поенима брже – у целим секундама, како се време и приказује.
  const seconds = (ms) => Math.floor(ms / 1000);
  const outcome = (a, b) => Math.sign(a.points - b.points) || Math.sign(seconds(b.ms) - seconds(a.ms));

  const cleanPlayer = (p, max) => (p && typeof p === 'object'
    ? { name: Scores.cleanName(p.name) || 'Играч', result: cleanResult(p.result, max) }
    : null);

  // Започета игра: до ког питања се стигло, освојени поени, кад је игра почела
  // и кад је завршена (0 док има питања без одговора).
  function cleanProgress(p, max) {
    if (!p || !Number.isInteger(p.index) || p.index < 0 || !Number.isFinite(p.started)) return null;
    if (!Number.isInteger(p.points) || p.points < 0 || p.points > max) return null;
    const ended = Number.isFinite(p.ended) && p.ended >= p.started ? p.ended : 0;
    return { index: p.index, points: p.points, started: p.started, ended };
  }

  // Двобоји сачувани у прегледачу, најновији први; истекли и неисправни се прескачу.
  //   questions – питања док се игра не заврши; progress – докле се стигло у започетој игри;
  //   sent – свој резултат је стигао на сервер; news – стигао је резултат противника, а још није виђен.
  function parseDuels(json, now) {
    let list;
    try {
      list = JSON.parse(json);
    } catch (e) {
      return [];
    }
    if (!Array.isArray(list)) return [];
    return list
      .filter((d) => d && normalizeCode(d.code) === d.code && isToken(d.token) && (d.seat === 0 || d.seat === 1)
        && MODES.includes(d.mode) && Number.isInteger(d.max) && d.max > 0
        && Number.isFinite(d.created) && Number.isFinite(d.expires) && d.expires > now
        && Array.isArray(d.players) && d.players[d.seat])
      .map((d) => ({
        code: d.code,
        token: d.token,
        seat: d.seat,
        mode: d.mode,
        max: d.max,
        created: d.created,
        expires: d.expires,
        added: Number.isFinite(d.added) ? d.added : d.created,
        players: [0, 1].map((i) => cleanPlayer(d.players[i], d.max)),
        questions: Array.isArray(d.questions) && d.questions.length ? d.questions : null,
        progress: cleanProgress(d.progress, d.max),
        sent: d.sent === true,
        news: d.news === true
      }))
      .sort((a, b) => b.added - a.added)
      .slice(0, KEEP);
  }

  // Уноси у сачувани двобој оно што зна сервер. Свој резултат који још није послат остаје,
  // а `news` се пали кад стигне резултат противника, а свој резултат већ постоји.
  function applyView(d, view) {
    const players = [0, 1].map((i) => cleanPlayer(view.players[i], d.max));
    const mine = players[d.seat];
    if (!mine) return d;
    if (mine.result) d.sent = true;
    else mine.result = d.players[d.seat].result;
    const before = d.players[1 - d.seat];
    const rival = players[1 - d.seat];
    if (mine.result && rival && rival.result && !(before && before.result)) d.news = true;
    d.players = players;
    return d;
  }

  // Табела најбољих резултата из двобоја: уз резултат иду игра, код двобоја и противник кад се сазна.
  const parseScores = (json) => Scores.parseScores(json, (x) => ({
    mode: MODES.includes(x.mode) ? x.mode : 'main',
    code: normalizeCode(x.code),
    opponent: typeof x.opponent === 'string' ? Scores.cleanName(x.opponent) || 'Играч' : null,
    theirs: cleanResult(x.theirs, x.max)
  }));

  const api = {
    DAYS, MODES,
    normalizeCode, formatCode, isToken, newToken, cleanResult, outcome, parseDuels, applyView, parseScores
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Dvoboj = api;
})(typeof window !== 'undefined' ? window : globalThis);
