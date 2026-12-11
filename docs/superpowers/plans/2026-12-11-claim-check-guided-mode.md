# Claim Check — Plan 1: print snapshot + Guided mode (manual path) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Marine claim gets a "Claim Check" screen where the surveyor, with no extension, is walked step by step through using their own NotebookLM, pastes the answers back, and reviews doubts, facts and section drafts with Insert / Edit / Drop, while the printed report stays byte-identical.

**Architecture:** Pure, unit-tested functions in `src/lib/non-motor/claim-check/` (locking, request text, answer parsing, draft checks, apply) feed a new `?view=check` screen in the existing claim page. Run data lives in a subcollection, not in the claim. The extension, Web Store, claim files and PC backup are later plans (spec section 12 steps 2 to 6); this plan is spec steps 0 and 1 and ships alone.

**Tech Stack:** Next.js 16 (check `node_modules/next/dist/docs/` before writing code), React, TypeScript, Vitest, Firebase Firestore, Tailwind with existing tokens.

**Spec:** `docs/superpowers/specs/2026-12-11-claim-check-marine-design.md` (v3, approved by the owner 2026-12-11). Read it with this plan.

## Global Constraints

- Prime owns layout, headings, money table and printing; AI text only goes inside existing sections, matched by section key (titles are editable on screen).
- Locked to the surveyor: `adequacyOfPacking`, `liabilityUnderPolicy`, `assessmentOfLoss`, `resultsRecommendation`, every section with `money: true` except `insuredsClaim`, every key starting `custom-`. Derived from the template, never stored. AI never writes header fields.
- Draftable sections = claim sections that are not locked and are not `enclosures`.
- In a draft, a sentence with a number not found verbatim in the fact it cites is flagged, never silently edited; percentages are always flagged; a cited fact ID that is not in the fact sheet drops the sentence; "we observed" with an empty Seen note is flagged; `insuredsClaim` may quote the claimed total only.
- Insert never replaces a non-empty section body without a confirm.
- Never ask the surveyor to upload a "surveyor's own calculation" (Consent Mail lesson).
- Light theme only. Reuse the `?view=` pattern (`ClaimEditor.tsx:67`, `DepartmentNav.tsx:78-82`); no other change to navigation or routing.
- Run data path: `users/{uid}/nonMotorClaims/{claimId}/claimChecks/{runId}` (spec 6.7); Firestore rule wildcard already covers it (verify, do not edit rules).
- UI tasks: before coding, run `npx -y modern-web-guidance@latest search` then `retrieve` for the pattern (copy button, steps/progress, forms); copy buttons use `navigator.clipboard.writeText` with a visible and `role="status"` result including failure; native `<progress>` and `aria-current="step"`; paste boxes are labelled form controls, validated on submit/blur.
- Work on `main`, no branches. Commit locally only if the owner has said commits are allowed this session; never push or deploy without the owner's yes. TypeScript: explicit types on exported functions, no `any`, no `console.log`, immutable updates, files under 400 lines.
- Prime↔Scan: this plan touches no coupling point (no doc types, folders or manifests). State "Scan impact: none" in the report.
- Checks after every task: `npx vitest run <paths>`, `npx tsc --noEmit`, `npm run lint`. After every task a fresh reviewer runs the format guard, UI/UX guard (UI tasks) and code review (see spec section 7).

## Review Focus

- Pasted NotebookLM text is messy: bullets (`* F1 | ...`), backticks, bold, text before and after the blocks. Parsers must still find facts and blocks.
- Block headers may carry the section title instead of the key (`=== Nature of Packing ===`); both must map to the key, unknown headers are ignored.
- Empty paste, or an answer with no blocks, shows a plain-words message and never throws.
- Fact-ID citations come as `[F12, F20]`, `[F12][F20]` and `[F12, F20.]`; numbers come Indian-style (`2,49,804`) and decimal; the same number with different commas is still a match.
- A surveyor who has typed in a section never loses it to Insert (confirm first), and edits still save through the existing 1 s debounce.
- A claim saved before this feature (no `siteNotes`) must still load and print.

## File structure

Create (all under `src/lib/non-motor/claim-check/` unless noted, tests beside in `__tests__/`):
- `types.ts` — `Fact`, `Doubt`, `Suggestion`, `DraftSentence`, `DraftSection`, `ClaimCheckRun`.
- `locks.ts` — which sections AI may draft.
- `request-builder.ts` — message 1 and message 2 text.
- `parse-answer.ts` — facts, doubts, questions, suggestion, section blocks.
- `checks.ts` — per-sentence draft checks.
- `apply.ts` — Insert and confirm-suggestion as pure claim updates.
- `required-docs.ts` — the document list shown in Guided step 2.
- `repo.ts` — save and load runs.
- `src/components/non-motor/claim-check/`: `CopyButton.tsx`, `SiteNotes.tsx`, `FirstRunNotice.tsx`, `GuidedSteps.tsx`, `ReviewPanel.tsx`, `ClaimCheckPage.tsx`.
Modify: `src/types/non-motor.ts` (optional `siteNotes`), `ClaimEditor.tsx` (view `check`), `DepartmentNav.tsx` (Marine-only nav item), `src/lib/non-motor/__tests__/print-report.test.tsx` (snapshot).

---

### Task 0: Lock today's printed report with a full snapshot

**Executor:** Sonnet.

**Files:**
- Modify: `src/lib/non-motor/__tests__/print-report.test.tsx`
- Create (by running): `src/lib/non-motor/__tests__/__snapshots__/print-report.test.tsx.snap`

**Interfaces:**
- Consumes: `reportHtml(claim, profile, headExtra?)` from `../print-report`; the file's existing `base()` and `profile()` helpers.
- Produces: a committed snapshot every later task must leave unchanged.

- [ ] **Step 1:** Add test `it('prints the marine report byte-for-byte as before (snapshot)')` in a new `describe('reportHtml snapshot')`, asserting `expect(reportHtml(base(), profile())).toMatchSnapshot()`. Add a second test with the Marine template's own default section bodies filled in (one non-empty body per section) and one `included:false`.
- [ ] **Step 2:** Run `npx vitest run src/lib/non-motor/__tests__/print-report.test.tsx` twice. Expected: first run writes the snapshot, second run passes with no diff (proves the output is deterministic; if it is not, strip the varying part in the test, not in the product code).
- [ ] **Step 3:** Commit the test and snapshot: `test(non-motor): lock the printed Marine report with a snapshot`.

---

### Task 1: Types, section locks and the site-notes field

**Executor:** Sonnet.

**Files:**
- Create: `src/lib/non-motor/claim-check/types.ts`, `locks.ts`; Test: `__tests__/locks.test.ts`
- Modify: `src/types/non-motor.ts` (add `export interface SiteNotes { seen: string; told: string; done: string }` and optional `siteNotes?: SiteNotes` on `NonMotorClaim`)

**Interfaces:**
- Produces: in `types.ts`: `Fact {id:string; what:string; value:string; source:string}`, `Doubt {n:number; text:string; factIds:string[]; done:boolean; note:string}`, `Suggestion {origin?:'Domestic'|'Import'; loss?:'Damage'|'Shortage'|'Non-delivery'; outcome?:'Settled'|'Withdrawn'; evidence:string}`, `DraftSentence {text:string; factIds:string[]; status:'ok'|'dropped'|'flagged'; reason?:string}`, `DraftSection {key:string; sentences:DraftSentence[]}`, `ClaimCheckRun {id:string; createdAt:number; facts:Fact[]; doubts:Doubt[]; questions:string[]; suggestion:Suggestion|null; drafts:DraftSection[]}`. In `locks.ts`: `isLockedSection(s: Pick<ReportSection,'key'|'money'>): boolean` and `draftableSections(sections: ReportSection[]): ReportSection[]`.

- [ ] **Step 1:** Write tests: `adequacyOfPacking`, `liabilityUnderPolicy`, `assessmentOfLoss`, `resultsRecommendation`, `salvage`, `excess`, `custom-abc` are locked; `insuredsClaim` is not locked; `natureOfPacking` is not locked; `draftableSections(MARINE_TEMPLATE.sections)` returns exactly the 9 keys `natureOfPacking, packingConditionAtSurvey, natureExtentOfDamage, natureOfReceiptGivenToCarriers, claimAgainstCarriers, supposedCause, scheduleCircumstancesOfLoss, courseOfActionObservationsVerifications, insuredsClaim` (no `enclosures`).
- [ ] **Step 2:** Run it; expect FAIL (module missing).
- [ ] **Step 3:** Implement `types.ts` and `locks.ts` and the optional field. Keep `siteNotes` optional so existing Firestore claims load unchanged.
- [ ] **Step 4:** Run the test, `npx tsc --noEmit`, and the Task 0 snapshot test; all pass, snapshot unchanged.
- [ ] **Step 5:** Commit: `feat(claim-check): types and section locks`.

---

### Task 2: Answer parsing

**Executor:** Sonnet (a Gemini helper may draft the made-up fixture text only; never real claim text).

**Files:**
- Create: `parse-answer.ts`; Test: `__tests__/parse-answer.test.ts`, fixture `__tests__/fixtures/answer1.txt`, `answer2.txt` (made-up Marine claim, messy formatting as in the review focus)

**Interfaces:**
- Consumes: `Fact`, `Doubt`, `Suggestion` from `types.ts`.
- Produces: `parseFacts(text: string): Fact[]`; `parseDoubts(text: string): Doubt[]`; `parseQuestions(text: string): string[]`; `parseSuggestion(text: string): Suggestion | null`; `parseSectionBlocks(text: string, sections: Pick<ReportSection,'key'|'title'>[]): Record<string, string>`.

- [ ] **Step 1:** Tests, with these exact assertions:
  - `parseFacts("* F1 | Insurer name | \`IFFCO\` | \`1. Claim Form.pdf\`, p. 1")` → `[{id:'F1', what:'Insurer name', value:'IFFCO', source:'1. Claim Form.pdf, p. 1'}]`; lines without a leading `F<number>` are ignored; two lines with the same ID keep both.
  - `parseDoubts` reads the PART B list (numbered items) into `{n, text, factIds}` with `done:false, note:''`, and pulls `F` IDs out of the text.
  - `parseSuggestion("ORIGIN: Import\nLOSS: Shortage\nOUTCOME: Settled\nEVIDENCE: AWB, BOE")` → all three fields set and `evidence:'AWB, BOE'`; no such lines → `null`; an unknown value (`ORIGIN: Mars`) leaves that field undefined.
  - `parseSectionBlocks` maps both `=== natureOfPacking ===` and `=== Nature of Packing ===` (case-insensitive) to key `natureOfPacking`, ignores text outside blocks and unknown headers, trims bodies, and returns `{}` for empty text or text with no blocks.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement with line-based parsing that tolerates markdown bullets, backticks and bold (`**`); no external library.
- [ ] **Step 4:** Run tests, `tsc`; pass.
- [ ] **Step 5:** Commit: `feat(claim-check): parse NotebookLM answers`.

---

### Task 3: Draft checks

**Executor:** Sonnet.

**Files:**
- Create: `checks.ts`; Test: `__tests__/checks.test.ts`

**Interfaces:**
- Consumes: `Fact`, `DraftSentence`, `SiteNotes`, `NonMotorClaim`.
- Produces: `checkSection(body: string, facts: Fact[], notes: SiteNotes | undefined, ctx: { sectionKey: string; claimedTotal: number | null }): DraftSentence[]`; `claimedTotal(claim: NonMotorClaim): number | null` (sum over `lineItems` of `claimedAmount ?? claimedQty * claimedRate`, `null` when there are no line items).

- [ ] **Step 1:** Tests:
  - sentence `"We visited on 18/06/2026 [F52]."` with `F52` value `18/06/2026` → `status:'ok'`, `factIds:['F52']`.
  - citation of a missing ID `[F99]` → `'dropped'`; a sentence with no citation → `'dropped'`; `"NO FACTS — surveyor to write."` → returns `[]`.
  - number `2,49,804` in the sentence and `249804` in the cited fact value → `'ok'` (commas ignored); a number not in the fact → `'flagged'`, reason names the number.
  - any `%` → `'flagged'` ("percentage: surveyor to decide").
  - `"We observed damage [F77]."` with empty/undefined `notes.seen` → `'flagged'`; with a non-empty Seen note → `'ok'`.
  - `sectionKey:'insuredsClaim'`: a number equal to `claimedTotal` is allowed even if not in a fact; any other money number is flagged.
  - citations `[F1][F2]` and `[F1, F2.]` both parse to `['F1','F2']`.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement: split into sentences at `.`, `?` or `!` followed by a citation group or space; numbers by `/\d[\d,]*(?:\.\d+)?/g` with commas removed.
- [ ] **Step 4:** Run, `tsc`; pass.
- [ ] **Step 5:** Commit: `feat(claim-check): draft checks (fact IDs, figures, we-observed)`.

---

### Task 4: Request builder

**Executor:** Sonnet. Fable reviews the final wording (it is the report-format identification the owner cares most about).

**Files:**
- Create: `request-builder.ts`; Test: `__tests__/request-builder.test.ts`
- Source text: `docs/ideas/marine-gemini-trial/02-requests.md` (Message 1 and the v2 Message 2 from the 2026-12-11 Ebyts run) and `01-style-rules.md`.

**Interfaces:**
- Consumes: `draftableSections`, `NonMotorClaim`.
- Produces: `buildMessage1(): string` (facts with IDs and sources, doubts, questions, and PART D report type with the exact lines `ORIGIN:`, `LOSS:`, `OUTCOME:`, `EVIDENCE:`); `buildMessage2(claim: NonMotorClaim): string` (one `=== <key> ===` block per draftable section of this claim, each key listed with its title so the answer matches `parseSectionBlocks`).

- [ ] **Step 1:** Tests: message 2 contains a `=== key ===` line for every draftable key of a fresh Marine claim and none for `adequacyOfPacking`, `assessmentOfLoss`, `salvage`, `excess`, `liabilityUnderPolicy`, `resultsRecommendation`, `enclosures`; a claim with an extra `custom-x` section does not include it; it contains the rules "No rupee or dollar figures anywhere except in Insured's Claim" and "NO FACTS — surveyor to write"; message 1 contains `PART A`, `PART B`, `PART C`, `ORIGIN:`; both messages are non-empty strings with no `undefined`.
- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement as template strings built from the section list. **Step 4:** Run, `tsc`; pass.
- [ ] **Step 5:** Commit: `feat(claim-check): build the two NotebookLM messages`.

---

### Task 5: Apply (Insert and confirm the report type)

**Executor:** Sonnet.

**Files:**
- Create: `apply.ts`; Test: `__tests__/apply.test.ts`

**Interfaces:**
- Consumes: `isLockedSection`, `Suggestion`, `NonMotorClaim`.
- Produces: `needsConfirm(claim: NonMotorClaim, key: string): boolean` (true when that section's body is non-empty after trim); `insertDraft(claim: NonMotorClaim, key: string, text: string): NonMotorClaim` (new object; throws `Error('Section is locked to the surveyor')` for a locked key and `Error('Unknown section')` for a missing key; never changes other fields); `confirmSuggestion(claim: NonMotorClaim, s: Suggestion): NonMotorClaim` (sets `ending` to `'settled'` or `'withdrawn'` from `s.outcome` only; any other field untouched; no outcome → returns the claim unchanged).

- [ ] **Step 1:** Tests for each case above, including: `insertDraft` leaves the original claim object unmodified (immutability); `confirmSuggestion` with only `origin:'Import'` returns an equal claim; the `included` flags are never changed.
- [ ] **Step 2:** Run; FAIL. **Step 3:** Implement. **Step 4:** Run, `tsc`; pass.
- [ ] **Step 5:** Commit: `feat(claim-check): insert drafts and confirm the report type`.
- Note for reviewer: the spec's "suggests sections to hide" needs a sub-type to sections table the owner has not supplied; v1 sets `ending` only (spec 5 says nothing else is overwritten). Table is Plan 2.

---

### Task 6: Run storage

**Executor:** Sonnet.

**Files:**
- Create: `repo.ts`, `required-docs.ts`; Test: `__tests__/repo.test.ts`, `required-docs.test.ts`
- Pattern: `src/lib/non-motor/repo.ts` and its `__tests__/repo.test.ts` (same Firestore mocking).

**Interfaces:**
- Produces: `saveClaimCheck(uid: string, claimId: string, run: ClaimCheckRun): Promise<void>` (setDoc at `users/{uid}/nonMotorClaims/{claimId}/claimChecks/{run.id}`); `latestClaimCheck(uid: string, claimId: string): Promise<ClaimCheckRun | null>` (newest `createdAt`); in `required-docs.ts`: `REQUIRED_DOCS: { id: string; label: string; warnIfMissing?: string }[]` (policy with `warnIfMissing: 'Excess and basis of valuation cannot be checked without the policy.'`, invoice, packing list, transit document (LR / AWB / BL), customs (BOE) if import, claim form or bill, police report if theft, carrier monetary notice, damage certificate, technical or estimate report, photos) and `missingWarnings(have: ReadonlySet<string>): string[]`.

- [ ] **Step 1:** Tests mirroring the existing repo tests: the document path is exactly as above; `latestClaimCheck` returns `null` when empty and the newest of two runs; `missingWarnings(new Set())` includes the policy warning, `missingWarnings(new Set(['policy']))` does not.
- [ ] **Step 2:** Run; FAIL. **Step 3:** Implement. **Step 4:** Run, `tsc`; pass.
- [ ] **Step 5:** Commit: `feat(claim-check): save runs and list required documents`.

---

### Task 7: Copy button

**Executor:** Sonnet. Run the web-guidance search first (see Global Constraints).

**Files:**
- Create: `src/components/non-motor/claim-check/CopyButton.tsx`; Test: `__tests__/CopyButton.test.tsx`

**Interfaces:**
- Produces: `CopyButton({ text, label }: { text: string; label: string })` — a real `<button type="button">`; one shared `copy()` function calls `navigator.clipboard.writeText(text)` in try/catch; shows "Copied" or "Could not copy — select the text below and copy it by hand" in an adjacent `role="status"` element, and the text is always shown in a readonly `<textarea aria-label=...>` so manual copy always works.

- [ ] **Step 1:** Tests: success path shows "Copied" in the status element; a rejected `writeText` shows the failure text; missing `navigator.clipboard` shows the failure text and does not throw.
- [ ] **Step 2:** Run; FAIL. **Step 3:** Implement. **Step 4:** Run, `tsc`, `lint`; pass.
- [ ] **Step 5:** Commit: `feat(claim-check): copy button with spoken result`.

---

### Task 8: Site notes and first-run notice

**Executor:** Sonnet. Run the web-guidance search for forms first.

**Files:**
- Create: `SiteNotes.tsx`, `FirstRunNotice.tsx`; Tests: `__tests__/SiteNotes.test.tsx`, `FirstRunNotice.test.tsx`

**Interfaces:**
- Produces: `SiteNotes({ notes, onChange }: { notes: SiteNotes | undefined; onChange: (n: SiteNotes) => void })` — three labelled textareas "Seen by me", "Told to me", "Done by me" (undefined notes show empty boxes); `FirstRunNotice({ onAccept }: { onAccept: () => void })` — dialog text states that claim documents go from the surveyor's own computer to their own Google account's NotebookLM, that SurveyOS does not receive them, and that the surveyor is responsible for what they upload; acceptance stored in `localStorage` key `claimCheckNoticeAccepted`.

- [ ] **Step 1:** Tests: typing in "Seen by me" calls `onChange` with `{seen:'x', told:'', done:''}` when notes were undefined; the notice shows until accepted and not after (localStorage set).
- [ ] **Step 2:** Run; FAIL. **Step 3:** Implement (existing UI components and tokens, light theme). **Step 4:** Run, `tsc`, `lint`; pass.
- [ ] **Step 5:** Commit: `feat(claim-check): site notes boxes and first-run notice`.

---

### Task 9: Guided steps

**Executor:** Sonnet. Web-guidance search for steps/progress and forms first. UI/UX guard reviews.

**Files:**
- Create: `GuidedSteps.tsx`; Test: `__tests__/GuidedSteps.test.tsx`

**Interfaces:**
- Consumes: `buildMessage1`, `buildMessage2`, `parseFacts/Doubts/Questions/Suggestion`, `parseSectionBlocks`, `checkSection`, `REQUIRED_DOCS`, `missingWarnings`, `CopyButton`, `draftableSections`.
- Produces: `GuidedSteps({ claim, onRun }: { claim: NonMotorClaim; onRun: (run: ClaimCheckRun) => void })` rendering spec 6.10 steps 1 to 6 as an ordered list with native `<progress>` and `aria-current="step"`; each step is marked done by the surveyor; step 2 shows the required-documents list as checkboxes with the missing-policy warning and the line "Do not upload your own calculation or consent mail"; step 4 paste box parses on submit and shows what was found ("38 facts, 9 doubts") or exactly what looks wrong ("No facts found — paste the whole answer including the lines starting with F1"); step 6 does the same for blocks; when both pastes are valid it calls `onRun` with a `ClaimCheckRun` whose drafts come from `checkSection`.

- [ ] **Step 1:** Tests: step 3 shows `buildMessage1()` text; pasting empty text in step 4 shows the "No facts found" message and does not advance; pasting the Task 2 fixture shows the counts and enables step 5; with no policy ticked the warning text from `REQUIRED_DOCS` is visible; completing the flow calls `onRun` once with `facts.length > 0`.
- [ ] **Step 2:** Run; FAIL. **Step 3:** Implement. **Step 4:** Run, `tsc`, `lint`; pass.
- [ ] **Step 5:** Commit: `feat(claim-check): guided steps`.

---

### Task 10: Review panel, page and wiring

**Executor:** Sonnet. UI/UX guard and format guard review.

**Files:**
- Create: `ReviewPanel.tsx`, `ClaimCheckPage.tsx`; Tests: `__tests__/ReviewPanel.test.tsx`, `ClaimCheckPage.test.tsx`
- Modify: `src/components/non-motor/ClaimEditor.tsx:67,126-131` (add `view === 'check'`), `src/components/layout/DepartmentNav.tsx:78-82` (a "Claim Check" item for `dept === 'marine'` only, and `view` recognising `check`)

**Interfaces:**
- Consumes: Tasks 1 to 9; `latestClaimCheck`, `saveClaimCheck`, `insertDraft`, `needsConfirm`, `confirmSuggestion`.
- Produces: `ReviewPanel({ claim, run, onClaim, onRun }: {...})` with: suggested report type and a Confirm button (`confirmSuggestion`); doubts as a checklist (tick plus note, saved into the run); facts table with file and page; per-section drafts showing `ok`, `flagged` (reason shown) and withheld sentences, with Insert / Edit / Drop (Insert asks `window.confirm` first when `needsConfirm`), locked sections listed as "Yours — write this yourself"; `ClaimCheckPage({ uid, claim, setClaim })` showing `FirstRunNotice`, `SiteNotes`, then `GuidedSteps` or, once a run exists, `ReviewPanel` with a "Run again" button.

- [ ] **Step 1:** Tests: Insert on an empty section updates the claim body and no confirm is shown; Insert on a non-empty section calls `window.confirm` and does nothing when declined; locked sections show no Insert button; a flagged sentence shows its reason; Confirm on a suggestion with `outcome:'Withdrawn'` sets `ending:'withdrawn'`; `?view=check` renders `ClaimCheckPage` for Marine and `?view=report` still renders the report; the nav item exists for `marine` and not for `fire`.
- [ ] **Step 2:** Run; FAIL. **Step 3:** Implement. Edits to existing files are surgical; a claim without `siteNotes` renders and prints as before. **Step 4:** Run the whole non-motor suite, the Task 0 snapshot (unchanged), `npx tsc --noEmit`, `npm run lint`; pass.
- [ ] **Step 5:** Commit: `feat(claim-check): review screen and Claim Check view`.

---

### Task 11: Check against the two real trials, then document

**Executor:** Sonnet runs the checks; Fable reviews; Gemini may draft the vault notes (docs only, no claim data).

**Files:**
- Create: `docs/ideas/marine-gemini-trial/04-parser-check.md`
- Modify: `SurveyOS-Antigravity-Prime-V2-KnowledgeBase/Tasks.md`, `Changelog.md`, a new `Sessions/` log (per `AGENT_PROTOCOL.md`)

- [ ] **Step 1:** The two real trial answers (Chetan, Ebyts) exist only in the owner's Gemini chats and the earlier conversation, not on disk: ask the owner to save each answer as a text file in `Downloads\brijesh-audit\Gemini trial - Chetan\` (and an Ebyts folder). If they are not available, skip this task's checks and say so in the report. With them, run each through `parseFacts`, `parseDoubts`, `parseSuggestion` (none present in the old messages) and `parseSectionBlocks`; record counts, and for each section whether `checkSection` flags the known slips (Ebyts "we observed motors wrapped in plastic" with an empty Seen note must be flagged). Do not commit those answer files (real insured data).
- [ ] **Step 2:** Write the result into `04-parser-check.md` with the numbers.
- [ ] **Step 3:** Full verification: `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, the print snapshot unchanged. Report "Scan impact: none".
- [ ] **Step 4:** Update Tasks.md, Changelog.md and the session log. Do not deploy or push; report to the owner and ask.
- [ ] **Step 5:** Commit: `docs: Claim Check Plan 1 done`.

---

## Self-review against the spec

- Spec 3 constraints → Tasks 1, 3, 5. Spec 5 → Tasks 4, 5 (hiding table deferred, noted in Task 5). 6.2 → Task 8. 6.4 → Task 4. 6.6 → Tasks 2, 3. 6.7 → Task 6. 6.8 → Task 10. 6.10 → Task 9. Section 7 → Tasks 0, global checks. Privacy notice → Task 8.
- Not in this plan (later plans): 6.1 claim files and PC backup (step 4, 5), 6.3 combined PDFs, 6.5 extension and the two go/no-go checks (step 2, 3), 6.9 self-check and repair (step 6), the sub-type to sections table.
- Name check: `draftableSections`, `isLockedSection`, `checkSection`, `claimedTotal`, `insertDraft`, `needsConfirm`, `confirmSuggestion`, `saveClaimCheck`, `latestClaimCheck`, `REQUIRED_DOCS`, `missingWarnings` are defined once and used with the same signatures.
