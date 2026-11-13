# skills

Agent skills for Claude Code: CREW (token-efficient working pattern) and quill (finished emails in your own voice).

## Install

```
npx skills add DammersCode/skills -g
```

## Skills

| Skill           | Version | What it does                                                                                     | Notes                                                           |
| --------------- | ------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| **quill**       | 0.0.2   | Writes a finished email from raw notes + the previous email; delivers an Outlook-ready HTML file | Self-contained                                                  |
| **quill-learn** | 0.0.2   | Calibrates the voice files                                                                       | Requires quill: installs next to it, only edits its `voice*.md` |
| **crew**        | 0.0.13  | Sets up and runs the CREW pattern: token-efficient Claude Code working pattern, 3 collaboration modes (grill/focused/AFK), capped gates, harness-level verification (hooks/CI), environment guards (deny/sandbox/cloud), swappable sessions | Ships `pattern.md` (the CREW pattern prompt) + `setup.md` (one-time) |

## Conventions (repo-side)

Skill versions live in each skill's `SKILL.md` frontmatter and the table above; they are bumped on every change. Installed copies are replaced wholesale by `skills update`, so version management is a repo concern - it is not part of the installed skill.

## Voice files are your data

`voice.md` and `voice-<name>.md` live in `quill-voices/` next to the skills dir (e.g. `~/.agents/quill-voices/`), outside the skill folder, so `skills update` cannot overwrite them (the CLI re-fetches the skill folder and overwrites local changes in it without asking).
On first use the voice files are copied into `quill-voices/` from the skill folder; from then on every learning lands in the persistent copies.
To pick up upstream changes to the default voice, compare the skill folder's `voice.md` with yours and merge what you want.
