import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const cli = fileURLToPath(new URL('../../skills/crew-board/board/board.mjs', import.meta.url));
let dir;
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-cli-')); });
afterEach(() => { fs.rmSync(dir, { recursive: true, force: true }); });
const run = (...args) => spawnSync('node', [cli, ...args], { cwd: dir, encoding: 'utf8' });

describe('board CLI', () => {
  it('writes a task with a multi-line detail unchanged', () => {
    const detail = 'Goal\n```\n[a] -> [b]\n```';
    expect(run('add', 'T1', 'Title', detail).status).toBe(0);
    const board = JSON.parse(fs.readFileSync(path.join(dir, '.crew/board.json'), 'utf8'));
    expect(board.tasks[0].detail).toBe(detail);
  });

  it('prints the reason and exits 1 on bad input', () => {
    const r = run('set', 'ghost', 'done');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('unknown id');
  });

  it('touch refuses to run without a board file', () => {
    const r = run('touch');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('no board file: add a card first');
    expect(fs.existsSync(path.join(dir, '.crew/board.json'))).toBe(false);
  });

  it('touch with an unknown id exits 1', () => {
    run('add', 'T1', 'Title');
    const r = run('touch', 'ghost');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('unknown id: ghost');
  });

  it('touch exits 0 and keeps the tasks', () => {
    run('add', 'T1', 'Title');
    run('tag', 'T1', 'agent');
    expect(run('touch').status).toBe(0);
    expect(run('touch', 'T1').status).toBe(0);
    const board = JSON.parse(fs.readFileSync(path.join(dir, '.crew/board.json'), 'utf8'));
    expect(board.tasks).toHaveLength(1);
    expect(board.tasks[0].tag).toBe('agent');
  });

  it('adds and removes a small task through the CLI', () => {
    run('add', 'T1', 'Title');
    expect(run('sub', 'T1', 'Check the loader', 'src/load.ts:4-9', 'it reads twice').status).toBe(0);
    const board = () => JSON.parse(fs.readFileSync(path.join(dir, '.crew/board.json'), 'utf8')).tasks[0];
    expect(board().subtasks).toEqual([{ title: 'Check the loader', ref: 'src/load.ts:4-9', note: 'it reads twice' }]);
    expect(run('rmsub', 'T1', '1').status).toBe(0);
    expect(board().subtasks).toBeUndefined();
    const bad = run('sub', 'T1', 'x', 'nothing');
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain('ref must look like');
  });

  it('prints usage for an unknown command', () => {
    const r = run('explode');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('usage');
  });
});

describe('board CLI card fields', () => {
  const runIn = (input, ...args) => spawnSync('node', [cli, ...args], { cwd: dir, encoding: 'utf8', input });
  const board = () => JSON.parse(fs.readFileSync(path.join(dir, '.crew/board.json'), 'utf8'));

  it('sets a field from an argument', () => {
    expect(run('add', 'I1', 'Leak').status).toBe(0);
    expect(run('field', 'I1', 'where', 'session.ts:213').status).toBe(0);
    expect(board().tasks[0].where).toBe('session.ts:213');
  });

  it('reads multi-line text from stdin when the text is "-"', () => {
    run('add', 'I1', 'Leak');
    const svg = ['<svg viewBox="0 0 10 10">', '  <rect width="5" height="5"/>', '</svg>'].join('\n');
    expect(runIn(svg + '\n', 'field', 'I1', 'diagram', '-').status).toBe(0);
    expect(board().tasks[0].diagram).toBe(svg);
  });

  it('prints the allowed names on a bad field', () => {
    run('add', 'I1', 'Leak');
    const r = run('field', 'I1', 'mood', 'x');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('what|where|why|effect|diagram');
  });
});
