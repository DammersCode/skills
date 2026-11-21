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
  it('has no cap when the limit is none, and publishes none', () => {
    fs.mkdirSync('.crew');
    fs.writeFileSync('.crew/state.md', 'STATE: consult limit none\n');
    apply({ op: 'add', id: 'T1', title: 'x' });
    for (let i = 0; i < 7; i++) apply({ op: 'ask', id: 'T1' });
    expect(read().consults).toBe(7);
    expect(read().limit).toBe('none');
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
    expect(b.tasks).toMatchObject([{ id: 'T1', title: 'First', detail: 'x', status: 'backlog', tag: '' }]);
    expect(b.tasks[0].updated).toBe(b.updated);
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
