# compat
Check (level check, the pilot does it, no agent): Run the repo's breaking-change check; list every public symbol removed or changed.
Full (one read-only scoring agent, tier mid): Compare the no-feature behavior with the base (DOM, keys, exports); check each Breaking entry has a migration step and a test. Rule: score = 10 minus 2 per undocumented break, minus 1 per break without a test.
Report: `research/scoring/compat.md` (or `.crew/scoring/compat.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
