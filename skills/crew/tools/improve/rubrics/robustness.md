# robustness
Check (level check, the pilot does it, no agent): Grep the added code for parsing, loops and recursion without a limit.
Full (one read-only scoring agent, tier strong): Write throwaway property or fuzz tests: huge sizes, duplicate or cyclic ids, empty input, fast action sequences. Rule: score = 10 minus 2 per defect class found, minus 1 per unbounded input.
Report: `research/scoring/robustness.md` (or `.crew/scoring/robustness.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
