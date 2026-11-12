# CREW Setup (one-time, user-level)

Read only by the first session (block A rule: "SETUP: one-time, see setup.md"). Once per machine.

1. Read the current official docs: opusplan model setting, advisor tool, custom subagents (model, effort, tools, isolation fields), worktrees (baseRef), prompt caching, /tasks + /usage + /statusline.
2. Back up settings + agent files before any change.
3. Apply at user level:
   - settings: `model: "opusplan"` (Opus plans in plan mode, Sonnet executes).
   - settings: `advisorModel: Fable` (Fable 5.2: v2.1.321+, Fable access; some plans have a one-time billing consent - show it BEFORE applying. There is no cap setting for advisor calls - the cap of 5 lives in the pattern rules + the consult log in HANDOFF.md OPEN).
   - settings: `"worktree": { "baseRef": "head" }` (otherwise the sidecar worktree branches from the default branch instead of the current HEAD - stale tree without main-line commits).
   - Agent file `Explore`: `model: haiku`, `effort: low`, tools: Read, Grep, Glob (read-only like the builtin; Write/Edit denied; Bash only if lookups need it) - overrides the built-in Explore, which would otherwise inherit the main model.
   - Agent file `inspector`: `model: opus`, `effort: high`, tools: Read, Grep, Glob (no Bash, no Write/Edit - read-only is tool-level enforcement; running tests stays a pilot duty). Body: "Diff reviewer. Invoke after a completed work chunk or when the user says CHECK. Review the diff against the plan step's acceptance criterion and file list. Return PASS or ISSUES with concrete findings (file:line). Makes no code changes."
   - Agent file `sidecar`: `model: sonnet`, `effort: medium`, tools: Read, Grep, Glob, Write, Edit, Bash - simple fixes.
   - Agent file `sidecar-complex`: `model: opus`, `effort: high`, `isolation: worktree`, tools: Read, Grep, Glob, Write, Edit, Bash - complex/multi-file/architectural fixes (own branch; the merge actor is the pilot after INSPECTOR-PASS, never the inspector).
   - Configure the statusline so context usage is visible (e.g. /statusline on current_usage) - the basis of the 50 % rule.
   - If needed: `CLAUDE_CODE_SUBAGENT_MODEL` in the env block of the settings (documented way) or via shell env.
4. **PATTERN PERSISTENCE:** the committed project CLAUDE.md contains block A (or a pointer line to it). Every new session in the repo starts with the pattern active; manual pasting stays the fallback for one-offs outside the repo.
5. **USER-LEVEL BOOTSTRAP (catch-net for unpatterned sessions):** the user-level CLAUDE.md gets one line: "If the project CLAUDE.md of the current repo does not contain the line 'You are running the CREW pattern': state 1 line 'CREW pattern not active in this repo' and ask the user - commit block A to the project CLAUDE.md, or explicitly accept an unpatterned session. Pattern commands (CHECK, HANDOFF STOP, RESUME, gates, caps) are never executed without block A in context."
6. **Routing verification with evidence:** run one trivial scout and one inspector call; cite the /tasks model lines AND the /usage "Usage by model" attribution. /tasks may show the requested instead of the served model (Issue #43869) - attribution numbers are the stronger signal. No evidence = not verified. Re-run after every Claude Code update.
7. Show every change as a diff; apply only after user confirmation.
