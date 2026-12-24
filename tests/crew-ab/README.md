# CREW rule A/B test

Checks that a shorter rule text keeps the same behavior. It is optional: a change to the rules does not need a run. 16 scenarios (`scenarios.md`) with expected facts (`expected.md`, 40 facts in total).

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

Run for 0.0.43 (plan confirmation, SPEC line, question limit; same method, strict grader):

| Set | Runs | Mean |
| --- | --- | --- |
| 16 scenarios, max 46 | 42, 41, 40 | 41.0 |
| 6 security scenarios, max 15 | 14, 14, 14 | 14.0 |

The new scenarios S15 (plan confirmation and path) passed in all three runs. S16 (limits) lost points because the reply format "3, 2 questions, 5 steps" was not defined in the rules; 0.0.43 adds it to pattern.md after this run, and that line was not re-tested with a model run. The shared misses from the last run (S11 `/tasks`, security S4 prompt rule) are unchanged.

Final run for 0.0.54 (same method, strict grader, rules as of the read-only board and the question limit):

| Set | Runs | Mean |
| --- | --- | --- |
| 16 scenarios, max 46 | 42, 44, 43 | 43.0 |
| 6 security scenarios, max 15 | 14, 15, 15 | 14.7 |

Up from 41.0 and 14.0 in the run for 0.0.43. S16 (limits) now passes in two of three runs. The facts that still fail are single details: "same turn" for a lesson (S14), whole-task scope of the limit (S16), the log line in OPEN (S13), `/tasks` for S8, and "only a prompt rule" for the reviewer (security S4). The grader marked four close calls as passed; read strictly, security drops to 14.0 to 14.7 and the ranking of the runs can shift by one point.

Run for 0.0.71 (IMPROVE rule, 8 scenarios in `scenarios-improve.md`, 14 facts in `expected-improve.md`; 2 Haiku runs per variant, blind strict grader):

| Variant | Words | Runs |
| --- | --- | --- |
| Long (adopted) | 152 | 13, 13 |
| Short | 127 | 12, 11 |

The short variant lost "fix lane with a test that fails before the fix" and the `ignore` key of `.crew/improve.json`, so the long text stays. A functional run on a scratch repo (a small change to a server file, a new warning, a new label) selected 7 of 15 groups, logged two track lines, and wrote one scoring brief and one report; no source file changed.

Run for 0.0.82 (shorter wording, each rule in one place; same method, 3 Haiku runs per variant, one blind strict grader, all three scenario sets, max 75 per run):

| Variant | `pattern.md` | `pattern-plan.md` | Runs | Mean |
| --- | --- | --- | --- | --- |
| 0.0.81 | 1,900 words | 2,399 words | 67, 65, 67 | 66.3 |
| 0.0.82 | 1,635 words | 2,009 words | 67, 66, 66 | 66.3 |

Before this run, a sentence-by-sentence comparison of both texts found 12 changes in meaning, and 45 more situations found one (GUARD at the end of a routine task). All are repaired. After the run, two sentences were made clearer: a push that the user named (S4), and which corrections become a lesson (S14). Both then passed in 3 of 3 runs; the full set was not run again.
