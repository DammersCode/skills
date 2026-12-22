---
name: crew-ui-compare
metadata:
  version: "0.0.2"
description: Before and after screenshots for every visible UI change in a CREW repo - one review page (.crew/screenshots/index.html), one history table (.crew/screenshots/REVIEW.md), and cleanup as soon as the user approves a change. Requires the crew skill. Use when a change touches anything a user can see (app UI, styles, examples, docs site), when the user approves or rejects a UI change, and before any report, pause or handoff while UI reviews are open.
---

# CREW UI compare

The user checks each visible change on one page of before and after pictures. The pilot keeps that page short: it shows only the changes that still wait for review. When the user approves a change, the pilot deletes its pictures at once. A table keeps the history.

Terms:

- Entry: one visible change. It has a row on the page, a line in the table and a folder of pictures.
- Pair: one before picture and one after picture of the same changed part.
- id: the name of an entry, in lowercase letters, digits and dashes, for example `error-bar-slot`.

## Rules

1. Every visible change gets an entry with one pair per changed part. Both pictures of a pair use the same page, the same viewport, the same theme and the same state (an open menu, a focused cell, an error text).
2. Crop both pictures of a pair to the same area: the changed part (a popup, a heading, one menu), with just enough around it to show where it is.
3. Take "before" on the old code (a worktree at the base commit) and "after" on the new code. Save them as `.crew/screenshots/<id>/before-<name>.png` and `.crew/screenshots/<id>/after-<name>.png`. `<name>` names the part, for example `light` or `filter-popup`.
4. Before you report the change as done, run `add` (commands below). It writes the row on the page and the line in the table. Give the user the absolute path of `.crew/screenshots/index.html`.
5. If the user says that a change is good, run `approve <id>` at once. Do not ask first: the user's word is the go-ahead. It is not a G4 (c) action, and it runs in mode 3 too. The command takes less than a second. Then continue the work.
6. When you open a pull request, put the pairs of its open entries in the description: a table with the columns `Before` and `After`, pictures as attachments. An approval never waits for this upload.
7. If the user rejects a change, run `reject <id> "<reason>"`. The row stays on the page. Fix the change, take new pictures into the same folder, and run `add <id>` again (add `--commit <sha>` when the fix is committed). The row and the table line stay the same. The status becomes `open (was rejected: <reason>)`, so the table keeps the reason.
8. Open entries never block the work. Continue with the next step.
9. In every report, pause, handoff and done report, run `list`. If it prints anything, name the open entries in one line, for example: `3 UI changes wait for your review: R:\repo\.crew\screenshots\index.html`. If it prints nothing, say nothing about UI review.
10. Only `approve` deletes pictures. Nothing is deleted because of its age.
11. Never commit the pictures, the page or the table. They live in `.crew/`, which crew setup.md B3 keeps out of git.

## How to take the pictures

Use the browser tool that the project already has. With Playwright, `locator.screenshot({ path })` crops to one element, and `page.screenshot({ path, clip: { x, y, width, height } })` crops to an area. Put a helper script for a project in `.crew/scratch/` and run it from the repo root, so that it finds the Playwright of the project. A screenshot run that needs a browser download waits for the user's yes.

## Commands

Run them in the repo root. The script needs Node 18 or later and nothing else.

| Command | What it does |
| --- | --- |
| `node "$HOME/.claude/crew-ui-compare/ui-review.mjs" add <id> "<title>" "<task>" "<what changed>" [<name>=<label>...] [--commit <sha>]` | Reads the pairs in `.crew/screenshots/<id>/`, writes the row on the page and the line in the table (status `open`). `<name>=<label>` sets the heading of a pair, for example `light="Light theme, compact"`. Run again with only the id to reload the pictures after a fix. |
| `... approve <id>` | Deletes the folder of the entry and its row on the page. Sets the status to `deleted`, with today's date as Approved and Deleted. |
| `... reject <id> "<reason>"` | Sets the status to `rejected: <reason>`. The row stays and shows the reason. |
| `... list` | Prints `<n> UI changes wait for your review: <path of index.html>` and one line per open entry. Prints nothing when no entry is open. |

The command refuses an id with other characters, an entry that is not open, and a picture without its partner. The formats of the page and the table are in [templates.md](templates.md).

## Setup (once per machine)

- Do (Agent): copy `ui-review.mjs` from the installed skill folder to `~/.claude/crew-ui-compare/`. Do it again after a skill update. Then run `node "$HOME/.claude/crew-ui-compare/ui-review.mjs" list` in a temporary folder (run `cd "$(mktemp -d)"` first).
- Expect: the command prints nothing and exits 0.
- If not: Node 18 or later is required. Check `node --version`.

## Remove

Delete the folder `~/.claude/crew-ui-compare/` and the skill folder `~/.claude/skills/crew-ui-compare/`. Delete `.crew/screenshots/` in each repo when you no longer need the history.
