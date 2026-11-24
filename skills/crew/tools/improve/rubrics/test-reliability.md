# test-reliability
Check (level check, the pilot does it, no agent): Run the new tests 20 times in a row; list timing assertions and sleeps.
Full (one read-only scoring agent, tier cheap): Report flake rate per test, tests that depend on load or order, fixed sleeps and tight timing budgets. Rule: score = 10 minus 2 per flaky test, minus 1 per fixed sleep, minus 1 per timing assertion without a calibrated budget.
Report: `research/scoring/test-reliability.md` (or `.crew/scoring/test-reliability.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
