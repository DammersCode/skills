#!/usr/bin/env node
// Read-only check at session start: is the machine ready for mode 3 (AFK)?
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const SAMPLE_BLOCK = '{"tool_input":{"command":"git push origin HEAD:main"},"cwd":"."}';
export const SAMPLE_PASS = '{"tool_input":{"command":"git status"},"cwd":"."}';

// the guard counts as working only when it blocks the sample push and lets a harmless command pass
export function guardWorks(file) {
  if (!fs.existsSync(file)) return false;
  const run = (input) => spawnSync(process.execPath, [file], { input, encoding: 'utf8', timeout: 10000 }).status;
  return run(SAMPLE_BLOCK) === 2 && run(SAMPLE_PASS) === 0;
}

export function summarize(settingsList, works = guardWorks) {
  let deny = 0, ask = 0, secretsRule = false, guardPath = null, sandbox = false;
  for (const j of settingsList) {
    const rules = j.permissions?.deny || [];
    deny += rules.length; ask += (j.permissions?.ask || []).length;
    secretsRule ||= rules.some((r) => /^Read\(\*\*\/\.env/.test(r));
    for (const entry of j.hooks?.PreToolUse || []) {
      for (const h of entry.hooks || []) guardPath ||= String(h.command || '').match(/"([^"]*crew-tools[\\/]guard\.mjs)"/)?.[1] ?? null;
    }
    sandbox ||= j.sandbox?.enabled === true;
  }
  const guard = !!guardPath && works(guardPath);
  return { deny, ask, secretsRule, guard, sandbox, ready: secretsRule && guard };
}

export function report(s) {
  return [
    `deny ${s.deny}, ask ${s.ask}, secrets rule ${s.secretsRule}, git guard ${s.guard}, sandbox ${s.sandbox}`,
    `environment ready for AFK: ${s.ready ? 'yes' : 'no'}${s.sandbox ? '' : ' (no Bash sidecars)'}`,
  ].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const files = [path.join(os.homedir(), '.claude/settings.json'), '.claude/settings.json', '.claude/settings.local.json'];
  const settings = files.flatMap((f) => { try { return [JSON.parse(fs.readFileSync(f, 'utf8'))]; } catch { return []; } });
  console.log(report(summarize(settings)));
}
