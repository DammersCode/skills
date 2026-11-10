---
name: quill-learn
description: Calibrate the email voice of the quill skill. Runs scoring rounds or learns from the user's own emails, into quill's voice files. Use when the user says "calibrate" or "learn mode", or wants to change or extend the email voice or style.
---

# Quill-Learn

Calibrate the voice of the quill skill. The voices live in the quill skill's folder: `voice.md` is the DEFAULT voice; additional voices are `voice-<name>.md`. Edit only the selected voice file — never quill's SKILL.md or drafting.md.

## Starting

The user starts it explicitly ("calibrate", "learn mode", or asks to change/extend the email voice). Then explain both modes in one line each and ask which one to use (options one per line):

- **Round mode** — the loop below: a fresh subagent drafts a sample, the user scores it, the corrections are learned.
- **Sample mode** — the user gives his own emails (2-4) or a style description directly; the skill derives the voice rules from them, no scoring rounds.

Also ask which voice to work on: the default (`voice.md`), one of the existing `voice-<name>.md` files, or a NEW voice. For a new voice ask once more: start FROM THE DEFAULT (copy `voice.md` to `voice-<name>.md`) or COMPLETELY FROM SCRATCH (new `voice-<name>.md` with only the header and the empty Learned section — the voice grows purely from the samples or rounds). All learning goes into the new file; the default stays untouched.

## Sample mode

1. The user pastes his own emails (2-4) or a style description.
2. A fresh subagent that reads only quill's drafting.md + the selected voice file receives the samples + the voice and returns the observable voice rules (rule + example, in English): openers/closers, sentence style, word choice, formality habits, structure, bold habits, date format. Rules only, never a rewrite of the samples.
3. Present the rules to the user; he confirms, edits or rejects them.
4. Append the confirmed rules to the Learned section of the selected voice file (append-only, English, tagged "sample mode"). Replacing a default section with the derived version only on the user's explicit word.

## Round mode

1. Pick a scenario yourself (recipient, previous email, raw notes); say the variant in one line: type, language, length, formality. Vary across rounds (short/long, German/English, with/without lists or tables, internal/external) to build sample size.
2. Draft one sample for it the way quill does: a fresh subagent that reads only quill's drafting.md + the selected voice file, receiving recipient + formality, language, previous email, notes, current date + the date table.
3. Present the sample with the input it was built from. The user scores 1-10 and says what fits or not.
4. Append every correction to the Learned section of the selected voice file as a rule + example, tagged with the round and score. Append-only; nothing is deleted without the user's word.
5. Next round with a different variant. Repeat until the user stops.

Round mode is also the seeding mechanism for a new voice: a few rounds replace the missing sample emails.
