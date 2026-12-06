// Локални сервер за пробу игре заједно са двобојем: `node server/dev.js`, па отвори http://localhost:5173
// Без подешене базе (UPSTASH_REDIS_REST_URL и UPSTASH_REDIS_REST_TOKEN) двобоји се чувају само док сервер ради.
'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const dvoboj = require('./dvoboj.js');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 5173;
const HOST = process.env.HOST || '127.0.0.1';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg'
};

const database = dvoboj.storeFromEnv(process.env);
const store = database || dvoboj.memoryStore();

async function api(req, res, url) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const request = new Request(url, {
    method: req.method,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks)
  });
  const response = await dvoboj.handle(request, store);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(await response.text());
}

// Само фајлови игре: ништа ван фасцикле пројекта и ништа скривено (нпр. .git).
function serveFile(res, url) {
  let rel;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch (e) {
    rel = '';
  }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(ROOT, rel);
  const type = TYPES[path.extname(file)];
  if (!type || !file.startsWith(ROOT + path.sep) || rel.split(/[\\/]/).some((part) => part.startsWith('.'))) {
    res.writeHead(404).end();
    return;
  }
  fs.readFile(file, (error, data) => {
    if (error) res.writeHead(404).end();
    else res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }).end(data);
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname !== '/api/dvoboj') return serveFile(res, url);
  return api(req, res, url).catch((error) => {
    console.error(error);
    res.writeHead(500).end();
  });
}).listen(PORT, HOST, () => {
  console.log(`Игра ради на http://localhost:${PORT}`);
  console.log(database ? 'Двобоји се чувају у Upstash бази.' : 'Двобоји се чувају само док овај сервер ради (база није подешена).');
});
