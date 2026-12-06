const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const SW_URL = 'https://nemanjici.example/sw.js';
const withoutSearch = (url) => { const u = new URL(url, SW_URL); u.search = ''; u.hash = ''; return u.href; };

// Покреће sw.js у лажном окружењу прегледача; кеш је обична мапа URL → садржај,
// а `puts` су праве адресе које је service worker сачувао током рада.
function loadServiceWorker(fetchImpl) {
  const stored = new Map();
  const puts = [];
  const handlers = {};
  const cache = {
    addAll: async (urls) => { for (const url of urls) stored.set(withoutSearch(url), 'сачувано при инсталацији'); },
    put: async (request, response) => {
      puts.push(request.url);
      stored.set(withoutSearch(request.url), await response.text());
    }
  };
  const context = {
    URL, Response, console,
    setTimeout: (...args) => setTimeout(...args),
    clearTimeout: (...args) => clearTimeout(...args),
    location: new URL(SW_URL),
    fetch: (request) => fetchImpl(request),
    caches: {
      open: async () => cache,
      keys: async () => ['nemanjici-v1'],
      delete: async () => true,
      match: async (request) => {
        const url = withoutSearch(typeof request === 'string' ? request : request.url);
        return stored.has(url) ? new Response(stored.get(url)) : undefined;
      }
    },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener: (type, handler) => { handlers[type] = handler; },
    importScripts: (file) => vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context)
  };
  context.self = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), context);
  return { handlers, stored, puts };
}

async function install(sw) {
  const lifetime = [];
  sw.handlers.install({ waitUntil: (promise) => lifetime.push(promise) });
  await Promise.all(lifetime);
}

function request(sw, url, mode = 'no-cors') {
  const lifetime = [];
  let response;
  sw.handlers.fetch({
    request: { url, method: 'GET', mode },
    respondWith: (promise) => { response = promise; },
    waitUntil: (promise) => lifetime.push(promise)
  });
  return { response, done: () => Promise.all(lifetime) };
}

function filesOnDisk(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = `${dir}/${entry.name}`;
    return entry.isDirectory() ? filesOnDisk(rel) : [rel];
  });
}

test('installing the service worker saves every file the game needs, including all images', async () => {
  const sw = loadServiceWorker(() => Promise.reject(new TypeError('offline')));
  await install(sw);
  const saved = [...sw.stored.keys()].map((url) => new URL(url).pathname.slice(1) || './').sort();
  const expected = ['./', 'index.html', 'manifest.webmanifest',
    ...['css', 'js', 'icons', 'images'].flatMap(filesOnDisk)].sort();
  assert.deepEqual(saved, expected);
  assert.equal(saved.filter((file) => file.startsWith('images/')).length, 34);
});

test('online requests use and save the newest file; offline requests and page reloads use the saved copy', async () => {
  let online = true;
  const sw = loadServiceWorker(async (req) => {
    if (!online) throw new TypeError('Failed to fetch');
    return new Response(`нова верзија: ${new URL(req.url).pathname}`);
  });
  await install(sw);

  const fresh = request(sw, 'https://nemanjici.example/js/app.js');
  assert.equal(await (await fresh.response).text(), 'нова верзија: /js/app.js');
  await fresh.done();
  assert.equal(sw.stored.get('https://nemanjici.example/js/app.js'), 'нова верзија: /js/app.js');

  online = false;
  const offline = request(sw, 'https://nemanjici.example/js/app.js');
  assert.equal(await (await offline.response).text(), 'нова верзија: /js/app.js');
  const image = request(sw, 'https://nemanjici.example/images/manastiri/studenica.jpg');
  assert.equal(await (await image.response).text(), 'сачувано при инсталацији');
  for (const url of ['https://nemanjici.example/', 'https://nemanjici.example/?izvor=telefon', 'https://nemanjici.example/igra']) {
    const page = request(sw, url, 'navigate');
    assert.equal(await (await page.response).text(), 'сачувано при инсталацији', url);
  }
  const missing = await request(sw, 'https://nemanjici.example/images/nema.jpg').response;
  assert.equal(missing.type, 'error');
  assert.equal(request(sw, 'https://commons.wikimedia.org/wiki/File:Studenica.jpg').response, undefined);
});

test('duel requests always go to the server and are never saved', async () => {
  const sw = loadServiceWorker(async () => new Response('{"duel":{}}'));
  await install(sw);
  assert.equal(request(sw, 'https://nemanjici.example/api/dvoboj?code=482913').response, undefined);
  assert.ok(![...sw.stored.keys()].some((url) => url.includes('/api/')));
});

test('a page opened from a duel invite link is shown but not saved as a separate copy', async () => {
  const sw = loadServiceWorker(async () => new Response('нова верзија'));
  await install(sw);
  const page = request(sw, 'https://nemanjici.example/?dvoboj=482913', 'navigate');
  assert.equal(await (await page.response).text(), 'нова верзија');
  await page.done();
  assert.deepEqual(sw.puts, []);
  const home = request(sw, 'https://nemanjici.example/', 'navigate');
  await home.done();
  assert.deepEqual(sw.puts, ['https://nemanjici.example/']);
});

test('a network that does not answer within 4 seconds falls back to the saved copy', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const sw = loadServiceWorker(() => new Promise(() => {}));
  await install(sw);
  let answer;
  const slow = request(sw, 'https://nemanjici.example/css/style.css');
  slow.response.then((response) => { answer = response; });
  const settle = async () => { for (let i = 0; i < 5; i++) await new Promise(setImmediate); };
  t.mock.timers.tick(3999);
  await settle();
  assert.equal(answer, undefined);
  t.mock.timers.tick(1);
  await settle();
  assert.ok(answer, 'the saved copy must be shown after 4 seconds');
  assert.equal(await answer.text(), 'сачувано при инсталацији');
});
