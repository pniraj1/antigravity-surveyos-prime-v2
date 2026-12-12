# 04 — Parser and check run on the two real trial answers (2026-12-11)

Claim Check Plan 1, Task 11. Both trials (Marine: one 2-box claim, one 201-crate claim) were run through the new code with a fresh Marine claim from the template, empty site notes, no claimed total. The answer files were taken from the 2026-12-11 session transcript and kept outside the repo (real insured data). This note holds counts and slip categories only.

## Message 1 (fact sheet)

| | Trial A (2 boxes) | Trial B (201 crates) |
|---|---|---|
| Facts parsed (`parseFacts`) | 103 | 86 |
| Doubts parsed (`parseDoubts`) | 14 | 11 |
| Questions parsed (`parseQuestions`) | 12 | 7 |
| Suggestion (`parseSuggestion`) | none | none |

No suggestion is expected: the old answers have no ORIGIN / LOSS / OUTCOME lines. The new message 1 asks for them.

## Message 2 (section blocks)

Both answers have 14 headings. All 14 matched a template section by the old titles (titles are unchanged in the template, so title matching works). 9 of 9 draftable sections were found in each answer, none missing. 5 headings are locked sections (Adequacy of Packing, Liability Under Policy, Salvage, Excess, Results and Recommendation) and are ignored by `draftableSections`. In trial A, Salvage, Excess and Results contained rupee figures and the checker never saw them; Adequacy and Liability were "NO FACTS".

Sentences per draftable section (ok / flagged / dropped). Re-run on 2026-12-12 at `a273e096b`; a sentence now ends only at a stop after a citation. Run again on 2026-12-12 after the claimed-total rule; only Insured's Claim in trial A changed. The run has no claimed total, so every amount in that section is flagged.

| Section | Trial A | Trial B |
|---|---|---|
| Nature of Packing | 1 / 1 / 0 | 1 / 1 / 0 |
| Packing Condition at Survey | 1 / 1 / 0 | 0 / 2 / 0 |
| Nature and Extent of Damage | 2 / 1 / 0 | 2 / 2 / 0 |
| Nature of Receipt Given to Carriers | no facts | 1 / 0 / 0 |
| Claim Against Carriers | 3 / 0 / 0 | 1 / 1 / 0 |
| Supposed Cause | 2 / 1 / 0 | 1 / 0 / 0 |
| Schedule and Circumstances of Loss | 3 / 3 / 0 | 1 / 2 / 0 |
| Course of Action / Observations and Verifications | 3 / 4 / 0 | 2 / 1 / 0 |
| Insured's Claim | 0 / 3 / 0 | no facts |
| **Total** | **15 / 14 / 0** | **9 / 9 / 0** |

No sentence was dropped: every sentence in both answers carries a citation to an existing fact.

## Flag categories

The Opus review found the earlier category counts in this note wrong; these replace them. Each flagged sentence is counted once.

| Category | Trial A | Trial B |
|---|---|---|
| "We observed" rule, empty Seen note | 7 | 8 |
| Number not in the cited facts | 5 | 1 |
| Percentage | 1 | 0 |
| Amount not the claimed total (no claimed total in the run) | 1 | 0 |
| **Flagged** | **14** | **9** |

1. "We observed / found / examined" with an empty Seen note is the main catch: the model writes the surveyor's own observation from document facts. Trial B's Nature of Packing sentence of this kind is flagged, as required.
2. Number not in the cited facts, format only (the cited fact holds the value, written differently): a date with the month as a word in the fact and as digits in the sentence (2 sentences in trial A, 1 in trial B); a count with a leading zero in the fact (1 sentence in trial A).
3. Number not in the cited facts, a real citation gap: the cited fact does not hold the count (2 sentences in trial A; one of them also writes an amount with ".00" where the fact has none).
4. Percentage: trial A Insured's Claim quotes a document label that contains a %. Flagged by design ("surveyor to decide").

## False positives

- The 4 format-only number flags above. The check compares digit strings, so it does not match a month written as a word, a leading zero or a trailing ".00".
- 2 "we observed" flags in trial B come from the passive "were found" / "was noticed": one sentence quotes a document, the other reports what the surveyor was told.
- The percentage flag also fires when the % is only part of a quoted document label (1 sentence).
- A "we observed" sentence that only repeats a document fact is flagged too; the check cannot tell. The surveyor clears it by recording a Seen note.

## Gaps found

- None in the parsers. Title matching and the numbering/bullet forms in the old answers all parsed.
- Unverified: whether the same sentences would pass once the new message 2 (with the `key = Title` list) is used. The old titles equal the template titles, so no difference expected.
