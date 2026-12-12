# 2026-12-11 — Claim Check, Plan 1: guided mode for Marine (Claude Code)

Spec: `docs/superpowers/specs/2026-12-11-claim-check-marine-design.md`. Plan: `docs/superpowers/plans/2026-12-11-claim-check-guided-mode.md`. Built on main, commits `539a141ac`..HEAD. Not deployed, not pushed, not browser-tested. Prime <-> Scan impact: none.

## Built
- **Print snapshot** (Task 0): Marine report print output locked in `print-report.test.tsx.snap`; unchanged by this work.
- **Parsers** (`src/lib/non-motor/claim-check/parse-answer.ts`): facts, doubts, questions, suggestion (ORIGIN/LOSS/OUTCOME/EVIDENCE), section blocks by `key` or title.
- **Draft checks** (`checks.ts`): every sentence needs a fact citation that exists; numbers must appear in the cited facts; percent and number words flagged; "we observed" needs a Seen site note; locked sections (adequacy, liability, assessment, results, money sections except Insured's Claim, custom sections) are never drafted (`locks.ts`).
- **Two NotebookLM messages** (`request-builder.ts`), required-docs list and warnings (`required-docs.ts`), writing rules (`writing-rules.ts`).
- **Apply and confirm** (`apply.ts`): insert checked drafts, confirm the suggested origin / loss / outcome.
- **Firestore:** `users/{uid}/nonMotorClaims/{claimId}/claimChecks/{runId}` (`repo.ts`: `saveClaimCheck`, `latestClaimCheck`).
- **UI:** Guided steps screen and review screen at `?view=check`, Marine only (`components/non-motor/claim-check/`); `FirstRunNotice` privacy notice; entry from `ClaimEditor` and `DepartmentNav`.

## Fixes after the final review
- `a22eb1dc9`: final review fixes to citation splitting, the "we observed" patterns, figures inside brackets and headings.
- `2fd6b79df`: a sentence stays whole when a citation follows an abbreviation.
- `a273e096b`: drafts are split only at a stop that comes after a citation.

## Checked on the two real trials
`docs/ideas/marine-gemini-trial/04-parser-check.md`: 103 + 86 facts parsed, 9 of 9 draftable sections found in both, 24 sentences ok, 23 flagged, 0 dropped (re-run 2026-12-12 with the claimed-total rule). Flags are the "we observed" rule with no Seen note (15), numbers not in the cited fact (6, of which 4 are only a format difference), one quoted percentage, one amount in Insured's Claim (the run has no claimed total). Locked sections in the old answers were ignored.

## Verification
`npx vitest run`: 478 files passed, 1 skipped / 4,380 tests (2026-12-12). `npx tsc --noEmit` clean. `npx eslint` on the claim-check folders, `ClaimEditor.tsx`, `DepartmentNav.tsx`: 1 error (`react-hooks/refs` in ClaimEditor FeeView, existing), 5 unused-var warnings in `repo.test.ts`. Print snapshot: no diff.

## Not done (later plans)
Transport spike and Chrome Web Store check; extension module; claim files in Drive plus local backup; PC backup; health check and repair loop; sub-type to sections table; other departments. Marine wording and writing rules are hard-coded (need a department parameter later). Small deferred items: `.superpowers/sdd/2026-12-11-claim-check-guided-mode/progress.md` (git-ignored).

- f9a97eff5: each figure is checked against its own citation. Opus re-review: Approved. Real-trial totals unchanged (16/13/0, 9/9/0).

- Claim Check is shown to admin accounts only (1798ee72e) while the owner tries it. To release to all surveyors, drop the isAdmin condition in DepartmentNav.tsx (ponytail: comment) and ClaimEditor.tsx. Display switch only; no rules change; Scan impact none.
- 2026-12-12: DEPLOYED (hosting:motorsurveyos-in, serves surveyos.in too) with the Report Center preview fix 16f1e5cf8. surveyos-v2-antigravity-in.web.app (sandbox) left on the 2026-12-09 build. Not pushed. Owner try-out pending.
- 2026-12-12: Claim Check moved above Report in the sidebar (0d49623bb), deployed to motorsurveyos-in. Not pushed.
