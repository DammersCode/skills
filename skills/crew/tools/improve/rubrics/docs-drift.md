# docs-drift
Check (level check, the pilot does it, no agent): Diff every prop, default, type name and example named in the changed docs against the code.
Full (one read-only scoring agent, tier cheap): For each documented symbol check name, type, default and behavior against the code; check the changed code has docs. Rule: score = 10 minus 1 per mismatch, minus 1 per undocumented public symbol.
Report: `research/scoring/docs-drift.md` (or `.crew/scoring/docs-drift.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
