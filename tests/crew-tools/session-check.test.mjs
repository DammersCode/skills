import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { guardWorks, report, summarize } from '../../skills/crew/tools/session-check.mjs';

const guardFile = fileURLToPath(new URL('../../skills/crew/tools/guard.mjs', import.meta.url));
const hook = (command) => ({ hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command }] }] } });
const GUARD = 'node "C:/Users/ana/.claude/crew-tools/guard.mjs" || exit 2';
const secrets = { permissions: { deny: ['Read(**/.env)', 'Read(**/*.pem)'] } };

describe('session check', () => {
  it('is ready with the secrets rule and a guard that works', () => {
    const s = summarize([secrets, hook(GUARD)], () => true);
    expect(s).toMatchObject({ deny: 2, secretsRule: true, guard: true, ready: true });
  });

  it('accepts a broader .env rule like Read(**/.env*)', () => {
    const s = summarize([{ permissions: { deny: ['Read(**/.env*)'] } }, hook(GUARD)], () => true);
    expect(s.secretsRule).toBe(true);
    expect(s.ready).toBe(true);
  });

  it('does not take a rule for another file as the .env rule', () => {
    expect(summarize([{ permissions: { deny: ['Read(**/*.pem)', 'Bash(cat **/.env*)'] } }, hook(GUARD)], () => true).secretsRule).toBe(false);
  });

  it('is not ready when only an unrelated deny rule exists', () => {
    const s = summarize([{ permissions: { deny: ['Read(**/*.log)'] } }, hook(GUARD)], () => true);
    expect(s.ready).toBe(false);
  });

  it('is not ready when the guard is registered but does not work', () => {
    expect(summarize([secrets, hook(GUARD)], () => false).ready).toBe(false);
  });

  it('is not ready when the registered command is an old or unrelated hook', () => {
    expect(summarize([secrets, hook('node "C:/Users/ana/.claude/hooks/crew-git-guard.js"')], () => true).ready).toBe(false);
    expect(summarize([secrets, hook('echo crew-git-guard')], () => true).ready).toBe(false);
  });

  it('reads the sandbox and the no-Bash-sidecar note', () => {
    const none = report(summarize([secrets, hook(GUARD)], () => true));
    expect(none).toContain('environment ready for AFK: yes (no Bash sidecars)');
    const boxed = report(summarize([secrets, hook(GUARD), { sandbox: { enabled: true } }], () => true));
    expect(boxed).toContain('environment ready for AFK: yes\n'.trim());
    expect(boxed).not.toContain('no Bash sidecars');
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
