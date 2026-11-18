#!/usr/bin/env node
// CREW guard (PreToolUse hook): exit 2 blocks the call and sends stderr to the model.
// Any error blocks the call too (fail closed). Register it as `node "<path>/guard.mjs" || exit 2`.
// It parses shell text with plain code, so it is a strong filter, not a sandbox: anything it cannot
// read with confidence (variables, wildcards, aliases) is blocked, and branch protection stays the backstop.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOP = ['main', 'master']; // top-level branches for every repo on this machine
const RELEASE = /^(gh\s+release\s+(create|upload|edit)|(npm|pnpm|yarn)\s+(npm\s+)?publish|(npm|pnpm|yarn)\s+(run\s+)?release)\b/;
const READER_LIST = 'cat less more head tail type bat nl tac strings xxd od base64 grep egrep fgrep rg sed awk source cp mv scp rsync curl wget gc get-content'.split(' ');
const READERS = READER_LIST.join('|').replace('get-content', 'Get-Content');
const SECRET = String.raw`(?:(?:^|[\s/\\'"=@])\.env(?:\.[\w-]+)?(?![\w-])|[\w-]\.(?:pem|key|token)(?![\w-])|[/\\]\.ssh[/\\]|[/\\]\.aws[/\\]|[/\\]\.config[/\\]gh[/\\]|(?:^|[\s/\\'"=@])secrets[/\\])`;
const SECRET_READ = new RegExp(String.raw`\b(?:${READERS})\b[^;&|\n]*${SECRET}|<\s*\S*${SECRET}`, 'i');
const SECRET_NAMES = ['.env', '.env.local', '.env.production', 'server.pem', 'id.key', 'api.token', 'secrets/db', '.ssh/id_rsa', '.aws/credentials', '.config/gh/hosts.yml'];
const GIT_VALUE_OPTIONS = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env']);
// built-in git commands cannot be shadowed by an alias; any other name is looked up as an alias
const GIT_BUILTINS = new Set(('add am apply archive bisect blame branch bundle checkout cherry-pick clean clone commit config describe diff fetch format-patch gc grep init log ls-files ls-tree merge mv notes pull push rebase reflog remote reset restore rev-list rev-parse revert rm shortlog show show-ref stash status submodule switch tag worktree').split(' '));
const GIT_PLUMBING_PUSH = new Set(['send-pack', 'http-push']);
const UNVERIFIABLE = /[$`*?[{~]/;

const top = (what) => `${what} is top level - prepare the exact command for the user`;
const isTop = (ref) => TOP.includes(String(ref).replace(/^\+/, '').replace(/^refs\/heads\//, ''));

// shell words: adjacent quoted and plain pieces join, backslashes escape, quotes are removed
export function tokenize(s) {
  const out = [];
  let cur = '', has = false, q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q === "'") { if (c === "'") q = null; else cur += c; continue; }
    if (q === '"') {
      if (c === '"') q = null;
      else if (c === '\\' && i + 1 < s.length) cur += s[++i];
      else cur += c;
      continue;
    }
    if (c === "'" || c === '"') { q = c; has = true; continue; }
    if (c === '\\' && i + 1 < s.length) { cur += s[++i]; has = true; continue; }
    if (/\s/.test(c)) { if (has) { out.push(cur); cur = ''; has = false; } continue; }
    cur += c; has = true;
  }
  if (has) out.push(cur);
  return out;
}

function defaultRun(dir, ...args) {
  try { return execFileSync(args[0], args.slice(1), { cwd: dir, encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
}

function globMatchesSecret(token) {
  const last = token.split('/').pop();
  const body = token.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  let re;
  try { re = new RegExp(`^(?:.*/)?${body}$`); } catch { return true; }
  // a wildcard at the start of a name never matches a leading dot
  return SECRET_NAMES.some((n) => re.test(n) && (!n.split('/').pop().startsWith('.') || last.startsWith('.')));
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
    const seg = raw.trim().replace(/^(?:\$\(|[({`!\s])+/, '').replace(/[)}`]+$/, '').trim();
    let tokens = tokenize(seg);
    if (!tokens.length) continue;

    const shell = tokens.findIndex((t) => /^(?:(?:ba|z|da)?sh|pwsh|powershell)(?:\.exe)?$/i.test(path.basename(t)));
    const flag = shell < 0 ? -1 : tokens.findIndex((t, k) => k > shell && /^-\w*c\w*$/i.test(t));
    const inner = flag >= 0 ? tokens.slice(flag + 1).join(' ') : tokens[0] === 'eval' ? tokens.slice(1).join(' ') : '';
    if (inner) {
      const reason = checkCommand(inner, cwd, run, depth + 1);
      if (reason) return reason;
      continue;
    }

    const rel = tokens.findIndex((t) => /^(?:gh|npm|pnpm|yarn)(?:\.exe|\.cmd)?$/i.test(path.basename(t)));
    if (rel >= 0 && RELEASE.test([path.basename(tokens[rel]).replace(/\.(exe|cmd)$/i, ''), ...tokens.slice(rel + 1)].join(' '))) return top('release publish');

    const readerAt = tokens.findIndex((t) => READER_LIST.includes(path.basename(t).toLowerCase()));
    if (readerAt >= 0) {
      const rest = tokens.slice(readerAt + 1);
      if (SECRET_READ.test(`${path.basename(tokens[readerAt])} ${rest.join(' ')}`)) return 'reading a secret file is not allowed - use an environment variable';
      if (rest.some((t) => /[*?[]/.test(t) && t.replace(/[*?[\]]/g, '') && globMatchesSecret(t))) return 'a wildcard that can match a secret file is not allowed - name the file you need';
    }

    // the first git or gh word starts the command, behind any prefix such as env, sudo, timeout, xargs or then
    const start = tokens.findIndex((t) => /^(?:git|gh)(?:\.exe)?$/i.test(path.basename(t)));
    if (start < 0) continue;
    tokens = tokens.slice(start);
    const bin = path.basename(tokens[0]).replace(/\.exe$/i, '').toLowerCase();
    tokens[0] = bin;
    if (RELEASE.test(tokens.join(' '))) return top('release publish');

    if (bin === 'gh' && tokens[1] === 'api') {
      const args = tokens.slice(2);
      const at = args.findIndex((a) => a === '-X' || a === '--method' || /^--method=/.test(a));
      const method = at < 0 ? '' : (args[at].includes('=') ? args[at].split('=')[1] : args[at + 1] || '').toUpperCase();
      const writes = args.some((a) => /^(-f|-F|--field|--raw-field|--input)(=|$)/.test(a));
      if ((method && !['GET', 'HEAD'].includes(method)) || writes) return top('a gh api call that writes');
      continue;
    }
    if (bin === 'gh' && tokens[1] === 'pr' && ['create', 'merge'].includes(tokens[2])) {
      const args = tokens.slice(3);
      const at = args.findIndex((a) => a === '--base' || a === '-B' || a.startsWith('--base='));
      const base = at < 0 ? '' : args[at].includes('=') ? args[at].split('=')[1] : args[at + 1];
      if (base && UNVERIFIABLE.test(base)) return 'a base with a variable or wildcard cannot be checked';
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
      if (tokens[i] === '-c' && /^alias\./i.test(tokens[i + 1] || '')) return 'a git alias set with -c cannot be checked';
      i += GIT_VALUE_OPTIONS.has(tokens[i]) ? 2 : 1;
    }
    const sub = tokens[i], args = tokens.slice(i + 1);
    if (!sub) continue;
    if (GIT_PLUMBING_PUSH.has(sub)) return top(`git ${sub}`);
    if (!GIT_BUILTINS.has(sub) && run(dir, 'git', 'config', '--get', `alias.${sub}`)) return `the git alias "${sub}" cannot be checked`;
    const current = () => (branch ??= run(dir, 'git', 'rev-parse', '--abbrev-ref', 'HEAD'));
    if (['switch', 'checkout'].includes(sub)) { const t = args.find((a) => !a.startsWith('-')); if (t) branch = t; continue; }
    if (sub === 'tag' && args.some((a) => !a.startsWith('-')) && !args.some((a) => /^(-l|--list|-d|--delete|-v|--verify)$/.test(a))) return top('tag creation');
    if (sub === 'push') {
      if (args.some((a) => /^(-f|--force.*|--tags|--follow-tags|--all|--mirror)$/.test(a) || a.startsWith('+'))) return top('a force, tags or all-branches push');
      const refs = args.filter((a) => !a.startsWith('-')).slice(1);
      for (const r of refs) {
        if (UNVERIFIABLE.test(r)) return 'a ref with a variable or wildcard cannot be checked, so the push is blocked';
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
