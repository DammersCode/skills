# platform-matrix
Check (level check, the pilot does it, no agent): List which browsers, platforms, input kinds and text directions the new tests run on.
Full (one read-only scoring agent, tier cheap): Fill a matrix (Chromium, Firefox, WebKit, macOS keys, touch, RTL) with tested, assumed or not applicable. Rule: score = 10 x tested cells / cells that apply.
Report: `research/scoring/platform-matrix.md` (or `.crew/scoring/platform-matrix.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
