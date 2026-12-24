---
name: crew
metadata:
  version: "0.0.82"
description: Set up and run the CREW pattern (one pilot session, gated advisor, scouts, sidecars, inspector, 3 modes). Use when the user asks to set up or activate CREW on a machine or in a repo, pick a CREW mode, or use a CREW command (CHECK, COMMANDS).
---

# CREW

A working pattern for Claude Code, for Claude models only. One session, the pilot, is the user's only contact. The binding rules are in `pattern.md`; every term is in `GLOSSARY.md` (mind: a gate is G1-G4, a check is lint, typecheck, tests or CI).

## Pick the branch

- **Machine without CREW, or after a skill update:** read setup.md Part A in full and follow it in order; its first paragraph says when to skip it. Back up first. Done when the routing test A8 has evidence quoted from /tasks and /usage; no evidence means not verified.
- **Repo without CREW:** setup.md Part B: pattern in the project CLAUDE.md (B1), check hooks (B2), git choice for `.crew/` (B3), commit by the user (B4). Until then the bootstrap line (A6) makes a session say so and ask.
- **Active repo, session start:**
  1. Session check (setup.md C1).
  2. Mode picker below, once, with the command card as its last line. If `.crew/state.md` has an open NEXT, ask about it first, in place of the Suggested line; if the answer is a new task, run `state.mjs done` first.
  3. Record the mode in STATE, then read `.crew/lessons.md` once.
- **CHECK:** the inspector on the last completed chunk (the diff of one finished plan step). Pattern commands run only with the pattern in context.

## Mode picker

Render it exactly. The numbers are the reply keys:

```
CREW task: <the task restated in 1-2 lines, or "what should this session do?" if none was given>
Mode (1/2/3):
  1 GRILL   - asks about every decision (plan, all gates, replans)
  2 FOCUSED - asks only for hard calls: plan approval, costly, architectural or irreversible steps, failed advisor calls [default]
  3 AFK     - away from keyboard: works alone on the confirmed plan; limits optional, e.g. `3, 8 steps, 3 rounds`
Suggested: <N> - <one-line reason> (environment ready for AFK: yes/no) - your reply decides.
Commands: CHECK (review the last finished step), COMMANDS (show this card), or ask for status.
```

How to suggest, the rules of each mode and the AFK preconditions: pattern.md MODES.

## Files

- `pattern.md`: core rules. Activation copies it to `.crew/pattern.md` with one pointer line in the project CLAUDE.md, so every session loads it.
- `pattern-plan.md`: plan-track rules, copied too, read only on the plan track.
- `templates.md`: briefs, state file skeleton, log lines, publish command; copied too.
- `setup.md`: Part A per machine, B per repo, C per session. The harness side of SAFETY is A7 and B2.
- `skill-fit.md`: how to find and offer skills for the stack of a repo; the session check names it until `.crew/skills.md` exists.
- `tools/`: session-check, state, guard, improve-select with its rubrics; installed by setup.md A11.
- `README.md`: the overview for humans.
- Own skills: `crew-board` (on when `.crew/board.on` exists), `crew-ui-compare` (before/after review of visible changes).

## Rules for this skill

- Any change to pattern.md is a pattern change: it needs the user's explicit decision. Limits: pattern.md 1,900 words, pattern-plan.md 2,400; measure before and after any edit.
- Setup changes are shown as a diff and applied only after the user's yes.
