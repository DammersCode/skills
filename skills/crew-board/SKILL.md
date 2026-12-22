---
name: crew-board
metadata:
  version: "0.0.2"
description: The optional CREW kanban board - a local page, one per repo, that mirrors the pilot's tasks from .crew/board.json. Requires the crew skill. Use when .crew/board.on exists in a CREW repo (pattern.md BOARD sends you here at session start), or when the user asks to set up, turn on or turn off the CREW board.
---

# CREW board

The board is a local kanban page (English UI, icons instead of labels) that shows the tasks of the current repo. The pilot writes `.crew/board.json` with a small CLI, and a Node server serves the page (one server per repo, see below). The background is the PlayStation 3 XMB wave with particles on a month-colored gradient (the palette button picks another color set), vendored from an MIT project (see `board/xmb/README.md`). It moves only while a task is in progress. Without WebGL2 you get the plain gradient. The page is for monitoring: you can search with typo tolerance (`/`), open a card for details, and delete finished tasks (one task with Delete pressed twice or the trash button in its window, all of them with the archive button or Shift+Delete pressed twice). It cannot move, start or change anything else: the server accepts only those two deletions, checks the Host and Origin headers and a custom header, and refuses to delete a task that is not done. Everything else is written by the pilot through the CLI. The question-mark button (or `?`) opens a help window that explains every icon and shortcut.

The board is optional. Without `.crew/board.on`, CREW needs no board rules, and this skill is not loaded.

## Files

`board/` holds the CLI `board.mjs`, `store.mjs`, `server.mjs` (one per repo, first free port from 6787), `files.mjs` (read only file preview), `refs.mjs` (file:lines references), `state.mjs`, `index.html`, `fuzzy.mjs` (search), `wave.mjs` and `xmb/` (background, vendored MIT code). Its Vitest tests live in the skills repo under `tests/crew-board/`.

## Rules for the pilot (binding while `.crew/board.on` exists)

- At session start, after the session check, run `node "$HOME/.claude/crew-board/server.mjs"` in the background from the repo root. It prints `board http://127.0.0.1:<port>` (the first free port from 6787) or, when this repo's board already runs, `board already running <address>`. The address is also in `.crew/board.url`. If it prints `ports ... busy`, say that in 1 line and ask the user.
- After each state.md update mirror the tasks with `node "$HOME/.claude/crew-board/board.mjs"` (add, set, tag; CLI below). A new task or follow-up gets its card in `backlog` when you name it, not later.
- Log each advisor consult with `ask <id>`. When the plan track starts (before G1) run `consults 0` and add the card PLAN. While background agents run, call `touch` at least every 8 minutes and tag their card `agent`; remove the tag when the agent is done.
- Before a card goes to `issues`, write the reason with `field <id> issue <text>`. Fill the card fields what, where, why and effect with `field <id> <name> <text>`; add a diagram when it helps.
- When a plan is finished or replaced, move its cards to `done` or remove them. After "done" (crew setup.md C2), run `prune`: it removes the done cards (the page can do it too). Nothing about the board goes into `CLAUDE.md`.

## Setup (once per machine)

- Do (Agent): copy the folder `board/` from the installed skill folder to `~/.claude/crew-board/`. It holds `board.mjs` (CLI), `store.mjs`, `server.mjs`, `state.mjs`, `files.mjs`, `refs.mjs`, `index.html`, `fuzzy.mjs`, `wave.mjs` and the folder `xmb/`. Do it again after a skill update. Then run `node "$HOME/.claude/crew-board/board.mjs" add smoke test && node "$HOME/.claude/crew-board/board.mjs" rm smoke` in a temporary folder (run `cd "$(mktemp -d)"` first), so no `.crew/` is left in a repo.
- Expect: both commands exit 0 and `.crew/board.json` exists. Each repo runs its own server from this shared install: it takes the first free port from 6787 up and writes its address to `.crew/board.url`, so several repos can show their boards at the same time. A second start in the same repo prints the address of the running board. Nothing is copied into the repo: the board's code is shared and read only, and only the data lives in `.crew/`. `CREW_BOARD_PORT` fixes the port.
- If not: Node 18 or later is required. Check `node --version`.

## Turn it on (once per repo)

- Do (Agent, once per repo that wants the board): create the empty file `.crew/board.on`. The trigger for the board is in crew `pattern.md` (BOARD); nothing goes into the project `CLAUDE.md`.
- Expect: the next session starts the board and mirrors its plan steps to it. To turn the board off, delete `.crew/board.on`.

## Cards

Card detail (the third `add` argument, or `detail <id> <text>`): written for a reader with ADHD, max 8 lines, no preamble. Line 1 is the goal or the next action. Then at most 5 numbered steps or the done criterion. Plain, matter-of-fact words. If the task has a flow or a connection between services (for example client, API, queue, database), add a small ASCII diagram in a fenced block (three backticks), max 8 lines, boxes and arrows.

CLI, run in the repo root: `node "$HOME/.claude/crew-board/board.mjs" add <id> <title> [detail]`, `set <id> backlog|progress|review|done|issues` (a card goes to `issues` only after its reason is written with `field <id> issue <text>`; the board shows it on the card and in the details, and it is dropped when the card leaves `issues`), `tag <id> <text>` (for example `sidecar`, `lane` or `agent`; a card in progress with the tag `agent` marks a running background agent), `detail <id> <text>`, `field <id> what|where|why|effect|diagram <text>` (`-` as the text reads it from stdin, so a long text or an SVG needs no shell quoting; empty text clears the field), `touch [id]` (a heartbeat: it refreshes the update time of the board, and of the card if you give an id, and changes nothing else), `consults <n>` (set the total), `ask <id>` (one advisor question: +1 on the card and on the total; run `consults 0` and add the card `PLAN` when the plan track starts, before the G1 question), `rm <id>` and `prune` (removes all done cards, so the file stays small). Card content: the page shows only what is on the card, so write enough for a reader who has no other file. Give every card these fields: `what` (the kind, for example Bug, Risk, Task or Question, and one sentence on what it is; the card shows it under the title), `where` (files, lines or the part of the system), `why` (the cause of an issue, or the plan line that the step serves), and `effect` (what happens to the user or the app for an issue; for a step, what it builds and its done criterion). Add `diagram` when a flow or a relation shows more than words: an SVG with dark lines on a transparent background (it starts with `<svg`), or plain text. Each text field holds at most 600 characters, the diagram 8000. Keep `detail` for notes that fit no field. A card with status `issues` shows in the In progress column with a red warning icon. The page shows Stale only when nothing was written for 10 minutes, a task is open, and no `agent` card is in progress; `CREW_BOARD_STALE_MS` (milliseconds, set for the server) changes the 10 minutes.

## Small tasks and code references

The page still cannot change a task.

- A card can hold small tasks: `sub <id> <title> [file:lines] [note]` adds one (title up to 200 characters, note up to 600, at most 50 per card), `rmsub <id> <n>` removes the n-th. The `file:lines` form is `src/a.ts:12` or `src/a.ts:12-20`; the same form inside the text of a card (issue, what, where, why, what happens) or of a note becomes a button too.
- A card opens in a window that you can move and resize (several can be open); it has the tabs Overview, Code and Ask, and on a narrow screen it is one page and the lines open under the reference. The Code tab lists every reference of the card (from its texts and the small tasks) as an entry that opens and closes; an entry shows the cited lines with five lines around them, the cited lines highlighted. A click on a reference in the Overview goes to the Code tab, closes the other entries and opens only that one.
- The server answers `GET /file?path=<file>&from=<n>&to=<n>&at=before|now` for this, read only. `at=before` (the default of the page) reads the committed version with `git show <ref>:<file>` (no shell), where the ref is `HEAD` or the value of `CREW_BOARD_BASE`, so the preview shows the state before the work that is not committed yet and not the finished solution; `at=now` reads the file as it is. A new file has no earlier version and says so. Line numbers can differ between the two versions, and when the work is already committed, `before` shows it, so set `CREW_BOARD_BASE` to the commit or branch the work started from. It serves only text files inside the repo (a symlink that leaves the repo is refused), at most 300 lines and 1 MB per file, and never a secret file (`.env`, keys, tokens, credentials, `.git`, `.ssh`, `.aws`). The Host check still applies.
- Ask works by copying: each small task and the card have a button that copies a question with the card id, the small task, its lines and the plan. The board sends nothing: the only write of the page is the deletion of finished tasks.
- Optional board reader: an agent file `board-reader.md` (cheap tier, effort low, tools Read, Grep and Glob only) that answers a question about a card or small task from the cited lines and `.crew/plan.md`. Its prompt: answer in at most 15 lines, cite file:line for every claim, quote the decisive line word for word; with no quote there is no answer, reply `ESCALATE: <why>` so a stronger model takes over; never edit, never read secret files; when asked, draft the missing card fields `what`, `where`, `why`, `effect` (600 characters each) for the main session to review. Whether the cheap tier is enough is open: a test with 20 real questions from past cards decides (it must reach 18 of 20 with correct quotes, otherwise only `what` and `where` questions stay on the cheap tier). Until that test ran, treat the cheap tier as provisional. The agent file is not part of the session check.

## Remove

Delete `.crew/board.on` in each repo, then the folder `~/.claude/crew-board/` and the skill folder `~/.claude/skills/crew-board/`.
