# security
Check (level check, the pilot does it, no agent): Grep the added server code for string-built queries, unvalidated input, secrets and unbounded sizes.
Full (one read-only scoring agent, tier strong): Review input validation, injection (query, path, HTML), size and depth limits, error leaks and authorization at each new or changed server entry point. Rule: score = 10 minus 4 per exploitable finding, 2 per missing limit, 1 per leaky error.
Report: `research/scoring/security.md` (or `.crew/scoring/security.md` without `research/`): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
