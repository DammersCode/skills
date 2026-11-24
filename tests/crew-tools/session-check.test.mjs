import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { countAgents, report, summarize } from '../../skills/crew/tools/session-check.mjs';

const secrets = { permissions: { deny: ['Read(**/.env)', 'Read(**/*.pem)'] } };
const check = (user, project = [], agents = 7) => summarize({ user, project }, agents);

describe('session check', () => {
  it('is ready with the secrets rule', () => {
    expect(check([secrets])).toMatchObject({ deny: 2, secretsRule: true, ready: true });
  });

  it('accepts a broader .env rule like Read(**/.env*)', () => {
    expect(check([{ permissions: { deny: ['Read(**/.env*)'] } }]).ready).toBe(true);
  });

  it('does not take a rule for another file as the .env rule', () => {
    expect(check([{ permissions: { deny: ['Read(**/*.pem)', 'Bash(cat **/.env*)'] } }]).secretsRule).toBe(false);
  });

  it('is not ready when only an unrelated deny rule exists', () => {
    expect(check([{ permissions: { deny: ['Read(**/*.log)'] } }]).ready).toBe(false);
  });

  it('counts deny rules from the project too', () => {
    expect(check([], [secrets]).secretsRule).toBe(true);
  });

  it('reads the sandbox and the no-Bash-sidecar note', () => {
    expect(report(check([secrets]))).toContain('environment ready for AFK: yes (no Bash sidecars; needs your explicit go)');
    const boxed = report(check([secrets, { sandbox: { enabled: true } }]));
    expect(boxed).toContain('environment ready for AFK: yes');
    expect(boxed).not.toContain('no Bash sidecars');
  });
});

describe('part A complete', () => {
  it('needs the secrets rule and all seven agent files', () => {
    expect(check([secrets]).partA).toBe(true);
    expect(check([secrets], [], 6).partA).toBe(false);
    expect(check([]).partA).toBe(false);
  });

  it('reports the count in its own line', () => {
    expect(report(check([secrets]))).toContain('part A complete: yes (agent files 7/7)');
    expect(report(check([secrets], [], 2))).toContain('part A complete: no (agent files 2/7)');
  });

  it('counts the agent files in a folder', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-agents-'));
    expect(countAgents(dir)).toBe(0);
    for (const n of ['inspector.md', 'prober.md', 'Explore.md', 'other.md']) fs.writeFileSync(path.join(dir, n), 'x');
    expect(countAgents(dir)).toBe(3);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
