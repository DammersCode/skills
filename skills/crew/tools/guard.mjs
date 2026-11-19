#!/usr/bin/env node
// CREW guard (PreToolUse hook): exit 2 blocks the call and sends stderr to the model.
// Any error blocks the call too (fail closed). Register it as `node "<path>/guard.mjs" || exit 2`.
// It parses shell text with plain code, so it is a strong filter, not a sandbox: anything it cannot
// read with confidence (variables, wildcards, unknown git commands, unknown gh api options) is blocked,
// and branch protection stays the backstop.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOP = ['main', 'master']; // top-level branches for every repo on this machine
const RELEASE = /^(?:gh\s+release\s+(?:create|upload|edit)|gh\s+workflow\s+run\s+\S*(?:release|publish|deploy)|(?:npx|pnpx|bunx)(?:\s+-\S+)*\s+(?:semantic-release|release-it|changeset\s+publish)|(?:pnpm|yarn)\s+dlx(?:\s+-\S+)*\s+(?:semantic-release|release-it|changeset\s+publish)|(?:npm|pnpm|yarn|bun)(?:\s+-\S+(?:\s+[^\s-]\S*)?)*\s+(?:exec\s+)?(?:semantic-release|changeset\s+publish)|(?:npm|pnpm|yarn|bun)(?:\s+-\S+(?:\s+[^\s-]\S*)?)*\s+(?:run(?:-script)?\s+)?(?:publish|release(?::\S+)?)(?![\w-])|(?:npm|pnpm|yarn)\s+version\b(?![^;&|]*--no-git-tag-version)|lerna\s+publish|cargo\s+publish|twine\s+upload|poetry\s+publish)/i;
const READER_LIST = 'cat less more head tail type bat nl tac strings xxd od base64 grep egrep fgrep rg sed awk source cp mv scp rsync curl wget gc get-content'.split(' ');
const READERS = READER_LIST.join('|').replace('get-content', 'Get-Content');
const SECRET = String.raw`(?:(?:^|[\s/\\'"=@])\.env(?:\.[\w-]+)?(?![\w-])|[\w-]\.(?:pem|key|token)(?![\w.-])|(?:[/\\]credentials(?:\.(?:json|ya?ml|xml|ini|csv|txt))?|(?:^|[\s'"=@])credentials\.(?:json|ya?ml|xml|ini|csv|txt))(?![\w.-])|\.git-credentials|\.netrc(?![\w-])|[/\\]\.ssh[/\\]|[/\\]\.aws[/\\]|[/\\]\.config[/\\]gh[/\\]|(?:^|[\s/\\'"=@])secrets[/\\])`;
const SECRET_READ = new RegExp(String.raw`\b(?:${READERS})\b[^;&|\n]*${SECRET}|<\s*\S*${SECRET}`, 'i');
const SECRET_NAMES = ['.env', '.env.local', '.env.production', 'server.pem', 'id.key', 'api.token', 'secrets/db', '.ssh/id_rsa', '.aws/credentials', '.config/gh/hosts.yml'];
const GIT_VALUE_OPTIONS = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env']);
// only these git commands pass; an alias can never shadow one of them, and any other name is blocked
const GIT_ALLOWED = new Set(('add am apply archive bisect blame branch bundle cat-file check-ignore checkout cherry cherry-pick clean clone commit config count-objects describe diff diff-files diff-index diff-tree fetch for-each-ref format-patch fsck gc grep hash-object init log ls-files ls-remote ls-tree maintenance merge merge-base mv name-rev notes pull push range-diff rebase reflog remote request-pull reset restore rev-list rev-parse revert rm shortlog show show-branch show-ref sparse-checkout stash status submodule switch tag verify-commit verify-tag whatchanged worktree').split(' '));
const GH_API_VALUE_OPTIONS = new Set(['-H', '--header', '-q', '--jq', '-t', '--template', '--hostname', '--cache', '-X', '--method', '-p', '--preview', '-f', '-F', '--field', '--raw-field', '--input']);
const GH_API_FLAG_OPTIONS = new Set(['--paginate', '--slurp', '-i', '--include', '--silent', '--verbose']);
// settings that can change a command, its remote or its destination
// the only settings a command may set with -c; any other key could change a command, a remote or a destination
const SAFE_CONFIG = /^(?:user\.(?:name|email)|color\.[\w.-]+|advice\.[\w.-]+|i18n\.\w+|core\.(?:autocrlf|filemode|quotepath|safecrlf|precomposeunicode|whitespace|abbrev)|diff\.(?:algorithm|colormoved|renames|noprefix|context|mnemonicprefix)|log\.(?:abbrevcommit|decorate|date)|status\.(?:short|branch|showuntrackedfiles))$/i;
// environment names that change git or run a program; PAGER=cat is what agents set to avoid a pager, so it passes
const GIT_ENV = /\b(?:GIT_(?:CONFIG\w*|SSH\w*|DIR|WORK_TREE|EXEC_PATH|SEQUENCE_EDITOR(?!\s*=\s*true(?![^\s;&|]))|EXTERNAL_DIFF|ASKPASS|PROXY_COMMAND|TEMPLATE_DIR|EDITOR(?!\s*=\s*true(?![^\s;&|]))|PAGER(?!\s*=\s*cat(?![^\s;&|])))|SSH_ASKPASS\w*|PAGER(?!\s*=\s*cat(?![^\s;&|]))|EDITOR|VISUAL)\s*=/;
const PS_ENV_WRITE = /\$\{?env:[\\/]?\w*(?:GIT_|PAGER|EDITOR|VISUAL|SSH_ASKPASS)\w*\}?\s*(?:[-+*/%]|\?\?)?=(?!=)|\b(?:set-item|si|new-item|ni|set-content|sc|add-content|ac|set-variable|sv)\b[^;|\n]*\benv:[\\/]?\w*(?:GIT_|PAGER|EDITOR|VISUAL|SSH_ASKPASS)|SetEnvironmentVariable\s*\(\s*['"]\w*(?:GIT_|PAGER|EDITOR|VISUAL|SSH_ASKPASS)/i;
const TEXT_TOOL = /^\s*(?:grep|egrep|fgrep|rg|cat|sed|awk|head|tail|find)\b/i;
const PS_READ =/^\s*(?:Get-ChildItem|gci|ls|dir|Get-Item|gi|Test-Path|Write-Output|echo)\b/i;
// the provider path (env:NAME), Environment:: and SetEnvironmentVariable all write; reading $env:NAME is fine
const psEnvWrite = (c) => PS_ENV_WRITE.test(c)
  || c.split(/[;|&\n]/).some((part) => /\bEnvironment::|SetEnvironmentVariable/i.test(part) || (/(?<!\$)\benv:/i.test(part) && !PS_READ.test(part) && !TEXT_TOOL.test(part)));
// Git Bash writes a drive as /c/dir; Windows needs C:/dir
const hostPath = (p) => (process.platform === 'win32' ? String(p).replace(/^\/([a-zA-Z])(?=\/|$)/, '$1:') : p);
const stdinPath = (t) => { const p = path.posix.normalize(String(t).replace(/\\/g, '/')); return /^\/(?:dev|proc)\//.test(p) && p !== '/dev/null'; };
// git accepts an unambiguous abbreviation of a long option, so any prefix of these counts
const DANGEROUS_LONG = ['upload-pack', 'receive-pack', 'exec', 'extcmd', 'open-files-in-pager', 'exec-path', 'template', 'config', 'config-env'];
const dangerousLong = (a) => { if (!a.startsWith('--')) return false; const name = a.slice(2).split('=')[0]; return name.length > 0 && DANGEROUS_LONG.some((d) => d.startsWith(name)); };
// options that make git run a program
const GIT_EXEC_OPTION = /^(?:--upload-pack|--receive-pack|--exec|--extcmd|--open-files-in-pager|--exec-path)(?:=|$)/;
const COMMAND_VERBS = /^(?:push|merge|pull|tag|publish|release)$/;
const UNVERIFIABLE = /[$`*?[{~]/;
const NO_VARIABLE_OR_GLOB = /[$`*?[{]/;

const top = (what) => `BLOCKED: ${what} is top level. Nothing may be published or land on a protected branch automatically - a person must do this. Prepare the exact command and hand it to the user.`;
const isTop = (ref) => TOP.includes(String(ref).replace(/^\+/, '').replace(/^refs\/heads\//, ''));

// escapes inside $'...'
// an escape that is not decoded exactly leaves a NUL in the word, and a word with a NUL is blocked
function ansiC(body) {
  const named = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', e: '\x1b', E: '\x1b', f: '\f', v: '\v', '\\': '\\', "'": "'", '"': '"', '?': '?' };
  return body.replace(/\\(?:x([0-9a-fA-F]{1,2})|([0-7]{1,3})|u([0-9a-fA-F]{1,4})|U([0-9a-fA-F]{1,8})|c([\s\S])|([\s\S]))/g, (_, hex, oct, uni, big, ctl, ch) => {
    if (hex) return String.fromCharCode(parseInt(hex, 16));
    if (oct) return String.fromCharCode(parseInt(oct, 8));
    if (uni) return String.fromCharCode(parseInt(uni, 16));
    if (big) { const n = parseInt(big, 16); return n <= 0x10ffff ? String.fromCodePoint(n) : '\0'; }
    if (ctl) return String.fromCharCode(ctl.charCodeAt(0) & 0x1f);
    return named[ch] ?? '\0';
  });
}

// shell words: adjacent quoted and plain pieces join, backslashes escape, quotes are removed, $'..' escapes are decoded
export function tokenize(s) {
  const out = [];
  let cur = '', has = false, q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q === "'") { if (c === "'") q = null; else cur += c; continue; }
    if (q === '"') {
      if (c === '"') q = null;
      else if (c === '\\' && i + 1 < s.length && '$`"\\\n'.includes(s[i + 1])) cur += s[++i];
      else cur += c;
      continue;
    }
    if (c === '$' && s[i + 1] === "'") {
      let j = i + 2, body = '';
      while (j < s.length && s[j] !== "'") { if (s[j] === '\\' && j + 1 < s.length) { body += s[j] + s[j + 1]; j += 2; } else body += s[j++]; }
      cur += ansiC(body); has = true; i = j;
      continue;
    }
    if (c === '$' && s[i + 1] === '"') continue;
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

// writes that stay allowed: issues, comments, reviews and reactions; never a PR edit, ref, tag, release or merge
const GH_SAFE_PATCH = /^repos\/[^/]+\/[^/]+\/(?:issues|pulls)\/comments\/\d+$/;
const GH_SAFE_WRITE = /^repos\/[^/]+\/[^/]+\/(?:issues(?:\/\d+(?:\/(?:comments|labels|assignees|reactions))?)?|issues\/comments\/\d+(?:\/reactions)?|pulls\/\d+\/(?:comments|reviews|requested_reviewers)|pulls\/\d+\/comments\/\d+\/replies|pulls\/comments\/\d+(?:\/reactions)?)$/;
const GH_SAFE_MUTATIONS = new Set('resolveReviewThread unresolveReviewThread addComment addPullRequestReview addPullRequestReviewComment addPullRequestReviewThread addPullRequestReviewThreadReply submitPullRequestReview addReaction removeReaction addLabelsToLabelable removeLabelsFromLabelable createIssue updateIssueComment minimizeComment'.split(' '));

function graphqlWrites(source) {
  if (source.startsWith('@')) return 'a graphql query read from a file cannot be checked';
  const query = source.replace(/"""[\s\S]*?"""|"(?:[^"\\]|\\.)*"/g, '""');
  if (!/\bmutation\b/i.test(query)) return null;
  if (/\bfragment\b|\.\.\./i.test(query)) return 'a graphql mutation with a fragment cannot be checked';
  const roots = [...query.replace(/\bmutation\s+\w+/gi, 'mutation').matchAll(/\b([A-Za-z_]\w*)\s*\(/g)].map((m) => m[1]).filter((r) => r !== 'mutation');
  return roots.length && roots.every((r) => GH_SAFE_MUTATIONS.has(r)) ? null : 'a graphql mutation that is not on the safe list cannot be allowed';
}

function checkGhApi(args) {
  let method = '', endpoint = '', hasFields = false, query = null, input = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith('-')) { endpoint ||= a; continue; }
    const attached = a.match(/^-X(.+)$/);
    const name = a.includes('=') ? a.split('=')[0] : a;
    if (attached) method = attached[1];
    else if (GH_API_VALUE_OPTIONS.has(name)) {
      const value = a.includes('=') ? a.slice(a.indexOf('=') + 1) : args[++i] ?? '';
      if (name === '-X' || name === '--method') method = value;
      else if (name === '--input') { input = true; hasFields = true; }
      else if (['-f', '-F', '--field', '--raw-field'].includes(name)) { hasFields = true; if (value.startsWith('query=')) query = value.slice(6); }
    } else if (!GH_API_FLAG_OPTIONS.has(a)) return 'a gh api option that cannot be checked is blocked';
  }
  const effective = (method || (hasFields ? 'POST' : 'GET')).toUpperCase();
  if (['GET', 'HEAD'].includes(effective)) return null;
  const path_ = endpoint.replace(/^\/+/, '').replace(/\?.*$/, '');
  if (/\.\.|%|[$`*?[]/.test(path_)) return 'a gh api endpoint that cannot be checked is blocked';
  if (path_ === 'graphql') {
    if (input || query === null) return 'a graphql call without a visible query cannot be checked';
    return graphqlWrites(query);
  }
  return (effective === 'POST' && GH_SAFE_WRITE.test(path_)) || (effective === 'PATCH' && GH_SAFE_PATCH.test(path_)) ? null : 'a gh api write outside issues, comments and reviews is not allowed here';
}

// one git or gh command, tokens start at the git or gh word; returns the reason to block, or null
function checkGitCommand(tokens, ctx) {
  const { cwd, run, state } = ctx;
  const bin = path.basename(tokens[0]).replace(/\.exe$/i, '').toLowerCase();
  if (bin === 'gh') {
    if (UNVERIFIABLE.test(tokens[1] || '') || (tokens[1] !== 'api' && UNVERIFIABLE.test(tokens[2] || ''))) return 'a gh command with a variable or wildcard cannot be checked';
    if (tokens[1] === 'api') return checkGhApi(tokens.slice(2));
    if (tokens[1] === 'pr' && ['create', 'merge'].includes(tokens[2])) {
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
    }
    return null;
  }

  let i = 1, dir = cwd;
  while (i < tokens.length && tokens[i].startsWith('-')) {
    const value = tokens[i + 1] || '';
    if (tokens[i] === '-C' && value) dir = path.resolve(cwd, hostPath(value));
    if (tokens[i] === '-c' && !SAFE_CONFIG.test(value.split('=')[0])) return 'a git setting that is not on the safe list cannot be checked';
    if (/^--config-env(=|$)/.test(tokens[i])) return 'git --config-env cannot be checked';
    if (GIT_EXEC_OPTION.test(tokens[i]) || dangerousLong(tokens[i])) return 'a git option that runs a program cannot be checked';
    i += GIT_VALUE_OPTIONS.has(tokens[i]) ? 2 : 1;
  }
  const sub = tokens[i], args = tokens.slice(i + 1);
  if (!sub) return null;
  if (UNVERIFIABLE.test(sub)) return 'a git command with a variable or wildcard cannot be checked';
  if (!GIT_ALLOWED.has(sub)) return `the git command "${sub}" is not on the allowed list (an alias or a plumbing command cannot be checked)`;
  if (args.some((a) => GIT_EXEC_OPTION.test(a) || dangerousLong(a))) return 'a git option that runs a program cannot be checked';
  if (['clone', 'fetch', 'pull', 'ls-remote'].includes(sub) && args.some((a) => /^-[^-]*u/.test(a))) return 'a git -u option can name a program and cannot be checked';
  if (sub === 'clone') {
    const unsafe = args.some((a, k) => /^--template/.test(a) || (/^-[^-]*c/.test(a) && a !== '-c') || ((a === '-c' || /^--config(=|$)/.test(a)) && !SAFE_CONFIG.test(((a.includes('=') ? a.slice(a.indexOf('=') + 1) : args[k + 1]) || '').split('=')[0])));
    if (unsafe) return 'a clone template or a setting that is not on the safe list cannot be checked';
  }
  if (sub === 'rebase' && args.some((a) => /^(?:-x|--exec)/.test(a))) return 'rebase --exec runs commands that cannot be checked';
  if (sub === 'submodule' && args[0] === 'foreach') return 'submodule foreach runs commands that cannot be checked';
  if (sub === 'bisect' && args[0] === 'run') return 'bisect run runs commands that cannot be checked';
  if (sub === 'grep' && args.some((a) => /^-O/.test(a))) return 'grep -O opens a program that cannot be checked';
  if (ctx.dirUnknown && ['push', 'merge', 'pull'].includes(sub)) return 'a push, merge or pull after a cd that cannot be checked is blocked';
  const key = () => run(dir, 'git', 'rev-parse', '--show-toplevel') || dir;
  const current = () => (state.branches[key()] ??= run(dir, 'git', 'rev-parse', '--abbrev-ref', 'HEAD'));
  if (sub === 'config') {
    const writes = args.some((a) => /^(--add|--unset|--unset-all|--replace-all|--edit|-e|--rename-section|--remove-section)$/.test(a));
    const reads = args.some((a) => /^(--get|--get-all|--get-regexp|--get-urlmatch|--list|-l|--show-origin|--show-scope)$/.test(a));
    return writes || !reads ? 'git config may only read here, because a setting can change where a push goes' : null;
  }
  if (['switch', 'checkout'].includes(sub)) {
    if (args.includes('--')) return null;
    if (args.length === 1 && args[0] === '-') { state.branches[key()] = ''; return null; }
    const words = args.filter((a) => !a.startsWith('-'));
    const create = args.some((a) => /^-[bBcC]$/.test(a));
    const t = args.some((a) => /^(?:-t|--track)(?:=|$)/.test(a)) ? words[0]?.replace(/^[^/]+\//, '') : words[0];
    if (t && (create || sub === 'switch' || isTop(t) || (words.length === 1 && run(dir, 'git', 'rev-parse', '--verify', '-q', `refs/heads/${t}`)))) state.branches[key()] = t;
    return null;
  }
  if (sub === 'tag' && args.some((a) => !a.startsWith('-')) && !args.some((a) => /^(?:-l|--list|-d|--delete|-v|--verify|--contains|--no-contains|--points-at|--merged|--no-merged)(?:=|$)/.test(a))) return top('tag creation');
  if (sub === 'push') {
    if (args.some((a) => /^(-f|--force.*|--tags|--follow-tags|--all|--mirror)$/.test(a) || a.startsWith('+'))) return top('a force, tags or all-branches push');
    const refs = args.filter((a) => !a.startsWith('-')).slice(1);
    for (const r of refs) {
      if (UNVERIFIABLE.test(r)) return 'a ref with a variable or wildcard cannot be checked, so the push is blocked';
      const target = r.split(':').pop();
      const name = target === 'HEAD' ? current() : target;
      if (!name) return 'the current branch cannot be read, so the push is blocked';
      if (isTop(name) || target.startsWith('refs/tags/') || r.startsWith('refs/tags/') || r === 'tag' || /^(?:v\d+(?:\.\d+){1,2}(?:[-+].*)?|v\d+|\d+\.\d+(?:\.\d+)?)$/.test(name)) return top('a push to the default branch or a tag');
    }
    if (!refs.length) {
      const c = current();
      if (!c) return 'the current branch cannot be read, so the push is blocked';
      if (isTop(c)) return top(`a push from ${c}`);
      // a bare push goes where the config says, so read the settings that choose the destination
      if (run(dir, 'git', 'config', '--get-regexp', '^remote\\..*\\.push$')) return 'a remote push setting decides where this push goes and cannot be checked';
      const mode = run(dir, 'git', 'config', '--get', 'push.default');
      if (mode === 'matching') return 'push.default=matching pushes every matching branch and cannot be checked';
      if (mode === 'upstream' || mode === 'tracking') {
        const merge = run(dir, 'git', 'config', '--get', `branch.${c}.merge`);
        if (!merge || isTop(merge)) return top('a push to the upstream branch');
      }
    }
  }
  if (['merge', 'pull'].includes(sub)) {
    const c = current();
    if (!c) return `the current branch cannot be read, so the ${sub} is blocked`;
    if (isTop(c)) return top(`${sub} on ${c}`);
  }
  return null;
}

// splits at && || ; | & and newlines, but not inside quotes, comments or heredoc bodies and not after a backslash.
// The result has openQuote = true when a quote is never closed; the caller blocks that, so a parsing
// difference to the shell turns into a block and not into a command that slips through unseen.
function splitSegments(command) {
  const out = [];
  const heredocs = []; // delimiters announced on the current line; their bodies follow after its newline
  let cur = '', q = null, wordStart = true, openHeredoc = false;
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (q) {
      cur += c;
      if ((q === '"' || q === "$'") && c === '\\' && i + 1 < command.length) cur += command[++i];
      else if (c === (q === "$'" ? "'" : q)) q = null;
      continue;
    }
    if (c === '\\' && i + 1 < command.length) { cur += c + command[++i]; wordStart = false; continue; }
    if (c === '$' && command[i + 1] === "'") { q = "$'"; cur += "$'"; i++; wordStart = false; continue; }
    if (c === "'" || c === '"') { q = c; cur += c; wordStart = false; continue; }
    if (c === '<' && command[i + 1] === '<') {
      let j = i;
      while (command[j] === '<') j++;
      const m = j - i === 2 ? command.slice(j).match(/^(-?)[ \t]*(?:'([^'\n]*)'|"([^"\n]*)"|([^\s;&|()<>]+))/) : null;
      if (m) { // exactly two < start a heredoc; three or more are a here-string or not valid
        heredocs.push({ word: String(m[2] ?? m[3] ?? m[4]).replace(/\\(.)/g, '$1'), strip: m[1] === '-' });
        cur += command.slice(i, j + m[0].length);
        i = j + m[0].length - 1;
      } else { cur += command.slice(i, j); i = j - 1; }
      wordStart = false;
      continue;
    }
    // a comment runs to the end of the line; its quotes must not swallow the next line
    if (c === '#' && wordStart) { while (i + 1 < command.length && command[i + 1] !== '\n') i++; continue; }
    if (c === '\n') {
      out.push(cur); cur = ''; wordStart = true;
      for (const h of heredocs.splice(0)) { // skip the body lines up to the closing delimiter line
        for (;;) {
          const end = command.indexOf('\n', i + 1);
          const line = command.slice(i + 1, end < 0 ? command.length : end);
          i = end < 0 ? command.length : end;
          if ((h.strip ? line.replace(/^\t+/, '') : line) === h.word) break;
          if (end < 0) { openHeredoc = true; break; } // the closing line never came, so a body may hide commands
        }
      }
      continue;
    }
    if (c === ';' || c === '|' || c === '&' || c === '(' || c === ')' || c === '{' || c === '}') {
      if (c === ';' || c === '|' || c === '&') {
        out.push(cur); cur = '';
        if ((c === '&' || c === '|') && command[i + 1] === c) i++;
      } else cur += c;
      wordStart = c !== ')' && c !== '}' && cur.at(-2) !== '$'; // "$(" "${" and a closing bracket do not start a word
      continue;
    }
    cur += c;
    wordStart = /\s/.test(c);
  }
  out.push(cur);
  out.openQuote = q !== null || openHeredoc;
  return out;
}

const QUOTED_HEREDOC = /<<-?\s*(['"])(\w+)\1[^\n]*\n[\s\S]*?\n[ \t]*\2(?=\n|$)/g;
const blankHeredocs = (c) => c.replace(QUOTED_HEREDOC, (m, _q, word) => m.slice(0, m.indexOf('\n') + 1) + word);

// the text a shell would still expand: single-quoted spans and quoted heredoc bodies are data
function expandable(command) {
  // an ANSI-C string or an unquoted heredoc is not parsed here: keep the whole text, so nothing is hidden
  if (/\$'/.test(command) || /<<-?\s*[^\s'"<(]/.test(command)) return command;
  command = command.replace(/<<-?\s*(['"])(\w+)\1[^\n]*\n[\s\S]*?\n[ \t]*\2(?=\n|$)/g, '');
  let out = '', dq = false;
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (c === '\\' && i + 1 < command.length) { out += c + command[++i]; continue; }
    if (!dq && c === "'") { const end = command.indexOf("'", i + 1); if (end < 0) { out += command.slice(i); break; } i = end; continue; }
    if (c === '"') dq = !dq;
    out += c;
  }
  return out;
}

// returns the reason to block, or null
function checkCommand(command, cwd, run, depth = 0) {
  if (depth > 3) return 'a command nested too deeply to check is blocked';
  // a backslash before the line end joins the lines, unless that backslash is itself escaped
  for (let before = ''; before !== command;) { before = command; command = command.replace(/(^|[^\\])((?:\\\\)*)\\\r?\n/g, '$1$2'); }
  const withoutMessages = blankHeredocs(command).replace(/(\bgit\s+commit\b[^;&|\n]*?\s-\w*m\s*)(?:"[^"]*"|'[^']*')/g, '$1""')
    .replace(/(\b(?:state|board)\.mjs["']?\s+(?:add|set|rm|consult|tag|detail)\s+\w+)(?:\s+(?:"[^"]*"|'[^']*'))+/g, '$1 ""')
    .replace(/(--(?:title|body)(?:=|\s+))(?:"[^"]*"|'[^']*')/g, '$1""')
    .replace(/--(?:head|tail|cat|less|more|grep|sed|awk)\b/g, '--x');
  if (GIT_ENV.test(withoutMessages) || psEnvWrite(command)) return 'an environment override that changes git or runs a program cannot be checked';
  if (SECRET_READ.test(withoutMessages.replace(/\b(grep|egrep|fgrep|rg|ag|ack)((?:\s+(?:-[ABCmtgdD]|--(?:type|glob|max-count|context|after-context|before-context))\s+\S+|\s+(?!-[A-Za-z]*[ef]|--(?:regexp|file))-\S+)*)\s+(?:"[^"]*"|'[^']*'|[^\s"'-]\S*)/g, '$1$2 ""').replace(/(\bstate\.mjs["']?\s+(?:add|set|rm|consult)\s+\w+\s+)(?:"[^"]*"|'[^']*')/g, '$1""'))) return 'reading a secret file is not allowed - use an environment variable';
  for (const m of expandable(command).matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) {
    const reason = checkCommand(m[1] ?? m[2], cwd, run, depth + 1);
    if (reason) return reason;
  }
  const ctx = { cwd, run, state: { branches: {} } }; // the branch of each folder is read from git on first use
  const segments = splitSegments(blankHeredocs(command));
  if (segments.openQuote) return 'a quote or heredoc that is never closed cannot be checked';
  for (const raw of segments) {
    const seg = raw.trim().replace(/^(?:\$\(|[({`!\s])+/, '').replace(/[)}`]+$/, '').trim();
    const tokens = tokenize(seg);
    if (!tokens.length) continue;

    // a nested shell or eval: check the inner text, and then still check the whole segment
    const prefix = /^(?:busybox|toybox|env|sudo|doas|timeout|xargs|nohup|exec|time|nice|watch|command|builtin|then|do|else|if|!|stdbuf|ionice|setsid|unbuffer)$/i;
    const shell = tokens.findIndex((t, k) => /^(?:r?(?:ba|z|da|k|mk|c|tc|a|y|po|hu|m)?sh|fish|pwsh|powershell)(?:\.exe)?$/i.test(path.basename(t)) && tokens.slice(0, k).every((p) => /^\w+=/.test(p) || prefix.test(p) || /^-/.test(p) || /^\d+[smhd]?$/.test(p)));
    const flag = shell < 0 ? -1 : tokens.findIndex((t, k) => k > shell && /^-\w*c\w*$/i.test(t));
    const evalAt = tokens.findIndex((t) => /^(?:eval|iex|invoke-expression)$/i.test(t));
    const evalLike = evalAt >= 0;
    const sourcing = /^(?:source|\.)$/.test(tokens[0]);
    if (shell >= 0 && flag < 0 && !(/^(?:which|type|where(?:\.exe)?|get-command|gcm|file|man)$/i.test(tokens[0]) || (tokens[0] === 'command' && /^-[a-zA-Z]*[vV]/.test(tokens[1] || '')))) {
      const args = tokens.slice(shell + 1);
      if (args.every((a) => a.startsWith('-')) || args.some((a) => /^<{1,3}-?/.test(a) || /^-[a-zA-Z]*s[a-zA-Z]*$/.test(a))) return 'a shell that reads its commands from input cannot be checked';
    }
    if ((shell >= 0 || evalLike || sourcing) && tokens.some(stdinPath)) return 'commands read from standard input cannot be checked';
    if (evalLike && /[$`]/.test(tokens.slice(evalAt + 1).join(' '))) return 'text that is computed at run time cannot be run with eval';
    if ((shell >= 0 || evalLike || sourcing) && /[<>]\(/.test(seg)) return 'a process substitution given to a shell cannot be checked';
    const inner = flag >= 0 ? tokens.slice(flag + 1).join(' ') : evalLike ? tokens.slice(evalAt + 1).join(' ') : '';
    if (inner) {
      const reason = checkCommand(inner, cwd, run, depth + 1);
      if (reason) return reason;
    }

    for (let k = 0; k < tokens.length - 1; k++) {
      if (/^-\w*c$/i.test(tokens[k]) && /\s/.test(tokens[k + 1]) && !tokens.slice(0, k).some((t) => /^(?:py|python[\d.]*|node|ruby|perl|psql|php)(?:\.exe)?$/i.test(path.basename(t)))) {
        const reason = checkCommand(tokens[k + 1], cwd, run, depth + 1);
        if (reason) return reason;
      }
    }
    if (tokens.some((t) => t.includes('\0'))) return 'an escape sequence that cannot be decoded exactly is blocked';
    const plain = (t) => t.replace(/^\$\{?(?:HOME|env:\w+)\}?(?=\/|$)/i, '');
    const word = tokens.find((t) => !/^\w+=/.test(t));
    if (word && word !== '[' && word !== '[[' && NO_VARIABLE_OR_GLOB.test(plain(word))) return 'a command word with a variable or wildcard cannot be checked';
    // a variable or wildcard in front of push, merge, tag or publish could be the command itself (sudo $G push)
    const verb = tokens.findIndex((t) => COMMAND_VERBS.test(t));
    if (verb > 0 && tokens.slice(0, verb).some((t) => !/^\w+=/.test(t) && NO_VARIABLE_OR_GLOB.test(plain(t)))) return 'a variable or wildcard in front of push, merge, tag or publish cannot be checked';

    const publishers = /^(?:gh|npm|npx|pnpm|pnpx|yarn|bun|bunx|cargo|twine|poetry|lerna)(?:\.exe|\.cmd)?$/i;
    if (tokens.some((t, k) => publishers.test(path.basename(t)) && RELEASE.test([path.basename(t).replace(/\.(exe|cmd)$/i, ''), ...tokens.slice(k + 1)].join(' ')))) return top('release publish');

    const readerAt = tokens.findIndex((t) => READER_LIST.includes(path.basename(t).toLowerCase()));
    if (readerAt >= 0) {
      let rest = tokens.slice(readerAt + 1);
      if (/^(?:grep|egrep|fgrep|rg|ag|ack)$/i.test(path.basename(tokens[readerAt]))) {
        const drop = new Set();
        let positional = -1;
        for (let k = 0; k < rest.length; k++) {
          const t = rest[k];
          if (/^(?:-[ABCmtgdD]|--(?:type|glob|max-count|context|after-context|before-context))$/.test(t)) { drop.add(k + 1); k++; continue; }
          if (/^(?:-[A-Za-z]*e|--regexp)$/.test(t)) { drop.add(k + 1); k++; positional = -2; continue; }
          if (/^(?:-[A-Za-z]*[ef]|--(?:regexp|file))/.test(t)) { positional = -2; continue; }
          if (!t.startsWith('-') && positional === -1) positional = k;
        }
        if (positional >= 0) drop.add(positional);
        rest = rest.filter((_, i) => !drop.has(i));
      }
      if (SECRET_READ.test(`${path.basename(tokens[readerAt])} ${rest.join(' ')}`)) return 'reading a secret file is not allowed - use an environment variable';
      if (rest.some((t) => /[*?[]/.test(t) && t.replace(/[*?[\]]/g, '') && globMatchesSecret(t))) return 'a wildcard that can match a secret file is not allowed - name the file you need';
    }

    if (/^(?:cd|chdir|pushd|popd|set-location|sl)$/i.test(tokens[0])) {
      const target = tokens.slice(1).find((t) => !t.startsWith('-'));
      const literal = target && !target.startsWith('~') && !NO_VARIABLE_OR_GLOB.test(plain(target)) && !/^\s*[({]/.test(raw);
      if (literal) { ctx.cwd = path.resolve(ctx.cwd, hostPath(target.replace(/^\$\{?HOME\}?(?=\/|$)/, process.env.HOME || process.env.USERPROFILE || ''))); } else ctx.dirUnknown = true;
    }
    // every git or gh word starts a command; prefixes such as env, sudo, timeout, xargs or then are skipped
    const starts = tokens.flatMap((t, k) => (/^(?:git|gh)(?:\.exe)?$/i.test(path.basename(t)) ? [k] : []));
    for (const start of starts) {
      const reason = checkGitCommand(tokens.slice(start), ctx);
      if (reason) return reason;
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

// why a call is blocked and what to do instead, shown with every block that does not already say so
const ADVICE = [
  [/environment override/, ['GIT_*, PAGER, EDITOR and similar variables change what git runs or where it pushes.', 'run the plain command without setting them']],
  [/secret file/, ['secrets must never enter the conversation.', 'read the value from an environment variable, and name a file that holds no secret']],
  [/never closed/, ['the guard cannot tell where the commands end.', 'close the quote or heredoc, or write the text to a file with the Write tool']],
  [/nested too deeply/, ['the guard checks only a few levels of substitution.', 'split the command into separate steps']],
  [/shell that reads its commands from input|standard input|process substitution|eval/, ['the commands are not visible to the guard.', 'run each command on its own, as a plain command']],
  [/command word with a variable|in front of push, merge, tag/, ['the variable or wildcard could be any command.', 'write the command name and the branch literally']],
  [/escape sequence/, ['the guard cannot decode the word exactly.', 'write the text without the escape']],
  [/ref, base or branch|ref with a variable|base with a variable|git command with a variable|gh command with a variable/, ['the guard cannot know what a variable or wildcard expands to.', 'name the branch or ref literally']],
  [/current branch cannot be read/, ['the guard needs the branch to judge the command.', 'name the remote and the branch, for example push origin work-branch']],
  [/remote push setting|push\.default/, ['a setting decides where this push goes.', 'push with an explicit remote and branch name']],
  [/mutation that is not on the safe list/, ['only a short list of mutations (comments, reviews, threads, reactions, labels, issues) can be sent.', 'ask the user for any other change']],
  [/graphql/, ['only queries and a short list of mutations can be checked.', 'write the query inline with -f query=..., no file and no fragment']],
  [/runs a program|runs commands|opens a program|name a program|clone template/, ['this option starts a program the guard cannot see.', 'run the command without that option']],
  [/not on the safe list|--config-env/, ['a git setting can change a command, a remote or a destination.', 'run the command without the -c setting']],
  [/after a cd that cannot be checked/, ['the guard cannot tell which folder, and so which branch, the command runs in.', 'cd to a literal folder, or use git -C <folder> ...']],
  [/not on the allowed list/, ['an alias or a plumbing command can hide a push.', 'use a standard git command, or ask the user']],
  [/gh api write/, ['only issues, issue labels, comments, reviews and reactions can be written.', 'ask the user for anything else']],
  [/gh api/, ['gh api can write anything on GitHub.', 'only issues, comments, reviews, reactions and a few graphql mutations are allowed; use gh pr or gh issue otherwise']],
  [/git config may only read/, ['a setting can change where a push goes.', 'ask the user to set it']],
];
export function explain(reason) {
  if (/a person must do this/.test(reason)) return reason;
  const hit = ADVICE.find(([re]) => re.test(reason));
  if (!hit) return reason;
  return `${reason}\n  Why: ${hit[1][0]}\n  Instead: ${hit[1][1]}`;
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const reason = check(JSON.parse(raw));
  if (reason) { process.stderr.write(`CREW guard: ${explain(reason)}\n`); process.exit(2); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((e) => { process.stderr.write(`CREW guard error, call blocked (fail closed): ${e.message}\n`); process.exit(2); });
}
