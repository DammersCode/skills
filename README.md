# skills

Agent skills for writing emails in my own voice.

## Install

```
npx skills add DammersCode/skills -g
```

Private repo: `gh auth login` (or a Git credential helper) must work first.
`-g` installs globally, so the calibrated voice is not bound to one project.

## Skills

| Skill | Version | What it does | Notes |
|-------|---------|--------------|-------|
| **quill** | 0.0.1 | Writes a finished email from raw notes + the previous email; delivers an Outlook-ready HTML file | Self-contained |
| **quill-learn** | 0.0.1 | Calibrates the voice files | Requires quill: installs next to it, only edits its `voice*.md` |

Both install with the one command above (`npx skills add DammersCode/skills -g`); the CLI lets you pick which skills to take.

## Voice files are your data

`voice.md` and `voice-<name>.md` live inside the installed quill folder and only grow through use.
`skills update` re-fetches the folder and can overwrite them — back them up first.
