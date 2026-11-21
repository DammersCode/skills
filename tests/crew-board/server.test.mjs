import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const serverFile = fileURLToPath(new URL('../../skills/crew/board/server.mjs', import.meta.url));
const port = 40000 + Math.floor(Math.random() * 10000);
const origin = `http://127.0.0.1:${port}`;
let dir, child;

const request = (method, url, { headers = {}, body } = {}) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, path: url, method, headers: { host: `127.0.0.1:${port}`, ...headers } }, (res) => {
    let data = '';
    res.on('data', (d) => { data += d; });
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
  });
  req.on('error', reject);
  req.end(body);
});
const board = () => JSON.parse(fs.readFileSync(path.join(dir, '.crew/board.json'), 'utf8'));

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-server-'));
  fs.mkdirSync(path.join(dir, '.crew'));
  fs.writeFileSync(path.join(dir, '.crew/board.json'), JSON.stringify({ tasks: [{ id: 'T1', title: 'A', detail: '', status: 'backlog', tag: '' }], consults: 0 }));
  child = spawn('node', [serverFile], { cwd: dir, env: { ...process.env, CREW_BOARD_PORT: String(port), CREW_BOARD_STALE_MS: '3000' } });
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (d) => String(d).includes('board http') && resolve());
    child.on('exit', () => reject(new Error('server exited')));
    setTimeout(() => reject(new Error('server start timeout')), 15000);
  });
});
afterAll(async () => {
  await new Promise((resolve) => { child.once('exit', resolve); child.kill(); });
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

describe('board server', () => {
  it('serves the page, the search module and the board data on fixed paths', async () => {
    expect((await request('GET', '/')).body).toContain('CREW board');
    expect((await request('GET', '/fuzzy.mjs')).headers['content-type']).toContain('javascript');
    expect((await request('GET', '/wave.mjs')).body).toContain('createWave');
    expect((await request('GET', '/state.mjs')).body).toContain('boardState');
    expect((await request('GET', '/refs.mjs')).body).toContain('parseRef');
    expect((await request('GET', '/xmb/spline.js')).body).toContain('createSplineLayer');
    expect(JSON.parse((await request('GET', '/board.json')).body).tasks).toHaveLength(1);
  });

  it('hands the stale limit from the environment to the page', async () => {
    expect(JSON.parse((await request('GET', '/board.json')).body).staleMs).toBe(3000);
  });

  it('shows lines of a file in the repo, and refuses secrets and paths outside', async () => {
    fs.writeFileSync(path.join(dir, 'a.txt'), 'one\ntwo\nthree\n');
    fs.writeFileSync(path.join(dir, '.env'), 'KEY=1\n');
    const ok = await request('GET', '/file?path=a.txt&from=2&to=2');
    expect(ok.status).toBe(200);
    expect(JSON.parse(ok.body)).toMatchObject({ path: 'a.txt', from: 2, to: 2, lines: ['one', 'two', 'three'] });
    expect((await request('GET', '/file?path=.env&from=1')).status).toBe(403);
    expect((await request('GET', '/file?path=..%2Fx.txt&from=1')).status).toBe(403);
    expect((await request('GET', '/file?path=nope.txt&from=1')).status).toBe(404);
    expect((await request('GET', '/file?path=a.txt&from=0')).status).toBe(400);
    expect((await request('GET', '/file?path=a.txt&from=1', { headers: { host: 'evil.example' } })).status).toBe(403);
    expect((await request('POST', '/file?path=a.txt&from=1')).status).toBe(405);
  });

  it('serves nothing else', async () => {
    expect((await request('GET', '/store.mjs')).status).toBe(404);
    expect((await request('GET', '/../server.mjs')).status).toBe(404);
    expect((await request('GET', '/xmb/LICENSE')).status).toBe(404);
    expect((await request('GET', '/xmb/../server.mjs')).status).toBe(404);
    expect((await request('GET', '/__proto__')).status).toBe(404);
  });

  it('rejects a foreign Host header', async () => {
    expect((await request('GET', '/board.json', { headers: { host: 'evil.example' } })).status).toBe(403);
  });

  it('has no write route at all', async () => {
    for (const body of [{ op: 'set', id: 'T1', status: 'progress' }, { op: 'rm', id: 'T1' }, { op: 'prune' }, { op: 'add', id: 'X', title: 'x' }]) {
      const r = await request('POST', '/api', { headers: { origin }, body: JSON.stringify(body) });
      expect(r.status).toBe(405);
    }
    for (const method of ['PUT', 'PATCH', 'DELETE']) expect((await request(method, '/api', { headers: { origin } })).status).toBe(405);
    expect(board().tasks[0].status).toBe('backlog');
  });

  it('keeps serving the last good data when the file breaks', async () => {
    const good = (await request('GET', '/board.json')).body;
    fs.writeFileSync(path.join(dir, '.crew/board.json'), '{broken');
    expect((await request('GET', '/board.json')).body).toBe(good);
  });
});
