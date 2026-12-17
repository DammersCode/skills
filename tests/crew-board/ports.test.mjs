import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const serverFile = fileURLToPath(new URL('../../skills/crew-board/board/server.mjs', import.meta.url));
const start = 41000 + Math.floor(Math.random() * 8000);
const dirs = [], children = [];
const env = { ...process.env, CREW_BOARD_PORT_START: String(start) };
delete env.CREW_BOARD_PORT;

const folder = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-ports-')); dirs.push(d); return d; };
const run = (cwd) => new Promise((resolve, reject) => {
  const child = spawn('node', [serverFile], { cwd, env });
  children.push(child);
  let out = '';
  child.stdout.on('data', (d) => { out += d; if (/board (http|already)/.test(out)) resolve({ child, out: out.trim() }); });
  child.on('exit', (code) => resolve({ child, out: out.trim(), code }));
  setTimeout(() => reject(new Error('no answer from the server: ' + out)), 15000);
});
const urlOf = (cwd) => fs.readFileSync(path.join(cwd, '.crew/board.url'), 'utf8').trim();

afterAll(async () => {
  await Promise.all(children.map((c) => new Promise((resolve) => { if (c.exitCode !== null) return resolve(); c.once('exit', resolve); c.kill(); })));
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 });
});

describe('one board per project folder', () => {
  let a, b;
  beforeAll(() => { a = folder(); b = folder(); });

  it('starts the first board on the first free port and writes its address', async () => {
    const r = await run(a);
    expect(r.out).toBe(`board http://127.0.0.1:${start}`);
    expect(urlOf(a)).toBe(`http://127.0.0.1:${start}`);
  });

  it('gives a second folder the next port', async () => {
    const r = await run(b);
    expect(r.out).toBe(`board http://127.0.0.1:${start + 1}`);
    expect(urlOf(b)).toBe(`http://127.0.0.1:${start + 1}`);
  });

  it('reuses a board that already runs for the folder', async () => {
    const r = await run(a);
    expect(r.out).toBe(`board already running http://127.0.0.1:${start}`);
    expect(urlOf(a)).toBe(`http://127.0.0.1:${start}`);
  });

  it('serves each folder its own data', async () => {
    fs.mkdirSync(path.join(a, '.crew'), { recursive: true });
    fs.writeFileSync(path.join(a, '.crew/board.json'), JSON.stringify({ tasks: [{ id: 'A1', title: 'a', detail: '', status: 'backlog', tag: '' }], consults: 0 }));
    fs.writeFileSync(path.join(b, '.crew/board.json'), JSON.stringify({ tasks: [], consults: 0 }));
    const get = async (u) => (await fetch(u + '/board.json')).json();
    expect((await get(urlOf(a))).tasks).toHaveLength(1);
    expect((await get(urlOf(b))).tasks).toHaveLength(0);
  });

  it.each(['http://example.com:80', 'http://127.0.0.1:41999/secret', 'https://127.0.0.1:41999', 'http://user@127.0.0.1:41999', 'not an address'])('ignores %s in the address file', async (text) => {
    const c = folder();
    fs.mkdirSync(path.join(c, '.crew'));
    fs.writeFileSync(path.join(c, '.crew/board.url'), text + '\n');
    const r = await run(c);
    expect(r.out).toMatch(/^board http:\/\/127\.0\.0\.1:\d+$/);
  });

  it('replaces the address of a board that is gone', async () => {
    const c = folder();
    fs.mkdirSync(path.join(c, '.crew'));
    fs.writeFileSync(path.join(c, '.crew/board.url'), `http://127.0.0.1:${start + 15}\n`);
    const r = await run(c);
    expect(r.out).toMatch(/^board http:\/\/127\.0\.0\.1:\d+$/);
    expect(urlOf(c)).toBe(r.out.replace('board ', ''));
  });
});
