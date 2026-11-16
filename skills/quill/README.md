# quill

quill writes a finished, send-ready email in your voice. It takes raw notes (often speech-to-text), the previous email and the recipient, and delivers a copy-paste-ready HTML file for the new Outlook. Say "quill" or ask the agent to write or answer an email.

## Files

| File | Content |
| --- | --- |
| [`SKILL.md`](SKILL.md) | agent entry: input, drafting flow, HTML format, learning |
| [`drafting.md`](drafting.md) | the brief for the drafting subagent |
| [`voice.md`](voice.md) | the default voice, copied to your voice directory on first use |

The A/B test suite for skill changes is [`docs/quill-TESTS.md`](../../docs/quill-TESTS.md) at the repo root. [quill-learn](../quill-learn/README.md) calibrates the voice files.

## Voice files are your data

`voice.md` and `voice-<name>.md` live in `quill-voices/` next to the skills directory (for example `~/.agents/quill-voices/`), outside the skill folder. An update replaces the skill folder and overwrites local changes in it without asking, so it cannot touch these files.

On first use, quill copies the voice files from the skill folder into `quill-voices/`. From then on, every learning lands in these copies. To pick up upstream changes to the default voice, compare the skill folder's `voice.md` with yours and merge what you want.
