# 2026-11-22 — Non-motor departments, Plan 1: foundation + Marine (Claude Code)

Owner goal: SurveyOS makes non-motor FSRs and fee bills for every surveyor, as 4 separate departments
(Engineering, Fire, Marine, Misc) beside Motor. Evidence: 20 Diligent Surveyors sample claims.

- **Spec:** `docs/superpowers/specs/2026-11-22-non-motor-departments-design.md` (approved, `13efe632`)
- **Plan:** `docs/superpowers/plans/2026-11-22-non-motor-plan-1-foundation-marine.md` (`7234b029`)
- **Commits:** `834a1b0c`..`15cddc9f` on main (15 commits), subagent-driven, each task reviewed + final opus review.

## Built
- Types + registry (`src/types/non-motor.ts`, `src/lib/non-motor/departments.ts`); only Marine `available`.
- Money chain (`money-chain.ts`): ordered steps, movable "Gross Assessed Loss" marker, full precision, round on display (`formatRupees`). Matches Automotive Stamping FSR: 4,91,539 / 3,37,297 / 1,83,297.
- GIPSA fee + fee bill (`fee-bill.ts`): slabs reuse motor `computeProfessionalFee`, min 3,000, Marine 9,000/visit, IGST / CGST+SGST / No GST. Matches Light Micro, Bholaram, Kunj, Madhu fees and Automotive/Chetan bills.
- Marine template (`templates/marine.ts`): 23 locked + 4 optional header fields, 16 sections, default chain (BOV loading starts at 0% — the surveyor types it).
- Storage `users/{uid}/nonMotorClaims` (`repo.ts`); rules unchanged (wildcard covers it).
- Profile "Departments" section; department switch at top of motor sidebar (hidden for motor-only users); workspace route `/w/[dept]/`.
- Report page edited in print shape (`src/components/non-motor/report/`), autosave with unsaved-edit warnings; printed via the same component (`print-report.tsx`, waits for app CSS). Fee bill page with claim/policy no, amount in words, bank/GST/PAN.

## Checks
- vitest 3,870 passing, `tsc` clean, `npm run build` OK (`out/w/marine/index.html`).
- Motor files unchanged (claim.ts, documents.ts, ui-store, useRouteSync, claims-count, naming, lib/reports, lib/calculations).
- SurveyOS Scan `:app:testDebugUnitTest --rerun`: 547/547. Scan impact: none.

## Left
- DEPLOYED 2026-11-22 (hosting only). NOT pushed, NOT browser-tested. Owner: turn Marine on in Profile, make one claim, do a real print preview of report and fee bill (A4 margins with app CSS copied in).
- Deferred minors and rulings: see the plan's ledger summary in the session's closing message; notable — letterhead fallback text is motor's ("MOTOR") when profile blank; NIL ending has no special print; last save wins across devices; team members see their own empty list.
- Next plans: Drive folder/documents/photos for non-motor (folder `<insured> - <insurer>`, optional ref), Engineering MB/EEI, Misc burglary, Fire, EAR/all-risk templates.
