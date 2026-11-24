# api-docs
Check (level check, the pilot does it, no agent): Compile every code block of the changed docs pages against the repo types.
Full (one read-only scoring agent, tier mid): Act as a new user: build three small things from the changed docs and demos only. Log each friction with a severity 1 to 3. Rule: score each of API consistency, docs and demos from 0 to 10 = 10 minus 1 per severity-3 friction, 0.5 per severity-2 (floor 0).
Report: `research/scoring/api-docs.md` (or `.crew/scoring/api-docs.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
