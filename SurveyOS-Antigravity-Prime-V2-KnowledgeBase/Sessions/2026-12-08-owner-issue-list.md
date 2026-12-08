# 2026-12-08 — Owner's issue list (Claude Code)

Worked the list in `Tasks.md` ("Open: Owner's issue list (2026-12-08)"). Owner answered design questions in-session, then went to sleep and allowed deploy + push for tonight, and said no browser use (code-only analysis for items 6–7).

## Built (all on main, deployed hosting to -in, pushed)
| Item | Commit | What |
|---|---|---|
| 1 previews | aec89a603 (+ a58b5e3dc) | Screen-high previews at whole-page zoom. Format cards/preamble left as they are (owner). |
| 2+3 fee bill | fbb58b8cb, 2e3a59598 (+ a58b5e3dc) | Plan: `docs/superpowers/plans/2026-12-08-non-motor-fee-bill-one-page.md`. Non-motor only. `InvoicePanel` split into `useInvoiceAssign` + `AssignControl` + `InvoiceList` (motor unchanged). |
| 4 logo | fac4e6aff (+ a58b5e3dc) | `profile.logoDataUrl`, `users/{uid}/secrets/logo`; `getSurveyorHeader` + `SpotPrintReport`. |
| 6 start | 7882c29ca | IRDAI dialog lazy; `lib/documents/sha256.ts`. First-load JS 3.61 → 2.23 MB (measured from `out/index.html` script tags). |
| 7 storage | ac9601861 | Drive downloads compressed (600 px JPEG / annexure size); `sw.js` drops `/_next/static` entries when `NEXT_PUBLIC_BUILD_ID` changes. |

Review (subagent) found nothing critical; fixed: stale-claim Invoice To overwrite, zero-amount typed rows, negative bill, unescaped image src, preview scrollbar width. Left as low: removing a charge row still saves it to the saved list (blur fires on the Remove button); floating preview opens narrower on short screens.

## Not done — needs owner decision or measurement
Item 6: serial Firestore round trips before first paint (`useAuth.ts`), `getAllClaims()` with photos on every save (`useClaimsLoader.ts`), landing page bundle for signed-in users (`AuthGate.tsx`), no Firestore persistent cache.
Item 7: old PNG photos not re-compressed; recovered copies; Drive queue originals on token expiry; legacy / other-account IndexedDB databases; Storage Cleanup shows counts only. Real numbers need `navigator.storage.estimate()` on the owner's browser.
Side issue: archive empties `photos` including `kind:'document'` annexure pages that never go to Drive (`Dashboard.tsx` archive, dialog text says backed up).

Prime ↔ Scan impact: none.
