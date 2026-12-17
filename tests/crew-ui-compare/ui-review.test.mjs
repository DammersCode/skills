import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../../skills/crew-ui-compare/ui-review.mjs', import.meta.url));
let dir;
const run = (...args) => execFileSync('node', [script, ...args], { cwd: dir, encoding: 'utf8' });
const runFail = (...args) => spawnSync('node', [script, ...args], { cwd: dir, encoding: 'utf8' });
const shots = (id, ...names) => {
  fs.mkdirSync(path.join(dir, '.crew/screenshots', id), { recursive: true });
  for (const name of names) for (const side of ['before', 'after']) fs.writeFileSync(path.join(dir, '.crew/screenshots', id, `${side}-${name}.png`), 'png');
};
const table = () => fs.readFileSync(path.join(dir, '.crew/screenshots/REVIEW.md'), 'utf8');
const page = () => fs.readFileSync(path.join(dir, '.crew/screenshots/index.html'), 'utf8');
const line = (id) => table().split('\n').find((l) => l.startsWith(`| ${id} |`));

beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-review-')); });
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('ui-review', () => {
  it('adds a row and a table line, and list names the open entries', () => {
    shots('menu', 'light', 'dark');
    run('add', 'menu', 'Menu gap', 'Close the gap', 'The gap is 4px | was 12px', 'light=Light theme', '--commit', 'abc123');
    expect(line('menu')).toMatch(/^\| menu \| The gap is 4px \\\| was 12px \| abc123 \| \d{4}-\d{2}-\d{2} \| open \|  \|  \|$/);
    expect(page()).toContain('<section id="menu">');
    expect(page()).toContain('src="menu/before-light.png"');
    expect(page()).toContain('Light theme');
    expect(run('list')).toMatch(/^1 UI change waits for your review: .*index\.html\n- menu: The gap is 4px \| was 12px\n$/);
  });

  it('approve deletes only that row and its pictures, and fills both dates', () => {
    shots('one', 'a');
    shots('two', 'a');
    run('add', 'one', 'One', 'Task one', 'Change one');
    run('add', 'two', 'Two', 'Task two', 'Change two');
    run('approve', 'one');
    expect(fs.existsSync(path.join(dir, '.crew/screenshots/one'))).toBe(false);
    expect(fs.existsSync(path.join(dir, '.crew/screenshots/two/before-a.png'))).toBe(true);
    expect(line('one')).toMatch(/\| deleted \| (\d{4}-\d{2}-\d{2}) \| \1 \|$/);
    expect(page()).not.toContain('id="one"');
    expect(page()).toContain('id="two"');
    expect(run('list')).not.toContain('one');
    expect(runFail('approve', 'one').status).toBe(1);
  });

  it('refuses a bad id and deletes nothing', () => {
    shots('keep', 'a');
    run('add', 'keep', 'Keep', 'Task', 'Change');
    for (const id of ['..', '../keep', 'Keep', '', 'nope']) expect(runFail('approve', id).status).toBe(1);
    expect(fs.existsSync(path.join(dir, '.crew/screenshots/keep/after-a.png'))).toBe(true);
  });

  it('reject keeps the row with the reason, and add again reopens the same row', () => {
    shots('cue', 'a');
    run('add', 'cue', 'Cue', 'Task', 'Red cue');
    run('reject', 'cue', 'too', 'bright');
    expect(line('cue')).toContain('| rejected: too bright |');
    expect(page()).toContain('<b>Rejected:</b> too bright');
    shots('cue', 'b');
    run('add', 'cue', '--commit', 'def456');
    expect(table().split('\n').filter((l) => l.startsWith('| cue |'))).toHaveLength(1);
    expect(line('cue')).toContain('| def456 |');
    expect(line('cue')).toContain('| open (was rejected: too bright) |');
    expect(page()).not.toContain('<b>Rejected:</b>');
    expect(page().match(/<section/g)).toHaveLength(1);
    expect(page()).toContain('cue/after-b.png');
  });

  it('refuses unpaired pictures and a reject without a reason', () => {
    shots('half');
    fs.writeFileSync(path.join(dir, '.crew/screenshots/half/before-x.png'), 'png');
    expect(runFail('add', 'half', 'T', 'T', 'C').stderr).toContain('before-x.png');
    shots('ok', 'a');
    run('add', 'ok', 'T', 'T', 'C');
    expect(runFail('reject', 'ok').status).toBe(1);
  });

  it('list prints nothing without a log', () => {
    expect(run('list')).toBe('');
  });
});
