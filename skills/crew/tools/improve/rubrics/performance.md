# performance
Check (level check, the pilot does it, no agent): Run the repo perf tests once; compare timing of the path without the feature against the base.
Full (one read-only scoring agent, tier mid): Measure frame cost, build cost and the path without the feature, median of 5 runs, against the repo budget (or a stated target). Rule: score = 10 x cases within budget / cases, minus 2 for any regression on the no-feature path.
Report: `research/scoring/performance.md` (or `.crew/scoring/performance.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
