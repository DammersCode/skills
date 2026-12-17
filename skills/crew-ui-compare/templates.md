# CREW UI compare templates

`ui-review.mjs` writes both files. Do not edit them by hand. This file shows what they hold.

## Folder

```
.crew/screenshots/
  index.html            the review page: open entries only
  REVIEW.md             the history: one line per entry, never deleted
  <id>/row.json         title, task, change and pair headings of one entry
  <id>/before-<name>.png
  <id>/after-<name>.png
```

## Review page (.crew/screenshots/index.html)

One page for all open entries. A click on a picture shows it in full size. A click or Escape closes it.

```
UI review
<n> changes wait for your review. ...

<title> <id>
Task: <what the user asked for>
Change: <one line: what changed>
Rejected: <reason>              (only after a reject)
<pair heading>
  Before | After                (side by side, one column on a narrow screen)
<next pair heading>
  Before | After

<next entry> ...
```

## History table (.crew/screenshots/REVIEW.md)

```
| ID | Change | Commit | Created | Status | Approved | Deleted |
| --- | --- | --- | --- | --- | --- | --- |
| error-bar-slot | The bar gets its own row | 3f2a1c9 | 2026-12-13 | deleted | 2026-12-18 | 2026-12-18 |
| tree-failed-cue | Failed rows show a red cue | - | 2026-12-13 | rejected: too bright | | |
| filter-popup | The popup aligns to the header | - | 2026-12-17 | open | | |
```

Status values: `open`, `rejected: <reason>`, `open (was rejected: <reason>)` after a fix, `deleted` (approved, and the pictures and the page row are gone). Commit is `-` until `add <id> --commit <sha>` sets it.

## Report line

The pilot adds this line to a report, a pause, a handoff and the done report while `list` prints anything:

```
<n> UI changes wait for your review: <absolute path of .crew/screenshots/index.html>
```
