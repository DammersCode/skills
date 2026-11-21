import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { run } from '../../skills/crew/tools/state.mjs';

const cli = fileURLToPath(new URL('../../skills/crew/tools/state.mjs', import.meta.url));
let dir, previous;
beforeEach(() => {
  previous = process.cwd();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-state-'));
  process.chdir(dir);
});
afterEach(() => {
  process.chdir(previous);
  fs.rmSync(dir, { recursive: true, force: true });
});
const file = () => fs.readFileSync('.crew/state.md', 'utf8');

describe('state helper unlimited consults', () => {
  it('counts without a cap when the limit is none', () => {
    run(['set', 'STATE', 'mode 3, consult limit none']);
    for (let i = 1; i <= 7; i++) expect(run(['consult', 'G1', 'x'])).toBe(`G1 ${i}/none`);
  });
  it('keeps none when STATE is set again, and still refuses other values', () => {
    run(['set', 'STATE', 'mode 3, consult limit none']);
    run(['set', 'STATE', 'step 2 done']);
    expect(run(['show', 'STATE'])).toContain('consult limit none');
    expect(() => run(['set', 'STATE', 'consult limit 12'])).toThrow('must be 1-5 or none');
  });
});

describe('state helper consult limit', () => {
  it('uses the consult limit from the STATE line', () => {
    run(['set', 'STATE', 'mode 3, consult limit 2, max steps 8']);
    expect(run(['consult', 'G1', 'a'])).toBe('G1 1/2');
    expect(run(['consult', 'G4', 'b'])).toBe('G4 2/2');
    expect(() => run(['consult', 'G2', 'c'])).toThrow('consult cap: 2 of 2');
  });
  it('never allows more than 5, and falls back to 5', () => {
    expect(() => run(['set', 'STATE', 'mode 3, consult limit 9'])).toThrow('consult limit must be 1-5');
    run(['set', 'STATE', 'mode 3']);
    for (let i = 1; i <= 5; i++) expect(run(['consult', 'G1', 'x'])).toBe(`G1 ${i}/5`);
    expect(() => run(['consult', 'G1', 'x'])).toThrow('consult cap: 5 of 5');
  });
});

describe('state helper keeps the limits and the count', () => {
  it('keeps the limits when STATE is set again without them', () => {
    run(['set', 'STATE', 'mode 3, consult limit 2, max steps 8']);
    run(['set', 'STATE', 'step 2 done']);
    expect(run(['show', 'STATE'])).toBe('STATE: step 2 done, mode 3, consult limit 2, max steps 8');
  });
  it('does not take a sentence for the mode', () => {
    run(['set', 'STATE', 'mode 3']);
    run(['set', 'STATE', 'plan mode 1 finished']);
    expect(run(['show', 'STATE'])).toBe('STATE: plan mode 1 finished, mode 3');
  });
  it('keeps the mode written in the template format', () => {
    run(['set', 'STATE', 'files a.ts - mode 3, consult limit 4']);
    run(['set', 'STATE', 'files b.ts, commit abc']);
    expect(run(['show', 'STATE'])).toBe('STATE: files b.ts, commit abc, mode 3, consult limit 4');
  });
  it('refuses to remove the STATE line, and joins loose words', () => {
    run(['set', 'STATE', 'mode 3']);
    expect(() => run(['rm', 'STATE', 'mode'])).toThrow('use set STATE');
    run(['set', 'NEXT', 'step', '4', 'then', '5']);
    expect(run(['show', 'NEXT'])).toBe('NEXT: step 4 then 5');
  });
  it('refuses a consult limit outside 1-5', () => {
    expect(() => run(['set', 'STATE', 'consult limit 12'])).toThrow('consult limit must be 1-5');
    expect(() => run(['set', 'STATE', 'consult limit 0'])).toThrow('consult limit must be 1-5');
  });
  it('keeps the consult lines when OPEN is set or removed', () => {
    run(['consult', 'G1', 'ok']);
    run(['set', 'OPEN', 'blocker x']);
    expect(run(['consult', 'G2', 'again'])).toBe('G2 2/5');
    expect(() => run(['rm', 'OPEN', 'G1'])).toThrow('no OPEN line contains');
  });
});

describe('state helper done', () => {
  it('keeps the SKILLS line for the next task', () => {
    run(['set', 'SKILLS', 'prefer short replies']);
    run(['set', 'TASK', 'a']);
    run(['done']);
    expect(run(['show'])).toBe('SKILLS: prefer short replies');
  });
  it('does not overwrite an archive made in the same second', () => {
    run(['set', 'TASK', 'a']);
    run(['done']);
    run(['set', 'TASK', 'b']);
    const names = fs.readdirSync('.crew/rounds');
    expect(names).toHaveLength(1);
  });
  it('archives the state and resets the consult count', () => {
    run(['set', 'TASK', 'a']);
    run(['consult', 'G1', 'ok']);
    expect(run(['done'])).toContain('archived to .crew/rounds/state-');
    expect(fs.existsSync('.crew/state.md')).toBe(false);
    expect(run(['consult', 'G1', 'again'])).toBe('G1 1/5');
  });
  it('refuses when there is no state', () => {
    expect(() => run(['done'])).toThrow('no state to archive');
  });
});

describe('state helper', () => {
  it('sets one line per key and replaces the old value', () => {
    run(['set', 'NEXT', 'step 1']);
    run(['set', 'NEXT', 'step 2']);
    expect(file()).toBe('NEXT: step 2\n');
  });

  it('keeps the canonical section order whatever the call order', () => {
    run(['set', 'VERIFY', 'npm test']);
    run(['set', 'TASK', 'goal']);
    run(['add', 'OPEN', 'a']);
    run(['set', 'STATE', 'branch x']);
    expect(file().split('\n').filter(Boolean).map((l) => l.split(':')[0])).toEqual(['TASK', 'STATE', 'OPEN', 'VERIFY']);
  });

  it('adds several lines for the same key and removes by text', () => {
    run(['add', 'OPEN', 'first problem']);
    run(['add', 'OPEN', 'second problem']);
    expect(run(['rm', 'OPEN', 'first'])).toBe('OPEN: removed 1');
    expect(file()).toBe('OPEN: second problem\n');
    expect(() => run(['rm', 'OPEN', 'nothing like this'])).toThrow('no OPEN line');
  });

  it('numbers consults itself and refuses the sixth', () => {
    expect(run(['consult', 'G1', 'go'])).toBe('G1 1/5');
    expect(run(['consult', 'G2', 'other approach'])).toBe('G2 2/5');
    for (let i = 0; i < 3; i++) run(['consult', 'G4', 'x']);
    expect(() => run(['consult', 'G3', 'late'])).toThrow('consult cap');
    expect(file().match(/G\d \d\/5:/g)).toHaveLength(5);
  });

  it('rejects a bad gate, a bad key, empty text and multi-line text', () => {
    expect(() => run(['consult', 'G9', 'x'])).toThrow('gate');
    expect(() => run(['set', 'NOPE', 'x'])).toThrow('key must be');
    expect(() => run(['set', 'NEXT', ' '])).toThrow('empty');
    expect(() => run(['set', 'NEXT', 'a\nb'])).toThrow('one line');
  });

  it('refuses to grow past 40 lines and leaves the file unchanged', () => {
    for (let i = 0; i < 40; i++) run(['add', 'OPEN', 'line ' + i]);
    const before = file();
    expect(() => run(['add', 'OPEN', 'one too many'])).toThrow('max 40');
    expect(file()).toBe(before);
    expect(run(['lines'])).toBe('40/40');
  });

  it('shows one section or the whole file', () => {
    run(['set', 'TASK', 'goal']);
    run(['add', 'OPEN', 'x']);
    expect(run(['show', 'OPEN'])).toBe('OPEN: x');
    expect(run(['show'])).toBe('TASK: goal\nOPEN: x');
    expect(run(['show', 'ASK'])).toBe('');
  });

  it('works as a command line program', () => {
    const ok = spawnSync('node', [cli, 'set', 'NEXT', 'go'], { cwd: dir, encoding: 'utf8' });
    expect(ok.status).toBe(0);
    expect(file()).toBe('NEXT: go\n');
    const bad = spawnSync('node', [cli, 'explode'], { cwd: dir, encoding: 'utf8' });
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain('usage');
  });
});
