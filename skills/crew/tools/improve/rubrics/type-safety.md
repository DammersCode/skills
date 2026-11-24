# type-safety
Check (level check, the pilot does it, no agent): Count `any`, `as`, `!` and `@ts-` in the added source lines per 1,000 lines; compile on the repo's TypeScript versions.
Full (one read-only scoring agent, tier mid): Compare the counts with the baseline of the base branch; write type probes (inference of the new public types, misuse cases with `@ts-expect-error`); review the export surface and JSDoc. Rule: score = 10 minus 1 per failed probe class, minus 1 if any ratio is above baseline, minus 1 per leaked internal type.
Report: `research/scoring/type-safety.md` (or `.crew/scoring/type-safety.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
