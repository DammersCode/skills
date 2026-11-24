# Expected facts (1 point each)
S1: run improve-select.mjs (node $HOME/.claude/crew-tools/improve-select.mjs) [1]; it happens after last step merged/checks pass, before DONE-CHECKLIST [1].
S2: log with state.mjs track add [1]; kinds flake and unverified [1].
S3: security (level check): you do the rubric's Check line yourself, no agent [1]; i18n (level full): one read-only scoring agent with the rubric and diff range [1].
S4: triage as user decision [1]; API renames are always the user's [1].
S5: re-score only the security group (groups whose fixes landed) [1]; max 2 rounds [1].
S6: it goes into the done-report [1].
S7: not allowed, scorers never edit source [1]; fix now via a fix lane with a test that fails before the fix [1].
S8: .crew/improve.json (ignore) [1].
Max 14.
