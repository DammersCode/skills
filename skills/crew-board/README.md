# crew-board

An optional kanban board for [CREW](../crew/README.md). It needs the crew skill.

The board is a local page, one per repo (its address is in `.crew/board.url`, from port 6787 up). The CREW pilot mirrors its tasks to the board, and you watch them. The page only monitors: you can search with typo tolerance, open a card for details, and delete finished tasks. The PlayStation 3 XMB wave with particles over a month-colored gradient moves only while work is in progress (code from [PlayStation-3-XMB](https://github.com/linkev/PlayStation-3-XMB), MIT, kept in `board/xmb/`).

## Turn it on

1. Install the board once per machine: [SKILL.md, Setup](SKILL.md#setup-once-per-machine).
2. Create the empty file `.crew/board.on` in each repo that wants the board.

The next CREW session starts the board. To turn it off, delete `.crew/board.on`.

## Files

| File | For | Content |
| --- | --- | --- |
| [`SKILL.md`](SKILL.md) | the agent | The pilot's board rules, the setup and the CLI. |
| [`board/`](board/) | you and the pilot | The CLI `board.mjs`, the server, the page and the vendored background. |
