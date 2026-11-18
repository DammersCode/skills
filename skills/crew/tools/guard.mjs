#!/usr/bin/env node
// CREW guard (PreToolUse hook): exit 2 blocks the call and sends stderr to the model.
// Any error blocks the call too (fail closed). Register it as `node "<path>/guard.mjs" || exit 2`.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOP = ['main', 'master']; // top-level branches for every repo on this machine
const RELEASE = /^(gh\s+release\s+(create|upload|edit)|(npm|pnpm|yarn)\s+(npm\s+)?publish|(npm|pnpm|yarn)\s+(run\s+)?release)\b/;
const READERS = 'cat|less|more|head|tail|type|bat|nl|tac|strings|xxd|od|base64|grep|egrep|fgrep|rg|sed|awk|source|cp|mv|scp|rsync|curl|wget|gc|Get-Content';
const SECRET = String.raw`(?:(?:^|[\s/\\'"=@])\.env(?:\.[\w-]+)?(?![\w-])|[\w-]\.(?:pem|key|token)(?![\w-])|[/\\]\.ssh[/\\]|[/\\]\.aws[/\\]|[/\\]\.config[/\\]gh[/\\]|(?:^|[\s/\\'"=@])secrets[/\\])`;
const SECRET_READ = new RegExp(String.raw`\b(?:${READERS})\b[^;&|\n]*${SECRET}|<\s*\S*${SECRET}`, 'i');
const GIT_VALUE_OPTIONS = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env']);

const top = (what) => `${what} is top level - prepare the exact command for the user`;
const isTop = (ref) => TOP.includes(String(ref).replace(/^\+/, '').replace(/^refs\/heads\//, ''));
const tokenize = (s) => (s.match(/"[^"]*"|'[^']*'|\S+/g) || []).map((t) => t.replace(/["']/g, ''));

function defaultRun(dir, ...args) {
  try { return execFileSync(args[0], args.slice(1), { cwd: dir, encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
}

function checkMcp(name, input) {
  const n = name.toLowerCase();
  const text = (v) => String(v ?? '').trim();
  if (/merge_pull_request|create_release|delete_branch|create_tag|delete_tag/.test(n)) return top(name);
  if (/create_pull_request/.test(n) && (!text(input.base) || isTop(text(input.base)))) return top('a PR without a non-default base');
  if (/push_files|create_or_update_file|delete_file/.test(n) && (!text(input.branch) || isTop(text(input.branch)))) return top('a write to the default branch');
  return null;
}

// returns the reason to block, or null
function checkCommand(command, cwd, run, depth = 0) {
  if (depth > 3) return 'a command nested too deeply to check is blocked';
  if (SECRET_READ.test(command)) return 'reading a secret file is not allowed - use an environment variable';
  for (const m of command.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) {
    const reason = checkCommand(m[1] ?? m[2], cwd, run, depth + 1);
    if (reason) return reason;
  }
  let branch = null; // read from git on first use
  for (const raw of command.split(/&&|\|\||[;|&\n]/)) {
    let seg = raw.trim().replace(/^(?:\$\(|[({`!\s])+/, '').replace(/[)}`]+$/, '').trim();
    for (let before = ''; before !== seg;) {
      before = seg;
      seg = seg.replace(/^\w+=\S*\s+/, '').replace(/^(?:env|command|exec|nohup|time|sudo|builtin|nice|stdbuf)\s+(?:-\S+\s+)*/, '');
    }
    const nested = seg.match(/^(?:(?:ba|z|da)?sh|pwsh|powershell)(?:\.exe)?\b.*?\s-\w*c\w*\s+([\s\S]+)$/i) || seg.match(/^eval\s+([\s\S]+)$/);
    if (nested) {
      const reason = checkCommand(nested[1].replace(/^["']|["']$/g, ''), cwd, run, depth + 1);
      if (reason) return reason;
      continue;
    }
    const tokens = tokenize(seg);
    if (!tokens.length) continue;
    const bin = path.basename(tokens[0]).replace(/\.exe$/i, '');
    tokens[0] = bin;
    if (RELEASE.test(tokens.join(' '))) return top('release publish');

    if (bin === 'gh' && tokens[1] === 'pr' && ['create', 'merge'].includes(tokens[2])) {
      const args = tokens.slice(3);
      const at = args.findIndex((a) => a === '--base' || a === '-B' || a.startsWith('--base='));
      const base = at < 0 ? '' : args[at].includes('=') ? args[at].split('=')[1] : args[at + 1];
      if (tokens[2] === 'create' && (!base || isTop(base))) return top('a PR without a non-default --base');
      if (tokens[2] === 'merge') {
        const pr = args.find((a) => !a.startsWith('-'));
        const target = run(cwd, 'gh', 'pr', 'view', ...(pr ? [pr] : []), '--json', 'baseRefName', '-q', '.baseRefName') || TOP[0];
        if (isTop(target)) return top('a PR merge into the default branch');
      }
      continue;
    }
    if (bin !== 'git') continue;

    let i = 1, dir = cwd;
    while (i < tokens.length && tokens[i].startsWith('-')) {
      if (tokens[i] === '-C' && tokens[i + 1]) dir = path.resolve(cwd, tokens[i + 1]);
      i += GIT_VALUE_OPTIONS.has(tokens[i]) ? 2 : 1;
    }
    const sub = tokens[i], args = tokens.slice(i + 1);
    if (!sub) continue;
    const current = () => (branch ??= run(dir, 'git', 'rev-parse', '--abbrev-ref', 'HEAD'));
    if (['switch', 'checkout'].includes(sub)) { const t = args.find((a) => !a.startsWith('-')); if (t) branch = t; continue; }
    if (sub === 'tag' && args.some((a) => !a.startsWith('-')) && !args.some((a) => /^(-l|--list|-d|--delete|-v|--verify)$/.test(a))) return top('tag creation');
    if (sub === 'push') {
      if (args.some((a) => /^(-f|--force.*|--tags|--follow-tags|--all|--mirror)$/.test(a) || a.startsWith('+'))) return top('a force, tags or all-branches push');
      const refs = args.filter((a) => !a.startsWith('-')).slice(1);
      for (const r of refs) {
        const target = r.split(':').pop();
        const name = target === 'HEAD' ? current() : target;
        if (!name) return 'the current branch cannot be read, so the push is blocked';
        if (isTop(name) || r.startsWith('refs/tags/')) return top('a push to the default branch or a tag');
      }
      if (!refs.length) {
        const c = current();
        if (!c) return 'the current branch cannot be read, so the push is blocked';
        if (isTop(c)) return top(`a push from ${c}`);
      }
    }
    if (['merge', 'pull'].includes(sub)) {
      const c = current();
      if (!c) return `the current branch cannot be read, so the ${sub} is blocked`;
      if (isTop(c)) return top(`${sub} on ${c}`);
    }
  }
  return null;
}

export function check(input, { run = defaultRun } = {}) {
  const name = String(input.tool_name || '');
  const toolInput = input.tool_input || {};
  if (name.startsWith('mcp__')) return checkMcp(name, toolInput);
  const command = String(toolInput.command || '');
  return command ? checkCommand(command, input.cwd || process.cwd(), run) : null;
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const reason = check(JSON.parse(raw));
  if (reason) { process.stderr.write(`CREW guard: ${reason}\n`); process.exit(2); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((e) => { process.stderr.write(`CREW guard error, call blocked (fail closed): ${e.message}\n`); process.exit(2); });
}
