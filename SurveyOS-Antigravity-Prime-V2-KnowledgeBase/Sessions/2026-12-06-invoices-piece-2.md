# 2026-12-06 — Invoices, Piece 2 (Claude Code)

Goal: sequential, firm-wide invoice numbers on fee bills, with a register for GST filing.

- **Spec:** `docs/superpowers/specs/2026-12-06-shared-numbers-and-invoices-design.md` · **Plan:** `docs/superpowers/plans/2026-12-06-invoices.md`
- Tasks 1-6: invoice rules and repo (`src/lib/invoices/`), amounts, assign flow, InvoicePanel, motor and non-motor fee bills print the number.
- Task 7: `src/components/tabs/InvoicesTab.tsx` (FY, month, status filters; sorted by number, numeric-aware; cancelled struck through and left out of totals; load failure shows Retry; signed-out message) and `src/lib/invoices/register-xlsx.ts` (`Invoices_FY{label}.xlsx`). Wired as AppTab `invoices` in sidebar, Dashboard (restricted view like payment-reconciliation) and tab help.

## Checks
- `npm test` all green (4,020 vitest + functions tests), `tsc --noEmit` clean. Not browser-tested.

## Left
- NOT deployed, NOT pushed. Deploy needs hosting AND `firestore:rules` on project surveyos-v2-antigravity-in. Owner try-out first.
- Prime <-> Scan impact: none (Scan's notes export writes `feeBill.*` per field; new optional `feeBill.billTo` is not in its table and Prime's `updateFeeBill` merges per key).


## Deploy (2026-12-06)
- Final-review fix wave `20d8b5ac7` (equal CGST/SGST halves, Bill Date follows the invoice, offline/loading guards, preview print refresh).
- Deployed Pieces 1 + 2 with `firebase deploy --only hosting,firestore:rules --project surveyos-v2-antigravity-in`; live chunks on surveyos.in carry the Invoices screen, the Diligent fee bill title and Piece 1's "Getting number". Not pushed, not browser-tested.
- Parked: FloatingReportPreview print-refresh duplicates FeesTab's; odd-paise GST can split CGST/SGST 0.01 apart.
