# 2026-11-21 — New claim from phone + dashboard by stage (Claude Code)

**Why:** the dashboard row said "Waiting: Documents…" on every claim, and the row carried form controls. The owner decided that document collection is Scan's job, and that the dashboard should answer "what is each claim waiting on, who holds it, and for how long". An over-engineering audit found the phone folder was linked *after* the claim was made, which forced four confirm dialogs and three copies of the Drive folder id; picking the folder at New claim avoids most of that.

**Plan:** `docs/superpowers/plans/2026-11-21-new-claim-from-phone-and-dashboard-stage.md`. Run subagent-driven: an implementer and a review per task, then a final whole-branch review (opus) and one fix wave.

## Commits (main, not pushed)
`c3305e56` plan · `f17073ea` drop docs step · `849f54e2` unlinkedPhoneFolders · `021ca9b8`, `98756f05` New claim phone list · `0564a9d0`, `059ba02b` pending folder import · `473f2ede`, `39240d62` claimStage · `1e90a964` row stage cell · `54e97b8f`, `cbd3d1b9` ClaimsTable + menu · `fa1c813a` final fixes (phone bottom sheet, "Don't use", one menu open, title on stage, archive reason, drift test)

## Verified
- vitest: 421 files passed, 1 skipped / 3,778 tests. `tsc --noEmit` clean.
- Not browser-tested. Owner to check on a phone: the row ⋯ menu as a bottom sheet, and the New claim "From phone" list.

## Decisions made during execution
- Drive stays read-only in New claim. The index loads via `findRootFolder()`, because `getRootFolder()` would create the folder. Any failure hides the list.
- When a folder is picked, the claim lands on Documents (Valuation tab for valuation), also on phones, so the import can run.
- Removed: the Sort button (groups sort by days), the survey date and last-edited columns, the Drive icon and the status badge. The Archived view is a flat list.
- Kept: Delete permanently on archived rows, the onboarding `data-tour` attributes, the archive confirm dialog in Dashboard.
- The admin support view (`viewAsSurveyor`) has no row menu: it's a read-only view.
- Placeholder day limits: you 3/7, garage 7/15, insurer 30/60. The owner to confirm.

## Deferred (minor)
- An empty chip group shows only the header, with no "No matching claims" line.
- The "No Party Details" fallback is gone.
- `viewAsSurveyor` is typed `unknown` in `ClaimsTable`.
- Only 4 of 18 stage labels are tested, and the done/late branches of `ClaimRowStage` are untested.
- The "Insurer fee" chip count still shows when fees are hidden (it's a count only).
- Days are computed when the list loads.
- The "Don't use" link has a small tap target.
- Not done (decided): the three copies of the Drive folder id; Scan `chase` timestamps as the start of the garage stage.

## Prime ↔ Scan
Reads Phone Scans folder names and `claimId` only. No change to the manifest, labels or layout.
