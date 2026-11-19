#!/usr/bin/env node
// Read-only check at session start: is the machine ready for mode 3 (AFK)?
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const SAMPLE_BLOCK = '{"tool_input":{"command":"git push origin HEAD:main"},"cwd":"."}';
export const SAMPLE_PASS = '{"tool_input":{"command":"git status"},"cwd":"."}';
// Only this file is ever run. A repo's own settings must never choose which file the check executes.
export const INSTALLED_GUARD = path.join(os.homedir(), '.claude', 'crew-tools', 'guard.mjs');

const same = (a, b) => path.resolve(a).replace(/\\/g, '/').toLowerCase() === path.resolve(b).replace(/\\/g, '/').toLowerCase();

export const AGENT_FILES = ['inspector', 'prober', 'sidecar', 'sidecar-complex', 'sidecar-lite', 'reviewer', 'Explore'].map((n) => n + '.md');
export const countAgents = (dir = path.join(os.homedir(), '.claude', 'agents')) => AGENT_FILES.filter((f) => fs.existsSync(path.join(dir, f)) || (f === 'Explore.md' && fs.existsSync(path.join(dir, 'crew-scout.md')))).length;

// the guard counts as working only when it blocks the sample push and lets a harmless command pass
export function guardWorks(file) {
  if (!fs.existsSync(file)) return false;
  const run = (input) => spawnSync(process.execPath, [file], { input, encoding: 'utf8', timeout: 10000 }).status;
  return run(SAMPLE_BLOCK) === 2 && run(SAMPLE_PASS) === 0;
}

// user: settings objects from the user level; project: settings objects from the repo (never trusted for the guard)
export function summarize({ user = [], project = [] }, works = guardWorks, installed = INSTALLED_GUARD, agents = countAgents()) {
  let deny = 0, ask = 0, secretsRule = false, registered = false, sandbox = false;
  for (const j of [...user, ...project]) {
    const rules = j.permissions?.deny || [];
    deny += rules.length; ask += (j.permissions?.ask || []).length;
    secretsRule ||= rules.some((r) => /^Read\(\*\*\/\.env/.test(r));
    sandbox ||= j.sandbox?.enabled === true;
  }
  for (const j of user) {
    for (const entry of j.hooks?.PreToolUse || []) {
      for (const h of entry.hooks || []) {
        const file = String(h.command || '').match(/"([^"]*crew-tools[\\/]guard\.mjs)"/)?.[1];
        registered ||= !!file && same(file, installed);
      }
    }
  }
  const guard = registered && works(installed);
  return { deny, ask, secretsRule, guard, sandbox, agents, ready: secretsRule && guard, partA: secretsRule && guard && agents === AGENT_FILES.length };
}

export function report(s) {
  return [
    `deny ${s.deny}, ask ${s.ask}, secrets rule ${s.secretsRule}, git guard ${s.guard}, sandbox ${s.sandbox}`,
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
