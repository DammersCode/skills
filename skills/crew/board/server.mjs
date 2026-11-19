import http from 'node:http';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { apply } from './store.mjs';

const PORT = Number(process.env.CREW_BOARD_PORT) || 6787;
const page = fileURLToPath(new URL('./index.html', import.meta.url));
const SCRIPTS = ['fuzzy.mjs', 'wave.mjs', ...['background-gradients-night', 'background-gradients-day', 'spline-settings', 'particles-settings', 'spline-reverse', 'spline', 'particles'].map((f) => `xmb/${f}.js`)];
const MODULES = Object.fromEntries(SCRIPTS.map((f) => ['/' + f, fileURLToPath(new URL('./' + f, import.meta.url))]));
let last = '{"tasks":[],"consults":0}';

const read = () => {
  try { const s = fs.readFileSync('.crew/board.json', 'utf8'); JSON.parse(s); last = s; } catch { /* keep last good */ }
  return last;
};


http.createServer((req, res) => {
  const host = req.headers.host || '';
  if (!/^(127\.0\.0\.1|localhost):/.test(host)) return res.writeHead(403).end();
  if (req.method === 'POST' && req.url === '/api') {
    if (req.headers.origin !== 'http://' + host) return res.writeHead(403).end();
    let body = '';
    req.on('data', (d) => { body += d; if (body.length > 4096) req.destroy(); });
    return req.on('end', () => {
      try {
        const op = JSON.parse(body);
        if (op.op !== 'set' || op.status !== 'progress') throw new Error('the page may only start a task');
        if (JSON.parse(read()).tasks.find((x) => x.id === op.id)?.status !== 'backlog') throw new Error('only a backlog task can be started');
        apply(op);
        res.writeHead(204).end();
      } catch (e) { res.writeHead(400).end(e.message); }
    });
  }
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
  res.writeHead(404).end();
})
  .on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `port ${PORT} busy` : e.message); process.exit(1); })
  .listen(PORT, '127.0.0.1', () => console.log(`board http://127.0.0.1:${PORT}`));
