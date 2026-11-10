# skills

Agent skills for writing emails in my own voice.

## Install

```
npx skills add DammersCode/skills -g
```

Private repo: `gh auth login` (or a Git credential helper) must work first.
`-g` installs globally, so the calibrated voice is not bound to one project.

## Skills

- **quill** — writes a finished email from raw notes + the previous email; delivers an Outlook-ready HTML file. Self-contained.
- **quill-learn** — calibrates the voice files. Requires quill: it installs next to it and only edits its `voice*.md`.

## Voice files are your data

`voice.md` and `voice-<name>.md` live inside the installed quill folder and only grow through use.
`skills update` re-fetches the folder and can overwrite them — back them up first.
