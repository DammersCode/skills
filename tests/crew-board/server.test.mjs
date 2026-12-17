import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const serverFile = fileURLToPath(new URL('../../skills/crew-board/board/server.mjs', import.meta.url));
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

  describe('the one write of the page: delete finished tasks', () => {
    const post = (op, headers = { origin, 'x-crew-board': '1' }) => request('POST', '/api', { headers, body: JSON.stringify(op) });
    const put = (tasks) => fs.writeFileSync(path.join(dir, '.crew/board.json'), JSON.stringify({ tasks, consults: 0 }));
    const card = (id, status) => ({ id, title: id, detail: '', status, tag: '' });
    const ids = () => board().tasks.map((t) => t.id);

    it('deletes a finished task and refuses every other task', async () => {
      put([card('A', 'done'), card('B', 'progress'), card('C', 'backlog'), card('D', 'review'), card('E', 'issues')]);
      for (const id of ['B', 'C', 'D', 'E']) {
        const r = await post({ op: 'rm', id });
        expect(r.status).toBe(400);
        expect(r.body).toBe('only a finished task can be deleted');
      }
      expect(ids()).toEqual(['A', 'B', 'C', 'D', 'E']);
      expect((await post({ op: 'rm', id: 'A' })).status).toBe(204);
      expect(ids()).toEqual(['B', 'C', 'D', 'E']);
    });

    it('removes all finished tasks and keeps the others', async () => {
      put([card('A', 'done'), card('B', 'progress'), card('C', 'done')]);
      expect((await post({ op: 'prune' })).status).toBe(204);
      expect(ids()).toEqual(['B']);
    });

    it('refuses every other operation', async () => {
      put([card('A', 'done'), card('B', 'backlog')]);
      for (const op of [{ op: 'set', id: 'B', status: 'progress' }, { op: 'add', id: 'X', title: 'x' }, { op: 'detail', id: 'B', detail: 'x' }, { op: 'field', id: 'B', name: 'what', text: 'x' }, { op: 'touch' }, { op: 'consults', n: 3 }, { op: 'ask', id: 'B' }, { op: 'sub', id: 'B', title: 'x' }, { op: 'tag', id: 'B', tag: 'x' }]) {
        expect((await post(op)).status).toBe(400);
      }
      expect((await post('not json')).status).toBe(400);
      expect((await post(null)).status).toBe(400);
      expect(board().tasks).toHaveLength(2);
      expect(board().tasks[1].status).toBe('backlog');
    });

    it('refuses a foreign origin, a missing origin, a missing header and a foreign host', async () => {
      put([card('A', 'done')]);
      expect((await post({ op: 'prune' }, { origin: 'http://evil.example', 'x-crew-board': '1' })).status).toBe(403);
      expect((await post({ op: 'prune' }, { 'x-crew-board': '1' })).status).toBe(403);
      expect((await post({ op: 'prune' }, { origin })).status).toBe(403);
      expect((await post({ op: 'prune' }, { origin, 'x-crew-board': '1', host: 'evil.example' })).status).toBe(403);
      expect(ids()).toEqual(['A']);
    });

    it('still refuses PUT, PATCH and DELETE, and a POST to another path', async () => {
      for (const method of ['PUT', 'PATCH', 'DELETE']) expect((await request(method, '/api', { headers: { origin, 'x-crew-board': '1' } })).status).toBe(405);
      expect((await request('POST', '/board.json', { headers: { origin, 'x-crew-board': '1' } })).status).toBe(405);
    });
  });

  it('keeps serving the last good data when the file breaks', async () => {
    const good = (await request('GET', '/board.json')).body;
    fs.writeFileSync(path.join(dir, '.crew/board.json'), '{broken');
    expect((await request('GET', '/board.json')).body).toBe(good);
  });
});
