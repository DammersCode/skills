# quill-learn

quill-learn calibrates the email voice of [quill](../quill/README.md). It runs scoring rounds or learns from your own emails, and writes the result into quill's voice files. Say "calibrate" or "learn mode", or ask to change or extend the email voice.

It requires quill in the same skills directory. It edits only the `voice*.md` files in `quill-voices/` (see quill's README), never files inside a skill folder.

## Files

| File | Content |
| --- | --- |
| [`SKILL.md`](SKILL.md) | agent entry: sample mode and round mode |
