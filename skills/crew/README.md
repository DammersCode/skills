# CREW

CREW is a working pattern for Claude Code in which one session, the [pilot](GLOSSARY.md), is your only conversation partner. At four fixed points, called gates G1 to G4, the pilot can ask a separate advisor model one question, at most 5 times per task. Helper agents do the rest:

> **Claude only.** CREW is written for Claude models (Opus, Sonnet, Haiku and the Fable advisor) in Claude Code. It relies on Claude Code hooks, subagents, `/usage` and Claude model tiers, and its rules are tested against Claude models. It is not model-agnostic: another model or tool would need its own tier map, hooks and rule wording.

- Scouts look things up.
- Sidecars (background helpers) fix side findings. Lanes (separate sessions) take long work.
- The inspector reviews the finished steps.
- Reviewers and the prober review and test the whole work in review rounds.

Each agent runs on a model tier: strong (Opus), advisor (Fable), mid (Sonnet) or cheap (Haiku), as [setup.md A4](setup.md#a4-tier-map-and-user-settings) maps them. The terms are in [GLOSSARY.md](GLOSSARY.md).

## Why CREW

- Strong-model tokens go to lookups. CREW sends them to the cheapest model.
- A long task loses its plan when Claude Code compacts the conversation. CREW keeps the plan in a file.
- Agents say "done" without proof. CREW needs quoted test output and green CI, and hooks block failed checks.

## Quick start

You need Claude Code v2.1.321 or later, Node.js for the guard hook and the session check, the GitHub tool `gh` for PR commands, and on Windows Git for Windows. The advisor needs access to Fable (its row in `/model` is not grayed out). Without it, CREW still runs, and each gate that needs a consult stops and asks you.

1. Install once per machine: run `npx skills add DammersCode/skills -g` and select crew. `-g` installs it in `~/.claude/skills/crew/`. Make sure that `~/.claude/skills/crew/SKILL.md` exists.
2. Set up the machine once: in any Claude Code session, say "set up CREW". The agent follows [setup.md Part A](setup.md#part-a-once-per-machine) and shows each change as a diff first. Part A changes your user settings for every project: the default model becomes opusplan (Opus plans, Sonnet works), and the built-in Explore agent runs on Haiku.
3. Activate each repo once: in a session in the repo, say "activate CREW". The agent follows [setup.md Part B](setup.md#part-b-once-per-repo): it adds the pattern to `CLAUDE.md` and three check hooks to `.claude/settings.json`, which run for every Claude Code user of the repo. Commit the changed files (B4).
4. Run your first task: start Claude Code in the repo and send the task. The pilot answers with the mode picker ([sample](SKILL.md#mode-picker)). Reply 1, 2 or 3.

During a task, `CHECK` reviews the last finished step, `COMMANDS` lists the commands, and a status question gets at most 5 lines plus the consults used (n/5). Helper permission prompts appear in your session.

## One task in 60 seconds

1. You send `Add a CSV export button to the report page.` The pilot shows the mode picker. You reply `2`.
2. The change touches 3 files, so the pilot takes the plan track. In plan mode it changes no code and drafts a 4-step plan.
3. The plan has no risk marker (see G1 below), so G1 needs no consult. The pilot adds a self-check line and shows you the plan. You reply `go`. The plan locks and goes to `.crew/plan.md`.
4. The pilot commits by itself on a work branch, step by step. A scout finds the existing export code. The lint hook from setup.md B2 runs after each edit.
5. You type `CHECK`. The inspector reviews the last finished step and returns PASS.
6. The inspector passes the full diff. Nothing changed after G1, so G3 needs no consult. The pilot pushes the work branch without asking and waits for green CI.
7. The done report quotes the real output: `pnpm test: 52 passed, 0 failed`, commit `a1b2c3d`, consults 0/5 (or your limit).
8. The pilot prints `gh pr create --base main --fill`. You run it yourself, because no agent publishes to the top level.

## Who does what

How to read the diagrams:

- Round ends: you. Rectangle: a step or a helper, whose first word names who acts.
- Hexagon: a gate. Diamond: a choice. Cylinder: a file.
- Solid arrow: the usual path, including each answer of a choice. Dotted arrow: a path that only some tasks or modes take.
- A two-headed arrow carries data both ways. "sends X, gets Y" names what goes out and what comes back.
- Colors carry no meaning.

```mermaid
flowchart LR
  U(["You"]) <-->|"talk"| P["Pilot<br/>your Claude Code session<br/>plans on the strong tier,<br/>works on the mid tier"]
  P -->|"sends a gate question,<br/>gets an answer"| A["Advisor<br/>advisor tier, writes no code"]
  P -->|"sends a lookup,<br/>gets file:line findings"| S["Scouts<br/>cheap tier"]
  P -->|"sends a fix brief,<br/>gets commits"| SC["Sidecars, background fixes<br/>mid, strong or cheap tier"]
  P -->|"sends a lane brief,<br/>gets a branch"| L["Lanes<br/>other sessions"]
  P -->|"sends a diff,<br/>gets PASS or ISSUES"| I["Inspector<br/>strong tier, read-only"]
  P -->|"sends a review brief,<br/>gets a report path"| RV["Reviewers<br/>strong tier"]
  P -->|"sends a behavior,<br/>gets a report path"| PR["Prober<br/>strong tier, throwaway tests"]
  P <-->|"writes each step,<br/>reads after compaction"| F[(".crew/state.md")]
```

## The four gates

A task gets at most 5 consults across all gates. Priority: G4, G3, G2, G1. When all 5 are used, G4 asks you, and G1 to G3 use the pilot's own judgment. If a consult fails, the gated action stops and you decide. Full rules: [pattern-plan.md](pattern-plan.md), heading GATES.

| Gate | When it fires | Who decides | Cost |
| --- | --- | --- | --- |
| G1 plan gate | Before the plan locks, if the plan has a risk marker: a new dependency, more than 5 steps, changes across modules, a data migration, or an external or paid API. Otherwise the pilot writes a self-check line. | Modes 1 and 2: you approve the plan. Mode 3: it locks after the gate. | 1 consult or none |
| G2 stuck gate | When the same error failed twice with the same fix approach. | Mode 1: you. Modes 2 and 3: the pilot. | 1 consult |
| G3 done gate | Before "done", if the plan locked again, G2 fired, or the inspector returned ISSUES. | Mode 1: you. Modes 2 and 3: the pilot. | 1 consult or none |
| G4 decision gate | Before a costly, architectural, irreversible or security-relevant decision. | Modes 1 and 2: you. Mode 3: the pilot decides cost and architecture while advisor questions remain, and never runs an irreversible or security-relevant action. | 1 consult per plan step, for all its decisions |

## The three modes

The picker recommends a mode. Your reply decides. To change the mode during a task, ask the pilot.

- 1 GRILL: the pilot asks you about every decision, every gate result and every replan. Before the plan locks, it asks 1 or 2 questions about the riskiest assumptions.
- 2 FOCUSED (default): the pilot asks only about plan approval, G4, irreversible actions and failed consults. It runs and logs the rest.
- 3 AFK (away from keyboard): the pilot runs only the plan you confirmed. You set limits with your reply, for example `3, 4 questions, 8 steps, 3 rounds`. A question is one advisor consult, and the limit counts for the whole task (default and maximum: 5). Steps and rounds have no limit unless you name one. The pilot stops and asks before an irreversible or security-relevant action, or when a limit is reached. Rich? Say `3, 5 questions`: that is the most there is. The safety rules still apply: no irreversible actions and no push to the top level.

In every mode except the routine track, the pilot prints the full path of the plan file and starts work only after you confirm the plan.

Mode 3 expects setup.md A7 and A8. Without them, the picker shows "environment ready for AFK: no" and never suggests mode 3. If you pick 3 anyway, the pilot runs the check again. Your explicit go starts mode 3 without Bash sidecars only when the sandbox is missing; missing deny rules or guard hook (A7, A8) block mode 3 even then.

In every mode, the pilot stops and asks you when a consult fails, the plan model is unavailable, a sidecar changed files outside its list, or an earlier session left open work. It stops and reports in 1 line when a usage limit hits (it goes on after the reset) or the [permission classifier](GLOSSARY.md) blocks 3 calls in a row or 20 in total. In modes 1 and 2, it asks you to run `/compact` at about 50 % context (status line, setup.md A4). Full rules: [pattern.md](pattern.md) (MODES) and [pattern-plan.md](pattern-plan.md) (GATES, REPO-TRUTH and CONTEXT BUDGET.

## The life of one task

From your request to a locked plan:

```mermaid
flowchart TD
  U(["You: task<br/>and mode"]) --> T{"Change size?"}
  T -->|"1 file, obvious:<br/>routine track"| X["Pilot makes the change,<br/>then the done report"]
  T -->|"1 file, pilot in doubt:<br/>one-shot sketch"| SK["Pilot shows a sketch,<br/>after your yes the mid tier<br/>edits, then the done report"]
  T -->|"anything else:<br/>plan track"| PL["Pilot in plan mode<br/>drafts the plan"]
  PL --> G1{{"G1 plan gate<br/>advisor only with<br/>a risk marker"}}
  G1 -->|"modes 1, 2"| AP(["You approve:<br/>the plan locks"])
  G1 -.->|"mode 3"| LK["Pilot locks the plan<br/>by itself"]
```

From the locked plan to done:

```mermaid
flowchart TD
  E["Pilot works the plan<br/>step by step"]
  E -.->|"same error twice"| G2{{"G2 stuck gate<br/>advisor: root cause"}}
  G2 -.->|"new approach"| E
  E -.->|"costly, architectural,<br/>irreversible or security"| G4{{"G4 decision gate<br/>advisor, then you<br/>mode 3: pilot while questions remain,<br/>never irreversible"}}
  G4 -.->|"decision"| E
  E --> I["Inspector<br/>reviews the diff"]
  I -.->|"ISSUES"| E
  I -->|"PASS"| G3{{"G3 done gate<br/>advisor if changed"}}
  G3 -.->|"not met"| E
  G3 --> D["Pilot: done checklist,<br/>green CI, done report"]
  D --> U2(["You run the<br/>top-level command"])
```

## The fix loop

A LOOP step is one plan step that repeats review rounds and fix lanes (sidecars or lanes that fix findings), inside "Pilot works the plan" above. To get one, ask for it in the task with a stop rule: a round without [must-fix](GLOSSARY.md), or at most N rounds.

```mermaid
flowchart TD
  R["Reviewers and prober:<br/>review round"] -->|"must-fix list"| F["Fix lanes:<br/>failing test first"]
  F --> I["Inspector<br/>reviews each fix"]
  I -.->|"ISSUES"| F
  I -->|"PASS"| M["Pilot merges<br/>and runs the checks"]
  M -->|"stop rule not met"| R
  M -->|"stop rule met"| D["Reviewer: final review<br/>of the full diff"]
  D --> N["Pilot: back to the plan,<br/>then G3 and done"]
```

## The top-level rule

No agent tags, builds or publishes a release, or pushes, merges or opens a PR (pull request) that lands on `main`, `master` or a branch that you name as top level. The pilot prepares the exact command and you run it, and a guard hook blocks the usual commands of agents, not of your own terminal ([setup.md A8](setup.md#a8-top-level-guard-hook) lists them and its limits).

## Files

| File | For | Content |
| --- | --- | --- |
| [`README.md`](README.md) | you | This overview. |
| [`GLOSSARY.md`](GLOSSARY.md) | you | Every CREW term in one sentence. |
| [`SKILL.md`](SKILL.md) | the agent | Entry point: setup, activation, the mode picker. |
| [`pattern.md`](pattern.md) | the agent | The binding core rules, loaded in every session. |
| [`pattern-plan.md`](pattern-plan.md) | the agent | The plan-track rules, read only when planning. |
| [`tools/`](tools/) | the pilot | `state.mjs`, short commands that update `.crew/state.md`. |
| [`setup.md`](setup.md) | you and the agent | Setup and removal. |
| [`templates.md`](templates.md) | the agent | Briefs, file layouts, log lines. |
| [`board/`](board/) | you and the pilot | Kanban board at `http://127.0.0.1:6787`: the pilot mirrors its tasks, you track them, drag or keyboard-move cards, search with typo tolerance and open a card for details. The PlayStation 3 XMB wave with particles over a month-colored gradient moves only while work is in progress (code from [PlayStation-3-XMB](https://github.com/linkev/PlayStation-3-XMB), MIT, kept in `board/xmb/`). Setup: A11. |
| `.crew/` in your repo | you and the pilot | State file, plan, reports (out of git), [lessons](GLOSSARY.md) from your corrections (committed). |

The repo overview is in the [repo README](../../README.md).
