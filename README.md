# skills

A skills repo for Claude Code and other agents that support agent skills. A skill is a folder with a `SKILL.md` file: its frontmatter (name, version, description) tells the agent when to load it, and its body tells the agent what to do. The agent loads a skill only when a task matches the description.

## Skills

| Skill | Version | What it does |
| --- | --- | --- |
| [crew](skills/crew/README.md) | 0.0.78 | A working pattern that saves tokens, for Claude Code and Claude models only. One main session talks to you. An advisor model answers a question when a gate needs it. Cheap helpers look things up, and helpers sized to the fix make fixes. Three modes, and checks in hooks and CI (continuous integration). |
| [crew-board](skills/crew-board/README.md) | 0.0.2 | The optional kanban board for crew: a local page per repo that shows the pilot's tasks; requires crew. |
| [crew-ui-compare](skills/crew-ui-compare/README.md) | 0.0.2 | A before and an after screenshot of each visible change on one review page, deleted when you approve it, with a history table; requires crew. |
| [quill](skills/quill/README.md) | 0.0.3 | Writes a finished email in your voice from raw notes and the previous email; delivers an Outlook-ready HTML file. |
| [quill-learn](skills/quill-learn/README.md) | 0.0.3 | Calibrates quill's voice files; requires quill. |

## Install and update

Install all skills, or select the ones you want. `skills` is an installer for agent skills, and `-g` installs them for your user account, so that every project sees them:

```
npx skills add DammersCode/skills -g
```

Update the installed copies:

```
npx skills update
```

The update replaces each installed skill folder as a whole. Local edits inside a skill folder are lost. A skill that keeps user data stores it outside its folder (quill: see its README).

## Layout

```
skills/<name>/SKILL.md    agent entry (frontmatter: name, metadata.version, description)
skills/<name>/README.md   human overview of that skill only
skills/<name>/...         the skill's other files
docs/                     repo-level test material (quill A/B test suite)
AGENTS.md                 rules for editing the skills in this repo
```

## Conventions

- Everything is written in English.
- Each skill's version lives in its `SKILL.md` frontmatter and in the table above. Every change to a skill bumps it (0.0.x to the next number) in both places.
- Version management is a repo concern. Installed copies are replaced as a whole by an update, so a skill never carries rules about its own versioning.
- Each skill's `README.md` describes only that skill. This file describes the repo.

## Development

Tests use [Vitest](https://vitest.dev) and live in `tests/`. Run `npm install` once, then `npm test`.
