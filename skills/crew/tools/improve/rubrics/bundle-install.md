# bundle-install
Check (level check, the pilot does it, no agent): Run the repo's registry or package build and install smoke test.
Full (one read-only scoring agent, tier cheap): Measure the install and bundle size of the changed items against the base; check every new file is listed and tree-shakes. Rule: score = 10 minus 1 per 5 percent growth of an item without a feature reason, minus 3 for a failed install.
Report: `research/scoring/bundle-install.md` (or `.crew/scoring/bundle-install.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
