#!/usr/bin/env node
// Read-only check at session start: is the machine ready for mode 3 (AFK)?
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AGENT_FILES = ['inspector', 'prober', 'sidecar', 'sidecar-complex', 'sidecar-lite', 'reviewer', 'Explore'].map((n) => n + '.md');
export const countAgents = (dir = path.join(os.homedir(), '.claude', 'agents')) => AGENT_FILES.filter((f) => fs.existsSync(path.join(dir, f)) || (f === 'Explore.md' && fs.existsSync(path.join(dir, 'crew-scout.md')))).length;

// user: settings objects from the user level; project: settings objects from the repo
export function summarize({ user = [], project = [] }, agents = countAgents()) {
  let deny = 0, ask = 0, secretsRule = false, sandbox = false;
  for (const j of [...user, ...project]) {
    const rules = j.permissions?.deny || [];
    deny += rules.length; ask += (j.permissions?.ask || []).length;
    secretsRule ||= rules.some((r) => /^Read\(\*\*\/\.env/.test(r));
    sandbox ||= j.sandbox?.enabled === true;
  }
  return { deny, ask, secretsRule, sandbox, agents, ready: secretsRule, partA: secretsRule && agents === AGENT_FILES.length };
}

export function report(s) {
  return [
    `deny ${s.deny}, ask ${s.ask}, secrets rule ${s.secretsRule}, sandbox ${s.sandbox}`,
    `environment ready for AFK: ${s.ready ? 'yes' : 'no'}${s.sandbox ? '' : ' (no Bash sidecars; needs your explicit go)'}`,
    `part A complete: ${s.partA ? 'yes' : 'no'} (agent files ${s.agents}/${AGENT_FILES.length})`,
  ].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const load = (files) => files.flatMap((f) => { try { return [JSON.parse(fs.readFileSync(f, 'utf8'))]; } catch { return []; } });
  const user = load([path.join(os.homedir(), '.claude/settings.json')]);
  const project = load(['.claude/settings.json', '.claude/settings.local.json']);
  console.log(report(summarize({ user, project })));
}
