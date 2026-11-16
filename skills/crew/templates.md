# CREW templates

Copy, fill the `<...>` fields, keep the wording. pattern.md says when each one is used.

## Reviewer or prober brief (one review round)

```
Round <n>, role <inspector|prober|reviewer>, scope <globs>, base <commit>.
Repo rules that apply: <paths, e.g. AGENTS.md sections> - quote the rule you cite.
Read-only on the repo (prober: write and run only in .crew/scratch/ or a throwaway worktree).
For each finding: file:line, rule or behavior broken, regression (caused by an earlier CREW fix commit) or new defect.
Sibling sweep: grep every other place that states the same claim; list all sites.
A warning or workaround that documents a library trap is a must-fix for the code, not the docs.
Write the full report to .crew/rounds/<n>-<role>.md.
Return max 10 lines: must-fix count, regressions count, new defects count, top must-fix (file:line), report path.
```

## Fix-lane brief

```
Fix <findings, by report path + ids>, scope <files or globs>, branch <name> from <commit>.
Repo rules: <paths>. Gates to run before reporting: <list from the repo rules, not from memory>.
1. Add a test that fails without the fix; cite its failing output.
2. Fix; cite the passing output of the same test and the gates.
3. Sibling sweep: grep every place that states the same claim or pattern; fix in scope or list.
4. No unrequested changes. A needed extra goes in its own commit and is listed under "extras".
5. Library trap found: fix the code with a failing test first; never only document it.
Report max 10 lines: files, commits, test output lines, extras, deviations.
```

## Round log line (.crew/rounds/log.md)

```
R<n> <date> must-fix <m> (regressions <r>, new <d>) commits <sha,...> report .crew/rounds/<n>-*.md
```

## SIDE lane entry

```
lane <name>: host <machine>, session <id>, worktree <path>, branch <name>, head <sha>, status <queued|running|done|issues|verified>, files <globs>
```

## DECISIONS line

```
<YYYY-MM-DD> <decision> - scope <what it covers> - by <user>
```

## Prior-art result (in .crew/plan.md next to the step, max 15 lines)

```
<owner/repo>@<commit> - <licence> - technique: <one line> - copy/avoid: <one line> - idea only: <yes|no>
```

## Publish handover (after DONE-CHECKLIST)

```
Ready for top level: <target>. Run: <exact command>. Checks: <gate output lines, commit>.
```
