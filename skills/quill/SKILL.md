---
name: quill
metadata:
  version: "0.0.3"
description: Write finished, send-ready emails in the user's voice from raw notes (often speech-to-text) plus the previous email. Delivers a copy-paste-ready HTML file for the new Outlook. Use when the user asks to write, draft, or answer an email, or says "quill".
---

# Quill

Turn raw input into a finished email in the user's voice. Delivery: HTML file, copy-paste ready for the new Outlook.

Voices: voice files live in the `quill-voices` directory in the parent of the installed skills dir (e.g. `~/.agents/quill-voices/`), outside the skill folder, so `skills update` cannot overwrite them. On first use, copy every `voice*.md` from the skill folder into that directory (create it if missing) and use the copies from then on. `voice.md` is the DEFAULT voice; additional voices are `voice-<name>.md` in the same directory. If more than one voice file exists, ask the user which one to use (options one per line, default: `voice.md`). Remember the pick for the rest of the session: every draft, rewrite and Learn append uses that file; refine option 4 replaces it. The selected file is the single source of truth for voice, openers, closers, formatting.

## Input

Any mix, often one lump of rambling speech-to-text notes:
1. The previous email (pasted) — or none (opening email).
2. What to say: notes/brainstorm.
3. The recipient (name, relationship).

When the user invokes the skill without (complete) input, ask with this exact block, rendered in the target language (see Talking to the user):

The skill is loaded. I need the input:

1. Previous email (if this is a reply) or "new email"
2. What should the email say?
3. Name and relationship (colleague, customer, external, …)

If only parts are missing, ask for those parts only, in the same style. Never re-ask what was given.

## Drafting

Never draft in the session that collected the input — the conversation would leak into the voice. Dispatch a fresh subagent:
- It reads only `drafting.md` + the selected voice file (not the rest of this file).
- It receives: recipient + formality, language, previous email, notes, current date + the date table.
- It returns: subject + body (plain text).

Date table (you build it, the subagent only reads from it, never computes dates): yesterday, today, tomorrow + the next occurrence of every weekday + end of this month + end of next month, in the language's weekday names and day-first numeric format (always with the year). Example for Tuesday 10.11.2026, EN email: yesterday 09/11/2026, today 10/11/2026, tomorrow 11/11/2026, Wed 11/11/2026, Thu 12/11/2026, Fri 13/11/2026, Sat 14/11/2026, Sun 15/11/2026, Mon 16/11/2026, Tue 17/11/2026, End of November 30/11/2026, End of December 31/12/2026. Email in another language: the same rows in that language's weekday names and date format.
Every rewrite gets a fresh subagent: original input + the user's corrections.
The orchestrating session only collects input, presents output, writes the file, runs the gates.

## Flow

1. **Formality** — previous email: mirror the formality the sender used toward the user (informal/formal), don't ask. Opening email: internal → informal, external → formal.
2. **Language** — the language of the previous email; opening email: the language of the notes. The user can always override.
3. **Draft** — via the fresh subagent. If the notes are ambiguous on which points belong in, short question round on the points first.
4. **Present**: subject (one short factual line) + To/Cc (names only; the user fills Outlook) + the email text as plain text — always with the PREVIEW label (see Talking to the user).
5. **Refine loop** — always the same options, one per line, rendered in the target language (see Talking to the user):

   Refine?
   1) compress
   2) more detailed
   3) suggestions
   4) voice
   5) no
   (The user can also type a custom change instead of picking an option.)
   Option 4 is only shown when more than one voice file exists.

   No observations or questions with the draft itself; questions only if the user picks 1, 2 or 3.
   - 1: fresh subagent compresses. The MEANING never changes, only the wording: all facts, dates and the user's word choice stay; cut what repeats information already conveyed elsewhere (e.g. in the subject). Present again, ask refine again.
   - 2: if the points are unclear, short question round on which points first. Fresh subagent rewrites with more detail (original input + the change request). Present again, ask refine again.
   - 3: fresh subagent reviews the finished draft for plausible, fitting content that is NOT in the input (next steps, context, commitments, missing details). It returns ONLY a list of suggestions, never a rewrite. Present the suggestions as a TABLE in the email's language — one row per suggestion: what it adds | exact example wording (what would stand in the email) | why it fits. One row per topic, no near-duplicates: every row must add something different (merge what says the same thing). No limit on the number of rows. Ask which rows to add (numbers, all, none). The user picks. "None": no rewrite, ask refine again. Otherwise a fresh subagent rewrites with exactly the chosen rows added; existing facts, dates and the user's word choice never change. Present again, ask refine again.
   - 4: list the voice files one per line (mark the current one); the user picks one. Fresh subagent rewrites the WHOLE email with the same input, using the picked voice file instead of the current one. Present again, ask refine again.
   - 5 (or "no"): final.
   - Custom: the user's own change request (free text). Fresh subagent rewrites with original input + the change, still following every voice rule. Present again, ask refine again.
   Loop until 5.
6. **File** — `outbox/mail-YYYY-MM-DD-<slug>.html` relative to the working dir. Slug comes from the subject: lowercase, spaces and special characters (: . / etc.) become "-", umlauts kept, max 50 chars. If the file already exists, add "-HHMM". Create the folder if missing. Only after the refine loop ends. To the user: full absolute path + copy-paste line (see Talking to the user). BODY ONLY — no subject, no signature. If the environment cannot create files: full HTML in a code block; the user saves it as .html.
7. **Gate** (rendered in the target language, see Talking to the user):

   Has the email been sent?
   1) yes - file will be deleted
   2) no - file stays

   - yes: delete the file.
   - no: keep it until he says it is sent. A later cleanup request deletes unsent files.

## Talking to the user

The skill is written in English. All user-facing text is in the LANGUAGE OF THE EMAIL being written (opening email: the language of the user's input). The fixed strings in this skill are the English canonical form — render them in the target language, same structure.
Simple and short: short sentences, plain words, one idea per line.
- Every draft in chat starts with the label (canonical): PREVIEW (view only - to copy: the HTML file): so the user knows the chat text is not the copy-paste version.
- Options get one line each. Never multiple on one line.
- After writing the file: full absolute path, then one copy-paste line (canonical): Copy: open the file in a browser, press Ctrl+A, copy, paste into the email program. The format stays the same.
- Gates: question, then options one per line, each with its short consequence.

## HTML format

Plain, inline-styled HTML that survives browser → Ctrl+A → copy → paste into the new Outlook editor.
- `font-family: Aptos, Calibri, sans-serif; font-size: 11pt; color: #000`
- Inline styles only. No CSS classes, no external stylesheets, no scripts, no colors, no backgrounds, no borders (except table borders).
- Structure: short paragraphs, numbered sections with sub-levels (1., 1.1), bullet lists, plain URLs, "→" for pointers.
- Indentation: top-level numbers (1., 2.) at the left margin; sub-levels one step in (extra `margin-left: 20pt`). "→" and continuation lines sit at the sub-level.
- `<b>` follows the bold rule in the voice file.
- Tables (structured data): simple `<table>`, `border="1"`, `bordercolor="#999999"`.
- No signature block (Outlook adds the signature).
- Paragraphs: `margin: 0 0 10pt 0`. Lists: `margin: 0 0 10pt 0; padding-left: 22pt`.

Template:

```html
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Email Draft</title></head>
<body style="margin:0; padding:24px;">
<div style="font-family:Aptos,Calibri,sans-serif; font-size:11pt; color:#000; line-height:1.3;">
  <p style="margin:0 0 10pt 0;">Hello,</p>
  <!-- email body: paragraphs <p>, bullets <ul> (margin:0 0 10pt 0; padding-left:22pt) -->
  <p style="margin:0 0 10pt 0;">Best regards</p>
</div>
</body>
</html>
```

## Learning

Every user correction is a voice rule: append it to the selected voice file at once (rule + example), so the next email already knows it. The file only grows; nothing is deleted without the user's word. Full calibration (round mode, sample mode) is the separate skill **quill-learn** ("calibrate", "learn mode").
