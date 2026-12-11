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

Sentences per draftable section (ok / flagged / dropped):

| Section | Trial A | Trial B |
|---|---|---|
| Nature of Packing | 1 / 1 / 0 | 1 / 1 / 0 |
| Packing Condition at Survey | 1 / 1 / 0 | 0 / 2 / 0 |
| Nature and Extent of Damage | 2 / 1 / 0 | 3 / 1 / 0 |
| Nature of Receipt Given to Carriers | no facts | 1 / 0 / 0 |
| Claim Against Carriers | 3 / 0 / 0 | 2 / 0 / 0 |
| Supposed Cause | 2 / 1 / 0 | 1 / 0 / 0 |
| Schedule and Circumstances of Loss | 3 / 3 / 0 | 2 / 1 / 0 |
| Course of Action / Observations and Verifications | 5 / 2 / 0 | 2 / 1 / 0 |
| Insured's Claim | 1 / 2 / 0 | no facts |
| **Total** | **18 / 11 / 0** | **12 / 6 / 0** |

No sentence was dropped: every sentence in both answers carries a citation to an existing fact.

## Slip categories found

1. "We observed / found / examined" with an empty Seen note: 6 sentences in trial A, 6 in trial B (all of the "we observed" flags). Trial B's Nature of Packing sentence "we observed ... motors wrapped in plastic" is flagged, as required. These are the main catch: the model writes the surveyor's own observation from document facts.
2. Number not in the cited facts, a likely wrong citation: trial A "2" boxes (cited facts lack the count), "1" box (the fact says "Misplaced" with no count), "3" missing items, a rupee total cited to a fact that holds a different figure; trial B a date part ("04") cited to facts that do not hold that date. 5 sentences.
3. Date not in any fact: trial A packing-list date, not present in the fact sheet at all (2 sentences, "01" and "07" parts). A real catch.
4. Percentage: trial A Insured's Claim quotes the document label "CIF+10% Mark up". Flagged by design ("surveyor to decide").

## Possible false positives

- The percentage flag also fires when the % is only part of a quoted document label (1 sentence).
- A "we observed" sentence that only repeats a document fact is flagged too; the check cannot tell. The surveyor clears it by recording a Seen note.
- Everything else flagged was a true miss on re-reading, by category above. No known-good sentence was wrongly flagged beyond these.

## Gaps found

- None in the parsers. Title matching and the numbering/bullet forms in the old answers all parsed.
- Unverified: whether the same sentences would pass once the new message 2 (with the `key = Title` list) is used. The old titles equal the template titles, so no difference expected.
