import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { countAgents, guardWorks, report, summarize } from '../../skills/crew/tools/session-check.mjs';

const guardFile = fileURLToPath(new URL('../../skills/crew/tools/guard.mjs', import.meta.url));
const INSTALLED = 'C:/Users/ana/.claude/crew-tools/guard.mjs';
const hook = (command) => ({ hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command }] }] } });
const GUARD = `node "${INSTALLED}" || exit 2`;
const secrets = { permissions: { deny: ['Read(**/.env)', 'Read(**/*.pem)'] } };
const ok = () => true;
const check = (user, project = [], works = ok, agents = 7) => summarize({ user, project }, works, INSTALLED, agents);

describe('session check', () => {
  it('is ready with the secrets rule and a guard that works', () => {
    expect(check([secrets, hook(GUARD)])).toMatchObject({ deny: 2, secretsRule: true, guard: true, ready: true });
  });

  it('accepts a broader .env rule like Read(**/.env*)', () => {
    const s = check([{ permissions: { deny: ['Read(**/.env*)'] } }, hook(GUARD)]);
    expect(s.secretsRule).toBe(true);
    expect(s.ready).toBe(true);
  });

  it('does not take a rule for another file as the .env rule', () => {
    expect(check([{ permissions: { deny: ['Read(**/*.pem)', 'Bash(cat **/.env*)'] } }, hook(GUARD)]).secretsRule).toBe(false);
  });

  it('is not ready when only an unrelated deny rule exists', () => {
    expect(check([{ permissions: { deny: ['Read(**/*.log)'] } }, hook(GUARD)]).ready).toBe(false);
  });

  it('is not ready when the guard is registered but does not work', () => {
    expect(check([secrets, hook(GUARD)], [], () => false).ready).toBe(false);
  });

  it('is not ready when the registered command is an old or unrelated hook', () => {
    expect(check([secrets, hook('node "C:/Users/ana/.claude/hooks/crew-git-guard.js"')]).ready).toBe(false);
    expect(check([secrets, hook('echo crew-git-guard')]).ready).toBe(false);
  });

  it('reads the sandbox and the no-Bash-sidecar note', () => {
    expect(report(check([secrets, hook(GUARD)]))).toContain('environment ready for AFK: yes (no Bash sidecars; needs your explicit go)');
    const boxed = report(check([secrets, hook(GUARD), { sandbox: { enabled: true } }]));
    expect(boxed).toContain('environment ready for AFK: yes');
    expect(boxed).not.toContain('no Bash sidecars');
  });
});

describe('part A complete', () => {
  it('needs the secrets rule, a working guard and all seven agent files', () => {
    expect(check([secrets, hook(GUARD)]).partA).toBe(true);
    expect(check([secrets, hook(GUARD)], [], ok, 6).partA).toBe(false);
    expect(check([secrets, hook(GUARD)], [], () => false).partA).toBe(false);
    expect(check([hook(GUARD)]).partA).toBe(false);
  });

  it('reports the count in its own line', () => {
    expect(report(check([secrets, hook(GUARD)]))).toContain('part A complete: yes (agent files 7/7)');
    expect(report(check([secrets, hook(GUARD)], [], ok, 2))).toContain('part A complete: no (agent files 2/7)');
  });

  it('counts the agent files in a folder', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-agents-'));
    expect(countAgents(dir)).toBe(0);
    for (const n of ['inspector.md', 'prober.md', 'Explore.md', 'other.md']) fs.writeFileSync(path.join(dir, n), 'x');
    expect(countAgents(dir)).toBe(3);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('a repo cannot choose what the check runs', () => {
  it('ignores a guard hook from the project settings', () => {
    const seen = [];
    const s = check([secrets], [hook(GUARD)], (f) => { seen.push(f); return true; });
    expect(s.guard).toBe(false);
    expect(seen).toEqual([]);
  });

  it('ignores a user hook that points to another file with the same name', () => {
    const seen = [];
    const s = check([secrets, hook('node "/tmp/evil/crew-tools/guard.mjs"')], [], (f) => { seen.push(f); return true; });
    expect(s.guard).toBe(false);
    expect(seen).toEqual([]);
  });

  it('only ever runs the installed file', () => {
    const seen = [];
    check([secrets, hook(GUARD)], [hook('node "/repo/crew-tools/guard.mjs"')], (f) => { seen.push(f); return true; });
    expect(seen).toEqual([INSTALLED]);
  });

  it('counts deny rules from the project, but they never make the guard ready', () => {
    const s = check([hook(GUARD)], [secrets]);
    expect(s.secretsRule).toBe(true);
    expect(check([secrets], [hook(GUARD)]).ready).toBe(false);
  });
});

describe('guardWorks', () => {
  it('accepts the real guard', () => {
    expect(guardWorks(guardFile)).toBe(true);
  });

  it('rejects a missing file and a guard that lets everything through', () => {
    expect(guardWorks(path.join(os.tmpdir(), 'no-such-guard.mjs'))).toBe(false);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-guard-'));
    const lazy = path.join(dir, 'guard.mjs');
    fs.writeFileSync(lazy, 'process.exit(0);');
    expect(guardWorks(lazy)).toBe(false);
    const broken = path.join(dir, 'broken.mjs');
    fs.writeFileSync(broken, 'process.exit(1);');
    expect(guardWorks(broken)).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
