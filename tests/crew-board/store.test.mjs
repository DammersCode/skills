import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apply } from '../../skills/crew/board/store.mjs';

let dir, previous;
beforeEach(() => {
  previous = process.cwd();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-store-'));
  process.chdir(dir);
});
afterEach(() => {
  process.chdir(previous);
  fs.rmSync(dir, { recursive: true, force: true });
});
const read = () => JSON.parse(fs.readFileSync('.crew/board.json', 'utf8'));

describe('store question limit', () => {
  it('follows the consult limit in .crew/state.md and publishes it', () => {
    fs.mkdirSync('.crew');
    fs.writeFileSync('.crew/state.md', 'STATE: mode 3, consult limit 2\n');
    apply({ op: 'add', id: 'T1', title: 'x' });
    expect(read().limit).toBe(2);
    apply({ op: 'ask', id: 'T1' });
    apply({ op: 'ask', id: 'T1' });
    expect(() => apply({ op: 'ask', id: 'T1' })).toThrow('advisor cap: 2 questions in total');
  });
  it('does not accept a total above the limit', () => {
    fs.mkdirSync('.crew');
    fs.writeFileSync('.crew/state.md', 'STATE: consult limit 2\n');
    expect(() => apply({ op: 'consults', n: 3 })).toThrow('consults: 0-2');
  });
  it('allows 5 without a state file', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    expect(read().limit).toBe(5);
  });
});

describe('store', () => {
  it('refuses an inherited name as an operation and leaves no temp file', () => {
    expect(() => apply({ op: 'constructor' })).toThrow('usage');
    expect(() => apply({ op: 'toString' })).toThrow('usage');
    expect(fs.existsSync('.crew/board.json')).toBe(false);
    apply({ op: 'add', id: 'T1', title: 'x' });
    expect(fs.readdirSync('.crew').filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });

  it('adds a task in backlog and stamps the update time', () => {
    apply({ op: 'add', id: 'T1', title: 'First', detail: 'x' });
    const b = read();
    expect(b.tasks).toEqual([{ id: 'T1', title: 'First', detail: 'x', status: 'backlog', tag: '' }]);
    expect(b.updated).toBeGreaterThan(0);
  });

  it('sets status, tag and detail', () => {
    apply({ op: 'add', id: 'T1', title: 'First' });
    apply({ op: 'set', id: 'T1', status: 'issues' });
    apply({ op: 'tag', id: 'T1', tag: 'sidecar' });
    apply({ op: 'detail', id: 'T1', detail: 'new' });
    expect(read().tasks[0]).toMatchObject({ status: 'issues', tag: 'sidecar', detail: 'new' });
  });

  it('rejects bad input and leaves the file unchanged', () => {
    apply({ op: 'add', id: 'T1', title: 'First' });
    const before = fs.readFileSync('.crew/board.json', 'utf8');
    expect(() => apply({ op: 'set', id: 'T1', status: 'bogus' })).toThrow('status');
    expect(() => apply({ op: 'set', id: 'nope', status: 'done' })).toThrow('unknown id');
    expect(() => apply({ op: 'add', id: 'T1', title: 'dup' })).toThrow('exists');
    expect(() => apply({ op: 'add', id: 'T2' })).toThrow('usage');
    expect(() => apply({ op: 'consults', n: 9 })).toThrow('0-5');
    expect(() => apply({ op: 'nope' })).toThrow('usage');
    expect(fs.readFileSync('.crew/board.json', 'utf8')).toBe(before);
  });

  it('counts advisor questions between 0 and 5', () => {
    apply({ op: 'consults', n: 3 });
    expect(read().consults).toBe(3);
  });

  it('counts an advisor question on the card and in the total, up to 5', () => {
    apply({ op: 'add', id: 'A', title: 'A' });
    apply({ op: 'add', id: 'B', title: 'B' });
    apply({ op: 'ask', id: 'A' });
    apply({ op: 'ask', id: 'A' });
    apply({ op: 'ask', id: 'B' });
    const b = read();
    expect(b.tasks.map((t) => t.asks)).toEqual([2, 1]);
    expect(b.consults).toBe(3);
    apply({ op: 'ask', id: 'B' });
    apply({ op: 'ask', id: 'B' });
    expect(() => apply({ op: 'ask', id: 'B' })).toThrow('cap');
    expect(read().consults).toBe(5);
    expect(() => apply({ op: 'ask', id: 'ghost' })).toThrow('unknown id');
  });

  it('removes one task', () => {
    apply({ op: 'add', id: 'T1', title: 'A' });
    apply({ op: 'add', id: 'T2', title: 'B' });
    apply({ op: 'rm', id: 'T1' });
    expect(read().tasks.map((t) => t.id)).toEqual(['T2']);
  });

  it('prunes only done tasks', () => {
    for (const id of ['A', 'B', 'C']) apply({ op: 'add', id, title: id });
    apply({ op: 'set', id: 'A', status: 'done' });
    apply({ op: 'set', id: 'B', status: 'review' });
    apply({ op: 'prune' });
    expect(read().tasks.map((t) => t.id)).toEqual(['B', 'C']);
  });

  it('leaves no temp file behind', () => {
    apply({ op: 'add', id: 'T1', title: 'A' });
    expect(fs.existsSync('.crew/board.json.tmp')).toBe(false);
  });

  it('refuses to overwrite an unreadable board file', () => {
    fs.mkdirSync('.crew');
    fs.writeFileSync('.crew/board.json', '{broken');
    expect(() => apply({ op: 'add', id: 'T1', title: 'A' })).toThrow('unreadable');
    expect(fs.readFileSync('.crew/board.json', 'utf8')).toBe('{broken');
  });
});
