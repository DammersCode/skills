# CREW Setup (one-time, user-level)

Read only by the first session (pattern rule: "SETUP: one-time, see setup.md"). Once per machine.

1. Read the current official docs: opusplan model setting, advisor tool, custom subagents (model, effort, tools, isolation fields), worktrees (baseRef), prompt caching, /tasks + /usage + /statusline.
2. Back up settings + agent files before any change.
3. Apply at user level. pattern.md names model tiers only; this table maps them (update it when models change, pattern.md stays):

   | Tier | Model | Used by | Setting |
   | --- | --- | --- | --- |
   | strong | Opus 5.5 | planner (opusplan plan mode), inspector, prober, sidecar-complex | `model: opus` |
   | advisor | Fable 5.2 | BRAIN | `advisorModel` |
   | mid | Sonnet 5.5 | pilot execution (opusplan), sidecar, one-shot sketch | `model: sonnet` |
   | cheap | Haiku 5.5 | scouts (Explore), doc/text-only sidecars | `model: haiku` |

   - settings: `model: "opusplan"` (Opus plans in plan mode, Sonnet executes).
   - settings: `advisorModel: Fable` (Fable 5.2: v2.1.321+, Fable access; some plans have a one-time billing consent - show it BEFORE applying. There is no cap setting for advisor calls - the 5-consult cap is a pattern rule, consult log in `.crew/state.md` OPEN).
   - settings: `"worktree": { "baseRef": "head" }` (otherwise the sidecar worktree branches from the default branch instead of the current HEAD - stale tree without main-line commits).
   - Agent file `Explore`: `model: haiku`, `effort: low`, tools: Read, Grep, Glob (read-only like the builtin; Write/Edit denied; Bash only if lookups need it) - overrides the built-in Explore, which would otherwise inherit the main model. The override is user-level: it applies to every project on the machine, so open exploration questions never go to it (pattern SCOUT RULES). To limit it to CREW, name the file `crew-scout.md` instead and dispatch scouts to that name.
   - Agent file `inspector`: `model: opus`, `effort: high`, tools: Read, Grep, Glob (no Bash, no Write/Edit - read-only is tool-level enforcement; running tests stays a pilot duty). Body: "Diff reviewer. Invoke after a completed work chunk or when the user says CHECK. Review the diff against the plan step's acceptance criterion and file list. Return PASS or ISSUES with concrete findings (file:line). Makes no code changes."
   - Agent file `prober`: `model: opus`, `effort: high`, tools: Read, Grep, Glob, Write, Bash. Body: "Behavior prober. Write and run throwaway tests only in .crew/scratch/ or a throwaway worktree. Never edit, stage or commit repo files. Write the full report to .crew/rounds/; return only must-fix + counts + the report path." Scratch-only writes are a prompt rule, not tool-level: the pilot's git status check (pattern PROBER) is the control.
   - Agent file `sidecar`: `model: sonnet`, `effort: medium`, tools: Read, Grep, Glob, Write, Edit, Bash - simple fixes.
   - Agent file `sidecar-complex`: `model: opus`, `effort: high`, `isolation: worktree`, tools: Read, Grep, Glob, Write, Edit, Bash - complex/multi-file/architectural fixes (own branch; the merge actor is the pilot after INSPECTOR-PASS, never the inspector).
   - Configure the statusline so context usage is visible (e.g. /statusline on current_usage) - the basis of the 50 % rule.
   - If needed: `CLAUDE_CODE_SUBAGENT_MODEL` in the env block of the settings (documented way) or via shell env.
4. **PATTERN PERSISTENCE:** the committed project CLAUDE.md contains pattern.md (or a pointer line to it). Every session in the repo starts with the pattern active; manual pasting stays the fallback for one-offs outside the repo.
5. **USER-LEVEL BOOTSTRAP (catch-net for unpatterned sessions):** the user-level CLAUDE.md gets one line: "If the project CLAUDE.md of the current repo does not contain the line 'You are running the CREW pattern': state 1 line 'CREW pattern not active in this repo' and ask the user - commit the CREW pattern (pattern.md) to the project CLAUDE.md, or explicitly accept an unpatterned session. Pattern commands (CHECK, gates, caps) are never executed without the pattern in context."
6. **Routing verification with evidence:** run one trivial scout and one inspector call; cite the /tasks model lines AND the /usage "Usage by model" attribution. /tasks may show the requested instead of the served model (Issue #43869) - attribution numbers are the stronger signal. No evidence = not verified. Re-run after every Claude Code update or model change, together with `/doctor prompt-audit` (v2.1.283+): it audits CLAUDE.md/AGENTS.md plus rules, skills, commands and subagents in .claude/ and ~/.claude/ for stale-model instructions, dead references and contradictions - adopted findings go into pattern.md, the agent files and skills (stale model instructions are a CREW risk because sidecars inherit the project CLAUDE.md).
7. Show every change as a diff; apply only after user confirmation.
8. **VERIFY STACK (harness, exit-2 rule)**. Committed .claude/settings.json (applies repo-wide), 3 hooks: (a) PostToolUse, matcher "Edit|Write" → lint/typecheck of the changed files, `|| exit 2`; (b) TaskCompleted → tests of the changed area (jest --changedSince <base> / pytest --ff / the file list from STATE), `|| exit 2`; (c) Stop → full suite + typecheck, output to stderr, `|| exit 2` (built-in 8-block loop cap). **Exit 1 does not block** - the task would be marked done anyway; only exit 2 (or onFailure: "block" for hard checks) sends the model back with stderr as the fix task. Verify the setup: deliberately break one file and confirm the hook blocks and the model fixes. Repo without lint/tests: the hooks are still installed and run a committed .crew/check.sh (the minimal mechanical check - smoke test or assertion script - that the pilot adds in the same task); hook command: `test -f .crew/check.sh || { echo '.crew/check.sh missing - create it (smoke test/assertion script)' >&2; exit 2; }; .crew/check.sh || exit 2` (two independent statements - the `A && B || C` form is wrong here: a failing check.sh would mask its own stderr via the missing branch; the missing case exits 2 with the file named in stderr, the failing case surfaces the script's own stderr). The script must cover the plan step's acceptance criterion and print what it checked - a trivial or empty script does not satisfy the gate (the pilot updates it when the criterion changes; the output citation rule still applies). Flaky check (fails, then passes without a code change): quarantine (skip, list in ASK), never count as a pass. TaskCompleted hook requires Claude Code v2.1.290+. Shell form: hook commands run in Git Bash on Windows (POSIX syntax works); without Git Bash Claude Code falls back to PowerShell and the POSIX commands fail - install Git for Windows or set `shell: "powershell"` per hook with PowerShell syntax (docs: code.claude.com/docs/en/hooks, exec/shell form). CI parity: every check that runs in CI must run locally in the same form (pre-commit/lefthook at commit level, act for GitHub workflows) - a check that only runs in CI is a slow first loop, not a backstop.
9. **ENVIRONMENT & SAFETY (AFK precondition)**: (a) user-level settings.json deny rules - Read(./.env), Read(./.env.*), Read(./secrets/**), Read(~/.ssh/**): harness-enforced, evaluated before the permission classifier, active in all modes; Bash deny rules match command text only, so the network limit comes from the sandbox, not from Bash(curl *) rules. Ask rules for push/PR are not required: the top-level guard hook (step 11) is the hard boundary in every mode. Ask rules on work-branch push or merge stall AFK; keep them only if the user wants the prompt in modes 1/2. (b) autoMode.environment as plain-English trust sentences (trusted org repos, CI/registry domains) - user/managed scope only, never in the project .claude/settings.json (injection risk); verify with `claude auto-mode config`. (c) OS sandbox on macOS/Linux/WSL2: enabled, allowUnsandboxedCommands: false (strict - a sandboxed failure is never re-executed unsandboxed), failIfUnavailable: true, credentials deny (at minimum: GITHUB_TOKEN, GITLAB_TOKEN, NPM_TOKEN, PYPI_API_TOKEN, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, ANTHROPIC_API_KEY; plus ~/.ssh/**, ~/.aws/credentials, ~/.config/gh - extend per the repo's CI secrets), network.allowedDomains = package registries + CI host. **Native Windows has no OS sandbox**: long AFK work only in WSL2/VM or a cloud session; without that, AFK runs without Bash sidecars (the pilot's own Bash stays allowed - tests need it). (d) Long AFK work (over 1 hour or risky commands): cloud session (fresh VM + fresh clone, network Limited by default, secrets only as network secrets - never in environment variables; the proxy attaches the key after the request leaves the VM) or a devcontainer with default-deny firewall; --dangerously-skip-permissions only inside container/VM, never on the host. Native Windows cloud sessions: the local bundle upload copies the repo as-is, including .env - push to the remote or use the GitHub app clone first so the bundle carries no secrets (deny rules block model reads, not the upload).
10. **SESSION CHECK** (start of every CREW session; feeds the picker line "environment ready for AFK: yes/no"). Read-only, run in the repo root. It reads permissions.deny/ask, hooks.PreToolUse and sandbox from the user and project settings (managed settings are not read):

```sh
node -e "
const fs = require('fs'), p = require('path'), home = require('os').homedir();
const files = [p.join(home, '.claude/settings.json'), '.claude/settings.json', '.claude/settings.local.json'];
let deny = 0, ask = 0, guard = false, sandbox = false;
for (const f of files) {
  let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
  deny += (j.permissions?.deny || []).length; ask += (j.permissions?.ask || []).length;
  guard ||= JSON.stringify(j.hooks?.PreToolUse || []).includes('crew-git-guard');
  sandbox ||= j.sandbox?.enabled === true;
}
console.log('deny ' + deny + ', ask ' + ask + ', git guard ' + guard + ', sandbox ' + sandbox);
console.log('environment ready for AFK: ' + (deny > 0 && guard ? 'yes' : 'no') + (sandbox ? '' : ' (no Bash sidecars)'));
"
```

   Ready = at least one deny rule and the guard hook (step 11). No sandbox (native Windows) = AFK without Bash sidecars. Test-runner browser (repos with browser tests): run the smallest browser test file once; a missing-browser error turns the line into "no (browser missing)". A browser download (for example `npx playwright install chromium`) runs only after the user's yes.
11. **TOP-LEVEL GUARD HOOK** (pattern SAFETY: TOP LEVEL). Save as `~/.claude/hooks/crew-git-guard.js`:

```js
// CREW top-level guard (PreToolUse, matcher Bash): exit 2 blocks the call and sends stderr to the model.
const { execFileSync } = require('child_process');
const TOP = ['main', 'master']; // add the repo's other top-level branches here
const RELEASE = /^(gh\s+release\s+(create|upload|edit)|(npm|pnpm|yarn)\s+(npm\s+)?publish|(npm|pnpm|yarn)\s+(run\s+)?release)\b/;
let raw = '';
process.stdin.on('data', (d) => (raw += d)).on('end', () => {
  const { tool_input = {}, cwd } = JSON.parse(raw || '{}');
  const block = (what) => {
    process.stderr.write(`CREW guard: ${what} is top level - prepare the exact command for the user\n`);
    process.exit(2);
  };
  const run = (dir, ...args) => {
    try { return execFileSync(args[0], args.slice(1), { cwd: dir, encoding: 'utf8', timeout: 10000 }).trim(); } catch { return ''; }
  };
  const isTop = (ref) => TOP.includes(ref.replace(/^\+/, '').replace(/^refs\/heads\//, ''));
  let branch = null; // null = read from git on first use
  for (const seg of String(tool_input.command || '').split(/&&|\|\||[;|\n]/).map((s) => s.trim())) {
    if (RELEASE.test(seg)) block('release publish');
    const gh = seg.match(/^gh\s+pr\s+(create|merge)\b(.*)$/);
    if (gh) {
      const base = gh[2].match(/(?:--base|-B)[\s=]+(\S+)/);
      if (gh[1] === 'create' && (!base || isTop(base[1]))) block('PR without a non-default --base');
      const pr = gh[2].trim().split(/\s+/).find((a) => a && !a.startsWith('-'));
      if (gh[1] === 'merge' && isTop(run(cwd, 'gh', 'pr', 'view', ...(pr ? [pr] : []), '--json', 'baseRefName', '-q', '.baseRefName') || TOP[0])) block('PR merge into the default branch');
    }
    const m = seg.match(/^git((?:\s+-[cC]\s+\S+)*)\s+(\S+)(.*)$/);
    if (!m) continue;
    const dir = (m[1].match(/-C\s+(\S+)/) || [])[1] || cwd;
    const [sub, args] = [m[2], m[3].trim().split(/\s+/).filter(Boolean)];
    const current = () => (branch ??= run(dir, 'git', 'rev-parse', '--abbrev-ref', 'HEAD'));
    if (['switch', 'checkout'].includes(sub)) { const t = args.find((a) => !a.startsWith('-')); if (t) branch = t; continue; }
    if (sub === 'tag' && args.some((a) => !a.startsWith('-')) && !args.some((a) => /^(-l|--list|-d|--delete|-v|--verify)$/.test(a))) block('tag creation');
    if (sub === 'push') {
      if (args.some((a) => /^(-f|--force.*|--tags|--follow-tags|--all|--mirror)$/.test(a) || a.startsWith('+'))) block('force/tags/all push');
      const refs = args.filter((a) => !a.startsWith('-')).slice(1);
      if (refs.some((r) => isTop(r.split(':').pop().replace(/^HEAD$/, current())) || r.startsWith('refs/tags/'))) block('push to the default branch or a tag');
      if (!refs.length && isTop(current())) block(`push from ${current()}`);
    }
    if (['merge', 'pull'].includes(sub) && isTop(current())) block(`${sub} on ${current()}`);
  }
});
```

   Register it in the user settings (use an absolute path where `~` does not expand):

```json
"hooks": { "PreToolUse": [ { "matcher": "Bash", "hooks": [ { "type": "command", "command": "node ~/.claude/hooks/crew-git-guard.js" } ] } ] }
```

   It blocks (exit 2): tag creation; `gh release create/upload/edit`, npm/pnpm/yarn publish and `release` scripts; force, `--tags`, `--all`, `--mirror` and `+ref` pushes; a push whose target is a top-level branch (`HEAD:main`, `refs/heads/master`, a bare push or `push origin HEAD` from a checked-out main); merge or pull while main is checked out (also after `git switch main &&` in the same command); `gh pr create` without a non-default `--base`; `gh pr merge` when the PR base is top level (it asks `gh pr view`; no answer = blocked). Everything else passes: commits, work-branch pushes, merges and PRs between non-default branches. Verify once: a work-branch push passes, a push to `HEAD:main` is blocked. Known limits: it checks each command segment (split at `&&`, `||`, `;`, `|`, newline) from its start, so a heredoc or quoted line that starts with a git push also fires; a script or alias that runs git inside is not seen - branch protection on main stays the backstop. Add other top-level branches to `TOP`.
12. **WORK FILES OUT OF GIT** (pattern REPO-TRUTH: `.crew/state.md` is session state, not project history), once per clone (the path also works in worktrees):

```sh
printf '.crew/state.md\n.crew/plan.md\n.crew/rounds/\n.crew/scratch/\n' >> "$(git rev-parse --git-path info/exclude)"
```
