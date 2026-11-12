---
name: crew
version: 0.0.2
description: Set up and run the CREW pattern - a token-efficient Claude Code working pattern where one cheap main session (opusplan: Opus plans, Sonnet executes) is the only conversation partner, a Fable advisor decides only at 4 capped gates, and sessions are swappable work packages (HANDOFF.md + .crew/plan.md + repo state). Use when the user asks to set up or activate CREW, install the CREW pattern into a repo, or to work with CREW commands (CHECK, HANDOFF STOP, RESUME) or a CREW handoff block.
---

# CREW

A token-efficient working pattern for Claude Code. Strong models act only at defined plan/decision points; cheap models do narrow lookup and bulk work; the expensive advisor (Fable) consults only at 4 gates with a hard 5-consult cap per task. Work is a "work package" - HANDOFF.md + .crew/plan.md + the repo state - not a session, so any session can stop and a fresh one can resume from disk.

## Files

- `block-a.md` - the pattern prompt (116 lines, ~4.5k tokens). Committed into the project CLAUDE.md, it is active in every new session of the repo. This is the binding text - do not reword it.
- `setup.md` - one-time user-level setup (models, advisor, agent definitions, worktree baseRef, statusline, bootstrap line, routing verification). Read once per machine.

## Setup (one-time, per machine)

Read `setup.md` in full and follow it in order: back up settings/agent files before touching them, apply changes as a diff, apply only after the user confirms. The setup ends with a routing verification (trivial scout + one inspector call, evidence cited from /tasks and /usage). No evidence = not verified.

## Activation (per project)

1. Write the content of `block-a.md` into the committed project `CLAUDE.md` (required - pattern persistence). Pointer variant: one line "CREW pattern: read .crew/block-a.md in full at session start - it is binding." with the block committed as `.crew/block-a.md`.
2. The user-level bootstrap line (step 5 of `setup.md`) catches repos without the pattern: instead of working unpatterned, it states one line and asks the user.

## Working

- A session starts with the pattern active via CLAUDE.md. The pilot shows the command card once (max 5 lines): plan approval, "CHECK", "HANDOFF STOP", any status request.
- "CHECK" runs the inspector on the last completed chunk. "HANDOFF STOP" (defined in block A) stops and writes HANDOFF.md, then outputs it as a fenced block preceded by a line-count line ("HANDOFF.md, N lines"). RESUME (block A + handoff) verifies identity, files, and tests against the repo, reports mismatches, then continues from NEXT.
- Mid-task switch: "HANDOFF STOP" in the running session, then continue in a fresh session with block A (when not loaded via CLAUDE.md) plus the handoff block.
- Pattern commands (CHECK, HANDOFF STOP, RESUME, gates, caps) are never executed without block A in context.

## Rules for this skill

- Any change to block-a.md or block-b.md is a pattern change: it needs the user's decision and a version bump here. Block A has a line budget (max 130 lines) - measure before and after any edit.
- Setup changes are always shown as a diff and applied only after confirmation.
- When the user pastes a handoff block, run the RESUME steps of block A (guard, verification, artifact check) - never trust the pasted block over HANDOFF.md on disk.
