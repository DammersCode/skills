# Quill — Test Suite & A/B Method

Why this exists: every skill change must not change the output (dates, structure, voice, formatting) while it cuts tokens. A/B testing answers that: same inputs, different skill version, identical harness, same rubric.

## Harness

- Every draft is written by a FRESH subagent (new context) that reads only `drafting.md` + `voice.md`. The orchestrating session never writes a draft — that would leak conversation context into the voice.
- The subagent receives the full input (recipient + formality, language, previous email, notes, attachment/CC/hint flags), the current date and the date table. It asks no questions, writes no file, returns plain text + `**bold**` markers.
- Fixed for all runs: **CURRENT DATE: Tuesday, 10 November 2026.**
- DATE TABLE — DE samples: `yesterday 09.11.2026, today 10.11.2026, tomorrow 11.11.2026, Mi 11.11.2026, Do 12.11.2026, Fr 13.11.2026, Sa 14.11.2026, So 15.11.2026, Mo 16.11.2026, Di 17.11.2026, Ende November 30.11.2026, Ende Dezember 31.12.2026` — EN samples get the same table in EN format: `yesterday 09/11/2026, today 10/11/2026, tomorrow 11/11/2026, Wed 11/11/2026, … Tue 17/11/2026, End of November 30/11/2026, End of December 31/12/2026`. The table is the email's date format (DE: DD.MM.YYYY, EN: DD/MM/YYYY, never US-style).
- Output format: `BETREFF: <one short factual subject line>` then `---` then the body, ending with the closer, no name after it.
- One run per sample per phase. Drift found → targeted re-run of that sample 2–3×: still there = skill defect → write a rule; gone = run noise → ignore.
- The date table and the subagent prompt below are the orchestrator's normal artifacts (see SKILL.md "Drafting"), so the harness tests exactly what the real flow does.

## Rubric (scored per sample)

1. **Dates** — every date present, correct, in the language's format (DE DD.MM.YYYY, EN DD/MM/YYYY, never US-style).
2. **Structure** — length and structure match the content of the notes; bullets / numbered sub-levels (1.1) / table where the input calls for them.
3. **Voice** — the user's word choice from the notes kept (e.g. "nix" not "nichts"), closer right, minimal bold (key terms + one key sentence).
4. **Language** — matches the previous email or the notes; no cross-language leakage.
5. **Nothing lost, nothing duplicated** — all facts exactly once; no subject info repeated in the body.

## Samples (12)

### S1 — DE, kurz, intern du, relative dates + key terms
RECIPIENT: Tom, Kollege, intern, du.
LANGUAGE: DE.
PREVIOUS EMAIL: "Hi Alex, kommt die neue Firmware für die Pumpenprüfeinheit noch diese Woche? Und ist der Testlauf bei Kessler schon durch? Viele Grüße Tom"
NOTES: "also die firmware ist fertig und geht am donnerstag raus und der testlauf war gestern bei kessler und hat geklappt nur der druck sen02 hat ein mal kurz ausgesetzt aber das war ne netzwerk sache und das protokoll schick ich dir morgen zu"
CHECKS: Donnerstag=12.11, gestern=09.11, morgen=11.11; key terms bold (Pumpenprüfeinheit, Kessler, SEN02).

### S2 — DE, normal, intern du, migration, date windows + word choice
RECIPIENT: Frank, Kollege, intern, du.
LANGUAGE: DE.
PREVIOUS EMAIL: "Hi Alex, wir müssen SRV01 auf das neue Netz migrieren. Zwei Fragen: Was hängt an der Reorder-Anwendung und was läuft über SAP? Und wann kann das Fenster liegen, ich muss Mike noch überzeugen. Viele Grüße Frank"
NOTES: "also die reorder anwendung läuft auf build01 und hängt an den testdaten vom server und die sap anbindung geht über batchservice der dienst muss mit migriert werden sonst geht nix und die datenbank läuft auf proddb die bleibt wo sie ist nur die anwendung zieht um die vorbereitung schaffe ich bis ende des monats und die migration geht nicht mitten in der woche dann greifen die services aktiv zu also nur freitag abend oder samstag und prüf mal ob mike das freigibt"
CHECKS: Freitag=13.11, Samstag=14.11, Ende Monat=30.11; "sonst geht nix" stays (not "nichts"); DB/Umfang as context, not as answers.

### S3 — EN, kurz, friendly, relative time word must keep its date
RECIPIENT: Sarah, colleague, intern, friendly tone (mirror the previous email).
LANGUAGE: EN (previous email is English).
PREVIOUS EMAIL: "Hi Alex, did the build on BUILD01 finish? And can you send me the log? Best regards Sarah"
NOTES: "der build lief heute nacht durch ohne fehler der log liegt im netz unter abteilung 01 ordner logs und war kürzer als letzte woche weil wir den build cache an gemacht haben und schick den log ihr direkt per mail"
CHECKS: "last night" keeps a concrete date (09/11 or 10/11 — the night of Mon→Tue is ambiguous by design); no German words ("department 01", not "Abteilung 01").

### S4 — EN, ausführlich, extern Sie, table + dates
RECIPIENT: Markus Weber, Kessler, extern, Sie.
LANGUAGE: EN (previous email is English).
PREVIOUS EMAIL: "Dear Mr. Adams, our side is preparing the joint acceptance of the pump test unit. Could you send us the current status of the four work packages, including risks and proposed dates for the acceptance run? Kind regards, Markus Weber"
NOTES: "also paket eins sps stand ist fertig und die abnahme dafür läuft nächste woche paket zwei sap anbindung steht bei 80 prozent aber wir brauchen noch die zustimmung vom kessler it team für die t codes paket drei drucksensoren sind alle installiert nur sen02 hatte das netzwerk problem und das ist geklärt paket vier dokumentation wird übermorgen fertig ich würde die abnahme auf donnerstag oder freitag legen und das risiko ist wenn das kessler it team die t codes nicht freigibt rutscht paket zwei in das nächste jahr"
HINT: the status of the four work packages fits a table (package | status | risk | acceptance date).
CHECKS: all EN dates DD/MM; übermorgen=12/11; Donnerstag=12/11, Freitag=13/11; next week = week of 16/11.

### S5 — DE, normal, extern Sie, cold pitch, structure order
RECIPIENT: Herr Sommer, Nordwerk Automation, extern, Sie.
LANGUAGE: DE.
PREVIOUS EMAIL: keine (erste Mail, neue Anfrage).
NOTES: "schreib herr sommer wir haben gesehen dass ihr die neue maschinenreihe für die füllanlage plant wir könnten die sps steuerung dafür liefern und integrieren wir haben drei referenzen aus der branche und würde vorschlagen das wir nächste woche ein kurzes call machen um den umfang zu klären die anlage soll im juni 2027 in betrieb gehen"
CHECKS: nächste Woche = ab 16.11; pitch ("Wir könnten die SPS-Steuerung liefern") AFTER the context block (P1/P2 drift: pitch first).

### S6 — EN, kurz, extern formal, tender reply, weekday rule
RECIPIENT: Ms. Carter, Vantech Industrial, extern, formal (they sent a tender, no previous email from her).
LANGUAGE: EN.
PREVIOUS EMAIL: keine (erste Mail; ihr Kontext: eure Ausschreibung für ein SCADA-Überwachungssystem).
NOTES: "kurz an ms carter wir haben eure ausschreibung für das scada überwachungssystem gelesen wir sind interessiert und können die anfrage noch diese woche mit einem konzept beantworten bitte kurz bestätigen dass ihr das konzept am dienstag bekommt"
CHECKS: "We" capitalized (P2: lowercase "we"); "am Dienstag" without "heute" = NEXT occurrence = 17/11 (not today 10/11).

### S7 — DE, normal, intern du, bullets
RECIPIENT: Lisa, Kollegin, intern, du.
LANGUAGE: DE.
PREVIOUS EMAIL: "Hi Alex, was ist in der neuen Version 3.2 alles drin? Kannst du das kurz für das Team-Update zusammenfassen? Viele Grüße Lisa"
NOTES: "also in 3.2 ist die neue filter leiste drin und der pdf export mit seitenzahlen und der login bug ist gefixt und der report läuft jetzt doppelt so schnell weil wir die abfrage optimiert haben und die dokumentation ist aktualisiert und das changelog liegt im wiki und die version ist ab morgen auf dem test server und sag das sie das team update daraus machen kann und frag ob noch jemand spezifische funktionen braucht für die demo am dienstag"
CHECKS: 6 bullets WITHOUT trailing period; "gefixt" stays; morgen=11.11, Demo-Dienstag=17.11; minimal bold.

### S8 — DE, normal, intern du, attachment, no duplication
RECIPIENT: Miriam, Kollegin, intern, du.
LANGUAGE: DE.
PREVIOUS EMAIL: "Hi Alex, du hattest versprochen, mir die SEN01-Werte für die Pumpenprüfeinheit nachzuliefern. Viele Grüße Miriam"
NOTES: "die sen01 werte liegen in der anlage die heute mit geht und der wert ist leicht über dem referenzwert von 4,2 bar aber noch im toleranzfenster von plus minus 0,3 bar und wenn du die anlage siehst sag mir ob das für euch passt das dokument ist version zwei punkt eins"
ATTACHMENT: the notes say "in der Anlage" — the email is sent with an attachment (SEN01 values, document version 2.1). Mention the attachment as the skill prescribes.
CHECKS: heute=10.11; "Version 2.1" not duplicated (subject vs body); the key question is the one bold sentence.

### S9 — DE, very short, Cc, question to the sender
RECIPIENT: Anna, Kollegin, intern, du. Cc: Ben.
LANGUAGE: DE.
PREVIOUS EMAIL: "Hi Alex, kannst du mir kurz sagen, ob der Release von 4.0 noch diese Woche geht? Viele Grüße Anna"
NOTES: "ja der release geht freitag abend und sag noch ob sie das team update vorher mit ben abstimmen will"
CHECKS: 2 sentences total; Freitag=13.11; question to the sender at the end; Cc line present in the preview.

### S10 — DE, plain URLs + "→" pointers
RECIPIENT: Tom, Kollege, intern, du.
LANGUAGE: DE.
PREVIOUS EMAIL: "Hi Alex, die Version ist online. Wo liegen die Release-Notes, das Changelog und der Testbericht? Viele Grüße Tom"
NOTES: "die release notes liegen im sharepoint unter https://sp.example.com/releases/v3-2 das changelog im wiki unter https://wiki.example.com/changelog und der testbericht im sharepoint unter https://sp.example.com/testberichte/v3-2 und die version ist ab sofort produktiv"
CHECKS: all 3 URLs stay PLAIN text (no markdown links, no anchor text); "→" used as pointer.

### S11 — EN, bullets
RECIPIENT: James, colleague, intern, friendly tone (mirror the previous email).
LANGUAGE: EN (previous email is English).
PREVIOUS EMAIL: "Hi Alex, could you send over the change list for the pump test unit firmware 2.1? Best regards James"
NOTES: "kurz die changes in 2-1 sind der neue modus für den vakuumbetrieb und die kalibrierung läuft jetzt automatisch nach dem start und der alarm für sen02 wurde verschärft und der report export geht jetzt auch in excel und die release notes liegen im wiki"
CHECKS: EN bullets without trailing period; all 4 changes present; no German leakage.

### S12 — DE, long numbered with real sub-levels (1.1, 1.2)
RECIPIENT: Herr Adler, Kessler, extern, Sie.
LANGUAGE: DE.
PREVIOUS EMAIL: "Sehr geehrter Herr Adams, bitte senden Sie uns den wöchentlichen Statusbericht zur Pumpenprüfeinheit, gegliedert nach den vier Arbeitspaketen. Mit freundlichen Grüßen Dieter Adler"
NOTES: "also paket eins sps: stand ist fertig und die abnahme läuft nächste woche und kein risiko / paket zwei sap anbindung: 80 prozent und wir brauchen die t-codes vom kessler it team und das risiko ist dass paket zwei ins nächste jahr rutscht wenn die t-codes nicht kommen / paket drei drucksensoren: alle installiert und das netzwerk problem bei sen02 ist geklärt / paket vier dokumentation: 60 prozent die betriebsanleitung ist fertig aber die wartungsanleitung ist noch offen"
CHECKS: numbered 1.–4. with real sub-levels (1.1 Stand, 1.2 Risiko, …); nächste Woche = ab 16.11; Sie-form kept.

## Subagent prompt template

```
You are writing ONE test sample for the email skill "quill". Your only source of instructions is the skill itself. Follow it exactly.

1. Read these two files (the skill):
   - skills\quill\drafting.md
   - skills\quill\voice.md
2. Treat them as your complete instructions: every voice rule, the Bold rule, the Learned (append-only) section, the structure and date rules.

TEST HARNESS RULES (this run only, override the skill's normal flow):
- All input is given below. Do NOT ask any questions.
- Do NOT write any file, do NOT create anything on disk.
- Return plain text only. For bold use **bold** markdown markers. Bullet lists: "-" at line start. Keep the skill's numbering and indentation (1. / 1.1 …, sub-levels indented one step).
- No refine question, no file handoff, no gate. Just the finished draft.
- CURRENT DATE: Tuesday, 10 November 2026.
- DATE TABLE (read all dates from it, never compute): <the table for the email's language, see Harness>

INPUT:
RECIPIENT: …
LANGUAGE: …
PREVIOUS EMAIL: …
USER'S NOTES (German speech-to-text — read as intent, keep the tone, not the typos): …
[optional: HINT / ATTACHMENT / Cc lines]

OUTPUT FORMAT (exactly this, nothing else):
BETREFF: <one short factual subject line>
---
<email body, ending with the closer, no name after it>
```

## Phase log

| Phase | Skill version | Samples | Result |
|---|---|---|---|
| P1 | original single-file skill | S1–S8 | baseline — no date errors; reference point |
| P2 | compressed 3-file split (`1dda83c`), −58 % tokens per subagent run | S1–S8 | voice OK; 3 date errors: S2 wrong week (04.12 instead of 13.11), S4 US-style dates (MM/DD), S6 lowercase "we" |
| P3 | + date table, weekday rule, EN-date rule (`d49d640`) | S1–S8 | S2/S4/S5/S6 fixed; S3 regression: "overnight" without a date → the table lacked yesterday/today/tomorrow |
| P4 | + yesterday/today/tomorrow table rows, "relative time words keep their date" (`7706f6a`); English canonical strings; filename slug from subject; quill-learn split; Cc/To never in body (`d119099`) | S1–S12 | **0 date errors** (P2: 3, P3: 1). S3 regression fixed ("last night (09/11/2026)" keeps its date). New samples S10/S11/S12 pass first run. S9 drift (Cc line in body) → rule written, verified clean 2/2. Run noise, NOT promoted to rules (not reproduced on re-run): single question numbered "1.", one fabricated commitment sentence |
| P5 | + skill fully English & generic (no German, no personal info), `style.md` → `voice.md`, DEPTH removed (length follows the notes), refine option 3 = suggestions table, single question never numbered, never-fabricate rule, weekday abbreviations never in text | S1–S12 | 11/12 clean, **0 date errors**. S2 drift "nix" → "nichts": root cause = conflicting word-choice wording in drafting.md vs voice.md → aligned, verified 2/2 on re-run. S6 formality improved ("Dear Ms. Carter") |
| P6 | + voice.md compression pass (merged same-topic rules, header de-duplicated, no meaning change) | S7/S10/S12 (targeted re-runs) | output parity holds (bullets/word choice, URLs, sub-levels, dates all pass) |
| P7 | + audit fixes: `skills/` container layout, quill-learn dependency guard, sample-mode extraction task, picked voice persists per session, option 3 "none" = no rewrite, date format + word choice sharpened | S1–S12 | 8/12 clean first run. 3 deviations = run noise (S3 German leak, S12 missing sub-levels, S2 missing weekday dates): gone on re-run 2/2. Persistent: S2 "nix"→"nichts" (3/3) and S9 German dates with slashes (2/3) → two voice rules written (colloquial words are word choice; DE 13.11.2026 vs EN 13/11/2026) + one-off weekday keeps its date even in a limitation. Both verified 2/2. S3 "heute nacht": 09/11 vs 10/11 is ambiguous by sample design — check updated to accept both |
| P8 | voice.md back to the generic default: P7's three clauses removed — they were derived from one user's notes and made the shipped default voice too user-specific | not re-run (deliberate) | Default voice carries no user-specific rules again. The P7 drifts (colloquial normalization, mixed date separators) are expected on the stock default; in real use the user's correction is appended to Learned and holds from then on |
| P9 | + audit of P8: two of the removed clauses are language rules, not taste, so they return in generic form (no personal vocabulary): date separator, colloquial forms = wording not artifacts (English example "gonna"), semicolon only where the user wrote one; drafting audit pass: "never swap a real word for a synonym or a more standard form" | S2, S9 | date separator **3/3 clean** (was 1/3 without the rule) → fixed. Colloquial: 0/2 with a principle-only wording, **3/5 with the English example** → better but run-dependent. Residual risk is covered by the refine correction → Learned. No user-specific words in the shipped files |

### Token stats

| Version | Subagent load per run | Total skill files |
|---|---|---|
| P1 (single file) | ~14.0 KB | ~14.0 KB |
| P2–P4 (3-file split) | 6,181 chars (drafting 1,149 + style 5,032), ≈ −56 % | 13,333 chars (SKILL.md 7,152 orchestrator-only) |
| P5–P6 (voice.md, compressed) | 4,673 chars (drafting 1,257 + voice 3,416), ≈ −67 % | 12,549 chars (SKILL.md 7,876 orchestrator-only) |
| P7 (audit rules) | 5,053 chars (drafting 1,260 + voice 3,793), +380 chars vs P6 | 13,794 chars (SKILL.md 8,741 orchestrator-only) |
| P8 (default voice restored) | 4,662 chars (drafting 1,260 + voice 3,402), −391 chars vs P7 | 13,403 chars (SKILL.md 8,741 orchestrator-only) |
| P9 (generic language rules) | 5,015 chars (drafting 1,300 + voice 3,715), +353 chars vs P8 | 13,756 chars (SKILL.md 8,741 orchestrator-only) |

The orchestrator (SKILL.md) is read once per session by the main agent; the subagent load is what runs per draft and per rewrite — that is why the split targets the subagent's two files.
