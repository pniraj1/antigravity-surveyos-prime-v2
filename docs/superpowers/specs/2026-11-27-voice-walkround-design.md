# Voice walk-round: speak the notes once, Prime files them

Date: 2026-11-27 · Apps: SurveyOS Scan (records) + SurveyOS Prime (understands) · Status: design, not built

## Why

At the vehicle the surveyor fills Scan's notes one field at a time (typing or the Gboard mic). That is slow. Surveyors find it easier to walk round the vehicle and speak everything once: odometer, how it happened, load, damages part by part, severity, garage, travel and toll. This feature lets them record that one walk-round in Scan; Prime then has Gemini listen to it and puts each piece in the right section, for the surveyor to approve.

The product is about removing admin. AI assists; the surveyor approves every value (IRDAI: assessment is surveyor-made).

## Goals

- One long recording per claim in Scan, covering the survey notes (Spot or Valuation, whichever the claim is) and the Fee Bill notes, fee bill last.
- While recording, Scan shows what is still to cover, as cue cards.
- Prime, on **From Phone**, sends the recording to Gemini (surveyor's own key) and shows the results inside the existing phone-notes review: fill, differ, rows, plus "Pick a section" and "Couldn't place".
- When Gemini is unsure which damage component a damage belongs to, the surveyor picks; nothing is guessed silently.
- A plain transcript is kept on the claim as the record of what was said.

## Non-goals

- No AI, no Gemini key, and no network use for understanding on the phone. Scan only records.
- No automatic ticking of cue cards (would need on-phone speech recognition). Add later only if surveyors ask.
- No time marks from cue ticks are sent to Prime (a late tick would be a wrong hint; the words decide the section).
- No photo-taking during recording.
- No non-motor departments (Marine etc. are Prime-only).
- No assessment rows, amounts other than Fee Bill fields, or insured / policy / driver identity from the recording.

## Anti-goals (a failure even if it works)

- Any value written to the claim without the surveyor's Apply.
- A recording lost because the screen locked, the app was backgrounded, or a stray tap ended it.
- Prime nagging about the same recording on every From Phone.
- A cue-card screen so busy it cannot be read at arm's length in sunlight.

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | **Scan records, Prime listens** | Results seen only at the desk; Scan stays AI-free, works offline on site, one copy of the "which field" logic (Prime) | **Picked by owner** |
| B | Scan calls Gemini itself | Results on site, but key on the phone, needs signal on site, field logic duplicated in Kotlin | Rejected |
| C | Android speech-to-text, Prime maps text | Recogniser stops at pauses, weak on Hindi/Marathi mixing and part names | Dropped |

## Constraints

- Prime↔Scan rule: both sides change together; the handover doc is the contract (`../SurveyOS Scan/docs/handover/`).
- Cost: practically free on a BYOK free tier. Gemini audio ≈ 32 tokens/second, so a 5-minute walk-round ≈ 10k input tokens, one call. Inline audio limit is ~20 MB per request; mono AAC at 32 kbps is ~0.25 MB/minute, so inline upload is enough (no File API).
- Recordings mix English, Hindi and Marathi, with part names and numbers spoken as words.
- The existing phone-notes import rules (`prime-notes-import.md` rules 1–11) still apply to every value that comes from the recording.

## Design — Scan (Android)

### Entry

A mic button on the Notes tab next to the "Spot notes · N filled" line (same button on the Valuation and Fee Bill tabs; it is one recording per claim either way).

**Which cues (decided, builder's call recorded):** Scan has no survey type on a claim, so the cues follow the tab the mic was tapped on: Spot tab → Spot cues then Fee Bill cues; Valuation tab → Valuation cues then Fee Bill cues; Fee Bill tab → Fee Bill cues only. Prime's prompt always includes the Spot, Valuation and Fee Bill allow-lists (valuation notes are reviewed whatever the claim type, rule 10), so a stray valuation remark during a spot walk-round is still placed.

### Cue-card recorder

Tapping the mic grows it into a full-screen card (anchored to the button; it collapses back into the same spot on finish).

```
 ┌──────────────────────────────────────┐
 │  Spot · KA-01-AB-1234          04:12 │
 │            NOW                       │
 │   ┌──────────────────────────────┐   │
 │   │  Damages, part by part       │   │
 │   │  front · sides · rear · under│   │
 │   └──────────────────────────────┘   │
 │   NEXT   Severity · Airbags · Drivable│
 │          Further repairs at          │
 │          Fee bill: km, toll, photos  │
 │   ✓ Odometer  ✓ Accident  ✓ Load     │
 │              ( ◉ )                   │
 │         tap: pause   hold: finish    │
 └──────────────────────────────────────┘
```

- **Cues** come from the existing field lists (`SpotFields.kt` / `ValuationFields.kt` by claim type, then `FeeBillFields.kt`), one cue per section, in report order, fee bill last. A section is skipped when all its fields are already filled (typed, or filled by a one-tap fill). The damage section stays as long as there are no damage rows.
- **One big cue** ("NOW"), the next few small ("NEXT"), done ones as ✓ chips. Swipe the big cue up or tap it to mark it covered: it moves to the chips, the next rises, light haptic. Tapping a ✓ chip brings the cue back. Ticks are the surveyor's own progress only and are not exported.
- **Breathing ring** around the button follows the input level (so the surveyor trusts it is hearing). After ~15 s of silence: "Can't hear you".
- **Tap ring = pause / resume. Hold ring (~0.6 s, ring fills) = finish.** A finished recording can be continued, so there is no "Are you sure?".
- Sunlight-readable: high contrast, large type, screen kept on while the card is open. Reduced-motion setting: cues cross-fade instead of sliding.
- Recording continues if the screen locks or the app goes to background (foreground service, microphone type). Mic permission is asked on first tap, with one line of why.

### After recording

One line at the top of the Notes tab: `🎙 4:12 · 6 parts covered · Prime will read this   ▶   + Continue   🗑`. **Continue** adds another recording to the same claim (no audio joining on the phone). Delete asks once (it is the only copy).

### Export / Drive

- Files: `Recordings/Walk-round 1.m4a`, `Walk-round 2.m4a`, … in the claim folder (AAC mono ~32 kbps, 16 kHz is enough for speech).
- Manifest `_surveyos-scan.json` gets an additive key:

```json
"recordings": [
  { "path": "Recordings/Walk-round 1.m4a", "seconds": 252, "recordedAt": "2026-11-27T11:05:00+05:30", "sha256": "…" }
]
```

  Recordings are **not** listed in `files` (like `Spot Notes.txt`), so older Prime ignores them and no Prime reader files them as documents.
- Background Drive send uploads them with the rest of the claim folder; zip export includes them.
- New handover file `../SurveyOS Scan/docs/handover/prime-voice-walkround.md` describes `recordings` and the folder, and says Prime must ignore `Recordings/` as documents.

## Design — Prime

### When it runs

On **From Phone** (zip or Drive folder). If the manifest lists recordings whose `sha256` Prime has not read for this claim:

- Online and a Gemini key set → Prime reads them (all recordings in order, in one call) after the typed notes are planned.
- Otherwise → the review shows "Recording not read yet — needs internet / AI key" with **Read now**; files and typed notes import as usual.

**Where the audio lives (call):** in the claim's Drive folder under `Recordings/`. With a Drive import the files are already there (the Scan folder is the claim's only Drive folder); with a zip import Prime uploads them there like the other phone files. "Read now" on a later visit and ▶ after a reload both fetch from Drive.

**One call per recording (call):** each `Walk-round N.m4a` is read in its own call, so `at` is always relative to that file and a later **Continue** costs only the new part. Each transcript is appended to `siteNotes` under a heading `Walk-round N · <date>`.

**Read = result cached (call):** when a call succeeds, its parsed result is stored on the claim (`scanImport.recordings: { <sha256>: { readAt, result } }`). Closing the review without Apply keeps the cached result, so the next From Phone reuses it with no new call. Per-field decisions reuse `scanImport.decided` (rule 7), so applied or declined values never nag again.

### The Gemini call

- Reuses `callWithKey`; the audio goes as `inlineData` with mime `audio/mp4` (the current image path assumes image mime, so it needs an audio-aware part builder). Only Gemini models that accept audio input; the Gemma-first and text-only providers are skipped for this call.
- Prompt: brought back from the retired Site-notes prompt (`buildSiteNotesPrompt`, removed in commit `b2db0a1e9`), now fed from `NOTES_ALLOW_LIST` (the import allow-list) so the paths can never be wider than the typed import. It lists: allowed paths with labels and allowed values; Prime's 19 damage components (the `spot-components-list` in `SpotTab.tsx`); valuation condition picks; the mixed-language warning; "only what was said, never guess"; no identity, no amounts outside fee bill.
- Response JSON:

```json
{
  "transcript": "…",
  "fields":   [{ "path": "vehicle.odometer", "value": "45320", "evidence": "odometer forty five three twenty", "at": "00:12" }],
  "damageRows": [{ "component": "BODY PANELS", "candidates": [], "damage": "Front bumper broken at centre - replace", "evidence": "…", "at": "01:40" }],
  "partRows": [{ "component": "Bodyshell", "condition": "Good", "evidence": "…", "at": "…" }],
  "unmapped": [{ "text": "…", "at": "02:05" }]
}
```

  When unsure of the component, Gemini returns `"component": ""` and up to 2 `candidates`.
- Prime checks every answer (TS does the checking, not the prompt): path in the allow-list, value fits the field (enum, date pattern, lenient number rules of the handover), component in the 19. Anything that fails goes to "Couldn't place", never written.

### Review

The existing From Phone review gets a **From recording** part:

- **Will fill** (ticks) and **Phone notes differ** (Keep Prime / Use phone) — same rules as typed notes.
- **Damage rows (owner decided 2026-11-27)** — a spoken damage whose component has no row is added as a new row. When the component already has a row, the review shows **Add to existing row** (default): the spoken damage text is appended to that row's text (e.g. "bumper dented; bumper cracked - replace"), with **New row** and **Skip** as the other choices. Exact repeats are still skipped (rule 8). This avoids duplicate damage lines in the report.
- **Pick a section** — damage rows with no sure component: spoken words, ▶ (plays the recording from `at`, approximate), the candidates first, then all 19. A row with no pick is not added.
- **Couldn't place** — words + ▶; surveyor can copy or ignore.
- **Typed notes win, in two steps (call):** the review has two steps in one dialog: *Typed notes* → Apply → *From recording*. The recording step is planned against the claim after step 1 was applied, so it is always correct whatever the surveyor unticked, and a spoken value that disagrees with a typed one appears under "differ", never replaces it.
- **Spoken numbers (call):** fee amounts, km, toll and odometer from the recording are pre-ticked like other fills (rule 2), always shown with the spoken words beside the value so a misheard number is caught in the review.
- On Apply, `transcript` is saved to `claim.siteNotes` (field already exists; append with a dated heading when there is already text).

## Left to the builder

- Exact cue phrasing per section (one short line each, from the section heading plus the key items).
- Ring animation, hold duration, haptic strength, silence threshold (tune on a real phone).
- Which Gemini model(s) in the ladder accept audio today (the fallback model list is known to be stale; check the live model list).
- How the ▶ player seeks (HTML `<audio>` with `currentTime`).
- Tests: Scan unit tests for the cue list (skips filled sections, fee bill last) and the manifest `recordings` key; Prime tests for parsing the response, the allow-list check, "Pick a section", and typed-wins ordering.
- A small bench: the owner records 2–3 real walk-rounds (with Hindi/Marathi mixing); check fills against what was said before shipping.

## Impact on the other app

Both apps change. Scan: recorder, files, manifest key, Drive send, handover doc. Prime: ignore `Recordings/` as documents, read `recordings`, Gemini audio call, review groups, `siteNotes` transcript. Older Prime with a newer Scan: recordings are ignored safely (not in `files`).
