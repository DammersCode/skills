---
name: quill-learn
description: Calibrate the email voice of the quill skill. Runs scoring rounds with sample emails and learns the user's corrections into quill's voice.md. Use when the user says "calibrate" or "learn mode", or wants to change or extend the email voice or style.
---

# Quill-Learn

Calibrate the voice of the quill skill. The voice lives in the quill skill's `voice.md` (sibling skill folder, same skills dir). Edit that file only — never quill's SKILL.md or drafting.md.

## Starting

The user starts it explicitly ("calibrate", "learn mode", or asks to change/extend the email voice). To adapt the default voice to the user, offer replacing sections of voice.md from 2-4 emails the user wrote himself.

## Loop

1. Pick a scenario yourself (recipient, previous email, raw notes); say the variant in one line: type, language, length, formality. Vary across rounds (short/long, German/English, with/without lists or tables, internal/external) to build sample size.
2. Draft one sample for it the way quill does: a fresh subagent that reads only quill's drafting.md + voice.md, receiving recipient + formality, language, previous email, notes, current date + the date table.
3. Present the sample with the input it was built from. The user scores 1-10 and says what fits or not.
4. Append every correction to quill's voice.md as a rule + example, tagged with the round and score. Append-only; nothing is deleted without the user's word.
5. Next round with a different variant. Repeat until the user stops.

The loop is also the seeding mechanism for a fresh voice.md: a few rounds replace the missing sample emails.
