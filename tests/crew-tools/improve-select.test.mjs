import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { select, format } from '../../skills/crew/tools/improve-select.mjs';
import { run as state } from '../../skills/crew/tools/state.mjs';

let dir, previous;
const git = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'pipe' });
const put = (name, text) => { fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true }); fs.writeFileSync(path.join(dir, name), text); };
const ids = (r) => r.selected.map((s) => s.id).sort();
const change = (name, text) => { put(name, text); return select({ cwd: dir, base: 'base' }); };

beforeEach(() => {
  previous = process.cwd();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-improve-'));
  process.chdir(dir);
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'a@b.c');
  git('config', 'user.name', 'tester');
  put('src/a.ts', 'export const a = 1;\n');
  put('README.md', 'hello\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
  git('tag', 'base');
});
afterEach(() => {
  process.chdir(previous);
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('improve-select picks groups from the diff', () => {
  it('selects nothing for a change that triggers no group', () => {
    const r = change('README.md', 'hello world\n');
    expect(r.selected).toEqual([]);
    expect(format(r)).toContain('SKIP');
  });
  it('selects security for a server file and observability for a new warning', () => {
    const r = change('src/server/query.ts', 'export function q(req) { console.warn("slow"); return fetch(req.url); }\n');
    expect(ids(r)).toEqual(expect.arrayContaining(['security', 'observability']));
    expect(r.selected.find((s) => s.id === 'security').evidence.length).toBeGreaterThan(0);
  });
  it('selects i18n for a label use and accessibility for aria', () => {
    const r = change('src/ui.tsx', 'export const U = () => <button aria-label={labels.save} />;\n');
    expect(ids(r)).toEqual(expect.arrayContaining(['i18n', 'accessibility']));
  });
  it('selects type-safety and docs-drift for a new exported type', () => {
    const r = change('src/types.ts', 'export type Row = { id: string; defaultOpen?: boolean };\n');
    expect(ids(r)).toEqual(expect.arrayContaining(['type-safety', 'docs-drift']));
  });
  it('selects test-reliability only for timing patterns in tests, not in code', () => {
    expect(ids(change('src/b.ts', 'setTimeout(() => {}, 5);\n'))).not.toContain('test-reliability');
    expect(ids(change('src/b.test.ts', 'await sleep(300);\n'))).toContain('test-reliability');
  });
  it('selects compat for a Breaking changelog line', () => {
    expect(ids(change('CHANGELOG.md', '- **Breaking:** x\n'))).toContain('compat');
  });
  it('selects code-quality and prior-art only above the code size', () => {
    expect(ids(change('src/c.ts', 'export const c = 1;\n'))).not.toContain('code-quality');
    const big = Array.from({ length: 320 }, (_, i) => `export const v${i} = ${i};`).join('\n');
    expect(ids(change('src/big.ts', big))).toEqual(expect.arrayContaining(['code-quality', 'prior-art']));
  });
  it('ignores lock files and generated output', () => {
    expect(change('package-lock.json', '{"a": "console.warn(1)"}\n').selected).toEqual([]);
  });
  it('level is full on three hits and check on fewer', () => {
    const one = change('src/d.ts', 'console.warn("a");\n');
    expect(one.selected.find((s) => s.id === 'observability').level).toBe('check');
    const three = change('src/d.ts', 'console.warn("a");\nconsole.error("b");\nthrow new Error("c");\n');
    expect(three.selected.find((s) => s.id === 'observability').level).toBe('full');
  });
  it('forces a group that has no trigger', () => {
    const r = select({ cwd: dir, base: 'base', force: ['bundle-install'] });
    expect(r.selected.map((s) => s.id)).toEqual(['bundle-install']);
    expect(r.selected[0].level).toBe('full');
  });
  it('each selected group has a rubric file that exists', () => {
    const r = change('src/server/q.ts', 'console.warn(req.url); labels.x; aria-label="a";\n');
    for (const s of r.selected) expect(fs.existsSync(s.rubric), s.id).toBe(true);
  });
});

describe('track file and project override', () => {
  it('adds groups from track lines and carries owed items', () => {
    state(['track', 'add', 'flake', 'tree perf test fails under load']);
    state(['track', 'add', 'unverified', 'NVDA and Firefox']);
    state(['track', 'add', 'owed', 'docs row for rowTracks']);
    const r = select({ cwd: dir, base: 'base' });
    expect(ids(r)).toEqual(expect.arrayContaining(['test-reliability', 'accessibility', 'platform-matrix']));
    expect(r.carry.map((c) => c.text)).toEqual(['NVDA and Firefox', 'docs row for rowTracks']);
  });
  it('rejects an unknown track kind and removes an entry', () => {
    expect(() => state(['track', 'add', 'idea', 'x'])).toThrow(/kind/);
    state(['track', 'add', 'owed', 'one']);
    state(['track', 'rm', 'one']);
    expect(state(['track', 'show'])).toBe('');
  });
  it('merges .crew/improve.json: extra ignore and extra paths', () => {
    put('.crew/improve.json', JSON.stringify({ ignore: ['^gen/'], groups: { security: { paths: ['^svc/'] } } }));
    expect(change('gen/x.ts', 'console.warn(1);\n').selected).toEqual([]);
    expect(ids(change('svc/x.ts', 'export const x = 1;\n'))).toContain('security');
  });
  it('archives track.md with the state file on done', () => {
    state(['set', 'TASK', 't']);
    state(['track', 'add', 'owed', 'x']);
    state(['done']);
    expect(fs.existsSync('.crew/track.md')).toBe(false);
    expect(fs.readdirSync('.crew/rounds').some((f) => f.startsWith('track-'))).toBe(true);
  });
});
