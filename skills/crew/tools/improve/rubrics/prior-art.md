# prior-art
Check (level check, the pilot does it, no agent): Skip the check level: this group is full only.
Full (the web-scout collects the sources and lessons, then one read-only scoring agent, tier strong, scores the diff against them): Read only MIT or Apache-2.0 sources; check the license of each repo first; for paid tiers read the public docs only. List 3 to 6 lessons per feature (API names, edge cases, perf tricks). Rule: score = 10 x (matches + 0.5 x partials) / high-value lessons; a lesson is high-value when two sources agree or one documents a failure class. Do not copy code; quote at most 15 words.
Report: `.crew/scoring/.md` (untracked, never commit it): measured numbers, the rule, the score, a fix list with file:line, change, effort S/M/L and risk.
