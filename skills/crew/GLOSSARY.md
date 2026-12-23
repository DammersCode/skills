# CREW glossary

Every CREW term in one sentence. "Used in" links to the place that shows the term in context. [setup.md A4](setup.md#a4-tier-map-and-user-settings) maps the model tiers to models.

| Term | Meaning | Used in |
| --- | --- | --- |
| Advisor | The read-only subagent `brain` on the advisor tier (Fable). It answers one question at a gate and writes no code. | [README: who does what](README.md#who-does-what) |
| AFK | "Away from keyboard": mode 3, in which the pilot runs the confirmed plan alone, and stops with the open decision in ASK when a limit is reached or an irreversible or security-relevant action comes up. | [README: modes](README.md#the-three-modes) |
| Agent file | A file `~/.claude/agents/<name>.md` that sets the model, the effort and the tools of one helper. | [setup.md A5](setup.md#a5-agent-files) |
| API | An interface that code calls, such as a web service. | [pattern-plan.md](pattern-plan.md) (GATES, G1) |
| ASK | The section of the state file that holds the open questions and pending decisions for you. | [templates: state file](templates.md#state-file-crewstatemd-max-40-lines) |
| Auto mode | An optional Claude Code mode that approves tool calls without a prompt, with a permission classifier as its check. CREW does not need or configure it. | [Claude Code docs](https://code.claude.com/docs/en/auto-mode-config.md) |
| Board | A local kanban page, one per repo (from port 6787 up), that shows the tasks of the repo from `.crew/board.json`; it is for monitoring: the page can only delete finished tasks, everything else is written by the pilot's CLI, and it never replaces the state file. It is its own skill, crew-board. | [crew-board](../crew-board/SKILL.md) |
| Bootstrap line | One line in `~/.claude/CLAUDE.md` that makes a session warn you when a repo has no CREW pattern. | [setup.md A6](setup.md#a6-bootstrap-line) |
| BRAIN | The name that pattern.md uses for the advisor. | [pattern.md](pattern.md) (roles at the top) |
| Check | A command that tests the work and passes or fails, such as lint, typecheck, tests or CI. | [setup.md B2](setup.md#b2-check-hooks) |
| CHECK | The command that you type to make the inspector review the last finished chunk. | [README: quick start](README.md#quick-start) |
| Chunk | The diff of one finished plan step. | [templates: inspector brief](templates.md#inspector-brief) |
| CI | Continuous integration: the checks that run on the server after a push, and a repo without CI gets the line `no CI` in VERIFY. | [README: why](README.md#why-crew) |
| Circuit breaker | The rule that halts a sidecar after a hook blocks it 3 times in a row, and puts the question how to go on into ASK. | [pattern-plan.md](pattern-plan.md) (PARALLEL WORK) |
| Cloud session | A Claude Code session that runs in an isolated cloud VM with its own clone and limited network access. | [setup.md A7](setup.md#a7-environment-and-safety) |
| COMMANDS | The command that shows the mode picker and the command list again. | [README: quick start](README.md#quick-start) |
| Compaction | Claude Code shrinks old messages into a summary when the context fills up, and the pilot then reads the state file again. | [README: why](README.md#why-crew) |
| Completion criterion | The one verifiable condition that makes a plan step done: a test passes, a file exists, a behavior shows, or a skill's checks pass. | [templates: inspector brief](templates.md#inspector-brief) |
| Consult | One question from the pilot to the advisor. There is no limit; about 5 per task is a recommendation. | [README: gates](README.md#the-four-gates) |
| CREW | A working pattern for Claude Code: one pilot session, an advisor at four gates, and helper agents on model tiers. | [README](README.md#crew) |
| DECISIONS | The section of the state file that records your decisions with date and scope. | [templates: DECISIONS line](templates.md#decisions-line) |
| Deny rule | A Claude Code setting that blocks a tool call, for example a read of `.env`. | [setup.md A7](setup.md#a7-environment-and-safety) |
| Diff | The line changes of a step or a branch, as git shows them. | [README: life of a task](README.md#the-life-of-one-task) |
| Done report | The last report of a task: the checks with their quoted output, the commit, the consults used and the recommended review depth. | [templates: done report](templates.md#done-report) |
| DONE-CHECKLIST | The checks before "done": every sidecar verified, an inspector PASS for every diff, no uncommitted task file, a state file within 40 lines, a consistent SKILLS section, a final review without must-fix, the open UI reviews named to the user, and green CI. | [templates: publish command](templates.md#publish-command-after-done-checklist) |
| Effort | The agent-file field that sets how hard a model thinks: low, medium, high, xhigh or max. | [setup.md A5](setup.md#a5-agent-files) |
| Evidence rule | A report quotes the real command output from the current commit, because "tests pass" without the output counts as not verified. | [pattern.md](pattern.md) (REPORTING) |
| Explore | The Claude Code agent for lookups, which CREW sets to the cheap tier and uses as the scout. | [setup.md A5](setup.md#a5-agent-files) |
| Fix lane | A sidecar or a lane that fixes review findings and shows a failing test before the fix. | [templates: fix-lane brief](templates.md#fix-lane-brief) |
| FOCUSED | Mode 2, the default, in which the pilot asks you only about hard decisions. | [README: modes](README.md#the-three-modes) |
| G1 plan gate | The gate before the plan locks, with a consult only if the plan has a risk marker. | [README: gates](README.md#the-four-gates) |
| G2 stuck gate | The gate after the same error failed twice with the same fix approach; the pilot first collects evidence from a real run. | [README: gates](README.md#the-four-gates) |
| G3 done gate | The gate before "done", with a consult only if something changed after G1. | [README: gates](README.md#the-four-gates) |
| G4 decision gate | The gate before a costly, architectural, irreversible or security-relevant decision. | [README: gates](README.md#the-four-gates) |
| Gate | One of the four fixed points G1 to G4 where the pilot can consult the advisor. | [README: gates](README.md#the-four-gates) |
| Gate fallback | A gate whose consult failed, so that you decide how to go on. | [pattern.md](pattern.md) (MODES) |
| GRILL | Mode 1, in which the pilot asks you about every decision. | [README: modes](README.md#the-three-modes) |
| GUARD | The script `guard.mjs`, which lists the checks that a diff makes weaker (suppressions, skipped or removed tests, empty catch blocks, stubs, looser config); each line is fixed, or you accept it with a reason. | [README: guard](README.md#guard) |
| Hook | A command that Claude Code runs on an event, which blocks the agent and returns the error text when it exits with code 2. | [setup.md B2](setup.md#b2-check-hooks) |
| IMPROVE | The quality scoring before any push, merge, tag or PR: a script picks the rubrics that the diff needs, and the pilot or read-only scoring agents score them. | [README: quality scoring](README.md#quality-scoring-improve) |
| Inspector | A read-only helper on the strong tier that reviews a diff, returns PASS or ISSUES, and never changes files, runs tests or merges. | [README: who does what](README.md#who-does-what) |
| ISSUES | The inspector's answer when it found problems, each with file:line. | [README: life of a task](README.md#the-life-of-one-task) |
| JSON | The text format of the Claude Code settings files. | [setup.md A4](setup.md#a4-tier-map-and-user-settings) |
| Lane | Long-running work in a separate Claude Code session on any machine, with its own worktree and branch, which the pilot briefs and tracks in SIDE. | [templates: lane entry](templates.md#side-lane-entry) |
| Lesson | One line in `.crew/lessons.md` that the pilot writes when you correct its behavior, and follows in every later session. | [README: lessons](README.md#lessons) |
| Library trap | A library behavior that surprises its callers, which a repo documents with a warning instead of fixing the code. | [templates: inspector brief](templates.md#inspector-brief) |
| Limits | What you can set for mode 3 with your reply: optionally the most steps and the most rounds. Advisor questions have no limit. | [README: modes](README.md#the-three-modes) |
| Locked plan | The final plan in `.crew/plan.md`, from which the pilot works. | [README: plans and specs](README.md#plans-and-specs) |
| LOOP step | A plan step that repeats review rounds until the stop rule that you state holds. | [README: fix loop](README.md#the-fix-loop) |
| Main line | The work of the current plan step, as opposed to the side fixes of sidecars. | [pattern-plan.md](pattern-plan.md) (PARALLEL WORK) |
| Managed settings | Settings that an organization installs for all its users, which the session check does not read. | [setup.md C1](setup.md#c1-session-check) |
| Mode | How much the pilot asks you: 1 GRILL, 2 FOCUSED or 3 AFK. | [README: modes](README.md#the-three-modes) |
| Mode picker | The first answer of the pilot in a session: the task question, the three modes, a recommendation and the commands. | [SKILL.md](SKILL.md#mode-picker) |
| Must-fix | A review finding that blocks "done" until it is fixed. | [README: fix loop](README.md#the-fix-loop) |
| NEXT | The section of the state file that lists the next concrete steps. | [templates: state file](templates.md#state-file-crewstatemd-max-40-lines) |
| One-shot sketch | The path for a 1-file change where the pilot is in doubt: you approve a 3-line sketch, and the mid tier makes the change. | [README: life of a task](README.md#the-life-of-one-task) |
| OPEN | The section of the state file with failed approaches, blockers, skipped gates and the consult log. | [templates: consult log line](templates.md#consult-log-line-crewstatemd-open) |
| opusplan | A Claude Code model setting that plans on the strong tier and works on the mid tier. | [setup.md A4](setup.md#a4-tier-map-and-user-settings) |
| OS | Operating system. | [setup.md A7](setup.md#a7-environment-and-safety) |
| PASS | The inspector's answer when it found no problem. | [README: life of a task](README.md#the-life-of-one-task) |
| Pattern sections | The headings in capitals in pattern.md (MODES, SAFETY, SCOUT RULES) and pattern-plan.md (GATES, REPO-TRUTH, CONTEXT BUDGET, PARALLEL WORK), which the docs name to point to a rule. | [pattern.md](pattern.md), [pattern-plan.md](pattern-plan.md) |
| Permission classifier | The auto-mode check that blocks tool calls that look irreversible, destructive or outside the trusted environment. | [Claude Code docs](https://code.claude.com/docs/en/auto-mode-config.md) |
| Pilot | Your main Claude Code session, which runs the plan, does the main work and is the only agent that talks to you. | [README: who does what](README.md#who-does-what) |
| PLAN | The section of the state file that points to the locked plan and the current step. | [templates: state file](templates.md#state-file-crewstatemd-max-40-lines) |
| Plan mode | A Claude Code mode in which the session plans and changes no code. | [README: example](README.md#one-task-in-60-seconds) |
| Plan track | The path for every change that is not routine: a plan, gates and reviews. | [README: life of a task](README.md#the-life-of-one-task) |
| Planner | The pilot in plan mode on the strong tier, not a separate agent. | [setup.md A4](setup.md#a4-tier-map-and-user-settings) |
| POSIX | The Unix shell standard that Git Bash, macOS and Linux shells follow. | [setup.md B2](setup.md#b2-check-hooks) |
| PR | Pull request. | [README](README.md) |
| Prober | A helper on the strong tier that runs throwaway tests in `.crew/scratch/` or a throwaway worktree, changes no repo file, and writes its report to `.crew/rounds/`. | [README: who does what](README.md#who-does-what) |
| Replan | A change to a locked plan, after which G1 applies again if steps or files change. | [README: modes](README.md#the-three-modes) |
| Review round | One pass of the reviewers and the prober over the scope of a LOOP step, logged as one line in `.crew/rounds/log.md`. | [README: fix loop](README.md#the-fix-loop) |
| Reviewer | The `reviewer` agent file (opus, Write limited to `.crew/rounds/` by prompt), which runs in the review rounds and the final review, and writes its report to `.crew/rounds/`. | [README: fix loop](README.md#the-fix-loop) |
| Risk marker | A property of a plan that makes G1 consult the advisor: a new dependency, more than 5 steps, changes across modules, a data migration, or an external or paid API. | [README: gates](README.md#the-four-gates) |
| Routine track | The path for a change of at most 1 file whose fix fits in one sentence without a new API or dependency, with no plan and no gates. | [README: life of a task](README.md#the-life-of-one-task) |
| Routing test | One test call per helper that shows that each helper runs on its tier. | [setup.md A8](setup.md#a8-routing-test) |
| Sandbox | An operating-system feature that limits the files and network that shell commands can reach. | [setup.md A7](setup.md#a7-environment-and-safety) |
| Scout | A read-only helper on the cheap tier that does one narrow lookup and returns at most 25 lines with file:line. | [README: who does what](README.md#who-does-what) |
| Self-check line | One line in the plan when G1 needs no consult: each step has one completion criterion, the order is sound, and the top 2 risks are named. | [README: plans and specs](README.md#plans-and-specs) |
| Session check | A read-only script that the pilot runs at session start to report if the machine is ready for mode 3 and if the installed CREW files match the skill. | [setup.md C1](setup.md#c1-session-check) |
| Sibling sweep | A search for every other place that states the same claim, so that one fix covers all of them. | [templates: fix-lane brief](templates.md#fix-lane-brief) |
| SIDE | The section of the state file with the sidecar queue and the lane entries. | [templates: SIDE sidecar entry](templates.md#side-sidecar-entry) |
| Sidecar | A background helper of the pilot's session that fixes one side finding on a tier that fits the fix: mid for simple, strong in its own worktree for complex, cheap for text-only. | [README: who does what](README.md#who-does-what) |
| Skill | An instruction folder that an agent loads for one kind of task, at most 2 per plan step. | [templates: state file](templates.md#state-file-crewstatemd-max-40-lines) |
| Skill fit | The table of skills for the stack of your repo that the pilot offers once; your answer goes in `.crew/skills.md`. | [skill-fit.md](skill-fit.md) |
| SKILLS | The section of the state file with the active skills, your standing preferences and the dropped skills. | [templates: state file](templates.md#state-file-crewstatemd-max-40-lines) |
| Smoke test | A short test that only shows that the main function still runs. | [setup.md B2](setup.md#b2-check-hooks) |
| SPEC | The file, issue or note that says what the work must do. The plan names it, and each criterion quotes it. | [README: plans and specs](README.md#plans-and-specs) |
| STATE | The section of the state file with what is done, the mode, the limits and the publish target. | [templates: state file](templates.md#state-file-crewstatemd-max-40-lines) |
| State file | The file `.crew/state.md` (at most 40 lines, plain text, out of git) where the pilot keeps the plan position, the status and the open decisions. | [templates: state file](templates.md#state-file-crewstatemd-max-40-lines) |
| State helper | A small command line program that updates one section or line of `.crew/state.md`, so the pilot does not rewrite the whole file. | [setup.md A11](setup.md#a11-state-helper) |
| Subagent | A helper agent that the pilot starts inside its session, with its own model and tools. | [setup.md A5](setup.md#a5-agent-files) |
| TASK | The section of the state file with the goal and the success criteria. | [templates: state file](templates.md#state-file-crewstatemd-max-40-lines) |
| /tasks | The Claude Code command that lists the background work of the session, including subagents. | [setup.md A8](setup.md#a8-routing-test) |
| Tier | A model class (strong, advisor, mid or cheap), which the tier map assigns to one model. | [setup.md A4](setup.md#a4-tier-map-and-user-settings) |
| UI review | One page, `.crew/screenshots/index.html`, with a before and an after picture of each visible change that waits for the user; an approved change loses its pictures at once, and `.crew/screenshots/REVIEW.md` keeps the history. It is its own skill, crew-ui-compare. | [crew-ui-compare](../crew-ui-compare/SKILL.md) |
| /usage | The Claude Code command that shows the session cost, the plan usage limits and activity stats. | [setup.md A8](setup.md#a8-routing-test) |
| VERIFY | The section of the state file that says how to make sure that the task is done. | [templates: state file](templates.md#state-file-crewstatemd-max-40-lines) |
| VM | Virtual machine. | [setup.md A7](setup.md#a7-environment-and-safety) |
| Web scout | The only scout with web search and web fetch, and with no other tool. For prior art it returns at most 15 lines on how other projects solved a problem. | [templates: prior-art result](templates.md#prior-art-result-in-crewplanmd-next-to-the-step-max-15-lines) |
| Work branch | A git branch for one task, so that no agent works on `main`. | [README: example](README.md#one-task-in-60-seconds) |
| Worktree | A git feature that gives a second working folder of the same repo on its own branch. | [setup.md A5](setup.md#a5-agent-files) |
| WSL2 | Windows Subsystem for Linux, which runs Linux and its sandbox on Windows. | [setup.md A7](setup.md#a7-environment-and-safety) |
