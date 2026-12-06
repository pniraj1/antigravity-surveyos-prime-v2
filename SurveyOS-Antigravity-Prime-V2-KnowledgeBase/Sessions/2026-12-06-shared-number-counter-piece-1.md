# 2026-12-06 — Shared report-number counter, Piece 1 (Claude Code)

Goal: every report number for a firm comes from one shared counter, so staff and devices never repeat a number.

- **Spec:** `docs/superpowers/specs/2026-12-06-shared-numbers-and-invoices-design.md` · **Plan:** `docs/superpowers/plans/2026-12-06-shared-number-counter.md`
- **Commits:** `af296ea75` Task 1 next-number logic; `e48bed06c` Task 2 shared counter (one transaction); `8e6af9f8b` + `afe5e3f2c` Task 3 callers + double-click guard + signed-out toast; Task 4 Profile "Next number" card (`NumberSeriesSection`, mounted beside Departments in ProfileTab).
- Earlier today: `6111e20a9` spot report prints the claim's report number, not a stale copy (DEPLOYED 2026-12-06).

## Built
- `src/lib/numbering/next-number.ts`, `counter.ts`, `assign-report-no.ts`; Profile card with save, backwards note and "After that: ..." preview. Failures toast (permission denied vs needs a connection); an unreadable counter leaves the box empty with a message.

## Checks
- vitest 3,953 passing, `tsc` clean. Not browser-tested.

## Left
- Piece 1 NOT deployed, NOT pushed. Owner try-out, then deploy. Pieces 2-3 (invoice series, rights) pending.
- Prime <-> Scan impact: none.
