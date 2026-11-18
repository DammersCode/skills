# CREW rule A/B test

Checks that a shorter rule text keeps the same behavior. 14 scenarios (`scenarios.md`) with expected facts (`expected.md`, 40 facts in total).

How to run it:
1. Put each rule variant in a file with a neutral name, for example `rules-1.md`. A variant that is split in two files gets two files.
2. Start one answerer per variant and run (a cheap Claude model such as Haiku, 3 runs each). Each one reads only its rule file(s) and `scenarios.md`, and writes its answers to a file.
3. Give a grader the answer files and `expected.md`, without telling it which variant wrote which file. It scores every fact 1 or 0.
4. Adopt the shorter variant only if its total is not lower than the original.

Result of the run for 0.0.21 (max 40 per run):

| Variant | Always loaded | Runs | Mean |
| --- | --- | --- | --- |
| Original `pattern.md` | about 7,300 tokens | 39, 40, 38 | 39.0 |
| Shortened, one file | about 6,300 tokens | 40, 39, 40 | 39.7 |
| Core plus plan file (adopted) | about 2,800 tokens, plus 3,500 on the plan track | 40, 40, 40 | 40.0 |

Limits: the scenarios come from the original text, all variants scored 38 or more, so the test shows "nothing was lost" but cannot rank the variants by small margins. The split variant was given both files, so whether the pilot really opens `.crew/pattern-plan.md` on the plan track is not covered.

Final run for 0.0.37 (core plus plan file, 3 Haiku runs, blind strict grader, both files given):

| Set | Runs | Mean |
| --- | --- | --- |
| 14 scenarios, max 40 | 36, 38, 39 | 37.7 |
| 6 security scenarios, max 15 | 14, 14, 14 | 14.0 |

The grader scored an implied fact as 0, stricter than the header of `expected.md`. All three runs miss the same two facts: S11 expects `/tasks` (the rule was removed in 0.0.33) and security S4 expects "prompt rule, not a tool limit" (that sentence is only in `setup.md`). Do not compare these numbers with the earlier table.
