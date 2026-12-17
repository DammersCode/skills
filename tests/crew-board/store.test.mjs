import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apply } from '../../skills/crew-board/board/store.mjs';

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

describe('store delete of a finished task', () => {
  it('deletes only a done card when asked to, and any card otherwise', () => {
    apply({ op: 'add', id: 'A', title: 'a' });
    apply({ op: 'add', id: 'B', title: 'b' });
    apply({ op: 'set', id: 'B', status: 'done' });
    expect(() => apply({ op: 'rm', id: 'A', onlyDone: true })).toThrow('only a finished task can be deleted');
    expect(() => apply({ op: 'rm', id: 'ghost', onlyDone: true })).toThrow('only a finished task can be deleted');
    apply({ op: 'rm', id: 'B', onlyDone: true });
    expect(read().tasks.map((t) => t.id)).toEqual(['A']);
    apply({ op: 'rm', id: 'A' });
    expect(read().tasks).toEqual([]);
  });
});

describe('store issues', () => {
  it('needs the reason before a card goes to issues, and says so', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    expect(() => apply({ op: 'set', id: 'T1', status: 'issues' })).toThrow('needs its reason first: field <id> issue <text>');
    expect(read().tasks[0].status).toBe('backlog');
    apply({ op: 'field', id: 'T1', name: 'issue', text: '   ' });
    expect(() => apply({ op: 'set', id: 'T1', status: 'issues' })).toThrow('needs its reason first');
  });

  it('keeps the reason while the card is in issues and drops it afterwards', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    apply({ op: 'field', id: 'T1', name: 'issue', text: 'the test fails on CI' });
    apply({ op: 'set', id: 'T1', status: 'issues' });
    expect(read().tasks[0]).toMatchObject({ status: 'issues', issue: 'the test fails on CI' });
    expect(() => apply({ op: 'field', id: 'T1', name: 'issue', text: '' })).toThrow('keeps its reason');
    apply({ op: 'field', id: 'T1', name: 'issue', text: 'now it fails on one machine only' });
    expect(read().tasks[0].issue).toBe('now it fails on one machine only');
    apply({ op: 'set', id: 'T1', status: 'progress' });
    expect(read().tasks[0].issue).toBeUndefined();
  });

  it('limits the reason to 600 characters', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    expect(() => apply({ op: 'field', id: 'T1', name: 'issue', text: 'x'.repeat(601) })).toThrow('too long: issue');
  });
});

describe('store small tasks', () => {
  it('adds small tasks with an optional reference and note, in order', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    apply({ op: 'sub', id: 'T1', title: 'First', ref: 'src/a.ts:10-12', note: 'why' });
    apply({ op: 'sub', id: 'T1', title: 'Second' });
    expect(read().tasks[0].subtasks).toEqual([{ title: 'First', ref: 'src/a.ts:10-12', note: 'why' }, { title: 'Second' }]);
  });

  it('refuses an empty or long title, a bad reference, a long note and a missing card', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    expect(() => apply({ op: 'sub', id: 'T1', title: ' ' })).toThrow('usage: sub');
    expect(() => apply({ op: 'sub', id: 'T1', title: 'x'.repeat(201) })).toThrow('usage: sub');
    expect(() => apply({ op: 'sub', id: 'T1', title: 'a', ref: 'nothing' })).toThrow('ref must look like');
    expect(() => apply({ op: 'sub', id: 'T1', title: 'a', note: 'n'.repeat(601) })).toThrow('600 characters');
    expect(() => apply({ op: 'sub', id: 'ghost', title: 'a' })).toThrow('unknown id');
    expect(read().tasks[0].subtasks).toBeUndefined();
  });

  it('holds at most 50 small tasks', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    for (let i = 0; i < 50; i++) apply({ op: 'sub', id: 'T1', title: 't' + i });
    expect(() => apply({ op: 'sub', id: 'T1', title: 'one more' })).toThrow('50 small tasks');
  });

  it('removes a small task by its number and drops the empty list', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    apply({ op: 'sub', id: 'T1', title: 'A' });
    apply({ op: 'sub', id: 'T1', title: 'B' });
    apply({ op: 'rmsub', id: 'T1', n: 1 });
    expect(read().tasks[0].subtasks).toEqual([{ title: 'B' }]);
    expect(() => apply({ op: 'rmsub', id: 'T1', n: 2 })).toThrow('no such small task');
    apply({ op: 'rmsub', id: 'T1', n: 1 });
    expect(read().tasks[0].subtasks).toBeUndefined();
  });

  it('keeps an old card without small tasks working', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    apply({ op: 'set', id: 'T1', status: 'progress' });
    expect(read().tasks[0].subtasks).toBeUndefined();
  });
});

describe('store heartbeat', () => {
  const strip = (b) => JSON.parse(JSON.stringify(b, (k, v) => (k === 'updated' ? undefined : v)));

  it('touch changes only the update times', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    apply({ op: 'set', id: 'T1', status: 'progress' });
    const before = read();
    apply({ op: 'touch' });
    const after = read();
    expect(strip(after)).toEqual(strip(before));
    expect(after.updated).toBeGreaterThanOrEqual(before.updated);
    expect(after.tasks[0].updated).toBe(before.tasks[0].updated);
  });

  it('touch with an id also moves the update time of that card', async () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    apply({ op: 'add', id: 'T2', title: 'y' });
    const before = read();
    await new Promise((r) => setTimeout(r, 5));
    apply({ op: 'touch', id: 'T1' });
    const after = read();
    expect(after.tasks[0].updated).toBeGreaterThan(before.tasks[0].updated);
    expect(after.tasks[1].updated).toBe(before.tasks[1].updated);
    expect(strip(after)).toEqual(strip(before));
  });

  it('touch is idempotent', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    apply({ op: 'touch', id: 'T1' });
    apply({ op: 'touch', id: 'T1' });
    expect(read().tasks).toHaveLength(1);
  });

  it('touch with an unknown id fails with a clear message and writes nothing', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    const before = fs.readFileSync('.crew/board.json', 'utf8');
    expect(() => apply({ op: 'touch', id: 'ghost' })).toThrow('unknown id: ghost');
    expect(fs.readFileSync('.crew/board.json', 'utf8')).toBe(before);
  });

  it('touch without a board file fails and does not create one', () => {
    expect(() => apply({ op: 'touch' })).toThrow('no board file: add a card first');
    expect(fs.existsSync('.crew/board.json')).toBe(false);
  });

  it('keeps the time a card went to progress', () => {
    apply({ op: 'add', id: 'T1', title: 'x' });
    expect(read().tasks[0].since).toBeUndefined();
    apply({ op: 'set', id: 'T1', status: 'progress' });
    const since = read().tasks[0].since;
    expect(since).toBeGreaterThan(0);
    apply({ op: 'tag', id: 'T1', tag: 'agent' });
    expect(read().tasks[0].since).toBe(since);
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
    expect(b.tasks).toMatchObject([{ id: 'T1', title: 'First', detail: 'x', status: 'backlog', tag: '' }]);
    expect(b.tasks[0].updated).toBe(b.updated);
    expect(b.updated).toBeGreaterThan(0);
  });

  it('sets status, tag and detail', () => {
    apply({ op: 'add', id: 'T1', title: 'First' });
    apply({ op: 'field', id: 'T1', name: 'issue', text: 'the build is red' });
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
    expect(() => apply({ op: 'consults', n: -1 })).toThrow('consults');
    expect(() => apply({ op: 'nope' })).toThrow('usage');
    expect(fs.readFileSync('.crew/board.json', 'utf8')).toBe(before);
  });

  it('sets the count of advisor questions', () => {
    apply({ op: 'consults', n: 3 });
    expect(read().consults).toBe(3);
  });

  it('counts an advisor question on the card and in the total, with no limit', () => {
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
    apply({ op: 'ask', id: 'B' });
    expect(read().consults).toBe(6);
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

describe('store card fields', () => {
  it('stores what, where, why, effect and a diagram on a card', () => {
    apply({ op: 'add', id: 'I1', title: 'Leak' });
    apply({ op: 'field', id: 'I1', name: 'what', text: 'Bug: a connection stays open' });
    apply({ op: 'field', id: 'I1', name: 'where', text: 'packages/core/src/session.ts:213' });
    apply({ op: 'field', id: 'I1', name: 'why', text: 'keep is decided per hub' });
    apply({ op: 'field', id: 'I1', name: 'effect', text: 'The socket leaks until the page closes' });
    apply({ op: 'field', id: 'I1', name: 'diagram', text: '<svg viewBox="0 0 10 10"></svg>' });
    expect(read().tasks[0]).toMatchObject({
      what: 'Bug: a connection stays open',
      where: 'packages/core/src/session.ts:213',
      why: 'keep is decided per hub',
      effect: 'The socket leaks until the page closes',
      diagram: '<svg viewBox="0 0 10 10"></svg>',
    });
  });

  it('clears a field with empty text', () => {
    apply({ op: 'add', id: 'I1', title: 'x' });
    apply({ op: 'field', id: 'I1', name: 'why', text: 'because' });
    apply({ op: 'field', id: 'I1', name: 'why', text: '' });
    expect(read().tasks[0].why).toBe('');
  });

  it('refuses an unknown field name, an unknown id, and text that is too long', () => {
    apply({ op: 'add', id: 'I1', title: 'x' });
    expect(() => apply({ op: 'field', id: 'I1', name: 'mood', text: 'x' })).toThrow('field:');
    expect(() => apply({ op: 'field', id: 'ghost', name: 'what', text: 'x' })).toThrow('unknown id');
    expect(() => apply({ op: 'field', id: 'I1', name: 'what', text: 'x'.repeat(601) })).toThrow('too long');
    expect(() => apply({ op: 'field', id: 'I1', name: 'diagram', text: 'x'.repeat(8001) })).toThrow('too long');
  });

  it('moves the update time of the card', async () => {
    apply({ op: 'add', id: 'I1', title: 'x' });
    const before = read().tasks[0].updated;
    await new Promise((r) => setTimeout(r, 5));
    apply({ op: 'field', id: 'I1', name: 'what', text: 'y' });
    expect(read().tasks[0].updated).toBeGreaterThan(before);
  });
});
