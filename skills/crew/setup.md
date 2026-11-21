# CREW setup

"Set up CREW" runs Part A on this machine. "Activate CREW" runs Part B in the current repo. Part C runs at the start of every CREW session. Each step says what to do, what you see when it worked, and what to do if not. Each "Do" names who acts: "You" for a command that you type, "Agent" for work that the agent does after your yes.

- Part A runs once per machine. It changes user-level files in `~/.claude/` (on Windows `%USERPROFILE%\.claude\`), which apply to every repo.
- Part B runs once per repo. It changes committed repo files. Step B3 changes a local git file, so it runs once per clone.
- Part C runs at every session start.

Run the shell commands in this file in Git Bash, macOS Terminal or a Linux shell. The terms are in [GLOSSARY.md](GLOSSARY.md).

Settings changes, hooks and agent files apply to a running session. Only the first agent file in a new `~/.claude/agents/` folder needs a new session.

## Part A: once per machine

Skip Part A only if the session check (C1) prints `part A complete: yes`. The model setting alone does not count: a user who set opusplan by hand has no deny rules, no guard hook and no agent files. If the check says no, run the steps it names.

Part A changes your user settings for every project: the default model becomes opusplan, and the built-in Explore agent runs on Haiku.

JSON fragments: if `~/.claude/settings.json` does not exist, create it with `{}`. Put each fragment as a top-level key inside the outer braces. If the key exists, merge the entries into it.

### A1. Read the current docs

- Do (Agent or you): read the Claude Code docs pages [settings](https://code.claude.com/docs/en/settings.md), [advisor](https://code.claude.com/docs/en/advisor.md), [subagents](https://code.claude.com/docs/en/sub-agents.md), [worktrees](https://code.claude.com/docs/en/worktrees.md), [permissions](https://code.claude.com/docs/en/permissions.md), [sandboxing](https://code.claude.com/docs/en/sandboxing.md), [auto mode](https://code.claude.com/docs/en/auto-mode-config.md) and [hooks](https://code.claude.com/docs/en/hooks.md).
- Expect: these names in this file match the docs: `model`, `advisorModel`, `worktree.baseRef`, `permissions.deny`, `autoMode.environment`, the `sandbox` keys, the agent frontmatter fields, and the hook events `PreToolUse`, `PostToolUse`, `TaskCompleted` and `Stop`.
- If not: use the name from the docs, and open an issue in [DammersCode/skills](https://github.com/DammersCode/skills/issues).

### A2. Back up

- Do (Agent or you): `cp -n ~/.claude/settings.json ~/.claude/settings.backup.json`, then `mkdir -p ~/.claude/agents.backup && cp -rn ~/.claude/agents/. ~/.claude/agents.backup/` (`-n` keeps the first backup when you run this step again).
- Expect: both copies exist.
- If not: a file that does not exist yet needs no backup.

### A3. Show each change first

- Do (Agent): show every change in Parts A and B as a diff, and wait for your yes.
- Expect: nothing changes before your yes.
- If not: stop and restore the backup from A2.

### A4. Tier map and user settings

pattern.md names model tiers only. This table maps each tier to a model. When models change, update this table. pattern.md stays the same.

| Tier | Model | Used by | Setting |
| --- | --- | --- | --- |
| strong | Opus 5.5 | planner (opusplan plan mode), inspector, prober, sidecar-complex | `model: opus` |
| advisor | Fable 5.2 | advisor (BRAIN in pattern.md) | `advisorModel: fable` |
| mid | Sonnet 5.5 | pilot execution (opusplan), sidecar, one-shot sketch | `model: sonnet` |
| cheap | Haiku 5.5 | scouts (Explore), text-only sidecars (dispatch `sidecar` with `model: haiku`) | `model: haiku` |

- Do (Agent): add these keys to `~/.claude/settings.json`:

  ```json
  {
    "model": "opusplan",
    "advisorModel": "fable",
    "worktree": { "baseRef": "head" }
  }
  ```

  `opusplan` plans on Opus and executes on Sonnet. `baseRef: head` makes a sidecar worktree start from your current commit, not from the default branch. Fable 5.2 needs Claude Code v2.1.321 or later. Some plans bill Fable to usage credits: then `/model` shows "Requires usage credits" on the Fable row, and you accept once with `/model fable`. Then switch the session back with `/model opusplan`. The `advisorModel` setting stays `fable`. No setting caps the advisor calls. The 5-consult cap is a pattern rule.
- Expect: `/advisor` prints the Fable advisor, `/model` shows opusplan.
- If not: update Claude Code (`claude update`). If the Fable row in `/model` is grayed out, or you use Bedrock, Vertex or Foundry, you have no Fable advisor. Setup goes on without it: CREW still runs, and each gate that needs a consult stops and asks you (pattern-plan.md GATES).
- Optional: if a subagent without a `model` field must not inherit the pilot's model, set `CLAUDE_CODE_SUBAGENT_MODEL` (for example to `sonnet`) in the `env` block of the settings. The `model` field of an agent file wins over it.

### A5. Agent files

- Do (Agent): create each agent as `~/.claude/agents/<name>.md`. `name` and `description` are required. For example, `~/.claude/agents/inspector.md`:

  ```
  ---
  name: inspector
  description: Diff reviewer. Invoke after a completed work chunk or when the user says CHECK.
  model: opus
  effort: high
  tools: Read, Grep, Glob
  ---

  Review the diff against the plan step's completion criterion and file list.
  Return PASS or ISSUES with concrete findings (file:line). Makes no code changes.
  ```

  Create the other six files the same way:

  | File | model, effort | tools | Description and body |
  | --- | --- | --- | --- |
  | `Explore.md` (name `Explore`) | `haiku`, `low` | Read, Grep, Glob | "Read-only scout for one narrow lookup." Body: "Answer the query only. Return at most 25 lines, one finding per line with file:line. No summary." |
  | `prober.md` | `opus`, `high` | Read, Grep, Glob, Write, Bash | "Behavior prober." Body: "Write and run throwaway tests only in .crew/scratch/ or a throwaway worktree. Never edit, stage or commit repo files. Write the full report to .crew/rounds/; return only must-fix + counts + the report path." |
  | `sidecar.md` | `sonnet`, `medium` | Read, Grep, Glob, Write, Edit, Bash | "Background fixer for one simple side finding." Body: "Fix only the finding in the brief, in the listed files. Report at most 10 lines: files, test output, deviations, commit hash." |
  | `sidecar-lite.md` | `sonnet`, `medium` | Read, Grep, Glob, Write, Edit | "Background fixer without Bash, for mode 3 on a machine without a sandbox." Body: same as `sidecar`, plus "You cannot run commands. The pilot runs the tests." |
  | `reviewer.md` | `opus`, `high` | Read, Grep, Glob, Write | "Reviewer for review rounds." Body: "Review the work against the brief. Write the full report only to .crew/rounds/. Return only must-fix + counts + the report path." |
  | `sidecar-complex.md` | `opus`, `high`, plus `isolation: worktree` | Read, Grep, Glob, Write, Edit, Bash | "Background fixer for a complex, multi-file or architectural finding, on its own branch." Body: same as `sidecar`. |

- Expect: `/agents` lists all seven.
- If not: check the file name, the `---` lines and the `name` field. If the `agents` folder is new, start a new session.

Notes:

- The `Explore` file replaces the built-in Explore agent on every project of the machine, so open questions never go to it (pattern.md SCOUT RULES). To limit it to CREW, name it `crew-scout` and dispatch scouts to that name.
- The inspector has no Bash, Write or Edit, so the tool list enforces read-only. Running tests stays a pilot duty.
- The prober's scratch-only rule is a prompt rule, not a tool limit. The pilot compares `git status` before and after each run (pattern.md, PROBER role).
- Reviewers use `reviewer.md`: Bash and Edit are not in its tool list. Its limit to write only in `.crew/rounds/` is a prompt rule, so the pilot compares `git status` before and after each reviewer run, as for the prober. Reviewer brief: templates.md.
- `sidecar-lite` has no Bash. The pilot dispatches it in mode 3 on a machine without a sandbox, where sidecars must not run shell commands.
- For a text-only fix, the pilot dispatches `sidecar` with `model: haiku`. The pilot merges a `sidecar-complex` branch after an inspector PASS. The inspector never merges.

### A6. Bootstrap line

- Do (Agent): add this line, without the outer quotes, to `~/.claude/CLAUDE.md`. Create the file if it does not exist:

  "Main session only (a subagent skips this line): if the project CLAUDE.md of the current repo does not contain the line 'You are running the CREW pattern': state 1 line 'CREW pattern not active in this repo' and ask the user - commit the CREW pattern (pattern.md) to the project CLAUDE.md, or explicitly accept an unpatterned session. Pattern commands (CHECK, gates, caps) are never executed without the pattern in context."
- Expect: in a repo without CREW, a new session says "CREW pattern not active in this repo".
- If not: make sure that the line is in the user-level file, not in a project file.

### A7. Environment and safety

Mode 3 (AFK) needs the deny rules (step 1) and the guard hook (A8). In mode 3, sidecars with Bash also need the sandbox (step 3) or a disposable machine (see the notes after step 3). Step 2 hardens every mode.

1. Deny rules. Do (Agent): add to `~/.claude/settings.json`:

   ```json
   "permissions": { "deny": [
     "Read(**/.env)", "Read(**/.env.*)", "Read(**/secrets/**)",
     "Read(**/*.pem)", "Read(**/*.key)", "Read(**/credentials)", "Read(**/credentials.json)", "Read(**/.git-credentials)", "Read(**/*.token)",
     "Read(~/.ssh/**)", "Read(~/.aws/**)", "Read(~/.config/gh/**)"
   ] }
   ```

   Claude Code checks deny rules before any other permission and in every mode. A broader pattern such as `*token*` also blocks source files like `tokenizer.ts`, so add it only if the repo has no such files. Expect: asking the agent to read `.env` is denied. If not: check the JSON for a syntax error.
2. Auto mode trust (optional). Auto mode lets Claude Code approve tool calls without a prompt, and its permission classifier blocks calls that look risky. CREW works without it. You turn it on with Shift+Tab or `claude --permission-mode auto`. Do (Agent), only if you use auto mode: add trust sentences at user level only, never in a project file. `"$defaults"` keeps the built-in sentences. Without a GitHub organization, name your user account instead:

   ```json
   "autoMode": { "environment": ["$defaults", "Source control: github.com/<your-org> and all repos under it"] }
   ```

   Expect: `claude auto-mode config` lists your sentences. If not: the key is in a project file. Move it to `~/.claude/settings.json`.
3. OS (operating system) sandbox on macOS, Linux and WSL2 (Windows Subsystem for Linux). Do (Agent): add:

   ```json
   "sandbox": {
     "enabled": true,
     "allowUnsandboxedCommands": false,
     "failIfUnavailable": true,
     "network": { "allowedDomains": ["registry.npmjs.org", "github.com"] },
     "credentials": {
       "envVars": [
         { "name": "GITHUB_TOKEN", "mode": "deny" }, { "name": "GITLAB_TOKEN", "mode": "deny" },
         { "name": "NPM_TOKEN", "mode": "deny" }, { "name": "PYPI_API_TOKEN", "mode": "deny" },
         { "name": "AWS_ACCESS_KEY_ID", "mode": "deny" }, { "name": "AWS_SECRET_ACCESS_KEY", "mode": "deny" },
         { "name": "ANTHROPIC_API_KEY", "mode": "deny" }
       ],
       "files": [
         { "path": "~/.ssh", "mode": "deny" }, { "path": "~/.aws/credentials", "mode": "deny" },
         { "path": "~/.config/gh", "mode": "deny" }
       ]
     }
   }
   ```

   The agent proposes the package registries from the repo's package manager files, the CI host and the CI secrets from its CI config. You confirm them in the diff. `allowUnsandboxedCommands: false` means that a failed sandboxed command never runs again outside the sandbox. Expect: Claude Code starts normally. If not: with `failIfUnavailable: true`, Claude Code exits at startup when the platform has no sandbox (see the notes below).
Notes for mode 3 (no action unless they apply to you):

- Native Windows has no OS sandbox. Do not add the `sandbox` block there, because `failIfUnavailable: true` makes Claude Code exit at startup. Run long mode-3 work in WSL2, a VM (virtual machine) or a cloud session. Without one, mode 3 runs without Bash sidecars, and the session check (C1) prints `(no Bash sidecars)`. The pilot keeps its own Bash, because tests need it.
- Long mode-3 work (over 1 hour, or risky commands) runs in a [cloud session](https://code.claude.com/docs/en/claude-code-on-the-web.md) (only if its VM has the deny rules and the guard, which are user-level files by default) or in a devcontainer (a development container) whose firewall blocks all traffic that you do not allow. A cloud session runs in an isolated VM with its own clone and limited network access, and keeps secrets as network secrets, never in environment variables. Use `--dangerously-skip-permissions` only inside a container or VM, never on your own machine.
- A cloud session from native Windows uploads the repo folder as it is, including `.env`. Push to the remote first, or use the GitHub app clone, so that the upload carries no secrets. Deny rules block reads by the model, not the upload.

Push and PR (pull request) need no ask rules, because the guard hook (A8) is the hard boundary in every mode. An ask rule on a work-branch push stalls mode 3.

### A8. Top-level guard hook

The guard enforces the top-level rule and blocks secret reads in Bash (pattern.md SAFETY). It is the file `tools/guard.mjs`. Any error makes it block the call (fail closed).

- Do (Agent): copy the folder `tools/` from the installed skill folder to `~/.claude/crew-tools/`. Register the hook in `~/.claude/settings.json`. Replace `<home>` with your home folder as an absolute path with forward slashes (for example `C:/Users/ana` or `/home/ana`), because the docs do not promise that `~` expands in a hook command:

  ```json
  "hooks": { "PreToolUse": [ { "matcher": "Bash|PowerShell|mcp__.*", "hooks": [ { "type": "command", "command": "node \"<home>/.claude/crew-tools/guard.mjs\" || exit 2" } ] } ] }
  ```

  The `|| exit 2` makes a missing `node` block too, because Claude Code blocks a call only on exit code 2. If you installed the earlier guard (`~/.claude/hooks/crew-git-guard.js`), replace its hook entry with this one and delete the old file.
- Do (You): test it in a repo. The test only feeds text to the hook and runs no push:

  ```sh
  echo '{"tool_input":{"command":"git push origin HEAD:main"},"cwd":"."}' | node "$HOME/.claude/crew-tools/guard.mjs"; echo "exit $?"
  echo '{"tool_input":{"command":"git push origin my-branch"},"cwd":"."}' | node "$HOME/.claude/crew-tools/guard.mjs"; echo "exit $?"
  echo 'not json' | node "$HOME/.claude/crew-tools/guard.mjs"; echo "exit $?"
  ```

- Expect: the first prints `CREW guard: BLOCKED: a push to the default branch or a tag is top level ...` and `exit 2`. The second prints `exit 0`. The third prints `CREW guard error, call blocked (fail closed) ...` and `exit 2`.
- If not: check the file path and that `node --version` works in your shell.

The hook blocks these calls with exit code 2. Each block prints the reason, a "Why" line and an "Instead" line; a block on a top-level action says that a person must do it.

- Tag creation, a push of a name such as `v1.2.3`, and `npm version` without `--no-git-tag-version`.
- `gh release create/upload/edit`, npm, pnpm or yarn publish, and `release` scripts.
- Force pushes, `--tags`, `--all`, `--mirror` and `+ref` pushes.
- A push to a top-level branch: `HEAD:main`, `refs/heads/master`, or a bare push or `push origin HEAD` while main is checked out.
- A merge or pull while main is checked out, also after `git switch main &&` in the same command.
- `gh pr create` without a non-default `--base`, and `gh pr merge` when the PR base is top level. No answer from `gh pr view` means blocked.
- The same git and gh commands behind an environment prefix (`FOO=1 git ...`, `env`, `sudo`), git global options (`git --git-dir=x push`, `-C`, `-c`), a single `&`, a subshell, `$(...)`, backticks, `bash -c`, `sh -c`, `eval`, a full path such as `/usr/bin/git`, and wrappers or keywords in front of the command (`timeout`, `xargs`, `doas`, `watch`, `then`, `do`). Quotes and backslashes inside a word are joined first, so `ma'in` counts as `main`, and `$'ma\x69n'` is decoded too. A command word that holds a variable or wildcard (`$CMD push`) is blocked. Every git or gh word in a segment is checked, not only the first, and a nested `sh -c` never hides the rest of the segment.
- `gh api` calls that write, except new issues, issue labels and assignees, issue and PR comments (and edits of a comment), reviews, requested reviewers, review replies and reactions, and a graphql query whose mutations are all on the safe list in `guard.mjs` (resolve a review thread, add a comment or review, add a reaction, labels, create an issue). Reads always pass.
- MCP tools that merge a pull request, create a release or a tag, delete a branch, open a pull request without a non-default `base`, or write files to the default branch (or without a `branch`).
- A ref, base or branch that holds a variable or wildcard (`$B`, `ma*`, `{main,work}`), because the hook cannot know its value. Any git command that is not on the allowed list in `guard.mjs` (this covers aliases, plumbing such as `send-pack`, and unknown names), `-c alias.x=...`, `--config-env` with an alias, and git environment overrides such as `GIT_CONFIG_COUNT=1` or `GIT_DIR=...` anywhere in the command (also `export`, `$env:` and `Set-Item env:`), and so are `GIT_PAGER`, `PAGER`, `EDITOR`, `VISUAL` and the git editor, askpass and external-diff variables. `PAGER=cat` passes. `gh api` passes when it reads, or writes only what the `gh api` bullet above allows; unknown options are blocked.
- A shell that reads its commands from input (`bash <<< "..."`, `| bash`, a bare `bash`, `sh -s`, `bash < file`, `/dev/stdin`, `/dev/fd/*`; ksh, fish, csh and tcsh count like bash), `eval` of text computed at run time, and a process substitution given to a shell. A backslash before the line end is joined first, so a command cannot be split across lines.
- `git config` writes, and `--config-env`, and `-c` for any setting that is not on the safe list in `guard.mjs` (`user.name`, `user.email`, `color.*`, `advice.*`, and a few display settings of `core`, `diff`, `log` and `status`). A bare `git push` is checked against `remote.*.push`, `push.default` and the upstream branch.
- Git options and commands that run a program: `--upload-pack`, `--receive-pack`, `--exec`, `--extcmd`, `rebase -x`, `submodule foreach`, `bisect run`, `grep -O`, `-u` for clone, fetch, pull and ls-remote, and `clone --template`. Git accepts an unambiguous abbreviation of a long option (`--upload-p`), so every prefix of these options is blocked too. `difftool` and `mergetool` are not on the allowed list.
- A variable or wildcard in front of `push`, `merge`, `tag` or `publish` (`sudo $G push`), and a `$'...'` word with an escape that is not decoded exactly.
- Reading a secret file in Bash: `.env` files, `*.pem`, `*.key`, `*.token`, `secrets/`, `credentials` files, `.git-credentials`, `.netrc`, `~/.ssh`, `~/.aws` and `~/.config/gh`, with readers such as `cat`, `less`, `grep`, `cp`, `curl`, `source` or a `<` redirect, also through quotes inside the name and a wildcard that can match such a file (`.e*`, `*.pem`). A plain `*` passes.
- A branch that cannot be read (`git rev-parse` fails) when a push, merge or pull needs it.

Everything else passes: commits, work-branch pushes, and merges and PRs between non-default branches.

The hook does not see these:

- A script that runs git inside (the hook cannot read the script), and a command stored in a variable. The code given to `python -c`, `node -e` and the like (python, node, ruby, perl, psql and php) is not read either.
- A release build under a script name that `RELEASE` does not match, for example `npm run build:release`. pattern.md SAFETY forbids release builds, so add such script names to `RELEASE`.
- A secret read through a tool that is not in the reader list, or a path that the secret patterns do not name. `.npmrc` and `.pypirc` are not on the secret list either. Treat the secret check as a filter. The sandbox and the deny rules of A7 are the real enforcement, and the hook is not a sandbox.

The hook checks each command segment (split at `&&`, `||`, `;`, `|`, `&` and newline) from its start. The text of a heredoc and a quoted line are data, not commands, so a git push inside them is not checked as one (secret names in them still are). A `cd` to a literal folder moves the folder the branch is read from; a `cd` it cannot resolve blocks a later push, merge or pull.

Branch protection on main stays the backstop. If the user names another top-level branch in STATE (a section of `.crew/state.md`), add it to `TOP` in `~/.claude/crew-tools/guard.mjs`. `TOP` applies to every repo on the machine, and a skill update overwrites the file, so repeat the edit.

### A9. Routing test

- Do (You): in a session, send `Use the Explore agent to find where the main entry file of this repo is`, then `Use the inspector agent to review the last commit`.
- Expect: `/tasks` lists both subagents with their model (Explore on Haiku, inspector on Opus), and `/usage` shows tokens for both models.
- If not: check the `model` field of the agent file. Claude Code can show the requested model instead of the served one (Issue #43869), so the `/usage` numbers are the stronger signal.

Run this test again after every Claude Code update or model change. Also run `/doctor` (Expect: no error lines), and make sure that CLAUDE.md, the agent files and the skills name no stale model, because sidecars inherit the project CLAUDE.md.

### A10. Session check once

- Do (Agent): run `node "$HOME/.claude/crew-tools/session-check.mjs"` once in any git repo (A8 installed it). Outside a repo it reads only the user settings.
- Expect: `environment ready for AFK: yes` if you want mode 3.
- If not: the line names what is missing. Repeat A7 or A8.

### A11. Board (optional)

Optional: skip it to save tokens. CREW needs no board rules without it, and `pattern.md` does not mention the board. The board is a local kanban page (English UI, icons instead of labels) that shows the tasks of the current repo. The pilot writes `.crew/board.json` with a small CLI, and a Node server serves the page (one server per repo, see below). The background is the PlayStation 3 XMB wave with particles on a month-colored gradient (the palette button picks another color set), vendored from an MIT project (see `board/xmb/README.md`). It moves only while a task is in progress. Without WebGL2 you get the plain gradient. The page is read only, for monitoring: you can search with typo tolerance (`/`) and open a card for details, but you cannot move, start or delete anything. Only the pilot, through the CLI, writes the board. The question-mark button (or `?`) opens a help window that explains every icon and shortcut.

- Do (Agent): copy the folder `board/` from the installed skill folder to `~/.claude/crew-board/`. It holds `board.mjs` (CLI), `store.mjs`, `server.mjs`, `index.html`, `fuzzy.mjs`, `wave.mjs` and the folder `xmb/`. Then run `node "$HOME/.claude/crew-board/board.mjs" add smoke test && node "$HOME/.claude/crew-board/board.mjs" rm smoke` in a temporary folder (run `cd "$(mktemp -d)"` first), so no `.crew/` is left in a repo.
- Expect: both commands exit 0 and `.crew/board.json` exists. Each repo runs its own server from this shared install: it takes the first free port from 6787 up and writes its address to `.crew/board.url`, so several repos can show their boards at the same time. A second start in the same repo prints the address of the running board. Nothing is copied into the repo: the board's code is shared and read only, and only the data lives in `.crew/`. `CREW_BOARD_PORT` fixes the port.
- If not: Node 18 or later is required. Check `node --version`.
- Do (Agent, once per repo that wants the board): append this line to the project `CLAUDE.md`: `CREW board is on: at session start run node "$HOME/.claude/crew-board/server.mjs" in the background, and after each state.md update mirror the tasks with node "$HOME/.claude/crew-board/board.mjs" (setup.md A11 CLI), log each advisor consult with ask <id>, when the plan track starts (before G1) run consults 0 and add the card PLAN. While background agents run, call node "$HOME/.claude/crew-board/board.mjs" touch at least every 8 minutes, and tag their card agent. Before a card goes to issues, write the reason with field <id> issue <text>. Fill the card fields what, where, why and effect with `field <id> <name> <text>`, and add a diagram when it helps.`
- Expect: the next session mirrors its plan steps to the board. To turn the board off, delete that line.

Card detail (the third `add` argument, or `detail <id> <text>`): written for a reader with ADHD, max 8 lines, no preamble. Line 1 is the goal or the next action. Then at most 5 numbered steps or the done criterion. Plain, matter-of-fact words. If the task has a flow or a connection between services (for example client, API, queue, database), add a small ASCII diagram in a fenced block (three backticks), max 8 lines, boxes and arrows.

CLI, run in the repo root: `node "$HOME/.claude/crew-board/board.mjs" add <id> <title> [detail]`, `set <id> backlog|progress|review|done|issues` (a card goes to `issues` only after its reason is written with `field <id> issue <text>`; the board shows it on the card and in the details, and it is dropped when the card leaves `issues`), `tag <id> <text>` (for example `sidecar`, `lane` or `agent`; a card in progress with the tag `agent` marks a running background agent), `detail <id> <text>`, `field <id> what|where|why|effect|diagram <text>` (`-` as the text reads it from stdin, so a long text or an SVG needs no shell quoting; empty text clears the field), `touch [id]` (a heartbeat: it refreshes the update time of the board, and of the card if you give an id, and changes nothing else), `consults <n>` (set the total), `ask <id>` (one advisor question: +1 on the card and on the total; run `consults 0` and add the card `PLAN` when the plan track starts, before the G1 question), `rm <id>` and `prune` (removes all done cards, so the file stays small). Card content: the page shows only what is on the card, so write enough for a reader who has no other file. Give every card these fields: `what` (the kind, for example Bug, Risk, Task or Question, and one sentence on what it is; the card shows it under the title), `where` (files, lines or the part of the system), `why` (the cause of an issue, or the plan line that the step serves), and `effect` (what happens to the user or the app for an issue; for a step, what it builds and its done criterion). Add `diagram` when a flow or a relation shows more than words: an SVG with dark lines on a transparent background (it starts with `<svg`), or plain text. Each text field holds at most 600 characters, the diagram 8000. Keep `detail` for notes that fit no field. A card with status `issues` shows in the In progress column with a red warning icon. The page shows Stale only when nothing was written for 10 minutes, a task is open, and no `agent` card is in progress; `CREW_BOARD_STALE_MS` (milliseconds, set for the server) changes the 10 minutes.

Small tasks and code references (the board stays read only):

- A card can hold small tasks: `sub <id> <title> [file:lines] [note]` adds one (title up to 200 characters, note up to 600, at most 50 per card), `rmsub <id> <n>` removes the n-th. The `file:lines` form is `src/a.ts:12` or `src/a.ts:12-20`; the same form inside the text of a card (issue, what, where, why, what happens) or of a note becomes a button too.
- A card opens in a window that you can move and resize (several can be open); it has the tabs Overview, Code and Ask, and on a narrow screen it is one page and the lines open under the reference. The Code tab lists every reference of the card (from its texts and the small tasks) as an entry that opens and closes; an entry shows the cited lines with five lines around them, the cited lines highlighted. A click on a reference in the Overview goes to the Code tab, closes the other entries and opens only that one.
- The server answers `GET /file?path=<file>&from=<n>&to=<n>&at=before|now` for this, read only. `at=before` (the default of the page) reads the committed version with `git show <ref>:<file>` (no shell), where the ref is `HEAD` or the value of `CREW_BOARD_BASE`, so the preview shows the state before the work that is not committed yet and not the finished solution; `at=now` reads the file as it is. A new file has no earlier version and says so. Line numbers can differ between the two versions, and when the work is already committed, `before` shows it, so set `CREW_BOARD_BASE` to the commit or branch the work started from. It serves only text files inside the repo (a symlink that leaves the repo is refused), at most 300 lines and 1 MB per file, and never a secret file (`.env`, keys, tokens, credentials, `.git`, `.ssh`, `.aws`). The Host check still applies.
- Ask works by copying: each small task and the card have a button that copies a question with the card id, the small task, its lines and the plan. The board sends nothing and has no write route.
- Optional board reader: an agent file `board-reader.md` (cheap tier, effort low, tools Read, Grep and Glob only) that answers a question about a card or small task from the cited lines and `.crew/plan.md`. Its prompt: answer in at most 15 lines, cite file:line for every claim, quote the decisive line word for word; with no quote there is no answer, reply `ESCALATE: <why>` so a stronger model takes over; never edit, never read secret files; when asked, draft the missing card fields `what`, `where`, `why`, `effect` (600 characters each) for the main session to review. Whether the cheap tier is enough is open: a test with 20 real questions from past cards decides (it must reach 18 of 20 with correct quotes, otherwise only `what` and `where` questions stay on the cheap tier). Until that test ran, treat the cheap tier as provisional. The agent file is not part of the session check.

### A12. State helper

- Do (Agent): copy the folder `tools/` from the installed skill folder to `~/.claude/crew-tools/` (A8 did this already; do it again after a skill update, and then also redo A11 and compare the pattern text from B1 with `pattern.md` and `pattern-plan.md`). Then run `node "$HOME/.claude/crew-tools/state.mjs" lines` in any repo.
- Expect: it prints `0/40`, or the line count of the current `.crew/state.md`.
- If not: Node 18 or later is required. Check `node --version`.

Commands, run in the repo root: `set NEXT "step 4"` replaces a section, `add OPEN "line"` appends one, `rm OPEN "text"` removes lines that contain the text, `consult G1 "answer"` logs an advisor question as `G1 2`, `show [KEY]` prints a section or the file. One line per entry, and the file stays within 40 lines. A call costs about 40 tokens; rewriting the file costs about 700.

## Part B: once per repo

### B1. Pattern in the project CLAUDE.md

- Do (Agent): append the full text of `pattern.md` from the installed skill folder to the project `CLAUDE.md`. Do not reword it. Also copy `pattern-plan.md` and `templates.md` from the same folder to `.crew/` in the repo; the plan track reads them. The folder is `~/.claude/skills/crew/` after `npx skills add ... -g`, or `.claude/skills/crew/` in the repo after an install without `-g`. Pointer variant: commit `pattern.md` as `.crew/pattern.md` (next to `.crew/pattern-plan.md`) and add one line to `CLAUDE.md`: "You are running the CREW pattern: read .crew/pattern.md in full at session start - it is binding."
  Use the full text by default. Use the pointer variant if you want `CLAUDE.md` to stay short.
- Expect: `CLAUDE.md` contains the words "You are running the CREW pattern" (full text or pointer line), and `.crew/pattern-plan.md` and `.crew/templates.md` exist.
- If not: the bootstrap line (A6) reports "CREW pattern not active in this repo" in the next session.

### B2. Check hooks

- Do (Agent): add the three hooks to the committed `.claude/settings.json`, with the repo's own lint, typecheck and test commands from its README or CI file. If the file already has hooks, add these entries to the lists. The hooks run for everyone who uses Claude Code in the repo. The layout:

  ```json
  {
    "hooks": {
      "PostToolUse": [ { "matcher": "Edit|Write", "hooks": [ { "type": "command", "command": "<lint and typecheck of the changed file> || exit 2" } ] } ],
      "TaskCompleted": [ { "hooks": [ { "type": "command", "command": "<tests of the changed area> || exit 2" } ] } ],
      "Stop": [ { "hooks": [ { "type": "command", "command": "[ -z \"$(git status --porcelain)\" ] && exit 0; <full suite and typecheck> 1>&2 || exit 2" } ] } ]
    }
  }
  ```

  - PostToolUse runs after each Edit or Write. The hook reads the changed path from the JSON on its stdin (`tool_input.file_path`), for example `f=$(node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).tool_input?.file_path||''))"); [ -z "$f" ] || npx eslint "$f" || exit 2`.
  - TaskCompleted runs when an agent marks an item of its task list as done. It needs Claude Code v2.1.290 or later. Use for example `npx jest --changedSince <base>` or `pytest --ff`.
  - Stop runs when the pilot finishes a reply. Claude Code stops this loop after 8 blocks in a row. The `git status` test skips the suite on a clean tree, so Stop checks uncommitted work only; committed work is checked by TaskCompleted and CI. If the full suite takes minutes, run a fast subset in Stop and leave the full suite to TaskCompleted and CI.
  - Example for a Node.js repo with TypeScript: PostToolUse `npx eslint "$f" && npx tsc --noEmit`, TaskCompleted `npm test`, Stop `npm test && npx tsc --noEmit`.
- Do (You): run `/hooks` and make sure that the three hooks are listed. Then ask the agent to add a lint error to one source file, for example an unused variable.
- Expect: the hook blocks, the agent gets the error text, and it fixes the file. Afterwards `git diff` shows no change in that file.
- If not: make sure that the command ends with `|| exit 2`. Exit code 1 does not block, and the task counts as done anyway.

Rules for the hooks:

- Repo without lint and tests: install the hooks anyway and let them run a smoke test or an assertion script that the pilot adds in the same task as a normal tracked file (not under `.crew/`, which is never committed). Hook command:

  ```sh
  test -f scripts/check.sh || { echo 'scripts/check.sh missing - create it (smoke test/assertion script)' >&2; exit 2; }; scripts/check.sh || exit 2
  ```

  The two statements are separate on purpose. In the form `A && B || C`, a failing `scripts/check.sh` runs the "missing" branch, which hides the script's own stderr.
- The script covers the completion criterion of the plan step and prints what it checked. A trivial or empty script does not count as a check. The pilot updates it when the criterion changes.
- If a check fails and then passes without a code change, it is flaky. List it in ASK (a section of `.crew/state.md`), and do not report done until you decide. Never count it as a pass.
- On Windows, hook commands run in Git Bash, so POSIX (Unix shell) syntax works. Without Git Bash, Claude Code falls back to PowerShell and the POSIX commands fail. Install Git for Windows, or set `"shell": "powershell"` on the hook and use PowerShell syntax.
- CI parity: every check that runs in CI also runs locally in the same form, for example with pre-commit or lefthook (tools that run checks at commit time) and `act` (a tool that runs GitHub workflows locally). A check that runs only in CI is a slow first loop, not a backstop.

### B3. Work files out of git

The whole `.crew/` folder is local work state, not project history, so it is never committed (pattern-plan.md REPO-TRUTH).

- Do (Agent or you): run this once per clone. It also works in worktrees, and a second run adds no duplicate lines:

  ```sh
  f="$(git rev-parse --git-path info/exclude)"; for p in .crew/; do grep -qxF "$p" "$f" 2>/dev/null || echo "$p" >> "$f"; done
  ```

- Expect: `git status` does not list `.crew/state.md`, `.crew/plan.md`, `.crew/board.json`, `.crew/rounds/` or `.crew/scratch/`.
- If not: run the command in the repo root.

### B4. Commit

- Do (Agent or you): commit `CLAUDE.md` and `.claude/settings.json` on a work branch. The files in `.crew/` are not committed: the plan track needs `.crew/pattern-plan.md` and `.crew/templates.md` (B1) in every clone, and so does the pointer variant with `.crew/pattern.md`. You merge it into the default branch, because that is top level.
- Expect: `git status` lists no file under `.crew/`.
- If not: run B3 again.

## Part C: every session

### C1. Session check

The pilot runs this at every session start. Its result fills the picker line "environment ready for AFK: yes/no". It is read-only, and it runs only the installed file `~/.claude/crew-tools/guard.mjs`: never a path named by a repo's settings, and only user-level settings can register the guard. It reads the deny rules, the ask rules, the guard hook and the sandbox from the user and project settings. It does not read managed settings.

- Do (Agent, at every session start): in the repo root, run `node "$HOME/.claude/crew-tools/session-check.mjs"` (A8 installed it). The command works in Git Bash and in PowerShell.
- Do (Agent, at every session start, after the check): start the board in the background from the repo root with `node "$HOME/.claude/crew-board/server.mjs"`. It prints `board http://127.0.0.1:<port>` (the first free port from 6787) or, when this repo's board already runs, `board already running <address>`. The address is also in `.crew/board.url`. If it prints `ports ... busy`, say that in 1 line and ask the user. Skip this line unless the project `CLAUDE.md` has the line `CREW board is on`.
- Expect: three lines, for example `deny 12, ask 0, secrets rule true, git guard true, sandbox true`, `environment ready for AFK: yes` and `part A complete: yes (agent files 7/7)`.
- If not: `secrets rule false` means no `Read(**/.env...)` deny rule exists (A7 step 1). `git guard false` means A8 is missing, or the guard did not block the sample push (the script runs it once with a sample push and a harmless command). `(no Bash sidecars)` means no sandbox: mode 3 runs without Bash sidecars.
- Repos with browser tests: run the smallest browser test file once. A missing-browser error turns the line into "no (browser missing)". A browser download (for example `npx playwright install chromium`) runs only after the user's yes.

### C2. Clean up after done

Run after the DONE-CHECKLIST passed. Goal: nothing of this task is left that nobody needs.

- Candidates: every worktree and sidecar or lane branch named in SIDE, and the files of this task in `.crew/`.
- A worktree is deletable only when all hold: its entry is `verified` and merged (or its branch has no commit that is not in the target branch); `git -C <path> status --porcelain` prints nothing; no sidecar or lane is still using it.
- Do (Agent or you): `git worktree remove <path>` without `--force`, then `git worktree prune`. A worktree that git refuses to remove stays, with the reason in ASK.
- Local branches of removed worktrees: `git branch -d <name>`, which refuses an unmerged branch. A branch deletion is a G4 (c) action: in modes 1 and 2 list the names in one line and ask; in mode 3 skip it and put it in ASK.
- Files: after the user has seen the final report (the logs are the evidence for G3), run `node "$HOME/.claude/crew-tools/state.mjs" done`, then delete `.crew/scratch/`, the files in `.crew/rounds/` except `state-*.md`, and `.crew/plan.md`. Keep `lessons.md`, the pattern files and `board.json`.
- If the board is on, run `node "$HOME/.claude/crew-board/board.mjs" prune`: the page cannot remove done cards.
- Finish with `git worktree list` and `git status --short`. Report one line: removed, kept and why.

## Remove CREW

- From a repo: delete the pattern (or the pointer line and `.crew/pattern.md`) from `CLAUDE.md` and the three hooks from `.claude/settings.json`, and commit. In each later session in that repo, the bootstrap line asks: reply that you accept a session without CREW.
- From the machine: restore the backups from A2. The restore also removes settings that you changed after A2, so compare the files first. Then delete the A5 agent files in `~/.claude/agents/` (`inspector.md`, `prober.md`, `sidecar.md`, `sidecar-complex.md`, `sidecar-lite.md`, `reviewer.md`, `Explore.md`) unless the backup has a file of the same name, and delete the folders `~/.claude/crew-board/` and `~/.claude/crew-tools/` and the bootstrap line in `~/.claude/CLAUDE.md`. Last, delete the skill folder `~/.claude/skills/crew/`.
