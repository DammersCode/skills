# code-quality
Check (level check, the pilot does it, no agent): Run the repo's size, cycle and naming lint scripts.
Full (one read-only scoring agent, tier mid): Measure function length and complexity, duplicates, global state, file split, folder and file names, naming, comments against the repo rules, test quality. Rule: score per sub-area 0 to 10 = 10 minus the share of added items over the threshold x 10; give the overall mean.
Report: `research/scoring/code-quality.md` (or `.crew/scoring/code-quality.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
