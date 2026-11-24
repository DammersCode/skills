# accessibility
Check (level check, the pilot does it, no agent): Run the accessibility tests (axe) for the changed components.
Full (one read-only scoring agent, tier mid): Check roles, names, states, keyboard paths, focus order, forced colors, reduced motion; list what only a screen reader can confirm. Rule: score = 10 minus 2 per axe violation class, minus 1 per keyboard path that is missing, minus 1 per unverified screen-reader case.
Report: `research/scoring/accessibility.md` (or `.crew/scoring/accessibility.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
