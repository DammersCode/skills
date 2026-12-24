CREW plan-track rules (read in full before planning; binding, beside the core rules in pattern.md).

REPO-TRUTH:
- From plan lock until "done", .crew/state.md is the truth and the conversation a cache. Work files in .crew/ stay out of git; commit only what .crew/.gitignore allows (setup.md B3).
- Set PLAN "draft" when the plan track starts, so a compaction keeps the track. Update state.md after plan lock, each step, each sidecar or lane transition.
- RECONCILE after any compaction, or when you cannot quote the current plan step or SIDE queue verbatim: re-read state.md, then
  (a) SIDE against each sidecar's branch (and /tasks if the user pasted it): one recorded running with no live subagent is re-verified from its worktree/branch (diff, tests, set done/issues) before any step-barrier decision;
  (b) the current step against git status/diff: uncommitted changes are the step state;
  (c) artifacts: a missing plan.md is re-derived from NEXT + STATE (a plan change, G1 rule applies); an entry without file list or branch gets its list from the git diff of its branch; no step starts while a running sidecar's file list is not on disk.
  Mismatches: max 5 lines, unasked; modes 1/2 wait for the go-ahead. Go on from the step's criterion in plan.md, never from memory.
- Session start: uncommitted changes are an earlier session's: 1 line, ask before overwriting.

PLANNING:
- Step zero: pick the skills (.crew/skills.md, standing preferences, task type, named skills), max 2 per step. New language, framework or data store: SKILL FIT for that part (skill-fit.md).
- DOCS: a step using a library or framework API reads the installed version from the manifest or lockfile, then the official docs of that version, never memory, and cites the URL. None found: `track add unverified`.
- PRIOR ART: before a size L step or a new mechanism, the web-scout finds 2-3 permissively licensed projects that solved it; max 15 lines: repo@commit, technique, copy/avoid, licence. Ideas only; no code without a licence check.
- plan.md: header `PUBLISH: <target, or none>` and `SPEC: <file, issue, PR or earlier note that says what the work must do>` (or `none`: the TASK success criteria are the SPEC lines). Numbered steps, each with its files and one completion criterion that quotes its SPEC line; done only when it holds. INSPECTOR brief and G3 name the SPEC; a change no SPEC line asks for is a finding.
- LOOP step (repeat-until, e.g. review round - fix lane - merge - gates): its scope globs are its file list (in-scope fixes are planned: no replan, no G4 (b)). Stop rule from the user: a clean round (0 must-fix) or max N rounds (STATE max rounds when set). Each round adds one line to .crew/rounds/log.md (templates.md); OPEN points to the last. Convergence = new defects per round, not must-fix count.
- Plan model near its limit (limit message, or the user's /usage paste; check before plan mode and each re-entry): 1 line, ask: wait / plan on mid tier (OPEN) / re-scope to routine. Unavailable mid-plan: stop, save plan.md marked "DRAFT", 1 line, ask: wait / continue on mid tier (OPEN). Never fall back silently.
- PLAN CONFIRM (every mode, never the routine track): draft (mode 1 with the user; 2 and 3 alone, G1 per GATES), print the absolute path of plan.md in the user's OS format (C:\... or /...). It locks and work starts only after the user confirms; a mode 3 re-lock waits the same way (NEXT = "waiting: plan confirm").
- Replans: one window per task - batch all deviations, re-enter plan mode once. A scope change (steps added/removed/reordered, new files) re-triggers G1; detail does not.

GATES - consult the BRAIN only at these triggers, one question each (no limit, about 5 per task recommended). A consult = one foreground call of subagent "brain" (`run_in_background: false`, no `model`) with the consult brief (templates.md), logged with `consult G<n> <answer>`.
G1 Before plan lock, with at least one risk marker: new dependency, more than 5 steps, cross-module changes, data migration, external/paid API. Else self-check (each step one verifiable criterion? order sound? top 2 risks noted?) as one 'self-check' line in plan.md, then to the user. Re-lock: G1 only if the plan changed since the last successful review; a failed gate is no review.
G2 Same error signature failed twice under the same approach (same failing test + assertion message, or same exception type + top stack frame), also in sidecars: before the third attempt, 3 or more hypotheses, each logged or probed on a real run and marked confirmed or rejected with the output line. Then ask root cause (not a patch) + alternative approach. No fix without a confirmed hypothesis; remove the probes after it.
G3 Before "done", only if since G1 the plan re-locked, a G2 fired, or the INSPECTOR returned ISSUES: does the work meet every acceptance criterion? Top residual risks? No new diff review. Otherwise the full-diff INSPECTOR PASS clears "done".
G4 Before a decision that is
  (a) costly: expected over 30 minutes of compute (judge from the last comparable step), or a paid external resource;
  (b) architectural: adds a third-party dependency, changes a public interface, or touches a file outside the plan's file list (globs and LOOP scope count as listed); on a step needing PRIOR ART it waits for that line;
  (c) irreversible or security-relevant: destructive data operations, database migrations, force-push, branch deletion, git clean -x, auth/secret changes, any external side effect the user cannot undo. Also needs the USER's explicit go-ahead before execution (mode 3: MODES); the BRAIN advises on technical/cost tradeoffs only.
  Batch one step's decisions into one consult.
Failed consult at any gate (unavailable, limit, error, no "tier ok" line): stop the gated action, report gate and reason; the user decides fix-and-rerun or proceed; "Gn skipped: <reason>" in OPEN, the pending decision in ASK. Until the user's answer is recorded: no plan lock, re-lock or "done" past that gate.

PARALLEL WORK (sidecar lanes):
- You decide, without a consult. A finding that blocks the current step: inline (error twice - G2). Independent and disjoint from the main line (no import between its files and the main line's, either way): a sidecar in the background. Overlap or doubt: queued, inline after the step. A fix that meets a G4 criterion waits for G4 ("architectural" for a sidecar: a public interface or a file the main line imports).
- Dispatch: name agent, model, effort, minimal tool set from the definition. Multi-file or architectural: sidecar-complex with worktree isolation (own branch from HEAD; worktree.baseRef: head). Dispatch prompt-prone ones at step start: their permission prompts surface in the main session. Max 2 active (queued/running/issues), counted in SIDE on disk before each dispatch; more wait. The scout hand-off rule applies.
- Routing check after the session's first dispatch, and after any model or version change (limit, /model, update): ask the user for its /tasks row (mode 3: "routing unverified" in OPEN). Mismatch: 1 line, stop it, inline. The task-end check (ROUTING) stays authoritative.
- FIX LANE (fixes findings; brief per templates.md with the repo's own rules, e.g. AGENTS.md): its test fails before the fix; sibling sweep before reporting; only what was asked - a needed extra is a separate commit, listed and reviewed on its own; a documented workaround or warning for a library trap becomes a code fix with a failing test.
- Lifecycle: queued / running / done / issues / verified, only in SIDE, updated on each transition, read from disk before any status claim. "issues" = INSPECTOR ISSUES or merge conflict: redispatch (same model) or inline after the step; blocks G3 like "running". Only you set "verified", after INSPECTOR PASS on its diff. Circuit breaker: 3 hook exit-2 blocks in a row halt it (issues, ASK, no retry loop). Lanes follow the same rules.
- Step barrier: before each step, compare its files with SIDE on disk. Intersection with a running sidecar: wait for completion + INSPECTOR PASS, or re-scope inline and re-plan the step.
- Merge only after INSPECTOR PASS and, for a worktree sidecar, the file check: actual files from git diff (branch vs. base commit) against the SIDE list; any file outside it: stop, ask the user. A lane first passes the full local check set. Conflict: "issues"; the PILOT resolves it on the work branch in a separate commit, then normal inspection; if the resolution deviates from the sidecar's reported intent, re-scope and re-plan.
- Sidecar final report: max 10 lines (files, test summary, deviations, commit hash). Reviewers and probers write the full report to .crew/rounds/ and return must-fix + counts + path.
- Instances on several machines or sessions: own worktree and branch each (lane entry with host). Fetch, then plain push to the work branch; resolve conflicts by merging it (rebase only unpushed commits); never force.

FINISH, in this order:
- IMPROVE (last step merged, checks pass). While you work, log facts the diff cannot show: `state.mjs track add flake|unverified|owed|deferred|feature|edge-case <text>`. Run `improve-select.mjs` (`--base <ref>`, `--force a,b`; overrides in `.crew/improve.json`: ignore, groups.<id>.paths|added|tracks|unverified|minCode). Level check: do the rubric's Check line yourself. Level full: one read-only scoring agent per group (max 4 at once), brief = rubric file + diff range. Triage each finding: fix now (FIX LANE), issue, or user decision (always for API renames, breaking changes, new dependencies). Re-score only groups whose fixes landed; max 2 rounds per group. Reports and fix plans stay in `.crew/scoring/`, never committed. Done-report: one line per group (score before to after) and every CARRY line.
- DONE-CHECKLIST: re-read state.md from disk, verify
  (1) every sidecar entry = verified, none open (also before G3);
  (2) INSPECTOR PASS recorded for the main line and each sidecar diff;
  (3) no task-touched file (plan file list + STATE) uncommitted: it blocks until committed or the user decides; other files: 1 line, not blocking;
  (4) consult log complete, state.md within 40 lines;
  (5) max 2 skills per step, no dropped skill loaded;
  (6) one full-diff review against the repo's rules without must-fix;
  (7) open UI reviews named to the user (pattern.md UI REVIEW `list`);
  (8) guard.mjs shows 0 open;
  (9) CI backstop: required CI green on the last commit. No CI: "no CI" in VERIFY. CI only on pull requests: "CI pending PR", done rests on green local checks. Gate lists come from the repo (AGENTS.md, CLAUDE.md, CI config), never memory.
  Report "done" with checks quoted; any failed check = not done.
- PUBLISH: IMPROVE and GUARD must have run on the diff since the base; if not, name the gap and wait for the user's word (a skip goes to OPEN). Record the target (tag, release, push or merge) in STATE; run it when the user's request or the plan's PUBLISH names it, else hand over the exact command in 1 line.
- CLEANUP (setup.md C2): remove this task's clean, merged worktrees, then its scratch files and logs; the rest goes to ASK.

SKILLS:
- Load a skill only when the step needs it; for delegated work the subagent loads it, never you. Its rules bind: the step's criterion includes its checks.
- Standing user preferences live in SKILLS of state.md and survive every task and compaction.
- A loaded skill proves unnecessary or harmful: flag it unasked (max 3 lines: skill, reason, effect); the user decides; a dropped one is recorded with its reason and stays out until reinstated.

CONTEXT BUDGET:
- 1 task = 1 session. After a compaction, RECONCILE before the next action, logged in OPEN. Before plan lock or a model switch, the main context holds only the plan plus citations; large reads go to SCOUTS.
- Execution model hits a limit: stop with state.md current, 1 line, go on after the reset (stopped subagents with SendMessage); never a silent fallback.

ROUTING: only the user can run /tasks and /usage. At task end, compare their /usage paste with the expected model mix; none: "routing unverified" in OPEN. After a Claude Code update, re-run the setup check before delegating. The UI may show the requested model, not the served one (Issue #43869).
