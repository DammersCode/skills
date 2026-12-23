import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { missingAgents, freshness, report, skillFit, summarize } from '../../skills/crew/tools/session-check.mjs';

const secrets = { permissions: { deny: ['Read(**/.env)', 'Read(**/*.pem)'] } };
const check = (user, project = [], missing = []) => summarize({ user, project }, missing);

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
  it('needs the secrets rule and all nine agent files', () => {
    expect(check([secrets]).partA).toBe(true);
    expect(check([secrets], [], ['brain.md']).partA).toBe(false);
    expect(check([]).partA).toBe(false);
  });

  it('reports the count in its own line', () => {
    expect(report(check([secrets]))).toContain('part A complete: yes (agent files 9/9)');
    expect(report(check([secrets], [], ['brain.md']))).toContain('part A complete: no (agent files 8/9, missing brain.md: redo A5, then A8)');
  });

  it('names the agent files that a folder misses', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-agents-'));
    expect(missingAgents(dir)).toHaveLength(9);
    for (const n of ['inspector.md', 'prober.md', 'crew-scout.md', 'other.md']) fs.writeFileSync(path.join(dir, n), 'x');
    expect(missingAgents(dir)).toEqual(['brain.md', 'web-scout.md', 'sidecar.md', 'sidecar-complex.md', 'sidecar-lite.md', 'reviewer.md']);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('crew files', () => {
  const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'crew-fresh-'));
  const put = (dir, f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  const setup = () => {
    const skillDir = tmp(), toolsDir = tmp(), repo = tmp();
    for (const f of ['pattern.md', 'pattern-plan.md', 'templates.md']) { put(skillDir, f, f); put(repo, '.crew/' + f, f); }
    put(skillDir, 'tools/state.mjs', 'v1'); put(skillDir, 'tools/improve/groups.json', '{}');
    put(toolsDir, 'state.mjs', 'v1'); put(toolsDir, 'improve/groups.json', '{}');
    put(repo, 'CLAUDE.md', 'You are running the CREW pattern: read .crew/pattern.md');
    return { skillDir, toolsDir, repo };
  };

  it('is current when the copies match the skill, line endings aside', () => {
    const s = setup();
    put(s.skillDir, 'pattern.md', 'a\nb'); put(s.repo, '.crew/pattern.md', 'a\r\nb');
    expect(freshness(s)).toBe('crew files: current');
  });

  it('reports a missing pattern copy, as in a fresh clone', () => {
    const s = setup();
    fs.rmSync(path.join(s.repo, '.crew/pattern.md'));
    expect(freshness(s)).toBe('crew files: .crew/ misses pattern.md (redo B1)');
  });

  it('reports an outdated pattern copy and outdated tools', () => {
    const s = setup();
    put(s.skillDir, 'templates.md', 'new');
    put(s.skillDir, 'tools/improve/groups.json', '{"new":1}');
    expect(freshness(s)).toBe('crew files: .crew/ templates.md differ from the skill (redo B1); crew-tools differ from the skill (redo A11, A10, A12)');
  });

  it('skips the pattern copies in a repo without CREW', () => {
    const s = setup();
    fs.rmSync(path.join(s.repo, '.crew'), { recursive: true });
    fs.writeFileSync(path.join(s.repo, 'CLAUDE.md'), 'other');
    expect(freshness(s)).toBe('crew files: current');
  });

  it('asks for the skill table until .crew/skills.md exists, and only in a CREW repo', () => {
    const s = setup();
    expect(skillFit(s)).toBe(`skill fit: missing (${path.resolve(s.skillDir, 'skill-fit.md')})`);
    put(s.repo, '.crew/skills.md', 'STACK: none');
    expect(skillFit(s)).toBe('skill fit: done');
    fs.writeFileSync(path.join(s.repo, 'CLAUDE.md'), 'other');
    expect(skillFit(s)).toBe(null);
  });

  it('says so when the skill folder is missing', () => {
    expect(freshness({ skillDir: undefined, toolsDir: tmp() })).toBe('crew files: skill folder not found');
  });
});
