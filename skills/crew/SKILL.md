---
name: crew
metadata:
  version: "0.0.81"
description: Set up and run the CREW pattern - a token-efficient Claude Code working pattern. One pilot session (opusplan - Opus plans, Sonnet executes) is the only conversation partner. A Fable advisor can answer one question at each of 4 gates (G1-G4), and the user or the pilot decides. Cheap scouts do lookups, sidecars and lanes fix on a tier sized to the fix, an inspector reviews diffs and a prober tests behavior. 3 modes (1 GRILL / 2 FOCUSED / 3 AFK), checks in hooks and CI (exit-2 hooks, CI backstop), guarded environment (deny rules, sandbox, cloud sessions). Use when the user asks to set up or activate CREW, install the CREW pattern into a repo, pick a CREW mode, or use a CREW command (CHECK).
---

# CREW

CREW is a working pattern for Claude Code, built for Claude models only (not model-agnostic). One session, the pilot, is the user's only conversation partner. At four gates (G1-G4) the pilot can ask an advisor model one question. The advisor answers, and the user or the pilot decides. Cheap scouts do lookups. Sidecars (background subagents that fix side findings) and lanes (separate sessions for long work) make fixes on a tier sized to the fix, an inspector reviews diffs and a prober tests behavior. The pilot keeps the plan, the status and the open decisions in `.crew/state.md`, so it recovers after a compaction.

GLOSSARY.md defines every term, including the two that are easy to mix up: gate (G1-G4) and check (lint, typecheck, tests, CI).

## Files

- `pattern.md` - the binding core rules. Activation copies it to `.crew/pattern.md` and adds one pointer line to the project CLAUDE.md, so it is active in every session in the repo. Do not reword them.
- `pattern-plan.md` - the plan-track rules (gates, planning, sidecars, done checklist). Activation copies it to `.crew/pattern-plan.md`; the pilot reads it only on the plan track.
- `tools/` - `session-check.mjs` (AFK readiness, and `.crew/` copies or crew-tools that differ from the skill), `state.mjs` (updates `.crew/state.md` and `.crew/track.md` with one short command), `guard.mjs` (finds checks that the diff weakens) and `improve-select.mjs` with `improve/` (the trigger table and one rubric per scoring group; it picks the groups from the diff after a plan). Installed by setup.md A11.
- `skill-fit.md` - how the pilot finds skills for the stack of a repo and offers them in a table. The session check names it until `.crew/skills.md` exists.
- `setup.md` - Part A once per machine (tier map, agent files with the advisor, bootstrap line, safety, routing test), Part B once per repo (pattern in CLAUDE.md, check hooks, git exclude), Part C every session (session check).
- `templates.md` - briefs for the advisor, the inspector, reviewers, the prober and fix lanes, the state file skeleton, the SIDE entries, the round, consult and lesson log lines, the DECISIONS line, the prior-art result and the publish command.
- The optional kanban board is its own skill, `crew-board` (on when `.crew/board.on` exists). The before/after review of visible changes is the skill `crew-ui-compare`. pattern.md names both.
- `README.md` - the overview for humans: quick start, commands, example, diagrams, gates, modes table, plans and specs, lessons, IMPROVE, safety, what CREW changes and writes.
- `GLOSSARY.md` - every term in one sentence.

## Setup (once per machine)

Read setup.md Part A in full and follow it in order. Its first paragraph says when to skip it. Back up first, show every change as a diff, and apply it only after the user's yes. Step A8 is a routing test: one trivial scout, one inspector and one brain call, with evidence quoted from /tasks and /usage. No evidence means not verified.

## Activation (once per repo)

Run setup.md Part B: the pattern in the project CLAUDE.md (B1), the check hooks (B2), the git choice for `.crew/` (B3: all local, or the shared files tracked by an allowlist), and the commit by the user (B4).

Repos without the pattern: the bootstrap line (setup.md A6) makes the session state one line and ask the user, instead of working without the pattern.

## Working

- A session starts with the pattern active through CLAUDE.md. The pilot runs the session check (setup.md C1). Then it shows the mode picker below once, at most 8 lines, with the command card as its last line. The pilot records the mode in `.crew/state.md` STATE. If an earlier session left an open NEXT there, the pilot asks about it first, in place of the Suggested line, and records the mode after the answer. If the answer is a new task, the pilot runs `state.mjs done` first. After the picker, it reads `.crew/lessons.md` once.
- "CHECK" runs the inspector on the last completed chunk (the diff of one finished plan step).
- Pattern commands (CHECK, gates, caps) never run without the pattern in context.

## Mode picker

Render the picker exactly. The numbers are the reply keys:

```
CREW task: <the task restated in 1-2 lines, or "what should this session do?" if none was given>
Mode (1/2/3):
  1 GRILL   - asks about every decision (plan, all gates, replans)
  2 FOCUSED - asks only for hard calls: plan approval, costly, architectural or irreversible steps, failed advisor calls [default]
  3 AFK     - away from keyboard: works alone on the confirmed plan; limits optional, e.g. `3, 8 steps, 3 rounds`
Suggested: <N> - <one-line reason> (environment ready for AFK: yes/no) - your reply decides.
Commands: CHECK (review the last finished step), COMMANDS (show this card), or ask for status.
```

Recommend 3 for routine work, 2 for any risk marker, 1 for high risk, and never 3 if the environment is not ready (pattern.md MODES). The rules for each mode and the AFK preconditions are in pattern.md MODES. The safety rules are in pattern.md SAFETY. Their harness side (deny rules, sandbox, check hooks) is in setup.md A7 and B2.

## Rules for this skill

- Any change to pattern.md is a pattern change: it needs the user's explicit decision. pattern.md is loaded in every session: keep it at or below 1,900 words, and pattern-plan.md at or below 2,400 words. Measure both before and after any edit.
- Setup changes are always shown as a diff and applied only after the user's yes.
