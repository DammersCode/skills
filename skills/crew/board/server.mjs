import http from 'node:http';
import net from 'node:net';
import { readLines } from './files.mjs';
import { apply } from './store.mjs';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// one server per project folder: a fixed port, or the first free port from 6787 (CREW_BOARD_PORT_START moves the start)
const FIXED = Number(process.env.CREW_BOARD_PORT) || 0;
const START = FIXED || Number(process.env.CREW_BOARD_PORT_START) || 6787;
const SPAN = FIXED ? 0 : 20;
const URL_FILE = '.crew/board.url';
const page = fileURLToPath(new URL('./index.html', import.meta.url));
const SCRIPTS = ['fuzzy.mjs', 'wave.mjs', 'state.mjs', 'refs.mjs', ...['background-gradients-night', 'background-gradients-day', 'spline-settings', 'particles-settings', 'spline-reverse', 'spline', 'particles'].map((f) => `xmb/${f}.js`)];
const MODULES = Object.fromEntries(SCRIPTS.map((f) => ['/' + f, fileURLToPath(new URL('./' + f, import.meta.url))]));
const STALE_MS = Number(process.env.CREW_BOARD_STALE_MS) || 0;
let last = '{"tasks":[],"consults":0}';

const read = () => {
  try { const s = fs.readFileSync('.crew/board.json', 'utf8'); const board = JSON.parse(s); last = STALE_MS ? JSON.stringify({ ...board, staleMs: STALE_MS }) : s; } catch { /* keep last good */ }
  return last;
};


const server = http.createServer((req, res) => {
  const host = req.headers.host || '';
  if (!/^(127\.0\.0\.1|localhost):/.test(host)) return res.writeHead(403).end();
  // the only write of the page: delete a finished task, or all finished tasks
  if (req.method === 'POST' && req.url === '/api') {
    if (req.headers.origin !== 'http://' + host) return res.writeHead(403).end();
    if (req.headers['x-crew-board'] !== '1') return res.writeHead(403).end(); // a foreign page cannot send a custom header without a preflight, and nothing answers it
    let body = '';
    req.on('data', (d) => { body += d; if (body.length > 4096) req.destroy(); });
    return req.on('end', () => {
      try {
        const op = JSON.parse(body);
        if (op.op === 'rm') apply({ op: 'rm', id: op.id, onlyDone: true });
        else if (op.op === 'prune') apply({ op: 'prune' });
        else throw new Error('the page may only delete finished tasks');
        res.writeHead(204).end();
      } catch (e) { res.writeHead(400).end(e.message); }
    });
  }
  if (req.method !== 'GET') return res.writeHead(405, { allow: 'GET' }).end();
  if (req.url === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(page));
  }
  if (MODULES[req.url]) {
    res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
    return res.end(fs.readFileSync(MODULES[req.url]));
  }
  if (req.url === '/board.json') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(read());
  }
  if (req.url.startsWith('/file?')) {
    const q = new URL(req.url, 'http://127.0.0.1').searchParams;
    const from = Number(q.get('from') || 1);
    try {
      const out = readLines(process.cwd(), q.get('path'), from, Number(q.get('to') || from), q.get('at') === 'before' ? 'before' : 'now', process.env.CREW_BOARD_BASE || 'HEAD');
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(JSON.stringify(out));
    } catch (e) {
      res.writeHead(e.status || 500, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ error: e.status ? e.message : 'read failed' }));
    }
  }
  res.writeHead(404).end();
});

// only a plain http://127.0.0.1:<port> address is trusted; anything else in the file is ignored
function localAddress(text) {
  try {
    const u = new URL(text.trim());
    const port = Number(u.port);
    if (u.protocol === 'http:' && u.hostname === '127.0.0.1' && Number.isInteger(port) && port >= 1024 && u.pathname === '/' && !u.username && !u.search && !u.hash) return `http://127.0.0.1:${port}`;
  } catch { /* not an address */ }
  return null;
}

// a board that already runs for this folder is reused, so a second start prints its address and stops
function alreadyRunning() {
  return new Promise((resolve) => {
    let url;
    try { url = localAddress(fs.readFileSync(URL_FILE, 'utf8')); } catch { return resolve(null); }
    if (!url) return resolve(null);
    const req = http.get(url + '/board.json', { timeout: 500 }, (res) => { res.resume(); resolve(res.statusCode === 200 ? url : null); });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
  });
}

// Windows lets two servers bind the same port, so a port counts as busy when something answers on it
const busy = (port) => new Promise((resolve) => {
  const s = net.connect({ port, host: '127.0.0.1' });
  s.setTimeout(300, () => { s.destroy(); resolve(false); });
  s.once('connect', () => { s.destroy(); resolve(true); });
  s.once('error', () => resolve(false));
});

async function listen(port) {
  if (!FIXED && port < START + SPAN && await busy(port)) return listen(port + 1);
  server.once('error', (e) => {
    if (e.code === 'EADDRINUSE' && port < START + SPAN) return listen(port + 1);
    console.error(e.code === 'EADDRINUSE' ? `ports ${START}-${port} busy` : e.message);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}`;
    fs.mkdirSync('.crew', { recursive: true });
    fs.writeFileSync(URL_FILE, url + '\n');
    const cleanup = () => { try { if (fs.readFileSync(URL_FILE, 'utf8').trim() === url) fs.rmSync(URL_FILE); } catch { /* already gone */ } };
    process.on('exit', cleanup);
    for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(0));
    console.log(`board ${url}`);
  });
}

const running = await alreadyRunning();
if (running) console.log(`board already running ${running}`);
else listen(START);
