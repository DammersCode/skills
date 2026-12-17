# crew-ui-compare

Before and after screenshots for every visible change, for [CREW](../crew/README.md). It needs the crew skill.

When the CREW pilot changes something you can see, it takes a before and an after picture of the changed part and adds them to one review page, `.crew/screenshots/index.html`. You open the page, look at each change, and tell the pilot which ones are good. The pilot then deletes the pictures of those changes at once and continues its work. You never have to clean up.

The page shows only the changes that still wait for you. The table `.crew/screenshots/REVIEW.md` keeps the history: one line per change, with its commit, its status and the dates of creation, approval and deletion.

If you reject a change, tell the pilot why. The change stays on the page with your reason, and the fix gets new pictures in the same place. Open changes never stop the pilot. It names them in each report: `3 UI changes wait for your review: <link>`.

## Files

| File | For | Content |
| --- | --- | --- |
| [`SKILL.md`](SKILL.md) | the agent | The rules, the commands and the setup. |
| [`ui-review.mjs`](ui-review.mjs) | the pilot | `add`, `approve`, `reject` and `list`. Node only, no dependencies. |
| [`templates.md`](templates.md) | the agent | The layout of the page and the table. |
