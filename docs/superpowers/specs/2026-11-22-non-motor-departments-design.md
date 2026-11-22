# Non-motor departments — design

Date: 2026-11-22 · Status: draft for owner review · Owner: Niraj

## 1. Intent

SurveyOS has one department today: Motor. Add four more — **Engineering, Fire, Marine, Misc** — so any
non-motor surveyor can make the final survey report (FSR) and fee bill in SurveyOS, faster and with
fewer errors than Word + Excel, in their own firm's format.

It is for every surveyor using SurveyOS, not one firm. The product rule stays: SurveyOS removes admin;
the assessment is always the surveyor's ([[assessment-surveyor-made-only]]); it must stay practically
free to run.

## 2. Evidence base and how sure we are

- Source: 20 finished claims (5 per department) with FSR, fee bill and supporting files, all from one
  firm (Diligent Insurance Surveyors). Unzipped at `C:\Users\Manasi\Downloads\brijesh-audit\`.
- Method: text extracted from every FSR and fee bill (all digital, none scanned); section headings
  taken in order per report; fields, money steps and fee checked report by report. Document lists are
  from **file names only**, so they are approximate.
- No more samples are available. So:
  - **Locked** = seen in all 5 reports of that department (a NIL or withdrawn claim may leave it empty).
  - Seen in 2–4 of 5 = **optional, offered by default**.
  - Seen in 1 of 5 = **optional, not offered by default** — the surveyor adds it.
  - Anything seen in one firm only may be house style → all wording and order stays editable per firm.
- Counts like "4/5" below are from these 20 reports. Nothing here is from outside knowledge unless it
  says so.

## 3. Goals, non-goals, anti-goals

Goals
1. Each department makes its own FSR: header, sections in its order, assessment, money chain,
   concluding remarks, enclosures, photos — printable to PDF.
2. GIPSA fee bill per claim.
3. Document checklist per department that suggests, never blocks.
4. Every number in the report comes from one calculation; totals, % and labels can't drift apart.

Non-goals (v1)
- AI reading of documents, chat, or any AI call.
- Claims touching two sections at once (e.g. fire + MB on one incident). The data model must not rule
  it out, but v1 has one department per claim.
- Insurer portal filing, Word import, multi-firm template sharing.

Anti-goals (a failure even if it works)
- Motor fields (vehicle, driver, IDV) shown on, or required by, a non-motor claim.
- One firm's wording hard-coded.
- The software choosing a deduction, a percentage, or a recommendation.
- Any change to how Motor claims behave.

## 4. Rules

| # | Rule | Evidence |
|---|---|---|
| R1 | Five departments: Motor (unchanged) + Engineering, Fire, Marine, Misc. Each is **exclusive**: own fields, sections, money chain, checklist, report. | Section lists differ by department (§7). |
| R2 | Only background parts are shared: insurer list, claim storage, Drive folder, photos & photo sheet, fee engine, PDF printing, claim progress. The dashboard is NOT shared (R13). | Owner decision 2026-11-22. |
| R3 | The surveyor picks the department when creating the claim. The app may suggest it, never decides. | Department follows the policy **section** claimed, not the policy name: Force India (fire package "Industry Care Laghu") was claimed under MB → Engineering report; Madhu Wines (Sookshma package) under burglary → Misc report. ICICI claim numbers carry the department: ENG056516507, FIR056659086, MSC056327194. |
| R4 | Every department header has a **Relevant section** field; adequacy uses that section's sum insured. | "RELEVANT SECTION" / "RELEVANT SUM INSURED" in 13 of 20 reports. |
| R5 | Lock a field only if all 5 reports of its department have it (§7 tables). Everything else is optional. Section names, order and default wording are editable per firm. | §2 method. |
| R6 | The money chain is an **ordered list of steps** the surveyor can reorder, add or remove. The department supplies the default order. The app does the arithmetic. | Step order differs between reports (§6). |
| R7 | Every deduction carries a % or amount **and a reason** typed by the surveyor; the reason prints in the report. No deduction is applied automatically. | Kunj 10% rate variation, Pujan 50% qty + 25% rate variance, Madhu/Pujan 5% dead stock, Umiya 25% "non-standard" — each a surveyor's call in one claim. |
| R8 | Three endings per claim: **settled**, **NIL** (with tentative assessment + further course of action), **withdrawn** (no money sections). | Settled 17/20; NIL: Shree Balaji, Pujan (non-submission of documents); withdrawn: Shimadzu. |
| R9 | Fee bill uses the GIPSA schedule (§8); fee on NIL claims is still on gross assessed loss. | Matched all 20 bills (§8). |
| R10 | No AI in v1. Fields have stable names so AI can be added later to suggest values with a citation. | Owner decision 2026-11-22. |
| R11 | v1 is Prime only: Scan gets no non-motor work (owner, 2026-11-22). Prime must not rename or remove anything Scan reads; additions only, so Scan's drift tests keep passing. | Owner decision; CLAUDE.md Prime↔Scan rule still applies to shared files. |
| R12 | The report is edited in the shape it prints: an A4-like page with the report's own headings, in order, with tables where the report has tables. Locked fields sit in the page as fill-ins; the rest is editable text and editable tables, as in Word and Excel. The surveyor always sees the structure of the finished report. Printing uses this same page, not a second layout. | Owner, 2026-11-22. |
| R13 | Each department is its own workspace: its own dashboard, claim list, screens and navigation. The surveyor switches department from one control at the top; a claim never appears in another department's workspace. Motor's workspace, dashboard and tabs stay exactly as they are. No combined "all claims" view in v1. | Owner, 2026-11-22: avoids mixing and side effects. |
| R14 | Icons throughout: each department, workspace navigation item, report section and document type gets an icon. Icons come from `lucide-react`, which the app already uses in 157 files. No new icon library. Each icon sits beside its text label and never replaces it. | Owner, 2026-11-22. |
| R15 | UI design pass: before each screen task in the plan (department switch, workspace dashboard, report page), run the `ui-ux-pro-max` skill to design that screen, then build it. It is not used for data, money chain or fee tasks. | Owner, 2026-11-22. |

## 5. Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | One generic "non-motor" claim type for all four | Least code; but Marine shares almost no header with the others (consignor, packing, carriers…) and Fire splits by asset. One shape fits none well. | Rejected (owner, 2026-11-22). |
| B | Four exclusive departments + shared background parts | Each department changes freely; background fixed once. Cost: sections with the same name (e.g. "Circumstances of loss") exist as separate copies per department — deliberate. | **Chosen.** |
| C | Four fully separate apps, nothing shared | Most freedom on paper; every fix to fee, photos, Drive, printing done 4–5 times and drifts. | Rejected. |

## 6. Money chain — what the reports actually do

Common step types (each optional, ordered by the surveyor):
`line items (claimed vs assessed)` → `GST: include / exclude (reason)` → `depreciation` →
`salvage` → `under-insurance %` → `add-ons (e.g. debris removal)` → `excess` → `other deductions`.

Verified orders that differ from the default:
- Kunj (Fire): rate variation 10% → depreciation 16% → salvage → under-insurance 28.57% → excess.
- Smooth (Fire): salvage → under-insurance → **add** debris removal 2% → excess.
- Pujan (Misc): qty variance 50% → rate variance 25% → (gross assessed) → dead stock 5% → salvage → excess 5%.
- Umiya (Misc): … → excess → **then** non-standard deduction 25%.

**Gross assessed loss is a marker in the chain, not a fixed point.** In all 14 loss-based reports that
print it, the fee basis equals the line the report labels "Gross Assessed Loss" — but that line sits in
different places: before rate variation (Kunj 22,05,049), after qty and rate variance (Pujan 2,88,769),
and summed across assets (Choice 2,39,650 + 2,86,197 = 5,25,847 = fee basis). → The chain has one
"gross assessed" marker; default position is after line items, before any deduction; the surveyor can
move it. The fee reads that figure.

Excess comes in several forms (all seen):
- % of claim subject to a minimum — Associate Power (5%, min 50,000), Bholaram (5%, min 10,000), Umiya.
- % of sum insured — Force India (1% of SI).
- Flat amount — Light Micro 2,500; Gajanand / Laxmi / Smooth / Kunj 5,000; Ravi Kapoor, Automotive 10,000.
- % of value at risk / shipment subject to a minimum — Chetan, Shimadzu (0.5%, min 5,000).
- Shree Balaji 31,050 — basis not stated in the text; not used as evidence.

GST: explicitly excluded on input-tax-credit grounds in Bholaram and Choice. Other reports show GST
lines in claim tables; whether it was kept in the assessed figure varies and is **not** asserted here.
→ GST is a per-claim choice with a reason.

## 7. Departments

Header fields: **L** = locked (5/5), **O** = optional offered (2–4/5), **A** = add-on (1/5).

### 7.1 Engineering (5: MB ×2, MB section of a package ×1, electronic/all-risk equipment ×1, Erection All Risk ×1)

Header — L: claim no, policy type & no, policy period, insurers, insured, sum insured (relevant),
hypothecation, deductibles, warranties/clauses, date of incident/loss, date & place of survey.
O: date/source of instructions (4), risk location (4), occupancy (4), date of intimation (4),
relevant section (3), reason for delay (1–2). A (Erection All Risk only): endorsement details,
principal, contractor, nature of project, start/end point of line.

Sections, default order: [about the machine/project (O, 2)] → circumstances of loss → observations,
nature & extent of damage → [verification (A)] → insured's claim → depreciation (O, 4) → salvage →
admissibility/coverage (O, 4 — absent only in the NIL claim) → adequacy of sum insured → policy excess →
assessment of loss → concluding remarks.

Money: depreciation on limited-life parts (Bholaram: none applicable; Force India 75% on bearings/seals;
Light Micro 60% on display) or by age when bills are missing (Shree Balaji 50%). Erection All Risk: no
depreciation; sum insured escalation 10% in adequacy. Adequacy uses new replacement value; may add freight
(Bholaram, Force India) or WPI inflation (Shree Balaji).

Sub-types: MB / electronic equipment share one structure (4 reports). **Erection All Risk has 1 sample →
ship as an editable starting template, nothing extra locked.**

### 7.2 Fire (5: Laghu/Sookshma package policies, fire section)

Header — L: claim no, policy type & no, policy period, insurers, insured, risk location, loss location, sum insured
(relevant), hypothecation, deductibles, date of incident/loss, date & place of survey, occupancy.
O: clauses/warranties (3), type of loss (3), about/activities of insured (3), date of intimation (3).

Sections: circumstances of loss → [news article (A)] → insured's claim → nature & extent of damage, with
**per-asset sub-sections** (O, 2: building, plant & machinery, stock) → depreciation (O, 3) → salvage →
admissibility → adequacy of sum insured → policy excess (O, 4) → assessment of loss → [summary of loss /
loss adjustment (O, 2)] → concluding remarks.

Money: assessed **per asset class**, each with its own chain (line items, depreciation, salvage, sum
insured and under-insurance — Choice: building NIL, P&M 20.62%), then summed; **excess applied once on
the total** (Choice "Policy Excess @5%" once after the summary; Kunj once). Depreciation applied when the insured asks for market value instead of
reinstatement (Choice 50%, Gajanand 2%, Kunj 16%); not on stock claims (Laxmi, Smooth). Debris removal
add-on 2% of net (Smooth only — 1/5 → add-on step, not default).

Two shapes seen: **asset claims** (Choice, Gajanand, Kunj) and **stock claims** (Laxmi, Smooth). Stock
claims use books (closing stock, audit report) — 2 samples only.

### 7.3 Marine (5: open cargo ×3, specific ×1, open ×1; domestic and import)

Header — L: claim no, instructions, certificate/policy no, policy period, insurers, insured, consignor,
consignee, mode of transit/conveyance, packing details, sum insured, deductibles, basis of valuation,
risk covered, invoice particulars, incoterms, invoice value, transportation details (vehicle no., weight),
goods consigned, date of dispatch, date of delivery, date of loss, date & place of survey.
O: per-sending / per-location limits (4), voyage (3), location of loss (3).
**No hypothecation, no occupancy, no risk location** in any Marine report.

Sections: nature of packing → packing condition at survey → adequacy of packing (O, 4 — not in Chetan) →
nature & extent of damage → nature of receipt given to carriers → claim against carriers + result (O, 4 —
not in the withdrawn claim) → supposed cause → schedule & circumstances of loss → course of action /
observations & verifications → insured's claim (O, 4) → salvage (O, 4) → excess (O, 4) → assessment of
loss (O, 4) → liability under policy (O, 4) → results & recommendation.
(Insured's claim through liability are absent only in the withdrawn claim, Shimadzu.)

Money: basis of valuation, four forms seen — stock transfer value + 10% (Automotive), invoice + 10%
(Shimadzu, Trivitron), FOB + 10% (Ebyts), CIF + customs duty (BCD 5% + SWS 10% of BCD) + 10% with
USD→INR rate (Chetan). Then damaged quantity/value → salvage → excess. **No depreciation and no
adequacy-of-sum-insured section** in any Marine report ("adequacy" in Marine reports is adequacy of
packing).

Most uniform department: header order is near-identical in all 5.

### 7.4 Misc (5: burglary ×4 — burglary policy ×2, burglary/money section of packages ×2; home all-risk ×1)

Header — L: claim no, instructions, policy type & no, policy period, insurers, insured, sum insured (relevant),
hypothecation, deductibles, risk location, date of incident/loss, date & place of survey.
O: occupancy (4), loss location (3), clauses/warranties (3), supposed cause (2), relevant section (2).

Sections: circumstances of loss → [police FIR / final police report (O, 4 — burglaries)] → observations,
nature & extent → admissibility → insured's claim → [dead/slow-moving stock (O, 2)] → salvage/recovery →
[depreciation (O, 2)] → adequacy of sum insured → policy excess → assessment & adjustment → concluding remarks.

Money (burglary): value at risk from books → dead stock % (Madhu, Pujan 5%) → adequacy (Umiya 59.56%,
Vedant 22.29%) → items verified against FIR/stock records → qty/rate variance (Pujan) → recovery → excess →
other deductions (Umiya 25%). Cash excluded unless covered (Madhu).
Home all-risk (Ravi Kapoor, 1 sample): repair cost → excess 10,000; depreciation "not applicable as per policy".

Sub-types: **Burglary** (4 samples) is the Misc structure. **All-risk (1 sample) → editable starting
template only.**

### 7.5 What all four share (the shared core — background only, see R2)

Fields in every report of every department: insurer, insured, report date, our ref, claim/policy no,
policy period, sum insured, deductibles, date of loss, survey date & place; "without prejudice"; photos;
enclosure list; concluding/recommendation. These are copied into each department's header, not shared
as one block (R1).

## 8. Fee bill (shared)

Verified against all 20 bills:
- Engineering, Fire, Misc: on gross assessed loss — 15% up to 50,000; 7,500 + 3% above 50,000 up to
  1,00,000; 9,000 + 2.25% above 1,00,000 up to 10,00,000; 29,250 + 1.75% above 10,00,000; **minimum
  3,000** (Light Micro: 15% of 10,600 = 1,590 → billed 3,000). Rounded to the rupee (Bholaram 26,212.50 → 26,213).
- Marine: 9,000 per visit (all 5).
- NIL claims billed on gross assessed loss (Shree Balaji, Pujan); withdrawn Marine billed per visit (Shimadzu).
- Lines seen: local conveyance per visit (900–1,200), outstation travel per km (15–17), daily allowance
  (900–1,200), photographs @10 each, misc (300–500), GST 18% (IGST or CGST+SGST), SAC 997162.
- Owner note: the schedule is GIPSA's; slabs are config like the existing motor fee schedule
  (`src/lib/config/fee-schedule.ts`), with a minimum-fee field added.

## 9. Document checklist (per department, suggestions only)

From file names in each claim folder (approximate):
- Engineering: quotation/estimate 5/5, claim form 4, service report 4, payment proof 4, repair bill 3,
  consent 3, purchase invoice 2, salvage/NRV quote 2, KYC/bank 2, FIR 1 (theft).
- Fire: consent 4, KYC/bank 4, insured statement 3, books/stock 3, premises proof 3, estimate 2,
  purchase invoices 2, claim bill/assessment sheet 2, news 1.
- Marine: purchase invoice 5, transit documents (LR/BL/AWB/BOE/e-way/damage certificate) 5, consent 4,
  monetary claim / claim bill 3, technical/QC report 3, withdrawal mail 1.
- Misc: claim bill / loss list 4, KYC/bank 4, purchase invoices 3, FIR 3, insured statement 3, consent 3,
  books/stock 2, claim form 2.
No document is in every folder. The enclosure list in the report is built from the documents actually
attached, editable.

## 10. Fits into SurveyOS today

- Claims live at `users/{uid}/claims`; the `ClaimData` type is motor-shaped (vehicle, driver, vehicleType,
  depreciationType required). → Each department gets its own claim shape; shared fields (id, owner, dates,
  insurer/policy basics, documents, photos, fee bill, progress) are the common part. Motor's type is not changed.
- Drive folder name today is `<vehicle reg> - <insurer>` (`src/lib/documents/naming.ts`). Non-motor has no
  vehicle → needs its own folder name. The reports' own file names use `<our ref>_<doc>_<insured name>`
  (e.g. `DIS-834_FSR_Associate Power-Tonk`). Non-motor folder name is set in §12 item 2; motor's `folderNameFor()` stays as it is.
- Document types are one shared list (`src/types/documents.ts`) that Scan's drift tests read. Scan is out
  of scope for v1 (owner), so non-motor document types live in their own list and motor's list and
  folder layout stay untouched. Before shipping, run Scan's unit tests once to confirm nothing broke.
- Fee engine already does slabs from config (`src/lib/calculations/professional-fee.ts`); needs a
  minimum fee and a per-visit mode.
- Navigation tabs (`AppTab`) are motor's; non-motor claims open their own screens. Route/tab IDs are the
  risky area ([[ui-refactor-guardrails]]).

## 11. Build order (from the data)

1. Shared background: department picker at claim creation, non-motor claim storage, folder naming, fee
   engine minimum + per-visit.
2. **Marine** — most uniform.
3. **Engineering MB / electronic equipment.**
4. **Misc burglary.**
5. **Fire** asset claims, then stock claims.
6. Erection All Risk and all-risk as editable starting templates.

Each step ships and is used before the next starts.

## 12. Open — owner decisions

1. ~~Where the surveyor finishes the report.~~ Answered (owner, 2026-11-22): inside SurveyOS, on a page
   laid out the way it prints (R12), then printed to PDF. Word/Excel export is not in v1.
2. ~~Drive folder name.~~ Answered (owner, 2026-11-22): `<insured name> - <insurer>`, with the
   surveyor's own reference added if the surveyor wants it. My calls: this is a personal setting, off by
   default. When it's on and the claim has a reference, the reference goes first
   (`<our ref> - <insured name> - <insurer>`), so folders sort by reference. The name is fixed when the
   folder is first created; editing the reference later doesn't rename the folder.
3. ~~Plan and claim limits.~~ Answered (owner, 2026-11-22): non-motor claims are counted separately and
   don't use up motor limits. My call: v1 has no non-motor limit at all, so `claims-count.ts` stays as it
   is. Pricing for non-motor is a later decision.

## 12a. Calls made by Claude (owner to check)

- Under-insurance %: the app works it out from the sum insured and value at risk the surveyor enters
  (as every report shows the table: Bholaram 12,00,000 / 16,00,000 → 25%). The surveyor can override it
  with a reason. Escalation % and WPI inflation % are typed by the surveyor. This is arithmetic on the
  surveyor's figures, not the software choosing a percentage.
- "Firm" in v1 = one SurveyOS account: templates live under the user, like the personal fee schedule
  today. Sharing between accounts is out of scope (§3).
- Fee schedule: one non-motor GIPSA schedule (slabs + minimum) and one Marine per-visit amount, with
  the same personal-over-admin-over-fallback order as the motor schedule.
- Storage (R13): non-motor claims go in their own collection (`users/{uid}/nonMotorClaims`, with a
  `department` field), not `users/{uid}/claims`. Motor code reads `claims` in about 19 places (dashboard,
  courier batch, admin, IndexedDB cache, claim count). A separate collection means none of them can pick up a
  non-motor claim by accident, and none of them needs changing. Cost: none in firestore.rules (the
  existing `users/{userId}/{collectionId}/{document=**}` wildcard already covers it, checked while planning), and `src/lib/firebase/claims-count.ts` won't count non-motor claims unless the plan-limits
  answer (§12 item 3) says it should.
- Workspace switch (R13): a department picker at the top, showing only the departments the surveyor has turned
  on, so a motor-only surveyor sees no change at all. Each department lives under its own route; motor's
  `AppTab` IDs and `useRouteSync` are not touched ([[ui-refactor-guardrails]]).
- Department icons (R14), a starting proposal to settle in the R15 design pass: Motor `Car`,
  Engineering `Cog`, Fire `Flame`, Marine `Ship`, Misc `ShieldCheck`. Icons appear on screen only; the
  printed report stays plain, as the sample reports are.
- Print path (R12): reuse motor's approach, an HTML page printed with the browser
  (`src/lib/reports/standard-report-builder.ts` → `window.print()`), not `@react-pdf`. The editing page and
  the printed page are one component, with print CSS that hides the editing controls, so the two
  can't drift apart.
- Page breaks: on screen the report is one continuous page with soft page-break marks. Exact breaks
  show only in print preview, as in Word's web view.
- Phone width: an A4 page is too wide for a phone. Below tablet width, the same sections stay in the
  same order with the same headings, but flow as one column, and tables scroll sideways. The structure
  stays visible; only the page width changes.

## 13. Left to the builder

Field components and styling inside the page (the page's structure is fixed by R12), how the editable tables work, storage shape of the ordered money
chain, how starting templates are stored per firm — within the rules above.
