# Editable Marine report and fee bill — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** The surveyor can correct any fee-bill value, type over any figure, reword labels, format section text and control page breaks on the one Marine report.

**Architecture:** Everything is edited on the existing structured page (`ReportPage`, `FeeBillPage`); print renders the same components. New claim fields are all optional, so old claims need no migration.

**Tech Stack:** Next.js 16 static export, React 19, TypeScript, Vitest, Firestore, `dompurify` (present), Tiptap (new).

**Spec:** `docs/superpowers/specs/2026-12-12-editable-report-and-fee-bill-design.md`

## Global Constraints
- Work on `main`. Commit per task; end commit messages with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. No push, no deploy, no browser or dev server.
- **Never write `undefined` into a claim** (Firestore `setDoc` rejects it and the save fails): delete the key or use `null`.
- New claim fields are optional. A claim without them shows and prints the same content as before.
- Immutable updates only (`replaceAt`, `removeAt`, spread).
- No new dependency except Tiptap packages in Task 7. No database rule or function changes.
- Do not change motor report builders. Test data is made up; never real claim data.
- Screen-only marks (dot, "use calculated", placeholders, hints) never appear in print mode.

## Calls made (not in the spec; report to the owner)
- Task 9 also removes "Diligent Surveyors" from the writing rules and stops two false number flags.

## Who does what
- Antigravity edits files only and cannot run tests: Task 5, and the writing-rules wording in Task 9. Claude writes and runs their tests.
- Everything else: a Sonnet implementer and a reviewer per task. Final review: Opus.

## Review Focus
- A saved claim round-trips: no `undefined` anywhere after clearing a typed figure, label, fee correction or formatting.
- Deduction typed as `-500` still deducts 500.
- Old plain-text body containing `<` or line breaks prints as before and survives its first edit.
- Removing the gross-point step, or moving it, does not leave a hidden typed Gross that comes back later.
- Script, image or `url()` in pasted or stored HTML never reaches screen or print.

---

### Task 1: Freeze today's printed content; non-motor fee bill corrections
**Files:** Modify `src/types/non-motor.ts`, `src/components/non-motor/FeeBillPage.tsx`; Test `src/lib/non-motor/__tests__/print-report.test.tsx`, `src/components/non-motor/__tests__/FeeBillPage.test.tsx`

**Interfaces — Produces:** `FeeBillInput.billDate?: string`; `FeeBillInput.overrides?: Partial<Record<'claimNo'|'policyNo'|'dateOfLoss'|'surveyDate'|'insured', string>>`.

- [ ] **Step 1:** Before any source change, add to `print-report.test.tsx` a test `printed text content is unchanged`: strip `<style>…</style>` and all tags from `reportHtml(base(), profile())`, collapse whitespace, `toMatchInlineSnapshot()`. Run, commit. Later tasks must keep it passing unchanged.
- [ ] **Step 2: Failing tests** in `FeeBillPage.test.tsx`:
  - `typing Bill / Invoice No writes Our Ref` (series off; input `aria-label="Bill / Invoice No"`; `claim.ourRef` changes)
  - `blank number shows a hint on screen only` (text "Add your number" in edit, absent from `feeBillHtml`)
  - `bill-only corrections print and leave the report header alone` (type Claim No `C-9`; `feeBillHtml` shows `C-9`; `claim.header` claimNo unchanged; clearing the box removes `overrides.claimNo` and prints the report value)
  - clearing any box leaves no `undefined` anywhere in the claim (deep check)
  - `bill date defaults to the report date` (`fee.billDate` empty → report date; set → `DD/MM/YYYY` of it)
  - `series on: Bill Ref is typable and writes Our Ref`; invoice number and issue date render as text.
- [ ] **Step 3:** Run `npx vitest run src/components/non-motor` — expect FAIL.
- [ ] **Step 4:** Implement in `FeeBillPage`: in edit mode each listed meta value is an input whose placeholder is the report value (`billDate` is `type="date"`), Insured name likewise in the Insured box; print uses `override || report value`. Gross/Basis, sums, tax, total stay calculated.
- [ ] **Step 5:** Tests pass; `npx tsc --noEmit`; commit `feat(marine): fee bill values can be corrected on the bill`.

### Task 2: Motor "Report / Invoice No." box
**Files:** Modify `src/components/tabs/FeesTab.tsx` (Bill Details grid, near "Bill Date"); Test `src/components/tabs/__tests__/FeesTab.report-no.test.tsx`

- [ ] **Step 1: Failing test:** typing in the box calls `updateClaim({ reportNo })`; for `surveyType === 'spot'` also `updateSpotDetails({ reportNo })` (same as `DetailsTab.tsx:345`); clearing writes `''` to both.
- [ ] **Step 2:** Add the box, label "Report / Invoice No." (or "Report No." when `usesInvoiceSeries(profile)`), value `currentClaim.reportNo || ''`.
- [ ] **Step 3:** Tests pass; `tsc`. Run Scan's tests from Git Bash in `../SurveyOS Scan`: `./gradlew :app:testDebugUnitTest` with `JAVA_HOME` = Android Studio `jbr`. Commit.

### Task 3: Typed figures in the sums
**Files:** Modify `src/types/non-motor.ts`, `src/lib/non-motor/money-chain.ts`, `src/lib/non-motor/claim-check/checks.ts` (`claimedTotal`), callers `ChainTable.tsx`, `FeeBillPage.tsx`, `ClaimEditor.tsx`; Test `src/lib/non-motor/__tests__/money-chain.test.ts`

**Interfaces — Produces:**
```ts
export interface TotalOverrides { claimed?: number | null; assessed?: number | null; gross?: number | null; net?: number | null }
// ChainStep: (existing union) & { override?: number | null }
// NonMotorClaim.totalOverrides?: TotalOverrides
computeChain(lines, steps, grossAfterStepId, ctx: { sumInsured: number; totals: TotalOverrides | undefined }): ChainResult
// ChainResult adds: claimedLinesTotal, claimedLinesCalc, assessedLinesCalc, grossCalc, netCalc; ChainRow adds: calc
```
`totals` is a required key so no caller can forget it. Effective value = typed, else calculated; `*Calc` is what the program would say.

- [ ] **Step 1: Failing tests:**
  - `a typed step replaces the sum and feeds what follows`: items assessed 106000 (goods 100000 + duty 6000), 10% step with `override: 10000` → row amount 10000, `calc` 10600, gross 116000.
  - `a typed deduction is always a deduction`: salvage `override: -500` and `500` both give amount -500.
  - `typed assessed total feeds the steps`; `typed gross restarts the running total`; `typed gross is ignored with no gross step`; `typed net is the net, netCalc unchanged`.
  - `claimed override` returns in `claimedLinesTotal`; Claim Check `claimedTotal(claim)` returns it.
  - Existing tests: add `totals: undefined` to their ctx; results unchanged.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. Sign: `add-pct` positive, every other kind negative, on `Math.abs(override)`. `!= null` so a typed 0 counts.
- [ ] **Step 4:** `npx vitest run src/lib/non-motor src/components/non-motor`; `tsc`; commit.

### Task 4: Type-over controls
**Files:** Modify `report/ui.tsx`, `report/ChainTable.tsx`, `report/LineItemsTable.tsx`, `report/ReportPage.tsx`; Test `report/__tests__/ReportPage.test.tsx`

**Interfaces — Consumes:** Task 3. **Produces:** `TypedFigure({ label, typed, calc, edit, onType }: { label: string; typed: number | null | undefined; calc: number; edit: boolean; onType: (n: number | null) => void })` in `ui.tsx`.

- With a gross-point step the one assessed-total box is the items table's Assessed total; the money table's "Total of line items" row shows it read-only.

- [ ] **Step 1: Failing tests:** typing on the 10% row changes Gross and Net; a "•" and "use calculated 10,600" button appear and clicking restores; neither appears in print; typed step prints without "@ 10%"; typing the items' assessed total updates the money table; a line amount typed over gets the same mark; removing the gross-point step, choosing another or moving it clears `totalOverrides.gross`; clearing any typed figure leaves no `undefined` in the claim (deep check).
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement with `NumInput` (value = typed, placeholder = calculated); step inputs show the magnitude with a "−" beside deductions; `printedLabel` drops the suffix when `override != null`; item totals come from `computeChain`, not the table's own reduce. With no gross step, the Gross row is read-only (the items total box is the one box).
- [ ] **Step 4:** Tests + text snapshot pass; `tsc`; commit.

### Task 5: Reword headings and labels  *(Antigravity edits; Claude tests)*
**Files:** Modify `src/types/non-motor.ts`, `report/ReportPage.tsx`, `report/HeaderTable.tsx`, `report/LineItemsTable.tsx`, `report/ChainTable.tsx`, `report/ui.tsx`; Test `report/__tests__/ReportPage.labels.test.tsx`

**Interfaces — Produces:** `NonMotorClaim.labels?: Record<string, string>`, keys `title`, `items.particulars|uom|claimed|assessed|qty|rate|amount|remarks|total`, `chain.linesTotal|gross|net`.

- [ ] **Step 1: Failing tests:** each key, when typed, prints; clearing deletes the key and prints the default; a locked header row's label is editable and has no remove button; a claim without `labels` prints the defaults; clearing leaves no `undefined`.
- [ ] **Step 2–3:** One `Label` component in `ui.tsx` (input in edit mode, text in print). Header labels are already stored on the field; just drop the `!f.locked` condition for the input. Header `key`s never change.
- [ ] **Step 4:** Tests + text snapshot pass; `tsc`; commit.

### Task 6: Page breaks
**Files:** Modify `src/types/non-motor.ts`, `report/SectionBlock.tsx`, `report/ReportPage.tsx`, `src/app/globals.css`; Test `report/__tests__/ReportPage.pages.test.tsx`

**Interfaces — Produces:** `ReportSection.newPage?: boolean`; class `nm-report` on the report `<article>`, `nm-sig` on the signature wrapper.

- [ ] **Step 1: Failing tests:** ticking "Start new page before this section" gives that printed section the class `break-before-page`; the tick is not printed; printed sections no longer have `break-inside-avoid-page`; article has `nm-report`.
- [ ] **Step 2–3:** CSS, unlayered, all scoped to `.nm-report`: `tr`, `.nm-sig` → `break-inside: avoid`; `h2` → `break-after: avoid`; `@media print { .nm-report table { min-width: 0 !important } }`. `thead` repeats by default.
- [ ] **Step 4:** Tests + text snapshot pass; update the class-level snapshot after reading its diff; commit.

### Task 7: Formatted text — storage, cleaning, print
**Files:** Create `src/lib/non-motor/rich-text.ts`; Modify `src/types/non-motor.ts`, `report/SectionBlock.tsx`, `claim-check/apply.ts`, `src/app/globals.css`; Test `src/lib/non-motor/__tests__/rich-text.test.ts` (`// @vitest-environment jsdom`), claim-check apply test

**Interfaces — Produces:** `ReportSection.format?: 'html'`; `cleanHtml(html: string): string`; `textToHtml(text: string): string`; `isEmptyHtml(html: string): boolean`.

- [ ] **Step 1: Failing tests:** `cleanHtml` removes `<script>`, `<img>`, event attributes, links' `href`, any `style` property other than `font-family|font-size|text-align|width`, and keeps p, br, strong, em, u, s, span, ul, ol, li, table, colgroup, col, tbody, tr, th, td with colspan/rowspan; **fails closed**: in Vitest's node environment `DOMPurify.isSupported` is false and `sanitize` is missing, so `cleanHtml` must then return the escaped text, never the raw HTML (test without the jsdom pragma in a second file); `textToHtml('a <b>\nc')` → `<p>a &lt;b&gt;</p><p>c</p>`; `isEmptyHtml('<p></p>')` true, a table with empty cells false; print renders `format:'html'` bodies cleaned and plain bodies exactly as today; `insertDraft` removes the `format` key.
- [ ] **Step 2–3:** `DOMPurify.sanitize` with an allow-list, then rebuild each `style` from the four properties. List and table styles in `globals.css` under `.nm-report .nm-rich` (unlayered: the print shell zeroes margin and padding).
- [ ] **Step 4:** Tests + text snapshot pass; `tsc`; commit.

### Task 8: Formatting editor
**Files:** `package.json` (Tiptap: `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-table`, `@tiptap/extension-text-style`, `@tiptap/extension-text-align`; check the installed docs for export names); Create `report/RichText.tsx`; Modify `report/SectionBlock.tsx`; Test `report/__tests__/RichText.test.tsx` (jsdom)

**Interfaces — Consumes:** Task 7. **Produces:** `RichText({ label, body, format, onChange }: { label: string; body: string; format?: 'html'; onChange: (body: string, html: boolean) => void })`.

- Take the allow-list from what `editor.getHTML()` really writes, and test that every toolbar action survives `cleanHtml` unchanged (extend Task 7's list if needed).
- Resync only when `body` differs from the last value this editor emitted, or each keystroke resets the caret.
- Turn off Link if the installed StarterKit bundles it. Drive tests through `editor.commands`, not key events.

- [ ] **Step 1: Failing tests:** mounting a plain-text section calls no `onChange`; an edit calls it with cleaned HTML and `html: true`; emptying it gives `('', false)`; a `body` changed from outside (Claim Check insert) is shown; every toolbar button has an accessible name and `type="button"`.
- [ ] **Step 2–3:** `useEditor({ immediatelyRender: false })`, content = `format ? cleanHtml(body) : textToHtml(body)`; resync with `setContent(…, { emitUpdate: false })`. Toolbar: bold, italic, underline, bullet, numbered, align left/centre/right, font (3 choices), size (4 choices), insert table, add/remove row, add/remove column, delete table. No image or link extension. Toolbar shows for the focused section only.
- [ ] **Step 4:** Tests; `tsc`; `npm run build`; commit.

### Task 9: Claim Check — added sections, writing rules, false number flags
**Files:** Modify `src/types/non-motor.ts`, `claim-check/locks.ts`, `claim-check/checks.ts`, `claim-check/writing-rules.ts`, `report/SectionBlock.tsx`; Tests under `src/lib/non-motor/claim-check/__tests__/`

**Interfaces — Produces:** `ReportSection.draft?: boolean`; `isLockedSection(s: Pick<ReportSection,'key'|'money'|'draft'>)`.

- [ ] **Step 1: Failing tests:** an added section is locked unless `draft`; a ticked one appears in `buildMessage2`, parses and inserts; built-in locked keys stay locked even with `draft`; fact `2 November 2026` accepts draft `02/11/2026`; fact `INR 1,89,000` accepts `1,89,000.00`; a different figure is still flagged; a fact naming November does not allow a bare `11` that is not part of a date; every existing guard test passes unchanged; writing rules contain no "Diligent"; toggling the tick off leaves no `undefined`.
- [ ] **Step 2–3:** `custom-` locked unless `draft`; tick "Let Claim Check draft this" on added sections. Drop trailing `.0+` on both sides. The leading-zero and month-name allowances apply only to date-shaped tokens (`dd/mm/yyyy`, `dd-mm-yyyy`, `dd.mm.yyyy`). Commit the `checks.ts` change on its own. Writing rules: "how a Marine (cargo transit) report is written" (no firm name).
- [ ] **Step 4:** Tests; `tsc`; commit.

### Task 10: Final checks and notes
- [ ] `npx vitest run`, `npx tsc --noEmit`, `npm run build`, Scan tests.
- [ ] Whole-branch review by an Opus reviewer; fix Critical and Important findings.
- [ ] Changelog, session log, Tasks.md in `SurveyOS-Antigravity-Prime-V2-KnowledgeBase/`.

## Not in this plan
**Page view (spec part G):** its pass mark is a comparison with the browser's print preview, which needs a browser run. Ask the owner first.

---

### Task 11: Word download for the Marine report and fee bill

Spec section H. Built after Task 8, before Task 9.

**Files:** `src/lib/reports/word-export.ts` (optional extra-CSS argument, default empty; motor output unchanged),
`src/lib/non-motor/` (a new small word module with the Word stylesheet), `src/components/non-motor/ClaimEditor.tsx`
(button beside Print), tests.

- [ ] Failing tests: the Word document contains the report's text and a border rule for table cells; a ticked section
  produces `<br clear=all style="page-break-before:always">`; typed line breaks in a plain section survive as `<br>`;
  the fee bill document contains its total; `word-export.test.ts` passes unedited.
- [ ] Implement. Word ignores Tailwind, so the stylesheet uses plain element and simple class selectors.
- [ ] The Word button goes through the same handler as Print (same `seesEarnings` gate, same `refreshInvoiceOnPrint`).
- [ ] A line near the button: changes made in Word stay in the Word file.
- [ ] Write a sample `.doc` of each, from made-up data, to `docs/samples/` (not committed) for the owner to open.
