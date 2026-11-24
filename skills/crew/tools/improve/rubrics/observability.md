# observability
Check (level check, the pilot does it, no agent): List every new warning and error message; check each names the cause and the fix.
Full (one read-only scoring agent, tier cheap): Check each message is deduplicated, in the messages catalog, has a stable key and tells the user what to do. Rule: score = 10 x good messages / new messages.
Report: `research/scoring/observability.md` (or `.crew/scoring/observability.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
