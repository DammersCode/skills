# crew

A token-efficient Claude Code working pattern: one cheap main session (opusplan: Opus plans, Sonnet executes) is the only conversation partner, the Fable advisor decides only at 4 capped gates, and sessions are swappable work packages (HANDOFF.md + .crew/plan.md + repo state).

Files: `SKILL.md` (workflow), `block-a.md` (the binding pattern prompt - committed into the project CLAUDE.md), `setup.md` (one-time user-level setup).

## Modes

The user picks a mode at session start (reply 1, 2, or 3). The mode - and in AFK the task budget - is recorded in HANDOFF.md STATE and survives handoffs; mid-task changes only on the user's explicit request, recorded in STATE.

|  | 1 GRILL | 2 FOCUSED (default) | 3 AFK |
| --- | --- | --- | --- |
| Plan approval | yes | yes | auto-locks after the G1 check (1-line report) |
| G1/G2/G3 decisions | every decision is presented to the user; 1-2 sharp questions on the riskiest assumptions before the plan locks | runs automatically (advisor or self-check), logged in OPEN | automatic (advisor or self-check) |
| G4 costly/architectural | yes | yes | pilot decides within a task budget stated at start (default $1/decision, $5/task - the user sets it; recorded in STATE); each decision logged as a G4 material event |
| Irreversible / security-relevant | explicit user go | explicit user go | never executed - the pending decision waits in ASK and the task hands off with NEXT = "waiting: <decision>" |
