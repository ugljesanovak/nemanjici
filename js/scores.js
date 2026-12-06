// Време за игру, табела најбољих резултата и профил играча.
// Све се чува само у прегледачу (localStorage), па овде нема приступа складишту ни екрану.
(function (root) {
  'use strict';

  const TIME_LIMIT_MS = 15 * 60 * 1000;
  const TOP = 10;
  const NAME_MAX = 20;
  const AVATAR_SIZE = 128;

  // Више поена је боље; при истом броју поена боље је брже, а при истом времену старији резултат.
  function compare(a, b) {
    return b.points - a.points || a.ms - b.ms || a.date - b.date;
  }

  // Нова табела (највише 10 резултата) и место новог резултата у њој (0 ако није ушао).
  function addScore(table, entry) {
    const next = table.concat(entry).sort(compare).slice(0, TOP);
    return { table: next, rank: next.indexOf(entry) + 1 };
  }

  // m:ss; одбројавање заокружује навише, да на почетку пише 15:00, а 0:00 тек кад време истекне.
  function formatTime(ms, up) {
    const s = Math.max(0, up ? Math.ceil(ms / 1000) : Math.floor(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  const cleanName = (name) => (typeof name === 'string' ? name : '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

  // Слика је увек умањени data URL који прави игра, па се ништа друго не прихвата.
  const isAvatar = (src) => typeof src === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(src);

  function parseJson(json) {
    try {
      return JSON.parse(json);
    } catch (e) {
      return null;
    }
  }

  // Табела сачувана у прегледачу; неисправни уноси се прескачу.
  // `extra(x)` враћа додатна поља уноса (нпр. противника у двобоју).
  function parseScores(json, extra) {
    const list = parseJson(json);
    if (!Array.isArray(list)) return [];
    return list
      .filter((x) => x && Number.isInteger(x.points) && x.points >= 0
        && Number.isInteger(x.max) && x.max >= x.points && x.max > 0
        && Number.isFinite(x.ms) && x.ms >= 0 && x.ms <= TIME_LIMIT_MS && Number.isFinite(x.date))
      .map((x) => Object.assign({
        name: cleanName(x.name),
        avatar: isAvatar(x.avatar) ? x.avatar : null,
        points: x.points,
        max: x.max,
        ms: x.ms,
        date: x.date,
        timeUp: x.timeUp === true
      }, extra ? extra(x) : null))
      .sort(compare)
      .slice(0, TOP);
  }

  function parsePlayer(json) {
    const p = parseJson(json) || {};
    return { name: cleanName(p.name), avatar: isAvatar(p.avatar) ? p.avatar : null };
  }

  const api = {
    TIME_LIMIT_MS, TOP, NAME_MAX, AVATAR_SIZE,
    compare, addScore, formatTime, cleanName, isAvatar, parseScores, parsePlayer
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Scores = api;
})(typeof window !== 'undefined' ? window : globalThis);
