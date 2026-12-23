#!/usr/bin/env node
// Read-only check at session start: is the machine ready for mode 3 (AFK)?
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AGENT_FILES = ['inspector', 'brain', 'web-scout', 'prober', 'sidecar', 'sidecar-complex', 'sidecar-lite', 'reviewer', 'Explore'].map((n) => n + '.md');
export const missingAgents = (dir = path.join(os.homedir(), '.claude', 'agents')) => AGENT_FILES.filter((f) => !fs.existsSync(path.join(dir, f)) && !(f === 'Explore.md' && fs.existsSync(path.join(dir, 'crew-scout.md'))));

// user: settings objects from the user level; project: settings objects from the repo
export function summarize({ user = [], project = [] }, missing = missingAgents()) {
  let deny = 0, ask = 0, secretsRule = false, sandbox = false;
  for (const j of [...user, ...project]) {
    const rules = j.permissions?.deny || [];
    deny += rules.length; ask += (j.permissions?.ask || []).length;
    secretsRule ||= rules.some((r) => /^Read\(\*\*\/\.env/.test(r));
    sandbox ||= j.sandbox?.enabled === true;
  }
  return { deny, ask, secretsRule, sandbox, missing, ready: secretsRule, partA: secretsRule && !missing.length };
}

export function report(s) {
  return [
    `deny ${s.deny}, ask ${s.ask}, secrets rule ${s.secretsRule}, sandbox ${s.sandbox}`,
    `environment ready for AFK: ${s.ready ? 'yes' : 'no'}${s.sandbox ? '' : ' (no Bash sidecars; needs your explicit go)'}`,
    `part A complete: ${s.partA ? 'yes' : 'no'} (agent files ${AGENT_FILES.length - s.missing.length}/${AGENT_FILES.length}${s.missing.length ? `, missing ${s.missing.join(', ')}: redo A5, then A8` : ''})`,
  ].join('\n');
}

export const PATTERN_FILES = ['pattern.md', 'pattern-plan.md', 'templates.md'];
const read = (f) => { try { return fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };
const listFiles = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? listFiles(dir, path.join(rel, e.name)) : [path.join(rel, e.name)]);

// skillDir: the installed crew skill; toolsDir: ~/.claude/crew-tools; repo: the repo root
export function freshness({ skillDir, toolsDir, repo = '.' }) {
  if (!skillDir || !fs.existsSync(skillDir)) return 'crew files: skill folder not found';
  const issues = [];
  if (/You are running the CREW pattern/.test(read(path.join(repo, 'CLAUDE.md')) ?? '')) {
    const missing = PATTERN_FILES.filter((f) => read(path.join(repo, '.crew', f)) === null);
    const stale = PATTERN_FILES.filter((f) => !missing.includes(f) && read(path.join(repo, '.crew', f)) !== read(path.join(skillDir, f)));
    if (missing.length) issues.push(`.crew/ misses ${missing.join(', ')} (redo B1)`);
    if (stale.length) issues.push(`.crew/ ${stale.join(', ')} differ from the skill (redo B1)`);
  }
  const tools = path.join(skillDir, 'tools');
  if (fs.existsSync(tools) && listFiles(tools).some((f) => read(path.join(tools, f)) !== read(path.join(toolsDir, f)))) issues.push('crew-tools differ from the skill (redo A11, A10, A12)');
  return `crew files: ${issues.length ? issues.join('; ') : 'current'}`;
}

// The skill table is offered once per repo; .crew/skills.md holds the user's answer.
export function skillFit({ skillDir, repo = '.' }) {
  if (!skillDir || !/You are running the CREW pattern/.test(read(path.join(repo, 'CLAUDE.md')) ?? '')) return null;
  return read(path.join(repo, '.crew/skills.md')) === null ? `skill fit: missing (${path.resolve(skillDir, 'skill-fit.md')})` : 'skill fit: done';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const load = (files) => files.flatMap((f) => { try { return [JSON.parse(fs.readFileSync(f, 'utf8'))]; } catch { return []; } });
  const home = path.join(os.homedir(), '.claude');
  const user = load([path.join(home, 'settings.json')]);
  const project = load(['.claude/settings.json', '.claude/settings.local.json']);
  const skillDir = [path.join('.claude', 'skills', 'crew'), path.join(home, 'skills', 'crew')].find((d) => fs.existsSync(d));
  console.log([report(summarize({ user, project })), freshness({ skillDir, toolsDir: path.dirname(fileURLToPath(import.meta.url)) }), skillFit({ skillDir })].filter(Boolean).join('\n'));
}
