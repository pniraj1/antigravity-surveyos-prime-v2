## Done: Invoice series is a firm switch, off by default (2026-12-12, Claude Code + Antigravity) — BUILT ON MAIN, NOT DEPLOYED, NOT PUSHED, NOT BROWSER-TESTED
- **Session:** `Sessions/2026-12-12-invoice-series-switch.md` · **Spec:** `docs/superpowers/specs/2026-12-12-invoice-series-switch-design.md` · **Plan:** `docs/superpowers/plans/2026-12-12-invoice-series-switch.md`.
- Profile -> Report & invoice numbers: "Same as the report number" (default) or "Separate invoice series"; owner only, applies to the whole firm.
- Open: owner browser check, then deploy (hosting only, no rules change). Firms already using the series (Diligent) must switch it on once after the deploy. Prime <-> Scan coupling: none.

## Done: Claim Check Plan 1, guided mode for Marine (2026-12-11, Claude Code) — BUILT ON MAIN (539a141ac..HEAD), NOT DEPLOYED, NOT PUSHED, NOT BROWSER-TESTED
- **Session:** `Sessions/2026-12-11-claim-check-guided-mode.md` · **Spec:** `docs/superpowers/specs/2026-12-11-claim-check-marine-design.md` · **Plan:** `docs/superpowers/plans/2026-12-11-claim-check-guided-mode.md` · Parser check on the two real trials: `docs/ideas/marine-gemini-trial/04-parser-check.md`.
- Built: print snapshot, parsers (facts, doubts, questions, suggestion, section blocks), draft checks (citations, numbers, percent and number words, "we observed" needs a Seen note, locked sections), the two NotebookLM messages, apply and confirm, Firestore `claimChecks` subcollection, Guided steps and review screen at `?view=check` (Marine only), first-run notice. Prime <-> Scan impact: none.
- Open: owner browser check, then deploy when approved. NOT built yet (later plans): transport spike + Chrome Web Store check, extension module, claim files in Drive + local backup, PC backup, health check + repair loop, sub-type to sections table, other departments. Marine wording and writing rules are hard-coded (need a department parameter). Deferred minors: `.superpowers/sdd/2026-12-11-claim-check-guided-mode/progress.md` (git-ignored).

## Open: Owner's issue list (2026-12-08) — ITEMS 1–4 + PARTS OF 6–7 BUILT, DEPLOYED 2026-12-08 (hosting, -in), PUSHED; NOT BROWSER-TESTED
Raised by the owner. Prime ↔ Scan coupling: none for all. Session log: `Sessions/2026-12-08-owner-issue-list.md`.
**Status 2026-12-08 (Claude Code, commits aec89a603..ac9601861):**
- 1 DONE: every preview opens screen-high at whole-page zoom. Owner chose NOT to fold the format cards/preamble ("scroll down and the preview takes the space").
- 2 + 3 DONE (non-motor only): fee bill typed on the A4 page; Assign number in the Invoice No box; + Add charge (saved name+amount in Profile), + Add deduction (before GST, bill never below nil), Note (prints only when filled). No advance/balance lines (owner: not needed).
- 4 DONE: Profile → Logo, printed left of the name; no logo = old letterhead. Staff logos work like signatures (each person's own Profile).
- 5: nothing to build (Export Word).
- 6 DONE in code 2026-12-09: first-page JS 3.61 → 2.23 MB (12-08); sign-in reads run at once; cloud badge, claims list and background sync no longer read every claim's photos; landing page lazy for signed-in users. Firestore persistent cache skipped (adds storage). Not measured live. `Sessions/2026-12-09-slow-load-and-storage.md`.
- 7 DONE in code 2026-12-09: Drive downloads shrunk + old chunks dropped (12-08); recovered copies without duplicate photos, max 3 per claim; Storage Cleanup shows MB, **Shrink old photos**, **Remove old data from other sign-ins**. Drive queue left as is (files still due to Drive). Owner to run Shrink on the full browser. Side issue still open: **archiving a claim deletes its annexure (document) pages, which are never on Drive** although the dialog says they are backed up.

1. **All report previews are too small (do first).** Owner chose (2026-12-08) **option B: make each existing preview bigger** — each fits the screen width and height so one whole A4 page is readable; no new shared full-screen viewer, no new browser tab. Surgical: change only sizing/zoom/layout. The six previews:
   - Report Center `components/tabs/ReportTab.tsx` (~line 420): box `h-[calc(100dvh-340px)]` sits below format cards + preamble, 90% zoom, scroll inside scroll. Also fold format cards + preamble once a format is chosen.
   - Motor fee bill `components/tabs/FeesTab.tsx` (`FeeBillPreview`) and Re-inspection `components/tabs/ReinspectionTab.tsx` — both use `components/shared/ReportPreviewPanel.tsx`: fixed 520px height, `zoom: 0.52`.
   - Photo sheet `components/pdf/PhotoSheetPreview.tsx` and Document annexure `components/pdf/DocumentAnnexurePreview.tsx`: `height: '72vh'`.
   - Floating preview `components/layout/FloatingReportPreview.tsx`: 460×580 default, zoom = width/794.
2. **Non-motor fee bill as one page.** Drop the "Invoice" and "Bill details" cards above the page; Invoice To, quantities, rates, GST, contact are typed on the A4 page (like the Marine report). Invoice number box on the page holds "Assign number" (DRAFT until then). Issued invoices as one thin line under the page.
3. **Fee bill: add charge / deduction / note.** "+ Add charge" (own saved list, or type a new one, saved for next time); "+ Add deduction" before GST; a Note under the total, printed only when filled. Open: is "Less: advance received / Balance payable" needed?
4. **Logo on top.** Firm uploads a logo in Profile; it prints in the letterhead of every report and fee bill. Today `getSurveyorHeader` is text only.
5. **Notes in the middle of motor reports — covered by Export Word** (owner, 2026-12-08). No in-app feature. Motor reports stay data-driven (no typing figures on the page).
6. **App is slow to load.** Not measured yet. First step: measure on the live site (first load and reload, desktop and phone) and find what takes the time before changing anything.
7. **IndexedDB getting full — partly fixed, not confirmed.** 2026-10-29 (`Sessions/2026-10-29-browser-storage-exhaustion-fix.md`): photos saved as JPEG 0.85 instead of PNG, no Drive queue when Drive is unlinked, Profile → Storage Cleanup, `StorageFullError` on save (all still in code 2026-12-08). Not done: claims saved before that fix still hold the big PNG photos; no check on a real full browser since. Next: look at storage use on the owner's browser (Profile → Storage Cleanup numbers, and Chrome's site storage) before deciding.
- Later, if wanted: motor fee bill on the same one-page view.

## Done: Departments own their pages (2026-12-07, Claude Code) — BUILT ON MAIN, DEPLOYED 2026-12-07 (hosting, -in), NOT PUSHED, NOT BROWSER-TESTED
- **Session:** `Sessions/2026-12-07-departments-own-their-pages.md` · **Spec:** `docs/superpowers/specs/2026-12-07-departments-own-their-pages-design.md` · **Plan:** `docs/superpowers/plans/2026-12-07-departments-own-their-pages.md` · Commits `514fb2697`, `25e034e8f`, `db5e9e7db` on main.
- Open: owner try-out in the browser (Invoices follow the picker, department sidebar group with Claims and Invoices, Motor-less view of `/`); deploy when approved. Parked: Claims highlight on tab=invoices without the invoicing module; "No departments are turned on" empty state untested. Prime ↔ Scan coupling: none.

## Done: One app shell (2026-12-06, Claude Code) — BUILT ON MAIN, DEPLOYED 2026-12-07 (hosting, -in), NOT PUSHED, NOT BROWSER-TESTED
- **Session:** `Sessions/2026-12-06-one-app-shell.md` · **Spec:** `docs/superpowers/specs/2026-12-06-one-app-shell-design.md` · **Plan:** `docs/superpowers/plans/2026-12-06-one-app-shell.md` · Commits `e6450cc04`..`f8190794e` on main.
- Open: owner try-out in the browser (picker, department pages in the shell, leave-unsaved prompt, Claims "Other departments" list, land on last place); deploy when approved. Prime ↔ Scan coupling: none.

## Done: Staff rights, Piece 3 (2026-12-06, Claude Code) — DEPLOYED 2026-12-06 (hosting + firestore:rules, -in, last commit 7c91e3fb7), NOT PUSHED, NOT BROWSER-TESTED
- **Session:** `Sessions/2026-12-06-staff-rights-piece-3.md` · **Plan:** `docs/superpowers/plans/2026-12-06-rights.md` · Commits `88ea9044e`..`be218eeb2` + Task 7.
- Open: owner try-out (admin ceiling, Team section rights, staff sign-in sees only allowed departments/invoices/earnings); deployed with it: invoice restyle `be091587e`, theme greys `58c943802`, non-motor claims in the firm workspace `0448e0d32`.
- Prime <-> Scan coupling: none.

## Done: Invoices, Piece 2 (2026-12-06, Claude Code) — DEPLOYED 2026-12-06 (hosting + firestore:rules, -in), NOT PUSHED, NOT BROWSER-TESTED
- **Session:** `Sessions/2026-12-06-invoices-piece-2.md` · **Spec:** `docs/superpowers/specs/2026-12-06-shared-numbers-and-invoices-design.md` · **Plan:** `docs/superpowers/plans/2026-12-06-invoices.md`.
- Open: owner try-out (assign on a motor and a non-motor bill, cancel, Invoices screen, Excel); deployed 2026-12-06 (last commit `20d8b5ac7`); Piece 3 (rights) needs a plan.
- Prime <-> Scan coupling: none.

## Done: Shared report-number counter, Piece 1 (2026-12-06, Claude Code) — DEPLOYED 2026-12-06 with Piece 2, NOT PUSHED, NOT BROWSER-TESTED
- **Session:** `Sessions/2026-12-06-shared-number-counter-piece-1.md` · **Spec:** `docs/superpowers/specs/2026-12-06-shared-numbers-and-invoices-design.md` · **Plan:** `docs/superpowers/plans/2026-12-06-shared-number-counter.md` · Commits `af296ea75`, `e48bed06c`, `8e6af9f8b`, `afe5e3f2c` + Profile "Next number" card.
- Open: owner try-out of Profile -> Next number and a new report; deployed 2026-12-06; Piece 2 done, Piece 3 (rights) not started.
- Prime <-> Scan coupling: none.

## Done: Non-motor Plan 1 — foundation + Marine (2026-11-22, Claude Code) — DEPLOYED 2026-11-22 (hosting only, live chunk 05xx0coz0~zeo.js), NOT PUSHED, NOT BROWSER-TESTED
- **Session:** `Sessions/2026-11-22-non-motor-plan-1-marine.md` · **Spec:** `docs/superpowers/specs/2026-11-22-non-motor-departments-design.md` · **Plan:** `docs/superpowers/plans/2026-11-22-non-motor-plan-1-foundation-marine.md` · Commits `834a1b0c`..`15cddc9f`.
- Marine workspace at `/w/marine/` (turn on in Profile → Departments): claim list, report page edited in print shape, print, fee bill (GIPSA / Marine per visit).
- Open: owner try-out + real print preview; then next plan (Drive folder/documents/photos for non-motor), then Engineering MB/EEI, Misc burglary, Fire.
- Prime ↔ Scan coupling: none (Scan 547/547).

## Done: Light claim list, Mark done, green scanned docs (2026-11-22, Claude Code) — DEPLOYED 2026-11-22 (hosting, live chunk 0wxuk54n8.bwf.js), NOT PUSHED, NOT BROWSER-TESTED
- Commit `a9168472`. Owner to check on phone: claim rows, sidebar Mark done + Undo, green scanned cards. Day limits still placeholders (you 3/7, garage 7/15, insurer 30/60).

## Done: New claim from phone + dashboard by stage (2026-11-21, Claude Code) — DEPLOYED 2026-11-22 (hosting, live chunk 0sa.pm51-8dt6.js), NOT PUSHED, NOT BROWSER-TESTED
- **Session:** `Sessions/2026-11-21-new-claim-from-phone-dashboard-stage.md` · **Plan:** `docs/superpowers/plans/2026-11-21-new-claim-from-phone-and-dashboard-stage.md` · Commits `c3305e56`..`fa1c813a` on main.
- Documents step dropped from progress (Scan's job). New claim lists unlinked phone folders, auto-picks a single match (with "Don't use"), and the import runs on landing. Dashboard rows show one stage, who holds it (you / garage / insurer) and days, grouped with chips; row controls moved to a ⋯ menu (bottom sheet on phones); hero banner and stat cards removed.
- Open: owner phone check of the row menu sheet and New claim list; day limits (you 3/7, garage 7/15, insurer 30/60) are placeholders for the owner to confirm.
- Prime ↔ Scan coupling: reads Phone Scans folder names + claimId only; no contract change.

## Done: OIC Excel disposal parts (2026-11-21, Claude Code) — NOT DEPLOYED
- Disposal parts now depreciated before the disposal %, matching the report. Next: deploy with the UIIC fixes. Open: NIC portal (owner to say what it takes).

## Done: Claim progress (2026-11-21, Claude Code) — BUILT ON MAIN, NOT DEPLOYED, NOT BROWSER-TESTED, NOT PUSHED
- **Session:** `Sessions/2026-11-21-claim-progress.md` · **Spec:** `docs/superpowers/specs/2026-11-21-claim-progress-design.md` · Commits `711e0b27`..`23becae0` on main.
- One "completed" flag (header and dashboard both set completedAt + isCompleted, synced to Scan); per-survey-type step table; print records `printedAt`; dashboard row progress / courier date / portal tick; batch courier date; sidebar tab marks, waiting line, hold note; "Reinspection needed" tick; Next button.
- Open: owner live check of dashboard and sidebar after deploy. Deferred minors listed in the session log.
- Prime ↔ Scan coupling: none (Scan unit tests green).

## Done: UIIC portal figures, page-1 Depreciation, amount in words (2026-11-21, Claude Code) — NOT COMMITTED / NOT DEPLOYED
- Portal parts boxes now post-IMT-23; surveyor-set-rate rows go to Nil at net. Page-1 Depreciation no longer counts disposal rows. Amount in words rounds to paise first.
- Next: owner commit + deploy; re-open MH40BG5830 UIIC summary and check boxes read about 401133 / 246649 / 0 / 204000.

## Done: Parser reads Tata-style split amounts (2026-11-21, Claude Code) — DEPLOYED
- **Session:** `Sessions/2026-11-21-parser-split-amounts.md` · Commit `dbedb54f` on main, hosting deployed 2026-11-21.
- `repairNumbers` in `src/lib/ai/row-parser.ts` joins `265.2`/`5` and `13,76`/`4.41`. `Estimate for parser.pdf` now parses with zero AI calls.
- Open: owner re-upload of that estimate on the live site; more digital estimates from other makers/insurers would widen the corpus check (only 29 PDFs checked). No `firestore.rules` change in this deploy.
- Prime ↔ Scan coupling: none.

## Done, DEPLOYED 2026-11-21 (rules + hosting, pushed): Parser-miss samples (2026-11-21, Claude Code) — TTL ON 2026-11-21
- **Session:** `Sessions/2026-11-21-parser-miss-samples.md` · **Plan:** `docs/superpowers/plans/2026-11-21-parser-miss-samples.md`
- Built on main (`38bda1cf`..`d93022ba`). The row parser declines a digital bill, the PDF is silently kept in Firestore `parserSamples`. Dev Notes card downloads and then deletes.
- Owner steps pending: (1) DONE 2026-11-21 — rules then hosting deployed to `surveyos-v2-antigravity-in`, card string confirmed in the live chunk on motorsurveyos-in.web.app and surveyos.in; pushed to origin/main; (2) DONE 2026-11-21 — TTL on `expireAt` for `parserSamples` and `parserSampleChunks`, set as `fieldOverrides` in `firestore.indexes.json` (deployed with `firebase deploy --only firestore:indexes`; gcloud is not installed); (3) decline one real digital PDF and download it from Dev Notes. Nothing auto-expires until TTL is on (then deletes run ~24 h after `expireAt`, sample and pieces separately). Size cap is 6 MB per file (Firestore 10 MiB request limit, base64 on the wire). Team members send only if their own profile is active/trial.
- Open DPDP item: collection is silent, the surveyor sees no notice. A Terms/Privacy line was offered and not added (owner's call).
- Prime ↔ Scan coupling: none.

## Done: Drive photos saved to the vehicle folder (2026-11-21, Claude Code) — DEPLOYED
- `src/lib/photos/download-drive-photos.ts` saves damage photos via the sink. Deployed 2026-11-21.
- Open: From Phone silently skips photos not yet in the phone's manifest (say "still sending N"); "Damage Photos" vs "Final Photos" naming.

## Done: One folder window for every claim (2026-11-21, Claude Code) — DEPLOYED
- New Claim → Create opens the one folder window; From Phone / any save with no folder asks boldly and waits; Skip = red "NOT saved". Deleted claims drop their folder record.
- Not done: owner check on a real claim. Old one-root-folder setups still save without asking (into root/<vehicle>).

## Done: Report filing, Drive backup, phone download (2026-11-21, Claude Code) — DEPLOYED 2026-11-21 (live chunk 0uxh_zv550zuy.js)
- **Plan:** `docs/plans/2026-11-20-report-filing-backup-and-phone-download.md` · **Session:** `Sessions/2026-11-21-report-filing-backup-phone-download.md`
- Commits on main `2ccc3691..f09fe510` (Prime), `2d9ad28` (Scan). Tests green, Scan drift green.
- Open: owner check on a real claim (print report twice, photo sheet, From Phone on a big claim); old duplicate files already in vehicle folders left alone.
- Follow-ups parked: size pre-check before hashing a file already at the target (cloud placeholder folders); identical re-import from another source drops the old entry's device marks.

## Done: Phone scans save into the vehicle folder (2026-11-20, Claude Code)
- **Session:** `Sessions/2026-11-20-phone-scan-folder-fix.md`
- Root cause: `src/lib/scan-import/import.ts` gate read only the old root folder; per-claim folders always got "needs-folder". Fixed, plus vehicle subfolder on pick (`claim-folder-store.ts`) and a "phone still sending" message (`drive-source.ts`).
- Not done: phone check on a real claim (owner). Open idea: show pending uploads + "Send now" in Scan (separate task).

## Done: Phone Scan & Claim Storage Workflow (2026-11-20, Antigravity) — DEPLOYED TO PRODUCTION
- **Status:** Complete on `main` and deployed to production (`https://surveyos.in`, Firebase site `motorsurveyos-in`, commit `1b88897f`). Live deployment verified via `curl.exe` (chunk `05htj_w4kba-j.js` HTTP 200). Full test suite 100% green (401 files, 3,623 tests).
- **Implementation Plan:** `docs/plans/2026-11-20-phone-scan-and-claim-storage-workflow.md`
- **Session:** `Sessions/2026-11-20-phone-scan-and-claim-storage-workflow.md`
- **Delivered:**
  1. **SHA-256 Photo Content Deduplication (`src/lib/documents/folder.ts`):**
     - Computes SHA-256 digest on incoming multi-file photo uploads (`damagePhotos`, `spotPhotos`).
     - Checks against existing documents and folder hashes to prevent duplicate photo numbering (`Damage Photos 2.jpg`) for identical bytes.
  2. **Drive Folder Inspection & Timestamps (`src/lib/scan-import/drive-notes.ts`, `PhoneFolderPickerDialog.tsx`):**
     - Enriched scan folder listings with live backup timestamps ("5 mins ago", "Today at 3:15 PM"), photo and document counts, and field notes readiness.
     - Hardened error handling so folders with partial/in-progress sync are still listed and selectable without throwing errors.
     - Zero technical jargon: completely removed `.json`, manifests, and raw hash references from the UI.
  3. **Streamlined "From Phone" Button (`src/components/documents/FromPhoneButton.tsx`):**
     - Completely eliminated the confusing 3-option modal ("Sync from Google Drive Folder", "Pick .zip from Google Drive", "Pick .zip from this computer").
     - Clicking "From Phone" directly opens the surveyor-friendly phone scan selector.
     - Supports direct folder import via `explicitFolderId` in `drive-source.ts`.
  4. **Per-Claim Local Folder Selection Gate (Choice 2) (`ClaimFolderPromptDialog.tsx`, `claim-folder-store.ts`):**
     - Prompts the surveyor to choose their local folder for that specific vehicle (`MH 12 AB 1234`).
     - Stores the directory handle in IndexedDB (`claim-handles` store) and syncs `claim.documentsFolder`.
     - Automatically resumes pending phone scan imports upon folder selection with zero repeat clicks.
  5. **Auto-Filing of Deliverables into Vehicle Folder & Drive (`src/lib/reports/auto-file-report.ts`):**
     - Automatically saves all generated reports (Final Survey Report, UIIC Final, Reinspection, Valuation, Spot Fee Bill, Bill Check, Photo Sheet, Excel) directly into the vehicle's connected PC folder.
     - Non-blocking mirror to Google Drive when linked.
     - Executive Platinum notification toast: `Saved [Report.pdf] to vehicle folder: [Folder Name]`.
- **SurveyOS Scan impact: Verified zero drift. No Android code changes, doc types, or manifest schemas altered.**

## Done: SurveyOS Scan Field Usability, Continuous Camera, Swipe & Sync Fixes (2026-11-20, Antigravity) — PLAY STORE BUNDLE GENERATED
- **Status:** Complete on `main` in `SurveyOS Scan` (commits `5db82f8`, `b3c4491`, `0597ec8`, `ad8d111`, `228bc46`, `312ee59`, `b4c40b6`). Production release bundle `app-release.aab` generated (v1.8, code 10).
- **AAB Location:** `SurveyOS Scan/app/build/outputs/bundle/release/app-release.aab` (11.7 MB).
- **Plan:** `docs/plans/2026-11-20-field-usability-and-sync-fixes.md` in `SurveyOS Scan`.
- **Session:** `Sessions/2026-11-20-scan-field-usability-and-sync-fixes.md`
- **Delivered:**
  1. **Continuous Field Camera Capture (`PhotoCapture.kt`, `ClaimScreen.kt`):**
     - Auto-reopens camera after each accepted photo on site until surveyor presses Back/Cancel.
  2. **Direct Auto-Save on Targeted Scans (`ClaimScreen.kt`):**
     - Auto-saves targeted document scans (Policy, RC, DL) directly, removing the redundant "Save as Policy" confirmation screen.
  3. **Photo Viewer Horizontal Swiping & Counter (`PhotoViewer.kt`, `ClaimScreen.kt`):**
     - Integrated Compose `HorizontalPager` with `X of Y` counter pill and active photo control binding.
  4. **Two-Way Photo Stage & Filter Sync (`ClaimScreen.kt`):**
     - Tapping Spot / Final / RI filter chips immediately directs new captures to that category.
  5. **Drive Sync State & "Last Synced" Persistence Fix (`TextSync.kt`, `DriveBackupSection.kt`, `HomeScreen.kt`):**
     - Fixed null state bug, persisted timestamp, and added visible `Last synced: [time]` in Settings and on Home.
  6. **Settings Screen Card Containers & Category Icons (`SettingsScreen.kt`):**
     - Replaced flat uniform text dump with 6 Material 3 cards with vector icons and dialog-based licences.
  7. **Verification:**
     - Scan: `./gradlew :app:testDebugUnitTest :app:assembleDebug` 100% green.
     - Prime: `npx vitest run` 3,593/3,593 tests passed.
- **Prime ↔ Scan impact: Verified zero drift. No doc types or manifest schemas altered.**

## Done: Deterministic Zero-AI Remittance Parsers (2026-11-20, Antigravity) — DEPLOYED TO PRODUCTION
- **Status:** Complete on `main` and deployed to production (`https://surveyos.in`, Firebase site `motorsurveyos-in`). Live chunk `0v-20a_~7jmx-.js` verified with `curl.exe`.
- **Session:** `Sessions/2026-11-20-deterministic-zero-ai-parsers.md`
- **Delivered:**
  1. **Deterministic Parser Engine (`src/lib/reconciliation/deterministic-parsers.ts`):**
     - Pure regex / text parsers for Axis Bank CMS PDF text (`parseAxisBankCmsPdfText`), UIIC automated emails (`parseUiicEmailText`), and New India Assurance tabular notices (`parseNiaEmailText`).
     - Composite router `parseDeterministicAdvice` executing in <1ms with 0 AI API latency and 0 token cost.
  2. **Short-Circuit & Tier Downgrades (`src/lib/ai/payment-advice-extractor.ts`):**
     - Prioritizes deterministic extraction on text and digital PDFs (both standalone and inside ZIP files via `pageTexts`).
     - Financial keyword heuristic immediately short-circuits non-financial text without invoking AI.
     - Downgraded text fallback to `'text'` tier and scanned image fallback to `'light'` tier.
  3. **Verification:** 147/147 vitest tests passing across full suite; `tsc --noEmit` 0 errors.
- **SurveyOS Scan impact: none (isolated to Prime V2 web client financial tracking).**

## Done: Configurable Scan Scope & Smart Skip Reconciliation (2026-11-20, Antigravity) — DEPLOYED TO PRODUCTION
- **Status:** Complete on `main` and deployed to production (`https://surveyos.in`, Firebase site `motorsurveyos-in`). Live deployed chunk `0eh7yts6y.4-b.js` verified with `curl.exe`.
- **Implementation Plan:** `docs/plans/2026-11-20-configurable-scan-and-smart-skip-reconciliation.md`
- **Session:** `Sessions/2026-11-20-configurable-scan-and-smart-skip.md`
- **Delivered:**
  1. **Persistent Reconciliation IndexedDB Cache (`src/lib/reconciliation/advice-cache.ts`):**
     - Stores processed email records (`processed-emails`) with status (`settled`, `dismissed`, `unmatched`).
     - Caches extracted payment vouchers (`cached-advices`) indexed by `sourceMessageId`.
     - Skips previously settled and dismissed emails completely on subsequent scans to avoid redundant AI calls and re-downloading files.
  2. **Two-Stage Message ID Listing (`listGmailMessageIds` in `gmail-fetcher.ts`):**
     - Performs lightweight reference listing (`id`, `threadId`) prior to payload fetches, allowing instant pre-filtering against local IndexedDB in milliseconds.
  3. **Smart Reconciliation Sync Engine (`smart-sync-service.ts`):**
     - Deduplicates against settled/dismissed records, reuses cached unmatched advices, downloads and parses only newly arrived payment vouchers.
     - Automatically runs instant local matching (`checkCachedAdvicesAgainstClaims`) with 0 network calls when new claims are created/active.
     - Supports real-time progress callbacks and immediate cancellation via `AbortSignal`.
  4. **Scan Scope Selector (`ScanScopeSelector.tsx`):**
     - Quick presets: "Last 15 days (10 emails)", "Last 30 days (25 emails)" [Default], "Last 60 days (50 emails)", "Last 90 days (100 emails)".
     - Custom Scope modal allowing surveyor to set custom days back (1-180) and max email limits (5-100), with localStorage persistence.
  5. **Live Scan Progress & Cancellation Modal (`ScanProgressModal.tsx`):**
     - Live progress percentage bar, current step count, and dynamic phase feedback.
     - Real-time stats pills: Found, Skipped (Settled), Cache Reused, AI Parsed.
     - Immediate `[ Cancel Scan ]` button to halt processing at any time.
     - Secondary `[ ⚡ Force Full Rescan ]` button to bypass cache and re-read all messages when desired.
- **SurveyOS Scan impact: none (isolated to Prime V2 web client financial tracking).**

## Done: Real-World Insurer Formats, ZIP Attachment Parsing & Fee Shortfall/Disallowance Tracking (2026-11-20, Antigravity) — DEPLOYED TO PRODUCTION
- **Status:** Complete on `main` and deployed to production (`https://surveyos.in`, Firebase site `motorsurveyos-in`). Live deployed chunk `0cckjupkn0y0f.js` verified with `curl.exe`.
- **Session:** `Sessions/2026-11-20-gemini-payment-reconciliation-zip-shortfall.md`
- **Delivered:**
  1. **In-Memory ZIP Archive Extraction (`extractPaymentAdviceFromFile` in `payment-advice-extractor.ts` & `PaymentReconciliationTab.tsx`):**
     - Seamlessly unpacks nested `.zip` archives (e.g. Axis Bank CMS payment vouchers `CN...zip` -> `CN...pdf`) in browser memory without third-party services using `readZip`.
     - Extracts payment advice data directly from enclosed PDFs and text files, resolving the issue where email body only held generic transaction text while claim & vehicle numbers were inside the zipped PDF.
  2. **Real-World Indian Insurer Formats:**
     - United India Insurance (`policy.noreply@service.uiic.co.in`): parsed text patterns (`disbursed at Rs. 5468/-( gross=6076, TDS=608, GST TDS=0 )`, Claim, Policy, Vehicle `MH 18 BZ 2552`, Report No).
     - New India Assurance (`NIAHO@newindia.co.in`): parsed tabular layout with negative TDS rows (`AMOUNT: 1570.00`, vehicle registration `MH-39-J-6873`, and TDS deduction `-157.00`).
     - Axis Bank CMS Advice (`Straight2axis@axis.bank.in`): parsed `Enrichment:` header blocks containing vehicle numbers and claim numbers for UIIC & Oriental remittances.
  3. **Fee Shortfall & Disallowance Tracking:**
     - Added `disallowedAmount` to `FeeBill` and `PaymentAdviceClaimItem`; added `shortfall` and `disallowed` to `PaymentMatchResult`.
     - Enhanced `matcher.ts` to calculate shortfall whenever `billedTotal > (netPaid + tds)`.
     - Matching queue displays net bank credit, gross, TDS, and highlights shortfall: `⚠️ Shortfall: -₹{shortfall} (Billed ₹{billedTotal})`.
     - Claims ledger marks claims settled with shortfalls as `[ ⚠️ Partial / Deducted ]` and displays `-₹{shortfall} ded.` under Billed Amount.
     - Top KPI strip calculates and surfaces `totalDisallowed` alongside a dedicated Fee Disallowance banner.
- **SurveyOS Scan impact: none (isolated to Prime V2 web client financial tracking).**

## Done: Payment Reconciliation & Received Fees Cockpit (2026-11-19, Antigravity) — DEPLOYED TO PRODUCTION
- **Status:** Complete on `main` and deployed to production (`https://surveyos.in`, Firebase site `motorsurveyos-in`, commit 2db3f503). Live deployment verified.
- **Implementation Plan:** `docs/plans/2026-11-19-payment-reconciliation-tab.md`
- **Session:** `Sessions/2026-11-19-payment-reconciliation-cockpit.md`
- **Delivered:**
  1. **Data Model:** `PaymentStatus`, `PaymentAdvice`, `PaymentMatchResult`, and expanded `FeeBill` fields (`paymentStatus`, `amountReceived`, `tdsDeducted`, `paymentDate`, `utrNumber`, `paymentAdviceSource`).
  2. **Strict Matching Engine (`src/lib/reconciliation/matcher.ts`):** Enforces strict Claim No / Vehicle Reg No matching. Zero blind amount-only matching.
  3. **Surveyor Verified Sender Store (`src/lib/reconciliation/sample-store.ts`):** Pre-seeded with 7 Indian insurer and bank CMS remittance senders, customizable with browser storage.
  4. **Gemini Multimodal Extractor (`src/lib/ai/payment-advice-extractor.ts`):** Parses text and PDF/image payment advices with auto 10% TDS calculation (u/s 194J).
  5. **Client-Side Gmail Fetcher & Dedicated Auth (`src/lib/reconciliation/gmail-fetcher.ts`, `gmail-auth.ts`):** Dedicated OAuth token client with `https://www.googleapis.com/auth/gmail.readonly` scope decoupled from Drive, detailed error parsing (handling GCP disabled APIs and insufficient scopes).
  6. **Paste Email Quick Ingestion Modal (`src/components/reconciliation/PasteAdviceModal.tsx`):** Zero-friction text paste with sample template and instant AI extraction/matching with zero Google API requirements.
  7. **3-Zone Financial Cockpit (`PaymentReconciliationTab.tsx`):**
     - Top KPI strip (Total Billed, Received in Bank, Pending Outstanding, TDS Withheld).
     - Matching Queue with 1-click `[ Confirm & Settle ]` and unmatched tray.
     - Master Claims Fee Ledger with live search, filters, and overdue ageing badges.
     - Verified Senders manager modal.
  8. **Navigation & Security:** Sidebar entry under `MAIN` (`requiresClaim: false`), guarded by `shouldHideFees` for assistants.
- **SurveyOS Scan impact: none (isolated to Prime V2 web client financial tracking).**

## Done: Cash loss settlement basis (2026-11-19, Claude Code)
- **Status:** Complete on `main` (76d8d97b, 026c4183, 3c196107, 55336853 + insured report/consent commit). Not deployed, not browser-tested. Session: `Sessions/2026-11-19-cash-loss-basis.md`.
- **Delivered:** switch + surveyor notional % on the Assessment tab "Settlement basis" panel; 8A table in Standard and UIIC Final; Cash Loss column in the Total Loss comparison; UIIC Amount Payable = cash net; Bill Check held; fee bill and portals unchanged; `cashLossConsent` doc type; insured report line.
- **SurveyOS Scan impact: new doc type mirrored** (`handover/prime-cash-loss-doc-type.md`).

## Done: Kept-open (K.O.) parts and liability comparison (2026-11-19, Claude Code)
- **Status:** Complete on `main` (ab3bc6e7, dac68a7c, 92a1b458, 915331ed, d291b629, 4a3d8b67, 0dc45720). Not deployed, not browser-tested. Session: `Sessions/2026-11-19-kept-open-parts.md`.
- **Delivered:**
  1. K.O. mark on assessment rows (`allowed: false` + `keptOpen: true`), toggle in the assessment grid.
  2. Liability comparison shows the Repair Basis build-up, a K.O. row and missing items (Total Loss form): standard Final and Bill Check, new table in UIIC Final after Details of Assessment, and UIIC Bill Check.
  3. Insured report shows K.O. status only (no amounts). NIA export excludes K.O. rows.
  4. Bill Check holds printing while any row is K.O.; amber banner links to the Assessment tab (K.O. is decided only there).
- **SurveyOS Scan impact: none (assessment rows are not a coupling point).**

## Done: Documents Tab Reconciliation Dock, Vehicle-First Naming, Transparent Auto-Save & PDF Page Breaks (2026-11-18, Antigravity)
- **Status:** Complete. Executed via `superpowers:writing-plans` and `superpowers:subagent-driven-development`.
- **Implementation Plan:** `docs/plans/2026-11-18-documents-recon-naming-and-pdf-pagebreaks.md`
- **Session:** `Sessions/2026-11-18-documents-recon-dock-naming-and-pdf-pagebreaks.md`
- **Delivered Capabilities:**
  1. **Documents Tab Sticky Reconciliation Dock (`DocumentsTab.tsx`):**
     - Bottom floating action dock (`fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40`) that stays visible during document uploads down the card grid.
     - Surfaces conflicts dynamically with an animated amber warning badge (`[ ⚠️ {X} Data Conflicts Detected ]`) and a direct `[ Review & Reconcile → ]` CTA opening `ReconciliationDialog`.
     - Compact floating pill when no conflicts but multiple scanned documents exist.
  2. **Vehicle-First Folder & Deliverable File Naming (`auto-file-report.ts`, `drive/index.ts`):**
     - Exported `sanitizeRegNo` utility handling whitespace stripping, capitalization, and filename sanitization.
     - Prepend `${regNo}_` across all report file naming helpers (`finalSurveyFileName`, `reinspectionFileName`, `uiicFinalFileName`, `spotFeeBillFileName`, `valuationFileName`, `billCheckFileName`).
     - Updated `performClaimBackup` in `drive/index.ts` so Google Drive folders are named with vehicle registration number primarily (`${regNo}_${claimId.slice(-6)}`).
  3. **Transparent PDF Auto-Save & Direct Storage Prompt (`PhotoSheetDownloadButton.tsx`, `print-followup.ts`, `FeesTab.tsx`):**
     - Single-part photo sheet download now directly triggers `triggerBlobDownload` ensuring browser file download to local Downloads folder alongside folder filing.
     - Direct toast feedback on downloads and fee bill HTML preparation.
     - Transparent post-print prompt: `"Save printed PDF to vehicle folder (${regNo})"` with clear action `"Select & Store in Folder"`.
  4. **Multi-Page A4 Physical Page Breaks & Guides in Previews (`ReportTab.tsx`, `ReportPageSheet.tsx`):**
     - Modular `ReportPageSheet.tsx` adhering to A4 dimensions (`210mm x 297mm`, margin gaps, shadow, `#525659` dark viewer canvas).
     - Splits multi-section reports by explicit print page breaks (`page-break-before: always`).
     - Overflowing continuous reports dynamically render visible A4 cut lines (`─── ✂️ Page Break (End of Page X) ────── [ Page Y Starts Below ↓ ] ───`) at every 297mm multiple via `ResizeObserver`.
     - Page counter badges (`Page X of Y`, `📄 X A4 Pages`) and repeated DRAFT watermarks.
- **Verification:**
  - `npx tsc --noEmit`: 0 errors.
  - Vitest: 373 test files passed, 3,370 tests passed (100% green).
  - Next.js build: 25/25 static pages generated successfully.
  - Scan Coupler: 0 impact (isolated to Prime V2 web client).

## Done: Claim Details Quick Jumper & DL "Authorised to Drive" Default (2026-11-18, Antigravity)
- **Status:** Complete. Executed via `superpowers:writing-plans` and `superpowers:subagent-driven-development`. Session: `Sessions/2026-11-18-claim-details-unfilled-jumper-and-authorised-dl.md`.
- **Delivered Capabilities:**
  1. **"Authorised to Drive" Default to "YES" (DriverForm):**
     - Initialized `createBlankClaim` driver model default to `authorisedToDrive: 'YES'` in `src/types/claim.ts`.
     - In `DriverForm.tsx`, removed `<option value="">—</option>`, leaving only binary Yes/No options.
     - Added mount hook that defaults older claims with empty `authorisedToDrive` to `'YES'` seamlessly.
  2. **Unfilled Fields Scanner (`src/lib/claims/unfilled-fields.ts`):**
     - Built modular `getUnfilledFields` helper with comprehensive unit tests (`unfilled-fields.test.ts`).
     - Detects empty text inputs, textareas, and unselected selects.
     - Safely ignores disabled/readonly/hidden/file inputs and distinguishes explicit "Not applicable" options.
  3. **Claim Details Quick Jumper & Keyboard Navigation (`DetailsTab.tsx`):**
     - Header button with live counter badge (`[ ⚠️ Unfilled (X) ]` or `[ ✓ All Filled ]`).
     - Clicking or pressing <kbd>Alt</kbd>+<kbd>J</kbd> smoothly scrolls, focuses, selects, and pulses the next unfilled field.
     - Single-slot sonner toast feedback (`Field: <Label> (X of Y)`).
- **Verification:**
  - TypeScript: `npx tsc --noEmit` 0 errors.
  - Unit tests: 175 passing tests across 33 test files (100% green).
  - Scan Coupler: 0 impact (isolated Prime web client improvements).

## Done: Assistant Lifecycle, Acceptance Flow & Pre-Authorized Seats (2026-11-18, Antigravity) — DEPLOYED
- **Status:** Complete. Deployed Firestore security rules and Next.js hosting to production (`surveyos-v2-antigravity-in`). Session: `Sessions/2026-11-18-assistant-lifecycle-acceptance-and-hosting-deploy.md`.
- **Delivered Capabilities:**
  1. **Pre-Authorized Seat Model (ADR-1):** Senior surveyors with allocated `maxTeamSeats` can add assistants directly without blocking on manual admin approvals. The `team_members/{email}` security rules were officially deployed to Cloud Firestore.
  2. **Assistant Invitation Acceptance Modal (Task 3):** Built `src/components/team/TeamInvitationDialog.tsx`. When an invited assistant signs in, they are greeted by an invitation dialog detailing the firm name and licence, with explicit **[Accept & Join Firm Workspace]** or **[Decline & Continue Solo]** buttons.
  3. **Suppression of Independent Profile Setup (Task 4):** Updated `src/components/onboarding/OnboardingGate.tsx` so that team members are never shown `SetupDialog` or the solo dashboard tour. They inherit the senior surveyor's IRDAI license and firm details on all generated reports.
  4. **Admin Approval Queue Attribution (Task 5):** Updated `src/components/admin/hooks/useAdminData.ts` to enrich pending signups in parallel with their team affiliation from `team_members`. `ApprovalQueueTab.tsx` now prominently renders: `🏢 Assistant under [Firm Name] (Licence: [Firm Licence])`.
  5. **Verified Assistant Seeding:** Seeded `team_members/patilviraj03@gmail.com` with `status: 'active'` under Vikram Patil (`pvnMbsYZAVf9HW5Fer62TqKsakj2`), resolving his workspace and 100 claims immediately.
- **Verification:**
  - `firebase_validate_security_rules`: OK (syntax valid).
  - `firebase_deploy` (only: `firestore`): 100% success (Job ID: `1794981652692`).
  - `firebase_deploy` (only: `hosting`): 100% success (Job ID: `1794984559401`).
  - Unit tests: 3,323 vitest tests passed (366 files passed, 1 skipped).
  - TypeScript: `npx tsc --noEmit` 0 errors.
  - SurveyOS Scan unit tests: `./gradlew :app:testDebugUnitTest` 28 tasks passed (0 failures).

## Done: Fix Team Workspace Resolution & Claims Sync for Assistants (2026-11-17, Antigravity) — DEPLOYED
- **Status:** Complete. Deployed Firestore rules to production (`surveyos-v2-antigravity-in`). Session: `Sessions/2026-11-17-fix-team-workspace-and-claims-sync.md`.
- **Root Causes Fixed:**
  1. **Missing `team_members` rule in `firestore.rules`:** When an assistant was added, writing to `team_members/{email}` failed with `PERMISSION_DENIED`, and reading on login failed similarly. This forced `workspace-resolver.ts` to fall back to `workspaceUid = user.uid, isTeamMember = false`, treating assistants as new solo surveyors and blocking them at `SubscriptionGuard`.
  2. **Security Rules deployed:** Added `match /team_members/{email}` allowing members to read their affiliation mapping, owners to manage their team mappings, and admins full access.
  3. **Immediate profile `teamEmails` sync:** `TeamManagementSection.tsx` now immediately sets `teamEmails` and `hideEarningsFromTeam` in `users/{ownerUid}/profile/current` with `{ merge: true }`, ensuring `isTeamMember(ownerUid)` security checks in `firestore.rules` pass immediately without waiting for debounced background profile sync.
  4. **Claims loader reactivity:** Added `activeWorkspaceUid` to `useClaimsLoader` dependency array and added a `surveyos_claims_updated` window event listener so claims pulled upon initial login instantly render on the dashboard in the same tab.
- **Verification:**
  - `firebase_validate_security_rules`: OK (syntax valid).
  - `firebase_deploy` (only: `firestore:rules`): 100% success (Job ID: `1794939356506`).
  - Unit tests: 13 passed in team workspace auth & management; `3,323` vitest tests passed; `tsc --noEmit` 0 errors.
  - SurveyOS Scan unit tests: `./gradlew :app:testDebugUnitTest` 28 tasks passed (0 failures).

## Done: Knowledge Base Synchronization & Understand-Anything Integration (2026-11-17, Antigravity)
- **Status:** Complete. Session: `Sessions/2026-11-17-understand-anything-knowledge-sync.md`.
- **Understand-Anything Integration:**
  - Installed and configured `Understand-Anything` (`Egonex-AI/Understand-Anything`) with `@understand-anything/core` built with Tree-Sitter native parsers for Antigravity.
  - Formatted `SurveyOS-Antigravity-Prime-V2-KnowledgeBase` into a full Karpathy-pattern LLM Wiki with central catalog `index.md` and chronological operations log `log.md`.
  - Executed deterministic knowledge graph extraction via `parse-knowledge-base.py` and `merge-knowledge-graph.py` to assemble the knowledge vault graph (172 nodes, 105 edges, 10 layers, 9 tour steps).
  - Executed full deterministic AST & Tree-Sitter code parsing via `extract-import-map.mjs`, `compute-batches.mjs`, `extract-structure.mjs`, and `merge-batch-graphs.py` across 1,319 files (940 code files), generating `.ua/knowledge-graph.json` (3,385 nodes, 4,945 edges, 10 architectural layers, 7 guided tour steps).
- **Authoritative Architecture Knowledge Up to Date:**
  - Updated `Architecture/Codebase_Architecture_Map.md` to reflect all recent developments through 2026-11-17: 4-stage progressive tally engine (`src/lib/tally/`), modal dialog architecture (`BillCheckUploadDialog`, `ReconciliationWizardDialog`), column order and allowed-only view (`BillCheckGrid`), UIIC spot survey date isolation (`reinspection.spot*`), universal AI model selection in `callAIGateway`, and 2-decimal rupee precision.
  - Updated `Architecture/Overview.md` and `HANDOVER.md` (bringing Section 6 status up to 2026-11-17).

## Done (DEPLOYED 2026-11-17): UIIC spot dates + AI model pick + "done by" note (2026-11-17, Claude Code)
- **Status:** committed and deployed from `main` (f2a0452b). Session: `Sessions/2026-11-17-uiic-spot-dates-ai-model-note.md`.
- **Owner still to check by eye (no browser for agents):** UIIC final print, with the three new spot-date fields filled and blank; rephrase cause (small "by <model>" beside Undo); extraction review ("Read by ..."); toasts on bill-check AI match, insured report, bank statement.
- Open idea (not built): check whether the standard (non-UIIC) report shows the same mirrored spot dates.

## Done (not deployed): Bill Check column order and allowed-only view (2026-11-16, Claude Code)
- **Status:** built on `main`, NOT pushed, NOT deployed. Spec: `docs/superpowers/specs/2026-11-16-bill-check-columns-design.md`. Session: `Sessions/2026-11-16-bill-check-columns.md`.
- Commits `83292612` (allowed rows only by default, "Allowed only" toggle), `ce6767af` (counts follow shown rows), `521fd622` (footer totals via `sectionFooterTotals`), `ea296fb8` (one column order in both cases: base | Assessed | uploaded | item no.; Case 2 "Bill (taxable)" / "Estimated (taxable)" / "Est. Item No."; old locked "Billed Taxable" column removed).
- **Owner still to check by eye (no browser for agents):** both cases' column order and labels; the "Allowed only" toggle; keyboard moves and paste in the grid.
- Verification: vitest 3277 passed (360 files, 1 skipped); tsc 0 errors; build ok. Impact on SurveyOS Scan: none (no doc types, folder layout, manifest or spot/valuation labels touched).

## Done (not deployed): Cockpit Stage 3 / Stage 4 rework (2026-11-16, Claude Code)
- **Status:** built on `main`, NOT pushed, NOT deployed. Plan: `docs/superpowers/plans/2026-11-16-cockpit-stage3-stage4.md` (owner's answers 2026-11-16).
- Task 1 `db9556cf`: Stage 3 "Ask AI" shows two lists side by side before AI is asked (assessment rows left; remaining uploaded lines right, "Workshop bill lines" / "Estimate lines"); proposal cards say "Assessment" / "<doc> line"; cockpit dialog bigger (max-w-[1600px], h-[94vh]); instruction box now one line.
- Task 2 `7db85bad`: Stage 4 opens on "Assessed rows not linked": Link to (unlinked uploaded lines), Not in bill / Not in estimate (claim built from the bill; writes ref text "Not in estimate", never touches the bill figure), or a typed ref. Then uploaded lines not linked; disallowed items, not-in-bill rows and final seal folded into a collapsed "Summary".
- **Owner still to check by eye (no browser for agents):** dialog size; the two Stage 3 lists; Stage 4 controls on a normal claim and on a claim built from the bill. Then decide deploy.
- Verification: vitest 3260 passed (358 files, 1 skipped); tsc 0 errors; build ok. Impact on SurveyOS Scan: none (no doc types, folder layout or manifest touched).

## Done (not deployed): Bill Check / Assessment document-kind fixes, Issues 1-5 (2026-11-16, Claude Code)
- **Status:** built on `main`, NOT pushed, NOT deployed. Not deployed - owner holding. Spec: `Specs/2026-11-16-bill-check-document-kind-report.md`.
- Issue 3 `07008b88` (unmatched/labour rows reach Stages 1-3 on from-bill claims); Issue 2 `d1af624d` (upload dialog Cancel + files under chosen kind); Issue 1 `fee88f50` (cockpit wording/colours follow document); Issue 4 `67ca0865` (Assessment asks Bill/Estimate every upload, headings follow); Issue 5 `409373fc` + `40bf3ef9` (one scroll box, extras pinned left, shown on empty grid).
- Also undeployed from today: `d0b632d2` (cockpit restyle + OS dark-mode leak fix). `740fe2ed` (React #310 crash fix) IS deployed.
- Deferred by owner: rows marked "Not in bill" by printing are not re-added to matching; Stage 2 word stemming.
- **Owner still to check by eye (no browser for agents):** Bill Check sideways scroll + pinned extras; narrow-screen summary panel; cockpit look. Then decide deploy.
- Verification: vitest 3231 passed (357 files, 1 skipped); tsc 0 errors; build ok. Impact on SurveyOS Scan: none (drift tests: 537 run, 0 failures).

## Done: Bill Check Orange-Themed Upload Dialog & Modal Reconciliation Wizard (2026-11-16, Antigravity) — DEPLOYED
- **Status:** Deployed to `https://surveyos.in` and `https://motorsurveyos-in.web.app` (Firebase project `surveyos-v2-antigravity-in`, target `motorsurveyos-in`). Live chunks verified with `curl.exe`.
- **Surgical Header Refactor:** Removed redundant `[Final bill]` and `[Estimate]` toggle buttons from `BillCheckHeader.tsx`. The document type is now selected exclusively within the accessible `BillCheckUploadDialog`, presenting a single clean `[Upload Document]` button on the tab.
- **Problem Solved:**
  - Previous implementation inline-rendered the 4-stage tally stepper on the page body, replacing the spreadsheet grid (`BillCheckGrid`) and using foreign blue/purple gradients.
  - The application's canonical design system is **Brand Orange / Amber (`#F59E0B`, `amber-500`)** with warm amber accents (`#FEF3C7`), clean white cards, and platinum (`#F8F9FA`) background.
  - Multi-step document ingestion should not disrupt the spreadsheet grid.
- **Architecture Delivered:**
  - **`BillCheckUploadDialog.tsx`:** Modal dialogue box triggered on clicking `[Upload Document]`. Disambiguates between **Final Workshop Bill (Recommended)** and **Repair Estimate**, with drag-and-drop dropzone. Complies with Google Chrome Modern Web Guidance (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `Escape` key handling).
  - **`ReconciliationWizardDialog.tsx`:** Full-screen modal wizard housing the 4 reconciliation stages with sticky header/footer navigation.
  - **Stage Components 100% Brand Orange:** Re-themed `BillCheckStepper`, `StageReviewTable`, `StageAITrigger`, and `StageAuditView` to Brand Orange and warm amber.
  - **Stage 4 Disallowed Isolation:** Clear red border/badge with ₹0 liability for surveyor-disallowed parts, emerald for insurer savings, and amber for extra workshop items.
  - **Main Tab Parity:** `BillCheckGrid` remains permanently mounted as the primary workspace. Added Brand Orange pill `[Reconciliation Cockpit (N)]` in `BillCheckHeader.tsx` to re-open the wizard at any time.
- **Verification:**
  - `npx vitest run`: 355 test files, 3,200 tests passed, 0 failures.
  - `npx tsc --noEmit`: Clean (0 errors).
  - `npm run build`: All 25 static pages compiled successfully in Next.js 16 with Turbopack.
  - Prime ↔ Scan coupling: None.

## In progress: Assessment / Bill Check usability (2026-11-14, Claude Code)
  - Batch 1 committed e308ab05 and deployed 2026-11-14 (motorsurveyos-in + surveyos.in, live chunks checked; deploy also carried 7d97a381 parser layout learning, owner approved): compulsory policy pop-up, ✓/✕ Allow column on the right, IMT 23 by policy, Undo delete, sticky headings, pinned total, Print on both tabs, Bill Check delete warning. See Changelog 2026-11-14.
  - Owner said: keep Paint / Part / Labour Row buttons; all rows allowed by default (already true).
  - Next batch (scored in the audit): one invoice-difference figure; bulk Allow/Disallow and bulk bill status; "Pending only" filter. Later: duplicate tag, text sizes, export menu, AI menu, Total Loss on demand, wording.
  - Done: app font fixed (Inter), 4ea5512c, deployed 2026-11-14.
  - Prime <-> Scan coupling: none.

## Done: Comprehensive Codebase Audit & Authoritative Architecture Map (2026-11-14, Antigravity)
  - Conducted line-by-line inspection of all 807 production source files (116,108 lines of code in `src/`, `extension/`, and `functions/`) across prompts, deterministic DMS parsers, report builders, IRDAI calculations, storage isolation, and Chrome portal-fill extension.
  - Published permanent authoritative map to `SurveyOS-Antigravity-Prime-V2-KnowledgeBase/Architecture/Codebase_Architecture_Map.md` and created in-app artifacts `surveyos_full_codebase_deep_dive.md` and `codebase_architecture_map.md`.
  - Tests verified: 329 files, 2,945 tests, 100% green; `tsc --noEmit` clean.
  - Prime <-> Scan coupling: none.

## Done: Parser reads BharatBenz DMS invoices; blank pages skipped (2026-11-14, Claude Code)
  - Prabal Motors 13-page invoice now 0 row calls (was 13). See Changelog 2026-11-14. Committed 067d390d, deployed 2026-11-14 (motorsurveyos-in + surveyos.in, live chunk checked); not tried in the live app.
  - Learning loop (parser-miss samples): built 2026-11-21, not deployed. See the top entry. Still with owner: whether to AI-fill blanked part no./HSN.
  - Prime <-> Scan coupling: none.

## Done: Phone notes from backup / Drive picker lost fields (2026-11-12, Claude Code)
  - Fee bill notes, damage rows and part rows were dropped from "Text only" zips and Drive backups; the Drive picker dropped every note. Fixed in `src/lib/scan-import/normalizer.ts`; report in `docs/scan-notes-import-gaps-2026-11-12.md`.
  - Deployed 2026-11-12 (motorsurveyos-in + surveyos.in, live chunk checked); not tried with a real phone zip.
  - Prime <-> Scan coupling: Scan change none.

## Done: SurveyOS Scan Batch Photo Share Limit & Transaction Batching Fix (2026-11-11, Antigravity)
- **Problem Solved:**
  - When surveyors selected 25+ photos from external gallery apps (Google Photos, WhatsApp, Gallery) to share into SurveyOS Scan, only 20 photos were added to Spot/Final/RI photos and the remaining photos were silently dropped.
  - Root cause was const val MAX_SHARED_URIS = 20 in ShareInbox.kt (introduced when share-in was originally built only for 1-3 page document scans).
  - Additionally, ClaimViewModel.importSharedPhotos and importSharedAsNamedDoc called ingest() sequentially inside a for loop per photo, triggering N separate Room transactions, UI redraws, and duplicate state emissions.
- **Architecture Delivered:**
  - **Headroom Limit Expanded (ShareInbox.kt):**
    - Increased MAX_SHARED_URIS from 20 to 200 to support large-scale motor survey photo sets (25, 50, 100+ photos).
    - Sequential 64 KB streaming buffer (copyCapped) keeps RAM usage strictly O(1).
  - **Batch Database Ingestion (ClaimViewModel.kt):**
    - Refactored importSharedPhotos, importSharedAsNamedDoc, and importShared to pass the entire list of imageUris into ingest(target, imageUris, ...) in a single call, executing one atomic Room transaction in Repository.addPages().
  - **Release Bundle & Versioning:**
    - Bumped version.properties to VERSION_CODE=7 (PLAY_CONSOLE_LAST_USED_CODE=6) and VERSION_NAME=1.5.1.
    - Generated signed release AAB via ./gradlew :app:bundleRelease (11.64 MB).
- **Verification:**
  - Added unit test maxSharedUrisAllowsLargeBatchPhotoSharing in ShareInboxTest.kt.
  - Android test suite (./gradlew.bat :app:testDebugUnitTest): 28 actionable tasks, 100% green.
  - Signed release AAB built successfully in 11m 10s.
  - Prime <-> Scan coupling: None.

## In progress: OIC Portal Fill rebuild (2026-11-10, Claude Code)
- **Status:** Built and reviewed on `main` (0abced2c..e297fff0), not deployed. Waiting on the **live check with the owner** (plan Task 6).
- **Real cause** (the handover's iframe / probe / route diagnosis was rejected): the claim number was read twice over (B1), and the map's `from` keys didn't match the packet (B2). See `docs/superpowers/specs/2026-11-10-oic-portal-fill-debug.md`.
- **Built:** the Excel leaves out not-billed, not-allowed and zero rows; the packet carries the DL split MH / middle / last 4, reg spacing, DL dates, step 3 answers and net liability; React widget writes (`extension/src/lib/react-write.js`); the step 3 claim gate; the OIC map for steps 2–4 with approved defaults marked "default"; panel "Fill this step" and pushState routes.
- **Next (Task 6, owner present):** check that each widget accepts the write and keeps it after Next/Back; dropdown option lists; boxes OIC pre-fills; radio 1 = Yes; hidden steps unmounted and labels unique; whether `surveyAssessmentId` changes per assessment; attach the Excel on step 4 without a double upload; then add excess and salvage. Plan: `docs/superpowers/plans/2026-11-10-oic-portal-fill.md`.

## Done: SurveyOS Scan Direct Share Photos (Spot/Final/RI) & Document Field Naming (2026-11-10, Antigravity)
- **Problem Solved:**
  - When surveyors shared images directly from gallery apps (Google Photos, WhatsApp, Gallery) into SurveyOS Scan, the app only showed a "Add to which document?" list with no way to save them into photo collections ("Spot Photos", "Final Photos", "RI Photos").
  - Furthermore, clicking "+ New document" blindly created an "other" document titled `"Imported document"` without allowing the surveyor to select a standard document field (Estimate, Invoice, Discharge Voucher, Claim Form, etc.) or enter a custom name.
- **Architecture Delivered:**
  - **Photo Ingest Direct Targets (`ClaimViewModel.kt` & `ShareInScreens.kt`):**
    - Added `importSharedPhotos(kind, items)` in `ClaimViewModel`: routes shared images directly to `repo.photoDoc(claimId, kind)` (`spotPhotos`, `damagePhotos`, or `riPhotos`) with `Quality.PHOTO` (`PageFilter.NATURAL`, unboosted, EXIF/GPS/timestamp preserved).
    - In `ShareSlotPicker`, when shared items contain images (`hasImages = true`), renders a dedicated `SAVE AS PHOTOS` section featuring **Final Photos**, **RI Photos**, and **Spot Photos** cards with live page counts and camera icons.
  - **Interactive Document Field Selection (`NameSheet` Integration):**
    - Replaced the hardcoded `go(null)` with `naming = true`, triggering `NameSheet` populated with `vm.neededTypes()` suggestions, categorized document groups, and custom title input.
    - Added `importSharedAsNamedDoc(type, title, items)` in `ClaimViewModel`: reuses or creates the document slot using `repo.docForScan(claimId, type, title, null)` (or `repo.addOtherDoc`), applies document quality (`prefs.quality(claimId)`), and cleans up safely.
  - **Non-Photo Document Slots Isolation (`SharePickOrder.kt`):**
    - Updated `shareSlotOrder` to filter `!it.doc.isPhotos`, ensuring photo documents are cleanly separated from the document checklist.
- **Verification:**
    - Full Android unit test suite (`./gradlew.bat :app:testDebugUnitTest`): 28 actionable tasks, all unit tests passed green, including `SharePickOrderTest.photoDocsExcludedFromSlots` and drift tests.
    - Prime Vitest suite: 327 test files passed (2,915 tests, 100% green).
    - TypeScript check (`npx tsc --noEmit`): 0 errors.
    - Prime ↔ Scan coupling: Scan-internal share pipeline fix; impact on Prime is **None**.

## Done: UIIC Reports Table Nomenclature Clarification (Assessed Amount) (2026-11-10, Antigravity)
- **Problem Solved:**
  - In official United India Insurance Co. (UIIC) report formats (both Final Survey Report and Bill Check Report), insurers do not display workshop billed or estimate amounts in the item table. Every row represents the surveyor's assessment: Column 5 is the assessed amount without tax, Column 6 is depreciation %, Column 7 is depreciation amount, Column 8 is net assessed amount after depreciation, Column 9 is GST %, and Column 10 is the final assessed amount with GST.
  - Previously, `uiic-final-builder.ts` put workshop `r.estimated` into Column 5 of the Bill Check table and `r.assessed` into Column 8, which inverted the arithmetic relationship and displayed workshop estimates where UIIC expects the surveyor's assessment.
  - Furthermore, surveyors requested explicit clarity in the header subtitle: beneath "Part List Without Tax" / "Part List W/o Tax", display a small clarification `(Assessed Amount)`.
- **Architecture Delivered:**
  - **Header Subtitle Clarification (`src/lib/reports/uiic-final-builder.ts`):**
    - Final Survey Report: Added `<br/><span style="font-size:5.5pt;font-weight:normal;text-transform:none;">(Assessed Amount)</span>` under `Part List<br/>W/o Tax`.
    - Bill Check Report: Added `<br/><span style="font-size:5.5pt;font-weight:normal;text-transform:none;">(Assessed Amount)</span>` under `Part List<br/>Without Tax`.
  - **Bill Check Table Cells Reconciled (`src/lib/reports/uiic-final-builder.ts`):**
    - Column 5 (Part List Without Tax): Renders `${noBill ? 'No Bill' : fa(r.assessed)}` for parts, labour, and paint rows.
    - Column 8 (Parts Assessment): Renders `${noBill ? '—' : (isDisposal ? fa(netBeforeGst) : fa(afterDep))}` (net assessed basis after depreciation).
    - IMT-23 Row Line: Formatted with `colspan="4"` then `fa(r.assessed / 2)` under Column 5 and `colspan="8"` (13 columns total), matching the layout of the Final Survey Report.
  - **Subtotals & Grand Total Reconciled (`src/lib/reports/uiic-final-builder.ts`):**
    - Parts Subtotal: Column 5 sums `rawParts` (assessed total), Column 7 shows `effParts - partsDepreciated`, Column 8 shows `partsDepreciated + disposalNet`.
    - Labour Subtotal: Column 5 sums `billedLabour.reduce((s, r) => s + r.assessed, 0)`.
    - Paint Subtotal: Column 5 sums `billedPaint.reduce((s, r) => s + r.assessed, 0)`.
    - Grand Total: Column 5 sums all allowed assessed items `[...billedParts, ...billedLabour, ...billedPaint].reduce((s, r) => s + r.assessed, 0)`.
- **Verification:**
  - Full Vitest suite: 325 test files passed (2,866 tests, 100% green).
  - TypeScript check (`npx tsc --noEmit`): 0 errors.
  - Prime ↔ Scan coupling: Scan impact is **None**.

## Done: Bill Check Tab Editability (GST, Disposal, Dep%) & Report Integration (2026-11-09, Antigravity)
- **Problem Solved:**
  - In Bill Check, surveyors frequently need to adjust the assessed amount or resolve real-world changes that happened during vehicle repairs (e.g., insured originally planned to fit a 2nd-hand disposal part, but had to fit a new OEM part with GST).
  - Previously, the GST rate and Dep% in the Bill Check tab were static, non-editable text, and the Disposal column was completely absent from the Bill Check grid.
  - Furthermore, if a surveyor set `billAllowed` on a row in Bill Check, reports (Standard Bill Check and UIIC Bill Check) did not project `billAllowed` into the assessment summary calculations and item tables.
- **Architecture Delivered:**
  - **Disposal Column Configuration (`src/components/tabs/bill-check/config.ts`):**
    - Added `'disposal'` to `OptionalColumn`, `OPTIONAL_COLUMN_ORDER`, and `DEFAULT_VISIBLE: true`.
    - Added column definition in `GRID_COLUMNS` with label `'Disposal'`, `defaultWidth: 100`, `minWidth: 80`, and icon `PackageX`.
  - **Interactive Cells in Bill Check Grid (`src/components/tabs/bill-check/BillCheckGrid.tsx`):**
    - **GST Cell:** Replaced static text div with `FormulaNumericInput` (bounds 0–100), updating `row.gst` directly and synchronizing `billedAmount = Math.round(row.billedTaxable * (1 + newGst / 100))` when `row.billedTaxable` is present.
    - **Disposal Cell:** Added interactive checkbox and numeric percentage input for `row.disposalPercent` (default 50%). Toggling disposal off resets `isDisposal: false`, restores default `gst: 18%`, and synchronizes `billedAmount`. Toggling disposal on sets `isDisposal: true` and `gst: 0%`.
    - **Dep% Cell:** Replaced static text div with interactive numeric input for `row.depOverride` (bounds 0–100), highlighted in amber with an asterisk marker when active.
  - **Report Builder Projection (`src/lib/reports/`, `src/lib/calculations/`):**
    - **Standard Report Builder (`standard-report-builder.ts`):** In `'bill-check'` mode, projected rows using `row.billAllowed ?? row.assessed`. In Section 8 Summary and Section 9 Details of Bill Check, items and subtotals derive strictly from the surveyor's active allowance, updated GST, disposal status, and depreciation override. Final Survey mode remains untouched (`billAllowed` never reaches the Final Survey Report).
    - **UIIC Bill Check Builder (`uiic-final-builder.ts`):** Projected `rows` with `row.billAllowed !== undefined ? { ...r, assessed: r.billAllowed } : r`. Derived `rawParts`, `effParts`, `computeRowNet`, `aggregateGst` (GST tax summary bands), and Page 1 `calculateAssessmentSummary` (`asum`) from active allowance and updated GST.
    - **Liability & Summary Calculation (`row-net.ts`, `assessment.ts`):** Updated `computeRowLiability` and `calculateBillCheckSummary` to recognize `row.billAllowed`, ensuring the surveyor's deliberate allowance overrides the automatic `min(assessed, billed)` cap in either direction.
- **Verification:**
  - Added unit test suite in `src/components/tabs/__tests__/BillCheckGridEditability.test.tsx` (3 tests).
  - Added report test suite in `src/lib/reports/__tests__/bill-check-gst-disposal-override.test.ts` (4 tests).
  - Full Vitest suite: 325 test files passed (2,866 tests, 100% green).
  - TypeScript check (`npx tsc --noEmit`): 0 errors.
  - Prime ↔ Scan coupling: Scan impact is **None**.

## Done: AI SurveyOS Portal Fill — Phase 3 Semantic AI Engine & Agent Skill (2026-11-09, Antigravity)
- **Problem Solved:**
  - Indian insurer portals (UIIC, NIA, OIC, National, and private carriers) utilize proprietary coded dropdowns (e.g. `fuel: "Petrol"` is rendered as `"01 - MOTOR SPIRIT (PETROL)"` or `"MS"`), causing fill failures when doing naive direct value matching.
  - Surveyor loss remarks and observations frequently cause unhandled portal crashes (especially on United India Insurance UIIC's legacy ASP.NET forms, which throw `ERR_INVALID_CHARACTER` and session crashes on quotes, commas, ampersands, or semicolons; or exceed character limits like 500 chars).
  - Unmapped or redesigned portal fields required manual inspection instead of intelligent zero-shot semantic matching.
- **Architecture Delivered:**
  - **Phase 3 Agent Skill (`.claude/skills/portal-fill-semantic-ai/SKILL.md` & `C:\Users\Manasi\.gemini\config\skills\portal-fill-semantic-ai\SKILL.md`):**
    - Authored according to the `/writing-skills` specification (Tier 1/2 structure).
    - Contains strict anti-rationalization guardrails: 100% offline local runtime execution with zero PII exfiltration, mandatory UIIC punctuation sanitization (`[a-zA-Z0-9. \n]`), and strict prohibition of auto-submission (Rule E1).
    - Outlines Indian Motor Insurance Synonym & Taxonomy Matrix, observation templates, and verification test scenarios.
  - **Coded Dropdown Option Normalization (`extension/src/lib/semantic-ai.js`):**
    - Multi-stage matching: exact value/text match, code prefix stripping (`"01 - "`, `"PKG - "`), substring containment, domain taxonomy synonym expansion (covering Fuel types, Policy types, Vehicle classes, Loss causes, Settlement bases, Garage relations), and Jaccard token similarity fallback.
    - Integrated with `fill-core.js` (`planCheck` dynamically recognizes matchable options) and `filler.js` (`fill` dynamically resolves normalized option values for `<select>` elements).
  - **Surveyor Observations & Narrative Auto-Drafter (`extension/src/lib/semantic-ai.js`):**
    - Generates concise, legally compliant surveyor loss observations tailored per insurer.
    - Insurer-specific character limits: UIIC (500 chars), NIA (1000 chars), OIC (2000 chars).
    - Strict UIIC punctuation sanitization: strips crash-inducing punctuation (`,`, `;`, `'`, `"`, `/`, `\`, `&`, `-`), collapses spaces, preserves amounts (e.g. `15,000` $\rightarrow$ `15000`), and truncates cleanly at word boundaries.
  - **Zero-Shot DOM Semantic Matcher (`extension/src/lib/semantic-ai.js`):**
    - Extracts context from `label`, `placeholder`, `name`, `id`, and nearby DOM elements.
    - Scores candidate canonical fields (`regNumber`, `chassisNumber`, `engineNumber`, `driverLicenceNo`, `surveyRemarks`, `netAssessment`, etc.) via weighted patterns and token similarity.
  - **In-Panel UI Integration (`panel.js`, `panel.css`):**
    - Added `#sx-ai-draft` with `[✦ AI Draft Remarks]` button in sidecar panel when a claim packet is active.
    - Live preview card with character count indicator (`245/500 chars (UIIC Safe)`) and 1-click `[Copy]` button.
  - **Packaging & Manifest (`manifest.json`, `build-ext.py`):**
    - Bundled `semantic-ai.js` into isolated world content scripts and MAIN world content scripts.
    - Updated `scripts/build-ext.py` to package `semantic-ai.js` into zipped and unpacked distributions.
- **Verification:**
  - 15 extension test files (186 tests) passed (100% green).
  - Full Vitest suite: 323 test files (2,859 tests) passed (100% green).
  - TypeScript check (`npx tsc --noEmit`): 0 errors.
  - Next.js 16 build (`npm run build`): Succeeded, 25/25 static pages generated.
  - Rebuilt extension packages: `dist/surveyos-portal-fill-0.4.0.zip`, `dist/unpacked`, `dist/unpacked-dev`.

## Done: AI SurveyOS Portal Fill — Phase 2 Universal Portal Expansion & Cloud-Synced Proprietary Intelligence (2026-11-09, Antigravity)
- **Problem Solved:**
  - Surveyors need to use SurveyOS Portal Fill across arbitrary insurer portals (both public PSU and private insurers like ICICI Lombard, Bajaj Allianz, HDFC ERGO, Tata AIG, Go Digit, SBI General, etc.), without requiring manual hardcoded maps or Chrome Web Store re-reviews.
  - Client-side-only retention risked losing all learned field rules if the browser cache was cleared or if the surveyor used another workstation.
  - SurveyOS needed a proprietary data engine moat to protect its mapping intelligence and crowdsource field consensus securely without exposing customer PII.
- **Architecture Delivered:**
  - **Universal Dynamic Portal Activation (`extension/manifest.json`, `popup.html`, `popup.js`):**
    - Pre-authorized 15 major Indian motor insurer domains in `host_permissions` and `content_scripts`.
    - Added `optional_host_permissions: ["https://*/*", "http://*/*"]` and permissions `["activeTab", "scripting"]`.
    - Built interactive `popup.html`/`popup.js` enabling surveyors to click `[Enable SurveyOS on this Portal]` on any custom, regional, or garage portal, dynamically injecting the sidecar panel with 1-click browser permission.
  - **Cloud-Synced Proprietary Intelligence & Consensus Engine (`src/lib/firebase/portal-sync.ts`, `extension-bridge.ts`, `relay.js`):**
    - Extended relay bridge with bidirectional sync (`surveyos:portal-sync-push` and `surveyos:portal-sync-pull`).
    - Cloud storage for learned overlays under `users/{uid}/portalLearnings/{portal}` in Firestore, persisting mappings across laptops and browser cache purges.
    - Built consensus telemetry engine (`submitConsensusTelemetry`): aggregates anonymous structural fingerprints (zero claim values or PII) and flags rules as verified community consensus once $\ge 3$ distinct surveyors independently confirm the mapping.
  - **In-Panel Surveyor Feedback & Disambiguation UI (`panel.js`, `panel.css`):**
    - Added high-visibility `.sx-learned-bar` badge (`✦ Auto-learned: [Field Name]`) with an interactive `[Undo]` button allowing surveyors to revoke an unwanted learned rule instantly.
    - Implemented `.sx-disambig` single-click disambiguation card: when typed text matches multiple claim fields, prompts the surveyor with clickable pills (`[Driver Name]` / `[Insured Name]`) to resolve the mapping immediately.
- **Verification:**
  - 14 extension test suites (171 tests) passed (100% green).
  - TypeScript compiler (`npx tsc --noEmit`) clean with 0 errors.
  - Next.js production build (`npm run build`) succeeded with 25/25 static routes.
  - Extension build (`python scripts/build-ext.py`) produced zip + unpacked distributions cleanly.

## Done: AI SurveyOS Portal Fill — Phase 1 Self-Learning Architecture & OIC 3-Box DL Splitter (2026-11-09, Antigravity)
- **Problem Solved:**
  - Insurer portals frequently add/rename fields, vary date/number formats, or split values across multiple inputs (such as 3 separate boxes for Driving Licence on Oriental Insurance: RTO prefix, middle number, suffix).
  - Previously, supporting any new portal field or insurer flow required a developer to write a custom JSON map and ship an extension update through the Chrome Web Store.
  - On OIC, Driving Licence was previously dumped as a single string into `driverLicenseNoTwo` because the other two boxes were unmapped.
- **Architecture Delivered:**
  - **Deterministic Passive Observer (`extension/src/lib/observer.js`):**
    - Listens on `blur` events (event delegation on document body) rather than expensive keystrokes.
    - Generates multi-attribute semantic fingerprints: `{ label, name, inputType, maxLength, nearbyText, placeholder, ariaLabel, idHint, siblingIndex }`.
    - Strict security skip list: ignores `password`, `file`, `hidden`, elements in login/captcha/OTP forms, and inputs inside `#sx-panel`.
    - Batches and debounces `blur` events with 1-second window.
  - **Value Inverter & Format Correlation (`extension/src/lib/inverter.js`):**
    - Correlates observed typed values against the active `PortalPacket` claim fields.
    - Deterministic transform matches: exact string (case-insensitive), alphanumeric normalized, numeric equivalence (commas/decimals/zeros), date formats (DD/MM/YYYY $\leftrightarrow$ YYYY-MM-DD $\leftrightarrow$ DD-MM-YYYY), and substring matching (prefix/suffix/substr) for split fields.
    - Ambiguity detection: if $>1$ claim field matches, marks as ambiguous and refuses to auto-promote without confirmation.
  - **Learned Overlay Store & Promotion Gate (`extension/src/lib/learned-store.js`):**
    - Stores learned bindings under `learned:<portal>-<flow>` in `chrome.storage.local`.
    - Zero PII storage rule: never stores claim values, only fingerprints, field paths, and transforms.
    - 2-claim promotion gate: a candidate binding requires `matchCount >= 2` across claims before auto-promotion from `candidate` to `confirmed`.
    - Rule D4 priority: static bundled/remote map fields always take priority over learned bindings.
  - **OIC 3-Box Driving Licence Splitter (`src/lib/portal/packet.ts`):**
    - Added `splitIndianDl(dlRaw)` utility to intelligently split Indian DLs into Box 1 (4-char State/RTO prefix e.g. `MH12`), Box 2 (middle digits), and Box 3 (last 4 digits).
    - Populates `driverLicenseNoOne`, `driverLicenseNoTwo`, and `driverLicenseNoThree` in `OIC_FIELDS` and `buildOicPacket`.
  - **Extension Wiring (`panel.js`, `fill-core.js`, `manifest.json`, `build-ext.py`):**
    - `panel.js` merges confirmed learned bindings into map at render time, and activates `startObserving` on unmapped inputs when an active packet is present.
    - `fill-core.js` supports `learnedTransform` in `planFill`.
    - `manifest.json` and `build-ext.py` updated to package `inverter.js`, `observer.js`, and `learned-store.js`.
- **Verification:**
  - 322 Vitest test files (2,842 tests) passed (100% green).
  - Added unit test suites: `extension/__tests__/inverter.test.js` (20 tests), `extension/__tests__/learned-store.test.js` (11 tests), `extension/__tests__/observer.test.js` (9 tests). Total extension tests: 14 test files, 169 tests (100% green).
  - Next.js production build (`npm run build`) succeeded with 25/25 static routes.
  - TypeScript type check (`npx tsc --noEmit`) clean with 0 errors.
  - Extension build (`python scripts/build-ext.py`) produced zip + unpacked distributions cleanly.

## Done: Mandatory Contact & Operating Territory on Access Request + Existing Applicant Self-Healing (2026-11-08, Antigravity)
- **Problem Solved:**
  - Surveyors submitting access requests were frequently unreachable because phone numbers were not properly enforced with regex validation (a loose length check allowed fake or empty entries), and operating locations (City/State) were marked optional.
  - Applicants who had already submitted incomplete requests were stuck on a read-only confirmation screen without any ability to provide their phone number, causing a silent deadlock between the applicant and the admin.
- **Architecture Delivered:**
  - **Form Validation & UI (`src/app/access-request/page.tsx`):**
    - Enforced strict 10-digit Indian mobile number validation using `waNumber` from `@/lib/chase/ask-message`. Validates format `^[6-9]\d{9}$` (supporting `+91`, `0`, or spaces) and normalizes storage to `+91 XXXXXXXXXX`.
    - Made `Operating City` and `Operating State` mandatory (minimum 2 characters), placed side-by-side in a responsive 2-column grid.
    - Updated `Field` UI primitive to render a high-visibility required asterisk (`*`) and real-time inline validation errors.
  - **Self-Healing Workflow for Existing Pending Applicants (`ConfirmationPanel`):**
    - When an existing applicant with an already-submitted access request visits `/access-request`, the system checks for missing/invalid mobile or location data.
    - Instead of trapping them in a read-only confirmation state, it renders an interactive `Action Required: Complete Contact & Territory` card with inline inputs and a `[Save Details & Notify Admin]` action that updates Firestore (`users/{uid}/profile/current` and `newSignups/{uid}`) and syncs local Zustand store.
  - **Admin Approval Queue Polishing (`ApprovalQueueTab.tsx`, `AdminDashboard.tsx`, `EmailComposerModal.tsx`):**
    - Added high-visibility `Missing phone` and `Not provided` badges in the approval queue.
    - If phone is missing, the table row action transforms from generic `[Email]` into an amber `[Request Phone]` button that pre-populates `EmailComposerModal` with an activation request email template.
- **Verification:**
  - 319 Vitest test files (2,802 tests) passed (100% green).
  - Added unit tests in `src/app/access-request/__tests__/access-request.test.tsx` and `src/components/admin/__tests__/approval-queue-polish.test.tsx`.
  - Next.js production build (`npm run build`) succeeded with 25/25 static routes.

## Done: Bill Check Report Date Field & Report Builder Separation (2026-11-08, Antigravity)
- **Problem Solved:**
  - In the Bill Check tab, there was no input field for the date of the Bill Check Report. The system only captured the workshop invoice's `billDate` and defaulted to printing `claim.reportDate` (the Final Survey report date / claim creation date) or mistakenly reusing the workshop invoice date.
  - In Standard Bill Check reports (`buildStandardFinalSurveyHTML` with mode `'bill-check'`), "Date of report" was hardcoded to `claim.reportDate`.
  - In UIIC Bill Check reports (`buildUIICBillCheckHTML`), the header "Report Date" printed `claim.reportDate`, and "Bill Check Date" printed the workshop's `bc?.billDate`.
  - In UIIC Final reports (`buildUIICFinalHTML`), "Bill Check finalisation date" also mistakenly printed `claim.billCheck?.billDate` (the workshop final invoice date) twice.
- **Architecture Delivered:**
  - **Schema & Types (`src/types/assessment.ts`, `src/types/claim.ts`):**
    - Added `billCheckDate?: string` to `BillCheckDetails` and initialized `billCheckDate: ''` in `INITIAL_CLAIM_DATA`.
  - **User Interface (`BillCheckSummaryPanel.tsx`, `BillCheckUploadPanel.tsx`, `BillCheckTab.tsx`):**
    - Added "Date of Bill Check Report" (`billCheckDate`) input field in `BillCheckSummaryPanel.tsx` within the workshop/report details card.
    - Added "Date of Bill Check Report" input in `BillCheckUploadPanel.tsx` across responsive grid layouts.
    - Ensured updates to `billCheckDate` do not reset `verifiedBySurveyor`.
  - **Report Generation (`standard-report-builder.ts`, `uiic-final-builder.ts`):**
    - In `standard-report-builder.ts`, "Date of report" now renders `isBillCheck ? (bc?.billCheckDate || claim.reportDate) : claim.reportDate`.
    - In `uiic-final-builder.ts`, `buildUIICBillCheckHTML` header renders `bc?.billCheckDate || claim.reportDate` as Report Date, and `bc?.billCheckDate || bc?.billDate` as Bill Check Date.
    - In `uiic-final-builder.ts`, `buildUIICFinalHTML` renders `claim.billCheck?.billCheckDate || claim.billCheck?.billDate` as "Bill Check finalisation date".
- **Verification:**
  - 48 test files (445 tests) in reports and tabs suites passed 100% green.
  - Added unit test in `BillCheckSummaryPanel.test.tsx` verifying "Date of Bill Check Report" rendering and value binding.
  - Prime ↔ Scan coupling impact: None.

## Done: Photo Sheet PDF Splitting (<2MB) & Photo Engine Orientation Toggle (2026-11-07, Antigravity)
- **Problem Solved:**
  - Indian insurer portals (NIA, OIC, UIIC, NIC, ICICI, etc.) have a strict 2 MB upload cap on photo sheet PDFs. Multi-photo sheets (e.g. 8 pages / 40+ photos) regularly reach 3.5 MB, resulting in portal rejections.
  - When browsing and uploading photos to the Photo Engine, photos taken in mobile portrait or landscape sometimes had improper orientation. The gallery displayed a static badge (`▯` / `▭`) without any ability to toggle or rotate the photo.
- **Architecture Delivered:**
  - **Client-Side PDF Splitting Utility (`src/lib/pdf/split-pdf.ts`):**
    - Built `splitPdfBySize(pdfBlob, maxSizeBytes = 1.95MB)` using `pdf-lib`.
    - If $\le 1.95\text{ MB}$, returns single part (`isSplit: false`).
    - If $> 1.95\text{ MB}$, uses binary search chunking to partition pages into balanced sub-documents with exact 1-indexed page boundaries (`pageStart`, `pageEnd`), guaranteeing each part is $<1.95\text{ MB}$.
    - Handles single-page and oversized page edge cases gracefully.
  - **Multi-Part Download Buttons (`PhotoSheetDownloadButton.tsx`):**
    - Seamlessly inspects the react-pdf blob upon generation.
    - If split is triggered, presents an informative badge (`PDF > 2 MB — Split into N parts (<2 MB each)`) and separate download buttons: `[Download Part 1 (Pages 1–4 · 1.7 MB)]`, `[Download Part 2 (Pages 5–8 · 1.8 MB)]`.
    - Downloads each part named `{regNum}-Photo-Sheet-Part{N}.pdf` and automatically saves each to the claim folder via `saveReportToClaimFolder(claim, partFileName, blob, 'damagePhotos')`.
    - Provides a dedicated `SharePdfButton` for each part.
  - **1-Click Photo Orientation Toggle (`PhotosTab.tsx`):**
    - Converted the static orientation pill into an interactive `<PhotoOrientationButton>`.
    - 1-click 90° clockwise rotation using `rotateImage90` and `replacePhotoImage`, flipping portrait $\leftrightarrow$ landscape.
    - Baked directly into pixel data, immediately synchronizing gallery thumbnails, PDF preview, and generated PDFs.
    - Includes `Loader2` spinner during the ~50ms rotation, accessible ARIA label, and descriptive tooltip.
- **Verification:**
  - Full Vitest suite: 318 test files passed (2,795 tests, 100% green).
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - Next.js production build (`npm run build`): Succeeded (25/25 static routes prerendered).
  - Android Scan drift unit tests (`./gradlew :app:testDebugUnitTest`): 28 tasks passed (100% green).
  - Prime ↔ Scan coupling impact: None.

## Done: Admin Panel UI/UX Pro Max Overhaul, Table Consolidation & Read-Only Support Mode (2026-11-07, Antigravity)
- **Problem Solved:**
  - The Admin Panel looked "shabby", cluttered, and inaccessible: 9 horizontal tabs crammed into a single row, 9 columns overflowing viewport with microscopic text (`text-[9px]` and `text-[10px]`), click-hijacking inline `<input>` widgets directly inside table cells, a cramped inline subscription extension tool (`[ 30 ] d [✓] [✕]`) prone to accidental clicks, browser-native `alert(...)` prompts instead of Sonner toasts, and zero capability for administrators to inspect a surveyor's workspace in a safe, read-only mode for support investigations.
- **Architecture Delivered:**
  - **Segmented Admin Navigation (`AdminDashboard.tsx`):**
    - Split 7 tabs into two visual tiers: Primary Operations (`Surveyors`, `New Signups`, `Payments`) with real-time status badges, and System Tools (`AI Models`, `Fee Schedule`, `Announcements`, `Dev Notes`).
    - Standardized typography: raised text floor from 9px/10px to WCAG-compliant 12px/14px.
    - Replaced `alert(...)` with Sonner `toast.success(...)`.
    - Added universal search input with accessible label.
  - **6-Column Consolidated Surveyor Registry Table (`SurveyorsTab.tsx`):**
    - Consolidated 9 columns to 6 structured columns: `Surveyor & Identity`, `Licence & Platform ID`, `Status & Plan`, `Claims & Onboarding`, `Expiry`, `Actions`.
    - Removed all raw inline inputs from table cells, eliminating row-expand click conflicts.
  - **3-Column Bento Drawer (`SurveyorsTab.tsx`):**
    - `IdentityEditorCard`: Full Name and Platform ID inputs with explicit `[Save Identity Changes]` button, qualifications, and city/state.
    - `FirmTeamSeatsCard`: Accessible `[-][+][seats]` stepper and team assistant emails.
    - `PaymentLedgerCard`: Subscription status, expiry datepicker, total lifetime revenue sum, and scrollable payment history with admin verification notes and payment modes.
  - **Accessible Subscription Extension Modal (`ExtendSubscriptionModal.tsx`):**
    - Created accessible dialog modal with backdrop blur, preset duration pills (`+30d`, `+90d`, `+180d`, `+365d`), custom day input, live new expiry date calculation preview, and Escape/backdrop click dismiss.
  - **Approval Queue Polish (`ApprovalQueueTab.tsx`):**
    - Raised text floor, standardized icons to 12-14px, added accessible trial duration input with `aria-label`, and clear 1-click `[Approve (30d)]` button.
  - **View-As Read-Only Support Mode (`auth-store.ts`, `ViewAsSupportBanner.tsx`, `Dashboard.tsx`, `openClaim.ts`, `useCloudSync.ts`, `SurveyorsTab.tsx`):**
    - Master Admin can click `[ 👁️ View Workspace ]` on any surveyor to inspect their exact workspace in read-only mode.
    - Amber sticky top banner: `"👁️ SUPPORT MODE: Viewing workspace of {name} ({licence}) — STRICT READ-ONLY ACCESS [ Exit to Admin Panel ]"`.
    - Automatically streams surveyor's claims from Firestore without polluting admin's local IndexedDB.
    - Mutation controls (New Claim, Delete, Archive, Save) strictly disabled. Milestone cloud pushes and syncs blocked.
    - Exiting returns immediately to the Admin Panel.
- **Verification:**
  - Full Vitest suite: 315 test files passed (2,776 tests, 100% green).
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - Next.js production build (`npm run build`): Succeeded (25/25 static routes prerendered).
  - Android Scan drift unit tests (`./gradlew :app:testDebugUnitTest`): 28 tasks passed (100% green).
  - Production deployment to Firebase Hosting (`https://surveyos.in` & `https://motorsurveyos-in.web.app`): Verified `HTTP 200 OK`.

# Active Tasks

> Last updated: 2026-11-07 by Antigravity (Photo Sheet PDF Splitting <2MB & Photo Engine Orientation Toggle)
> Both agents (Claude and Antigravity) MUST read this before starting and update it before stopping.

---

## Done: OIC Portal Auto-Fill Strengthening, Safe Step 2 Field Mapping & Painting 12.5% Statutory Fix (2026-11-07, Antigravity)
- **Problem Solved:**
  - The SurveyOS Portal Fill extension lacked `https://surveyos.in/*` in `extension/manifest.json`, preventing the extension relay from connecting when running on the production domain.
  - `src/lib/portal/packet.ts` lacked an `OicPortalPacket` and `buildOicPacket`, causing `OICExportDialog.tsx` to transmit an NIA packet that the extension rejected or misrouted.
  - `extension/src/filler.js` contained an unhandled `ng()` reference in `ctrlScope` and `fill.read.current`, which would throw a `TypeError` when run on non-Angular portal frameworks (such as OIC's PrimeVue/Vue setup).
  - In live OIC uploads, painting was previously uploaded as `Labour Charge | TOTAL PAINTING CHARGES | 15000 | dep=0`, causing OIC to take 0% depreciation on painting instead of the statutory 12.5% deduction under Indian Motor Tariff GR-9.
- **Architecture Delivered:**
  - **Extension Bridge & Manifest (`extension/manifest.json`, `extension/src/filler.js`):**
    - Added `https://surveyos.in/*` to `host_permissions` and `content_scripts[0].matches`.
    - Protected `ctrlScope` and `fill.read.current` against missing AngularJS, ensuring flawless execution on non-Angular web portals.
  - **OIC Portal Packet (`src/lib/portal/packet.ts`):**
    - Defined `OIC_FIELDS` and `OicPortalPacket` (`portal: 'oic'`, `flow: 'assessment'`).
    - Implemented `buildOicPacket(claim, opts)` flattening 23 safe, high-confidence Step 2 Basic Details fields (`regNumber`, `make`, `model`, `chasisNumber`, `engineNumber`, `cubicCapacity`, `manufacturingYear`, `colorOfVehicle`, `typeOfFuel`, `typeOfBody`, `classOfVehicle`, `unladenWeight`, `registeredLadenWeight`, `seatingCapacity`, `lossDescription`, `driverName`, `driverLicenseNoTwo`, `driverBadgeNo`, `driverAddress`, `workshopName`, `workshopEstimateAmount`).
    - Strictly omitted tricky dynamic MUI datepickers and verification questions in accordance with user guidelines.
  - **Painting 12.5% Statutory Treatment (`src/lib/reports/oic-assessment-excel.ts`, `OICExportDialog.tsx`):**
    - Added `OicPaintingMode` (`'split'` vs `'net_single'`).
    - Standard policy painting offers:
      1. `split` (default): 75% Labour (0% dep) + 25% Plastic (50% dep) = net 12.5% deduction.
      2. `net_single`: Single net pre-deducted line under `Labour Charge` (`Painting charges (Net 12.5% Dep)` @ 0% dep, HSN 9987) matching live OIC surveyor assessment reports (e.g. Item 1 FRONT 13,125.0).
    - Added visual mode toggle in `OICExportDialog.tsx`.
    - Maintained Step 4 boundary: line items remain strictly in the 2-sheet Excel file upload (`#fileInput`), never through DOM typing.
- **Verification:**
  - Vitest test suite: 310 test files passed (2,720 tests, 100% green).
  - Extension tests: 10 test files (124 tests, 100% green).
  - `npx tsc --noEmit`: 0 errors.
  - Next.js production build (`npm run build`): Succeeded.
  - Scan unit tests (`:app:testDebugUnitTest`): 28 tasks passed (100% green).

---

## Done: Multi-User Team Workspaces, Active Editing Conflict Warnings & Admin Payment Controls (2026-11-07, Antigravity)
- **Problem Solved:**
  - Surveyors operating with teams, junior surveyors, or office typists were unable to have multiple people collaborate on claims because Prime's strict single-session heartbeat kicked users out whenever the same Google account was opened on multiple devices.
  - Sharing the senior surveyor's personal Google account exposed personal Gmail, Drive, and IRDAI identity.
  - Furthermore, administrators lacked seat quota controls and offline payment note logging; surveyors had no privacy toggle to hide their professional fee bills and revenue earnings from staff; and multiple users editing the same claim risked silent overwrites.
- **Architecture Delivered:**
  - **Admin-Controlled Team Seat Quotas (`src/components/admin/tabs/SurveyorsTab.tsx`, `useAdminActions.ts`, `useAdminData.ts`):**
    - Master Admin sets `maxTeamSeats` (e.g. 0 for Solo, 3 or 5 for Firm plans) in `users/{surveyorUid}/profile/current`.
    - Protected `maxTeamSeats` from client modification in `firestore.rules` and `pushProfileToCloud`.
    - Enhanced admin search to match assistant emails within `surveyor.teamEmails` for fast customer support lookup.
    - Added team seat badges (`👥 X / Y Seats`) and expanded card team member management.
  - **Surveyor Team Management & Privacy Switch (`src/components/profile/TeamManagementSection.tsx`, `ProfileTab.tsx`):**
    - Senior surveyors manage team member emails up to their admin-assigned quota.
    - Added `[x] Hide Fee Bills & Professional Earnings from Team Members` privacy switch.
    - Maintains `team_members/{email}` registry document for fast direct lookup.
  - **Firestore Multi-User Scoping (`firestore.rules`):**
    - Added `isTeamMember(ownerUid)` and `hasOwnerActiveAccess(ownerUid)` helpers.
    - Allows authorized team members to read and write claims under `users/{ownerUid}/claims/{claimId}` while strictly maintaining per-user independent session heartbeats (`users/{request.auth.uid}/session/current`), eliminating session conflict kickouts between team members.
    - Team members are permitted to read the owner's profile to render the surveyor's IRDAI license and letterhead, while writes remain restricted to owner/admin.
  - **Workspace State Resolution (`src/lib/auth/workspace-resolver.ts`, `useAuth.ts`, `useCloudSync.ts`, `auth-store.ts`):**
    - On login, resolves whether the user is operating as a team assistant under a firm owner.
    - Sets `activeWorkspaceUid`, `isTeamMember`, and `teamAffiliation`.
    - Initializes IndexedDB with `activeWorkspaceUid` and synchronizes claims with the firm owner's cloud store.
    - Skips client profile pushes when operating as an assistant to protect the senior surveyor's credentials.
  - **Active Editing Conflict Detection (`src/hooks/useClaimPresence.ts`, `ClaimPresenceBanner.tsx`, `Dashboard.tsx`):**
    - Real-time 30s heartbeat updates `users/{workspaceUid}/claim_presence/{claimId}` with user identity and timestamp.
    - If another colleague is active on the same claim within 5 minutes, an amber animated warning banner alerts the user: `"{userName} ({userEmail}) is currently working on this claim (active X mins ago). Coordinate before saving to prevent overwriting changes."`
  - **Role & Privacy Gates (`src/components/layout/sidebar.tsx`, `Dashboard.tsx`):**
    - When `hideEarnings` is enabled, omits `'fees'` (Survey Fees Bill) from the sidebar navigation.
    - Hides Fees Overview cards (`feesBilled`, `feesReceived`, `feesOutstanding`) on the dashboard for assistants.
    - Restricts archived claim deletion to primary surveyors (`!isTeamMember`).
    - Masks bank account details, IFSC, and PAN with `••••••••` in the profile tab.
  - **Admin Payment Notes & Offline Payment Recording (`src/types/payment.ts`, `payments.ts`, `VerifyPaymentModal.tsx`, `RecordOfflinePaymentModal.tsx`, `PaymentsTab.tsx`):**
    - Added `adminNotes`, `paymentMode`, and `planName` to `PaymentRecord`.
    - Enhanced `VerifyPaymentModal` with an Admin Notes input to record verification details.
    - Created `RecordOfflinePaymentModal` allowing admins to manually record direct UPI/bank/cash payments with custom duration and notes, immediately activating subscriptions.
    - Displayed historical payments and notes in the expanded surveyor card on `SurveyorsTab`.
  - **Surveyor Subscription & Billing View (`src/components/profile/SubscriptionSection.tsx`):**
    - Renders firm workspace seats card (`Firm Workspace (${maxTeamSeats} Team Seats)`).
    - Displays clean admin note cards and payment mode tags on payment history items.
    - Completely hides billing details from assistants when privacy is enabled.
  - **SurveyOS Scan Contract Handover (`../SurveyOS Scan/docs/handover/prime-notes-import.md`):**
    - Documented team shared Google Drive folder delegation for Android Scan field captures.
- **Verification:**
  - Full Vitest suite: 310 test files passed, 2,717 tests passed (100% green).
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - SurveyOS Scan drift unit tests (`./gradlew :app:testDebugUnitTest`): 28 tasks passed (100% green).

---

## Done: Unified Storage Hub & Cloud Sync Optimization (2026-11-07, Antigravity)
- **Problem Solved:**
  - Surveyors faced confusing, fragmented storage and sync mechanisms: scattered chips in the top header (`Save & Sync`, `ClaimFolderButton`, `DriveQueueChip`, `SyncStatusBadge`), intrusive modal popups asking "Save to Drive?" on every photo or document upload, rapid tab switching triggering unnecessary Firestore writes burning quotas, unclear sidebar items for `Cloud Vault` vs `Recovered`, and no easy way to pull photos from Google Drive when opening an existing claim on a second laptop.
- **Architecture Delivered:**
  - **Firestore Quota Optimization (Tab-Switch Coalescing, `src/hooks/useCloudSync.ts`):**
    - Added `TAB_SWITCH_COALESCE_MS = 15_000` (15s quiet window) so rapid tab switching across claim sections coalesces into a single write once the surveyor pauses.
    - Implemented immediate flushing on claim switch (Milestone 2b), visibility hidden (Milestone 2d), and beforeunload (Milestone 2c) so changes are never lost.
  - **Seamless Drive Mirroring (`src/hooks/useSaveToCloudPrompt.tsx`):**
    - Eliminated `SaveToCloudDialog` modal interruptions.
    - `confirmSaveToCloud` automatically resolves `true` when Google Drive is connected (uploading/mirroring silently in the background with local sink backup) and `false` when disconnected without blocking user flow.
  - **Top Header Unified Storage & Safety Status Pill (`src/components/layout/ClaimHeader.tsx`, `StorageSafetyPopover.tsx`):**
    - Replaced the blue "Save & Sync" button and scattered chips with a unified interactive pill: `[✓ All Changes Saved]` (emerald), `[↻ Saving...]` (pulse), or `[● Saved to Laptop]` (amber).
    - Clicking the pill opens a detailed 3-tier popover: Local Computer Folder (path or link/change action), Google Drive (connected account, folder link, pending photo queue), Cloud Vault (Firestore status), and a tactile `[Sync Now]` button.
  - **Sidebar Helper Tooltips & Subtitles (`src/components/layout/sidebar.tsx`):**
    - Added explicit subtitle metadata and descriptive tooltips:
      - `Cloud Vault`: Subtitle *"Cloud Text Sync"*, Tooltip *"View, download, or restore claim text synced to your SurveyOS cloud account"*.
      - `Recovered`: Subtitle *"Emergency Cache"*, Tooltip *"Local emergency cache — find autosaved claims if browser closed unexpectedly"*.
  - **Multi-Device Photos 1-Click Download Banner (`src/components/layout/NewDrivePhotosBanner.tsx`, `PhotosTab.tsx`, `drive-photo-diff.ts`):**
    - General photo detection on Drive without requiring `photo_` prefix (supporting mobile camera names `IMG_...`).
    - 1-click notification banner: `"☁️ {pending.length} photo(s) found in Google Drive for this claim. [Download to this Laptop]"` with dynamic progress bar and item count (`Downloading (X/Y)...`).
    - Added "Sync from Drive" and empty-state download cards in `PhotosTab.tsx`.
  - **Unified "From Phone" Action (`src/components/documents/FromPhoneButton.tsx`, `DocumentsTab.tsx`):**
    - Consolidated separate `UsePhoneNotesButton` and `BringPhoneScans` buttons into a single `[📱 From Phone]` dropdown button with options:
      1. 📝 **Phone Notes** (Review field notes recorded on phone & auto-populate details)
      2. 📁 **Phone Scans & Photos** (Import scans and photos from phone .zip or Drive folder)
- **Verification:**
  - Full Vitest suite: 302 test files passed, 2,638 tests passed (100% green).
  - TypeScript compilation (`npx tsc --noEmit`): 0 errors.
  - Android Scan drift test (`./gradlew.bat :app:testDebugUnitTest`): BUILD SUCCESSFUL (28 tasks passed).
  - Production verified with subagent-driven development TDD and 2-stage spec & code quality reviews per task.

---

## Done: Single Unified Google Drive Claim Folder & Manual Surveyor Linking (2026-11-07, Antigravity)
- **Problem Solved:**
  - Surveyors creating scan folders on their phone in SurveyOS Scan and subsequently creating claims on their computer in Prime faced duplicate folder creation on Google Drive because Prime generated an arbitrary `${label}_${claimId.slice(-6)}` folder under `SurveyOS/` instead of reusing the phone's claim folder.
  - Furthermore, `getOrCreateClaimFolder` in `src/lib/drive/index.ts` only checked `claim.gDriveFolderId` if the remote index strictly failed to load; when the index was loaded, it ignored `claim.gDriveFolderId` and generated a second folder.
  - Surveyors explicitly require full manual control: zero automatic guessing or popups, with manual Drive folder selection and automatic cloud mirroring when files are loaded from computer.
- **Architecture Delivered:**
  - **Drive Folder De-duplication Guard (`src/lib/drive/index.ts`):**
    - Updated `getOrCreateClaimFolder` to ALWAYS check `claim?.gDriveFolderId` before creating a new folder on Google Drive.
    - When a claim is linked to an existing folder, registers `index[claimId] = claim.gDriveFolderId`, updates `surveyos_index.json` and `localStorage`, and returns that folder directly without executing any folder creation POST requests.
  - **Single Folder Binding on Manual Import (`src/components/documents/UsePhoneNotesButton.tsx`):**
    - When a surveyor manually selects a phone folder from Drive in `PhoneFolderPickerDialog`, Prime binds `claim.gDriveFolderId = folder.id` and `claim.scanClaimId = folder.scanClaimId`.
    - Shows feedback toast (`Linked claim to Drive folder: ${folder.name}`) and updates Drive index asynchronously.
    - All subsequent photo uploads, document attachments, and report auto-filing on Prime now write directly into this unified folder.
  - **Drive Folder Discovery Across Staging & Root (`src/lib/scan-import/drive-notes.ts`):**
    - `listScanDriveFolders` queries both `My Drive/SurveyOS/Phone Scans/` and `My Drive/SurveyOS/` claim folders.
    - Filters out container folders like `Phone Scans` and deduplicates by folder ID, presenting all available folders sorted by modified time.
  - **Ingest Cloud Mirror Protection Preserved (`src/lib/documents/ingest.ts`, `usePhotoUpload.ts`):**
    - Confirmed that files loaded from computer (via .zip or direct upload) continue to be safely mirrored to the linked Google Drive folder via `uploadWithDuplicateCheck` with MD5 hash de-duplication.
- **Verification:**
  - Unit tests: `src/lib/drive/__tests__/index-hygiene.test.ts` (4 tests) and `src/lib/scan-import/__tests__/drive-notes.test.ts` (3 tests).
  - Full Vitest suite: 294 test files passed, 2,598 tests passed (100% green).
  - Scan drift unit tests (`./gradlew :app:testDebugUnitTest`): 28 tasks passed (100% green).
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.

---

## Done: Admin Panel Surveyor Claims Count & Trial Activity Tracking (2026-11-07, Antigravity)
- **Problem Solved:**
  - On the Admin Panel (`SurveyorsTab`), administrators evaluating surveyors on trial lacked immediate visibility into whether a trial surveyor actually created claims and tested the app workflow.
  - Adding table columns would clutter the main registry view, while eagerly fetching claim counts across dozens of surveyors on initial load would cause slow page loads and wasteful Firestore reads.
- **Architecture Delivered:**
  - **Lightweight Firestore Aggregation (`src/lib/firebase/claims-count.ts`):**
    - `getSurveyorClaimCount(uid: string)` uses Firestore's server-side `getCountFromServer(collection(db, 'users', uid, 'claims'))`. Costs only 1 metadata read per 1,000 index items and downloads 0 document payloads.
  - **On-Demand Lazy Fetch & In-Memory Cache (`src/components/admin/tabs/SurveyorsTab.tsx`):**
    - Queries claim count on-demand only when an admin clicks to expand a surveyor row.
    - Caches count in `claimsCountMap` React state to eliminate duplicate network queries.
  - **UI/UX Pro Max Visual Presentation (`SurveyorsTab.tsx`):**
    - Expanded profile card displays dedicated `Claims Created` metric alongside City, State, Qualifications, and Join Date.
    - Features inline loading skeleton pulse while resolving.
    - Highlights untested trial accounts with an amber badge: `0 (Untested)`.
    - Displays active testers in emerald: `{count} {claims}` with `FileText` icon.
    - Displays non-trial inactive accounts gracefully as `0 claims` in muted text.
- **Verification:**
  - Unit tests: `src/lib/firebase/__tests__/claims-count.test.ts` (4 tests) and `src/components/admin/tabs/__tests__/SurveyorsTab.test.tsx` (7 tests).
  - Full Vitest suite: 294 test files, 2,597 tests passed (100% green).
  - Next.js production build: compiled cleanly with all 25 static pages prerendered.
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - Prime ↔ Scan coupling: None (0 drift).

---

## Done: Surveyor Report Fixes: Workshop Name Isolation, Dual DL Validity & Bill Check Zero Excess Preservation (2026-11-07, Antigravity)
- **Problem Solved:**
  1. **Cross-Survey Workshop Contamination:** In `uiic-final-builder.ts`, `a.workshopName || sd.repairWorkshop` secretly fell back to Spot survey repair workshop when the Final survey workshop field was blank. A spot crane yard or intermediate garage was being printed on final survey reports.
  2. **Single DL Validity Rejection:** Indian driving licences frequently hold dual validities: Non-Transport (private cars/bikes) and Transport (commercial badge). UIIC reports only showed one or the other, triggering hub queries/rejections when commercial claims had valid TR licenses but only NT was printed.
  3. **Zero Excess Erasure:** In `BillCheckSummaryPanel.tsx`, `bcSummary.excess || summary?.excess` treated a typed `0` Policy Excess as falsy and fell back to the initial policy excess. Surveyors settling zero-excess or nil-depreciation claims could not enforce a `0.00` excess.
- **Architecture Delivered:**
  - **Workshop Name Isolation (`src/lib/reports/uiic-final-builder.ts`):** Removed `sd.repairWorkshop` fallback from Final Survey Details (`${g(a.workshopName)}`). Spot and Final survey workshops remain completely segregated.
  - **Dual DL Validity Display (`uiic-final-builder.ts`, `UIICPrintReport.tsx`):**
    - When both `validityNonTransport` and `validityTransport` are present: displays formatted string `NT: DD/MM/YYYY | TR: DD/MM/YYYY`.
    - If only one is populated, displays that date without prefix.
  - **Zero Excess & Numeric Strictness (`src/components/tabs/bill-check/BillCheckSummaryPanel.tsx`):**
    - Switched numeric fallback chains from `||` to nullish coalescing `??` for `excess`, `labourOnlyBase`, `labourOnlyTotal`, and `grandTotal`.
    - Added dedicated `Includes Towing Charges (+ ₹X)` callout row in Bill Check Financial Summary above Net Final Liability when towing charges are admissible.
- **Verification:**
  - Unit tests: `src/lib/reports/__tests__/uiic-workshop-and-dl-validity.test.ts` (4 tests) and `BillCheckSummaryPanel.test.tsx`.
  - Full Vitest suite: 293 test files, 2,587 tests passed (100% green).
  - Production build: `next build` compiled cleanly with all 25 static routes prerendered.
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - Prime <-> Scan impact: None (0 drift).

---

## Done: SurveyOS Scan Notes Import: Drive Folder Picker, Normalizer & Cross-Tab Integration (2026-11-07, Antigravity)
- **Problem Solved:**
  - Surveyors capturing spot and valuation notes on their phone using SurveyOS Scan needed to import those notes directly into Prime V2 without having to retype them or manually unzip files.
- **Architecture Delivered:**
  - **Google Drive Folder Picker (`src/components/documents/PhoneFolderPickerDialog.tsx`):**
    - Scans `My Drive/SurveyOS/Phone Scans/` with vehicle match indicators (`Recommended: MH12AB1234`).
    - Guard rails: Vehicle mismatch warning dialog if importing into a claim with a different vehicle number.
  - **Scan Notes Normalizer (`src/lib/scan-import/normalizer.ts`):**
    - Normalizes both rich manifest notes (`_surveyos-scan.json`) and lightweight text-only backups (`_surveyos-backup.json`).
  - **Drive Source Fallback (`src/lib/scan-import/drive-source.ts`):**
    - Seamlessly falls back to `_surveyos-backup.json` when `_surveyos-scan.json` is missing.
  - **Cross-Tab Import Button (`src/components/documents/UsePhoneNotesButton.tsx`):**
    - Embedded on `SpotTab.tsx`, `ValuationTab.tsx`, `FeesTab.tsx`, and `DocumentsTab.tsx`.
- **Verification:**
  - Unit tests: `drive-notes.test.ts`, `normalizer.test.ts`, `drive-source.test.ts`.
  - Full Vitest suite: 293 passed (100% green).
  - TypeScript check: 0 errors.

---

## Done: Disconnect Surveyor Travel Expenses from Assessment Vehicle Towing & Permanent Towing Line (2026-11-06, Antigravity)
- **Problem Solved:**
  - Surveyor travel expenses (`feeBill.travelExpenses`) was historically conflated with vehicle towing charges in parts of the codebase and report builders.
  - In Indian motor insurance claim assessment, surveyor travel expenses are a professional conveyance disbursement billed by the surveyor to the insurer under the fee bill, whereas vehicle towing charges are an admissible claim loss component incurred by the insured/workshop and settled as part of the vehicle loss assessment.
  - Conflating them caused surveyor conveyance to leak into vehicle loss or towing to overwrite surveyor travel fees. Furthermore, the Standard Final Survey Report omitted a dedicated permanent towing charges line item in Section 8's assessment summary table.
- **Architecture Delivered:**
  - **Clean Domain Model Separation (`src/types/assessment.ts`, `src/types/claim.ts`):**
    - `feeBill.travelExpenses` strictly remains the surveyor's conveyance fee.
    - Added dedicated `feeBill.towingCharges?: number` for admissible vehicle towing charges.
  - **Assessment Engine Wiring (`src/lib/calculations/assessment.ts`):**
    - `calculateAssessmentSummary` and `calculateBillCheckSummary` now accept `towingCharges: number = 0` as the 8th parameter.
    - `netAssessedLoss` and `netLiability` calculate as `Math.max(0, grandTotal + towingCharges - salvage - excess)`.
  - **UI Integration (`src/components/claim/AssessmentSummary.tsx`):**
    - Added dedicated "Towing charges (admissible)" input in the financial summary section between Gross Assessed Loss and Deductions (Salvage/Excess), updating `feeBill.towingCharges` in real time with currency formatting and zero defaults.
  - **Statutory Report Alignments:**
    - **UIIC Final Report (`src/lib/reports/uiic-final-builder.ts`):** Remapped towing charges from `feeBill.towingCharges` (formerly reading `feeBill.travelExpenses`), ensuring clean separation.
    - **Standard Final Survey Report (`src/lib/reports/standard-report-builder.ts` & `SurveyReportDocument.tsx`):** Added permanent "Add: Towing Charges" line in Section 8 assessment summary table (Option C), formatting the admissible towing amount (or ₹0.00 / Nil if zero) so that parts + labour + towing - salvage - excess exactly sums to Net Assessed Loss.
  - **Call Sites Alignment:**
    - Aligned all `calculateAssessmentSummary` call sites across the application:
      - `src/components/tabs/ReportTab.tsx`: passes `fb?.towingCharges || 0`
      - `src/lib/reports/irdai-summary-builder.ts`: passes `claim.feeBill?.towingCharges ?? 0`
      - `src/lib/calculations/insured-report.ts`: passes `fb.towingCharges || 0`
      - `src/components/claim/AssessmentGrid.tsx`: passes `currentClaim?.feeBill?.towingCharges || 0`
      - `src/components/claim/AssessmentSummary.tsx`: passes `fb.towingCharges || 0`
      - `src/components/tabs/BillCheckTab.tsx`: passes `fb?.towingCharges ?? 0`
  - **Comprehensive Vitest Coverage:**
    - Dedicated test suite `src/lib/calculations/__tests__/assessment-towing.test.ts` verifying engine calculations with/without towing charges, salvage/excess interactions, and bill-check summary alignment.
- **Verification:**
  - Full Vitest suite: all test files pass (100% green).
  - TypeScript check (`npx tsc --noEmit`): 0 errors.
  - Production build (`npm run build`): completed cleanly with static prerendering.
  - Prime ↔ Scan impact: None (0 drift).

---

## Done: Bill Check Financial Summary: Realignment to Assessment Tab Format (2026-11-06, Antigravity)
- **Problem Solved:**
  - In `BillCheckTab`, the financial summary panel prioritized secondary audit metrics (Workshop Invoice total, difference/variance, and allowed vs. not-in-bill figures) at the top, while the step-by-step calculation showing how the **Assessed Amount** derives the statutory **Net Final Liability** figure was missing.
  - Surveyors need immediate visibility into the loss assessment engine (Parts base, Material subtypes, Parts GST, Total Parts, Labour base, Labour GST, Total Labour, Painting charges, Total GST, Gross Assessed Loss, Salvage deduction, Policy Excess) to verify insurer liability without mental arithmetic or switching tabs.
- **Architecture Delivered:**
  - **Adapted Financial Calculation Panel (`src/components/tabs/bill-check/BillCheckSummaryPanel.tsx`):**
    - **Zone 1 (Top):** Workshop Invoice Details strip (`billNo`, `billDate`, `billTotal`, and `[✓ Verified against workshop bill]` compliance checkbox).
    - **Zone 2 (The Core Calculation Engine):** Loss Assessment breakdown adapted from `AssessmentSummary.tsx`:
      - Sub total: Parts (Taxable)
      - ↳ Material subtypes (Metal, Plastic / Rubber, Glass, Fibreglass)
      - ↳ Tax on parts (CGST + SGST)
      - Final parts assessed amt
      - Sub total: Labour (Taxable)
      - ↳ Tax on labour (GST)
      - Final labour assessed amt
      - Painting charges (with GST, if present)
      - Total tax (GST)
      - **GROSS ASSESSED LOSS** (high-contrast dark banner)
    - **Zone 3 (Deductions):**
      - Interactive `SalvageInput` (with `salvageBasis` and rescaled metal basis note)
      - Less: Policy Excess (`-fmt(excess)`)
    - **Zone 4 (The Hero Anchor):** **TOTAL LIABILITY** (large bold tabular digits + Indian currency words `RUPEES ... ONLY`).
    - **Zone 5 (Secondary - Moved Down):** Compact Audit & Reconciliation block:
      - Workshop Invoice Total vs. Verified in Bill = Variance/Difference
      - Items Not in Bill (Saving for Insurer)
      - Capped Variance (if any)
    - **Zone 6:** Direct action link `[View & Print in Report Center ↗]`.
  - **Comprehensive Vitest Suite (`src/components/tabs/__tests__/BillCheckSummaryPanel.test.tsx`):**
    - Added tests asserting all calculation rows (parts, labour, painting, tax, gross assessed loss, excess, salvage, total liability, audit reconciliation variance, and report center navigation).
- **Verification:**
  - Full Vitest suite: 287 test files, 2,556 tests passed (100% green).
  - TypeScript check (`npx tsc --noEmit`): 0 errors.
  - Production build (`npm run build`): compiled cleanly with 25 static routes prerendered.
  - Prime <-> Scan impact: None (0 schema drift).

---

## Done: Sidebar Realignment: Bill Check & Reinspection into Claim Workflow (2026-11-06, Antigravity)
- **Problem Solved:**
  - `Bill Check` and `Reinspection` were incorrectly categorized under `OUTPUT` in the sidebar. In motor insurance survey practice, these are core working workspaces (quantification, physical verification, invoice auditing) rather than final statutory deliverables.
- **Architecture Delivered:**
  - **Sidebar Realignment (`src/components/layout/sidebar.tsx`):**
    - Moved `bill-check` and `reinspection` into `group: 'claim'` (`CLAIM WORKFLOW`), placed directly after `assessment` in order: `Assessment` → `Bill Check` → `Reinspection`.
    - Renamed group label `OUTPUT` to `DELIVERABLES` (`Report Center`, `Photo Sheet`, `Survey Fees Bill`, `Insured Report`).
    - Added subtle, uncluttered Ponytail micro-status indicators: conflict counter pill on `AI Review` when discrepancies exist, and green `✓` on `Bill Check` when verified by surveyor.
  - **Workflow Progression Alignment (`src/lib/onboarding/tab-help.ts`):**
    - Updated `CLAIM_TAB_ORDER` to `['documents', 'review', 'details', 'valuation', 'assessment', 'bill-check', 'reinspection', 'reports', 'photos', 'fees']`.
    - Synchronized `getNextClaimTab` so tab progression and onboarding guides naturally flow from Bill Check to Reinspection and then to Report Center.
  - **Report Center Quick Cross-Links (`src/components/tabs/ReportTab.tsx`):**
    - Added clean, subtle working tab jump links (`[Assessment ↗]`, `[Bill Check ↗]`) in Report Center header for rapid 1-click navigation.
  - **Unit Tests:**
    - Updated `tab-help.test.ts` and `visible-nav.test.ts` to assert the new logical sequence.
- **Verification:**
  - Full Vitest suite: 287 test files, 2,555 tests passed (100% green).
  - TypeScript check (`npx tsc --noEmit`): 0 errors.
  - Production build (`npm run build`): compiled cleanly in 14.8s with all 25 static routes prerendered.
  - Prime <-> Scan impact: None (0 schema drift).

---

## Done: Fix Report Center Bill Check Switcher Glitch (2026-11-06, Antigravity)
- **Problem Solved:**
  - When clicking "Bill Check Report" in the Report Center (`ReportTab.tsx`), the view glitched or instantly snapped back to "Final Survey Report".
  - **Root Cause Isolated:** In `ReportTab.tsx`, a `useEffect` synchronized `activeReport` based on `currentClaim.surveyType`:
    ```ts
    else if (currentClaim.surveyType === 'final' && activeReport !== 'survey') {
      setActiveReport('survey');
    }
    ```
    Because `activeReport` was in the effect's dependency array, switching to `activeReport = 'bill-check'` immediately triggered the effect, which found `activeReport !== 'survey'` to be true and forcefully reverted `activeReport` to `'survey'`.
- **Architecture Delivered:**
  - **Sync Logic Guard (`ReportTab.tsx`):**
    - Updated condition to:
      ```ts
      else if (type === 'final' && activeReport !== 'survey' && activeReport !== 'bill-check') {
        setActiveReport('survey');
      }
      ```
      Now preserves `bill-check` when on final claims while still resetting invalid reports if the claim type changes (e.g. from spot to final or vice versa).
    - Added fallback `const type = currentClaim?.surveyType || 'final';`.
  - **Memoized & Safe Report Preview (`ReportTab.tsx`):**
    - Extracted report HTML computation into a memoized `useMemo` block with `try...catch` error handling.
    - Added SSR/window-safe `sanitizeReport(html)` helper (avoiding Node SSR / static markup errors with DOMPurify).
    - Initialized `mounted` with `() => typeof window !== 'undefined' || process.env.NODE_ENV === 'test'` to eliminate 1-frame PDF loading flicker on client mount.
  - **Comprehensive Vitest Suite (`ReportTabBillCheck.test.tsx`):**
    - Added unit tests verifying report switcher renders 'Bill Check Report', active report state transitions, spot claim switching, and `BillCheckActions` format switching.
    - Fixed `VehicleType` parameter in `useBillCheckPrintGate.test.ts`.
- **Verification:**
  - Full Vitest suite: 287 test files passed, 2,555 tests passed (100% green).
  - Production build: `next build` compiled cleanly in 14.8s with all 25 static routes prerendered.
  - TypeScript check (`npx tsc --noEmit`): 0 errors.
  - Prime <-> Scan impact: None (0 schema drift).

---

## Done: Bill Check Workspace Redesign, Strict Pre-Print Gate & Excel Column Resizing (2026-11-06, Antigravity)
- **Problem Solved:**
  1. **Disjointed Layout & Endless Scrolling:** `BillCheckTab` was an unconstrained vertical scroll of 7 stacked cards (~3,500px tall) with a massive 140px custom indigo hero banner (`#EEF2FF`), burying the financial summary at the bottom below all table rows. Surveyors verified items in the dark without seeing real-time liability.
  2. **Bloated Hybrid Tab:** `BillCheckTab` embedded a heavy live multi-page HTML document preview (`BillCheckPreview`) and printing controls, causing slow re-renders on every keystroke.
  3. **Strict Compliance Requirement:** Ensuring surveyors manually verify `Bill No`, `Bill Date`, and `Total Bill Amount` against the physical/PDF workshop invoice before any report can be printed.
  4. **Excel-Style Column Resizing:** Surveyors dealing with long part descriptions needed the ability to drag-resize the "Particulars" column in both Assessment and Bill Check grids.
- **Architecture Delivered:**
  - **Wholesome Desktop Workspace (`src/components/tabs/BillCheckTab.tsx`):**
    - Fixed height `h-[calc(100dvh-140px)]` with zero outer page scroll, exactly matching `AssessmentTab.tsx`.
    - Lean 42px top toolbar (`BillCheckHeader.tsx`) with Title, Invoice verification badge (`✓ Verified` / `⚠️ Unverified`), Liability mini-pill, AI controls pill, `[Upload Bill]`, `[Phone Files]`, `[Evidence]`, `[Summary]`, and `[Save Progress]`.
    - Horizontal split via `react-resizable-panels` with `[Show/Hide Summary]` toggle and draggable `PanelResizeHandle`.
  - **Wholesome Summary Card (`src/components/tabs/bill-check/BillCheckSummaryPanel.tsx`):**
    - Sticky sidebar card matching `AssessmentSummary.tsx`.
    - Section 1: Workshop Invoice Details (`billNo`, `billDate`, `billTotal`) with an interactive verification checkbox (`verifiedBySurveyor`). Editing any field resets verification.
    - Section 2: Invoice Reconciliation Math (Total Workshop Bill vs. Allowed in Bill = Variance).
    - Section 3: Financial Summary & Deductions (Salvage input, Policy Excess, Net Final Liability in figures and words).
    - Section 4: Quick action link: `[View & Print in Report Center ↗]`.
  - **Unified Report Center (`src/components/tabs/ReportTab.tsx` & `BillCheckActions.tsx`):**
    - Added `'bill-check'` to `REPORT_TYPES` in `ReportTab.tsx`.
    - Single unified deliverable hub: renders live report preview (`buildUIICBillCheckHTML` or `buildStandardFinalSurveyHTML`), Standard vs. UIIC format switcher, Zoom controls, Word export, and Print PDF.
  - **Strict Pre-Print Compliance Gate (`src/hooks/useBillCheckPrintGate.tsx` & `VerifyInvoiceDetailsDialog.tsx`):**
    - Blocks printing if `billNo` is blank, `billDate` is missing, `billTotal <= 0`, `verifiedBySurveyor` is false, `pendingRows > 0`, or `blockingFlags > 0`.
    - Displays interactive `VerifyInvoiceDetailsDialog` allowing on-the-spot verification before printing.
  - **Excel-Style Column Resizing (`src/hooks/useColumnResize.ts`):**
    - Lightweight, zero-dependency hook with pointer tracking, clamping (`180px` to `750px`), double-click reset, and `localStorage` persistence.
    - Wired into `AssessmentSectionTable.tsx` (resizes Parts, Labour, and Painting columns in sync) and `BillCheckGrid.tsx`.
- **Verification:**
  - Full Vitest suite: 286 test files passed, 2,549 tests passed (100% green).
  - Production build: `next build` compiled in 22.0s with all 25 static routes prerendered.
  - TypeScript check (`npx tsc --noEmit`): 0 errors.
  - Prime <-> Scan impact: None (0 drift).
- **Commits on `main`:**
  - `feat(bill-check): wholesome workspace redesign, strict invoice verification gate, and excel column resizing`

---

## Done: Assessment Grid Excel Copy/Paste & Inline Formula Evaluation (2026-11-06, Antigravity)
- **Problem Solved:**
  1. **Paste Failed Across Selected Range:** Surveyors select a column range (e.g. 5 rows in GST column) via Shift+Arrow keys to update 0% to 18%, but Ctrl+V failed silently because `AssessmentGrid.tsx` intercepted keydown with `e.preventDefault()` and called `navigator.clipboard.readText()`, which modern browsers block with `NotAllowedError`.
  2. **Inability to Type Math Expressions:** In standard `<input type="number">`, browsers strictly reject `=`, `+`, `*`, `/`. Surveyors evaluating single item figures (e.g. `=150+200`) were forced to open an external calculator.
- **Architecture Delivered:**
  - **Safe Arithmetic Evaluator (`src/lib/utils/formula-eval.ts`):** Safe recursive descent parser supporting `+`, `-`, `*`, `/`, parenthesis, unary minus, and decimals without `eval()`. Rounds to 2 decimal places.
  - **Formula Numeric Input (`src/components/claim/FormulaNumericInput.tsx`):** Text-capable numeric input that accepts formulas like `=150+200` or `150+200` while editing and evaluates immediately on `Enter` or `blur`.
  - **Native Clipboard Paste (`Ctrl+V`):** React `onPaste` on `tbody` reading `e.clipboardData.getData('text/plain')`. Works synchronously with zero browser permissions. If 1 value copied, fills all selected cells in range. If multi-line copied from Excel, applies line-by-line down the column.
  - **Native Clipboard Copy (`Ctrl+C`):** React `onCopy` on `tbody` placing selected cell values on the clipboard separated by newlines.
  - **Fill Down (`Ctrl+D`):** Classic Excel shortcut in `handleGridNavigation` duplicating the top cell's value down into all selected cells in the section.
- **Verification:**
  - Full Vitest suite: 283 test files passed, 2,543 tests passed (100% green).
  - Production build: `next build` completed in 19.5s with all 25 routes prerendered.
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - Prime <-> Scan impact: None (0 drift).
- **Commits on `main`:**
  - `feat(claim): assessment grid excel copy paste fill-down and inline formula calculation`

---

## Done: Volkswagen Group DMS Estimate & Invoice Parser Support (2026-11-06, Antigravity)
- **Problem Solved:**
  1. Surveyors assessing Volkswagen Group vehicles (VW, Skoda, Audi) received digital estimates lacking a serial number column (`Srl` / `S.No`), structured as `Type | Description | HSN\SAC | Category | Qty | Unit Price | Amount`.
  2. Previously, `row-parser.ts` strictly required `SERIAL_WORD` and declined to Tier 2 (AI Vision LLM), spending surveyor API tokens and adding several seconds of latency.
  3. Ensured that zero-token deterministic parsing preserves 100% mathematical precision and field fidelity without downgrading accuracy.
- **Architecture Delivered:**
  - **Type-Anchored Header Detection (`src/lib/ai/row-parser.ts`):** `findHeader` recognizes `Type` + `Description` + `Qty` + `Amount` tables.
  - **Anchor-by-Type (`anchorsOf`):** Automatically anchors on `Item` and `Labor` tokens when serial columns are absent, generating synthetic sequential 1..N serials.
  - **Pre-tax & Footer Tax Settlement (`toItem` & `footerTax`):** Resolves pre-tax `Amount` columns via `footerTax` against printed `Summary Details` and `Grand Total`.
  - **Tax Invoice Synonyms:** Mapped `GST Base Amount`, `Base Amount`, `Amount Incl. Tax`, `Total GST`, and `Final Amount` for Volkswagen final invoices.
  - **Category Routing:** Routes `Item` -> `spare_parts`, `Labor` with `/paint|colour/i` -> `painting_items`, and other `Labor` -> `labour_items`.
- **Verification:**
  - Full Vitest suite: 281 test files passed, 2,515 tests passed (100% green).
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - Prime <-> Scan impact: None (0 drift).
- **Commits on `main`:**
  - `feat(ai): deterministic parser for Volkswagen DMS estimates and invoices`

- **Problem Solved:**
  1. Clicking any option in the Reconciliation Hub immediately committed the field and wiped it from the table because `getConflictFields` drops `isDecided` fields.
  2. If the user resolved the last/only conflict, an auto-close `useEffect` in `DocumentsTab.tsx` detected `conflicts.length === 0` and forcefully dismissed the dialog.
  3. The Evidence panel only rendered a single document slot, preventing surveyors from comparing both conflicting evidence documents (e.g. RC Book vs Insurance Policy) side-by-side or toggling between them.
- **Architecture Delivered:**
  - **`src/lib/ai/reconciliation.ts`:** Added `getAllConflictFields(claim)` to keep conflict rows visible in the dialog even after a decision is made.
  - **`src/components/tabs/DocumentsTab.tsx`:** Removed the auto-close `useEffect` on `conflicts.length === 0`; passed `allConflicts` to `ReconciliationDialog`.
  - **`src/components/tabs/reconciliation/ReconciliationDialog.tsx`:**
    - Live Document Switcher: Added top comparison bar in the right-hand panel showing the active field's conflicting sources (`[ 📄 RC Book ]`, `[ 📄 Policy ]`).
    - Clicking any option on either the table row or the evidence switcher flips the document iframe/image and verbatim context snippet live and updates the claim.
    - Decided rows transition smoothly into `✓ Resolved` state with green visual accents without disappearing.
    - Dialog stays open until the surveyor clicks the explicit **Finish Reconciliation** button.
- **Verification:**
  - Vitest: 281 test files passed, 2,513 unit tests passed (100% green).
  - TypeScript: 0 errors via `npx tsc --noEmit`.
  - Scan Coupling Impact: None.
  - Deployed to Firebase Hosting (`motorsurveyos-in` and `surveyos-v2-antigravity-in`) on project `surveyos-v2-antigravity-in`.
  - Verified live chunk `0n1i3q1dzc0gx.js` via curl on `https://motorsurveyos-in.web.app` and `https://surveyos.in`.
- **Commits on `main`:**
  - `ddc0fcca` feat(reconciliation): interactive dual evidence inspection without premature auto-close

---

## Done: Floating Preview Bill Check Parity & Clean Bill Check Header (2026-11-06, Antigravity)
- **Problem Solved:**
  1. The Bill Check tab header hardcoded "UIIC Bill Check Report", creating misleading branding for general insurer claims (National, New India, Oriental, private insurers).
  2. The Live Preview floater box (`FloatingReportPreview.tsx`) only supported UIIC Bill Check (`buildUIICBillCheckHTML`); Standard Bill Check (`buildStandardFinalSurveyHTML(..., 'bill-check')`) was completely missing.
  3. The Live Preview floater had a clunky 48px height minimize button that compromised ergonomics.
- **Architecture Delivered:**
  - **Clean Header (`src/components/tabs/bill-check/BillCheckHeader.tsx`):** Changed title from "UIIC Bill Check Report" to the universal "Bill Check Report".
  - **Live Preview Floater (`src/components/layout/FloatingReportPreview.tsx`):**
    - Expanded `ReportFormat` to include `std-bill` and `uiic-bill`.
    - Added Standard Bill Check HTML generation (`buildStandardFinalSurveyHTML(claim, profile, 'bill-check')`) and print gate (`gate('bill-check', ...)`).
    - Introduced 5-pill toolbar: `Std` | `UIIC` | `Std Bill` | `UIIC Bill` | `Fees`.
    - Smart auto-detection: when navigating to `bill-check` tab, auto-selects `uiic-bill` for United India claims and `std-bill` for all other insurers.
    - Removed redundant minimise button, keeping clean Close (`X`) button that docks back into the floating bubble pill.
- **Verification:**
  - Added unit test in `src/components/layout/__tests__/FloatingReportPreview.test.tsx` verifying generic title, format tabs (`Std Bill`, `UIIC Bill`), and absence of minimise button.
  - Full Vitest suite: 281 test files passed, 2,512 tests passed (100% green).
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - Deployed to Firebase Hosting (`motorsurveyos-in` and `surveyos-v2-antigravity-in`) on project `surveyos-v2-antigravity-in`.
  - Verified live chunk `02eq3bw-3li1l.js` on `https://surveyos.in` and `https://motorsurveyos-in.web.app`.
- **Commits on `main`:**
  - `54143d7f` feat(ui): add standard bill check to live preview floater and clean bill check header

---

## Done: Standard and UIIC Bill Check Net Liability Calculation Reconciliation (2026-11-06, Antigravity)
- **Problem Solved:**
  1. In the UIIC Bill Check Report, the Page 2 summary box placed `Total Assessed (After Dep + GST)` at the top, but the deduction formula subtracted salvage and excess from `totalBilled` (derived from `bcSummary.grandTotalBilled`), completely ignoring the Total Assessed row above it.
  2. Page 1 summary table right column had an arithmetic impossibility ($gross - salvage - excess \ne netBilledLiability$).
  3. Page 2 displayed two conflicting Net Loss amounts and words (`asum.netAssessedLoss` in Table A vs `netBilledLiability` in Table B).
  4. In the Standard Bill Check Report (`buildStandardFinalSurveyHTML` in `bill-check` mode), the report previously projected rows via `projectForBillCheck(rows)`, mutating `r.assessed` to $\min(r.\text{assessed}, r.\text{billedTaxable})$. This improperly capped Columns 3 (`Assessed (after Dep.)`) and 4 (`Incl. GST`) as well as `grand` and `net` at workshop billed amounts, wiping out the surveyor's true assessment and deducting salvage/excess from billed figures.
  5. In `calculateBillCheckSummary` (`src/lib/calculations/assessment.ts`), `netLiability` was derived from `billedGrandTotal - salvage - totalExcess`, causing the UI "Final Liability" card on the Bill Check screen to deduct salvage and policy excess from billed amounts rather than assessed loss.
- **Architecture Delivered:**
  - **Standard Bill Check Report (`src/lib/reports/standard-report-builder.ts`):**
    - Assessment rows (`claim.assessmentRows || []`) remain the pure source of truth for assessed loss across both final survey and bill-check modes.
    - Column 2 (`Billed`) cleanly computes and displays the workshop billed taxable base totals (`col2PartsBase`, `col2Metal`, `col2Plastic`, `col2Glass`, `col2Fbr`, `col2LabBase`, `col2LabOnly`, `col2PaintOnly`).
    - Columns 3 (`Assessed (after Dep.)`) and 4 (`Incl. GST`) strictly reflect the surveyor's assessed figures (`pb`, `labBase`, `grand`).
    - Section 8 Net row: Labeled `NET LIABILITY` in bill check mode and calculated strictly as $\text{grandTotalAssessed} - \text{salvage} - \text{excess}$.
    - Section 9 item table: Disconnected `Assessed ₹` from the billed cap so it preserves the surveyor's actual assessed figure (`r.assessed`), and Column 4 prints `m9(isBillCheck ? (r.billedTaxable ?? r.estimated) : r.estimated)`.
  - **Bill Check Calculation Engine (`src/lib/calculations/assessment.ts`):**
    - Accumulated `assessedGrandTotal += assessedNet` for all allowed rows in `calculateBillCheckSummary`.
    - Updated `netLiability` to $\max(0, \text{assessedGrandTotal} - \text{salvage} - \text{totalExcess})$ and set `grandTotalAssessed: assessedGrandTotal`.
  - **UIIC Bill Check Report (`src/lib/reports/uiic-final-builder.ts`):**
    - Reconciled Net Liability to strictly derive from $\text{Total Assessed (After Dep + GST)} - \text{Salvage} - \text{Voluntary Excess} - \text{Compulsory Excess}$.
    - Removed misleading `Total Billed by Workshop` row from Page 2 summary box so the table balances cleanly from line 1 to net liability.
    - Reconciled Page 1 summary table, Page 2 words, and Service Hub use block to use `net`.
- **Verification:**
  - Added regression unit tests in `src/lib/reports/__tests__/standard-bill-check.test.ts` and `src/lib/reports/__tests__/bill-check-report.test.ts`.
  - Full Vitest suite: 280 test files passed, 2,509 tests passed (100% green).
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - Sibling Android App (`SurveyOS Scan`): 0 impact on shared contracts or sync.
  - Deployed to Firebase Hosting (`motorsurveyos-in` and `surveyos-v2-antigravity-in`) on project `surveyos-v2-antigravity-in`.
  - Verified live chunk `0es4-_7.7_kel.js` on `https://surveyos.in` and `https://motorsurveyos-in.web.app`.
- **Commits on `main`:**
  - `4744d70a` fix(reports): reconcile UIIC bill check net liability calculation from assessed loss
  - `511ab333` fix(reports): reconcile standard bill check net liability calculation from assessed loss

---

## Done: Claim Folder Deduplication, Silent Auto-Replace & 3-Touchpoint Allocation (2026-11-06, Antigravity)
- **Problem Solved:**
  1. Clutter from unwanted `(old)`, `(old 2)` file accumulation when re-uploading clearer versions of single-file documents (RC, DL, Policy, reports).
  2. Redundant re-writes of identical files already existing in the claim folder.
  3. Visual confusion from legacy `No claim folder · Connect` in `DocumentsTab` alongside the header's `Set Folder`.
  4. Missing early proactive prompt during claim creation.
- **Architecture Delivered:**
  - **Silent Auto-Replace (`src/lib/documents/folder.ts`):** Single-file document slots (`rc`, `dl`, `policy`, `permit`, `fitness`, `surveyReport`, `reinspectionReport`, etc.) silently overwrite/replace in-place with clean canonical names (`RC Book.pdf`), eliminating `(old)` file generation.
  - **In-Folder Deduplication (`folder.ts`):** Checks existing file size/name before disk writes to skip redundant writes when identical files are present. Old extension files (e.g. replaced `.html` report with `.pdf`) are cleanly removed after new file promotion.
  - **Clean Documents Tab (Option A) (`src/components/tabs/DocumentsTab.tsx`):** Removed duplicate legacy `FolderLine` (`No claim folder · Connect`) from below the reconciliation hub. Cleaned top actions row to host `AskForDocumentsButton` and `BringPhoneScans`.
  - **Touchpoint 1 (Proactive Creation) (`src/components/dialogs/NewClaimDialog.tsx`):** Added optional folder picker row in `NewClaimDialog` allowing surveyors to designate their claim folder right during claim creation.
  - **Touchpoint 3 (Just-in-Time Gate) (`src/components/layout/ClaimFolderPromptDialog.tsx`):** Built accessible `/ui-ux-pro-max` dialog prompting for folder allocation when triggering folder-dependent actions (`Bring phone scans`, `Use phone files`, `Print PDF`) on unallocated claims.
- **Verification:**
  - Full Vitest suite: 280 test files passed, 2,507 tests passed (100% green).
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - Sibling Android App (`SurveyOS Scan`): Unit tests passed (`:app:testDebugUnitTest`) with 0 drift.
- **Commits on `main`:**
  - `b15909c7` fix(documents): silent auto-replace for single-file slots without (old) clutter
  - `7b9a0b41` feat(ui): proactive folder allocation in NewClaimDialog and clean DocumentsTab

---

## Done: Oriental Insurance (OIC / OICL) Assessment Excel & Portal Mapping (2026-11-05, Antigravity)
- **Problem Solved:**
  1. Surveyors required generating an Oriental Insurance Company (OICL) assessment upload Excel workbook conforming to the exact 2-sheet specification (`Invoice` and `Items`) in `9400ExcelOICL.xlsx` and official sample report format.
  2. Solved OIC's missing native painting engine limitation: standard painting requires 25% material depreciation (50% on plastic/material = 12.5% effective statutory deduction), but OIC portal only allows assessing either 0% Labour or 50% Plastic/Rubber.
  3. Handled user-agreed architectural boundary: SurveyOS Final Survey Reports remain 100% pure and IRDAI-compliant without workarounds, while the OIC export and portal filler isolate statutory translation into an adapter layer (splits painting into 75% Labour at 0% dep and 25% Plastic at 50% dep, yielding identical 12.5% net assessment to the exact paisa).
  4. Mapped OIC Surveyor Portal (`https://orientalinsurance.org.in/surveyor-assessment-form`) Step 2 "Basic Details" (25+ fields) in the SurveyOS Portal Fill Chrome extension.
  5. Enhanced Chrome extension engine to support React Synthetic Event tracking (`_valueTracker`), selector-based ID querying (`#<id>`), and HTML5 pushState URL path routing (`location.pathname`).
- **Architecture Delivered:**
  - **OIC Excel Generator (`src/lib/reports/oic-assessment-excel.ts`):** Produces 2-sheet workbook (`Invoice` with metadata, `Items` with parts/labour/painting assessment). Employs exact OIC formula `=ROUND((E{row}-(E{row}*F{row}/100))*(G{row}/100),2)` in Column K. Adds Data Validations for all dropdowns and automatically files into claim folder via `saveOrDownloadReport`.
  - **OIC Export Dialog (`src/components/dialogs/OICExportDialog.tsx`):** Dialog with bill-check verification gate, statutory painting translation summary chip, and customizable invoice metadata.
  - **AssessmentGrid Integration (`src/components/claim/AssessmentGrid.tsx`):** Indigo-themed `OIC Excel` export action button in toolbar alongside UIIC and NIA.
  - **Extension Portal Overlay & Compilation (`scripts/portal-map/oic-assessment.overlay.json`):** 25+ DOM fields mapped to SurveyOS canonical packet paths. Compiled to `extension/maps/oic-assessment.json` and `public/portal-maps/oic-assessment.json`.
  - **Chrome Extension Support (`manifest.json`, `background.js`, `packet-validate.js`, `panel.js`, `filler.js`):** Registered `https://orientalinsurance.org.in/*`, validated `oic: ['assessment']` flow, and added selector + React event dispatch support.
- **Verification:**
  - Full Vitest suite: 278 test files passed, 2,491 tests passed (100% green).
  - Extension test suite: 10 test files passed, 124 tests passed (100% green).
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - Sibling Android App (`SurveyOS Scan`): Unit tests passed (`:app:testDebugUnitTest`) with 0 drift.
  - **Live Deployment Verified:** Deployed to Firebase Hosting (`motorsurveyos-in`). Verified live chunk `0e3uv-_6it7cw.js` on `https://surveyos.in` and `https://motorsurveyos-in.web.app` containing `OIC Excel`.
- **Commits on `main`:**
  - `a978f83b` feat(reports): OIC assessment Excel workbook generator and statutory painting translation
  - `8cc072c4` feat(ui): OIC assessment Excel export dialog with statutory painting translation
  - `80ff2fc1` feat(claim): integrate OIC assessment Excel export button into AssessmentGrid toolbar
  - `64a6101f` feat(portal): OIC portal assessment mapping and extension support
  - `a903f39a` test(documents): update kit-types test for oicAssessmentExcel DocType
- [x] Task 1: OIC Assessment Excel Generator with statutory painting adapter (`src/lib/reports/oic-assessment-excel.ts`).
- [x] Task 2: OIC Export Dialog with bill check validation gate (`src/components/dialogs/OICExportDialog.tsx`).
- [x] Task 3: AssessmentGrid Toolbar Integration (`AssessmentGrid.tsx`, `documents.ts`, `extension-bridge.ts`).
- [x] Task 4: OIC Portal Mapping & Extension Engine Updates (`oic-assessment.overlay.json`, `filler.js`, `panel.js`).
- [x] Task 5: Scan Contract Parity, Drift Verification, and KnowledgeBase Documentation.

---

## Done: Unified Claim Folder, Local Storage & Auto-Filing Architecture (2026-11-05, Antigravity)
- **Problem Solved:** 
  1. Rigid single-root folder guessing (`${reg} - ${insurer}`) caused new claims without vehicle registration to fall back to `"claim"`, cross-connecting multiple claims into the same folder and adopting each other's files.
  2. Direct uploads on `DetailsTab` ("Scan RC", "Scan DL", "Scan Policy") were only fed to AI extraction in memory and never saved to disk, evidence viewer, or Google Drive (files were lost on reload).
  3. No automatic output filing: generated reports (Final, Re-inspection, Spot, Valuation, Bill Check, Photo Sheet) downloaded to generic Windows folders rather than saving to the claim's designated folder.
  4. Missing "Use Phone Files" button on `DetailsTab` for phone-scanned RC and DL.
  5. Asynchronous Chromium permission drops on reload threw `SecurityError: Must be handling a user gesture`.
  6. Photos used `${Date.now()}` in filenames, causing duplicate accumulation on Google Drive.
- **Architecture Delivered:**
  - **Per-Claim Folder Store (`claim-folder-store.ts`):** Isolated directory handle store in IndexedDB (`surveyos-local-sync`, store `claim-handles`). Allows surveyors complete freedom to allocate any local folder on their PC per claim.
  - **ClaimHeader Folder Button (`ClaimFolderButton.tsx`):** 1-click synchronous user gesture for folder selection, name display, and permission re-granting that survives Chromium reloads without errors.
  - **Universal Ingestion Pipeline (`ingest.ts`):** 4-step pipeline (Disk Write -> Evidence Viewer Register -> AI Extraction -> Google Drive Cloud Mirror) unifying DetailsTab direct uploads and phone file imports.
  - **DetailsTab Integration:** Added "Use phone files" pickers for RC (`['rc', 'rcBack']`), DL (`['dl', 'dlBack']`), and Policy (`['policy']`). Persisted direct uploads immediately via `ingestDocument`.
  - **Auto-Filing Report Engine (`auto-file-report.ts`):** Report builders (`standard-report-builder.ts`, `reinspection-report-builder.ts`, `uiic-final-builder.ts`, `spot-fee-bill-builder.ts`, `valuation-report-builder.ts`, and `PhotoSheetDownloadButton.tsx`) auto-save output files (`Final_Survey_Report_<ReportNo>.html`, `Reinspection_Report_<ReportNo>.html`, `Spot_Fee_Bill_<ReportNo>.html`, `Valuation_Report_<ReportNo>.html`, etc.) directly into the claim's folder.
  - **Photo Upload Deduplication & Drive Hygiene (`usePhotoUpload.ts`, `index.ts`, `upload-with-check.ts`):** Switched to deterministic indexed filenames (`final_photo_01_<name>.jpg`), integrated `uploadWithDuplicateCheck`, and added guards in `saveDriveIndex` preventing index wiping on network flakes.
- **Verification:**
  - Full Vitest suite: 276 test files passed, 2,475 tests passed (100% green).
  - TypeScript compiler (`npx tsc --noEmit`): 0 errors.
  - Sibling Android App (`SurveyOS Scan`): Gradle unit tests passed (`:app:testDebugUnitTest`) with 0 drift.
- **Commits on `main`:**
  - `7ed523b9` docs(spec): unified claim folder, storage and auto-filing architecture specification and plan
  - `03cca639` feat(storage): per-claim directory handle isolation store
  - `8759fa26` feat(ui): add per-claim folder selector and permission status in ClaimHeader
  - `1cc8436b` feat(documents): unified document ingestion pipeline and per-claim folder integration
  - `8c37d8d8` fix(details-tab): persist direct field uploads and add phone files picker
  - `85d5a5d1` feat(reports): auto-write generated reports directly into claim folder
  - `4073e6ce` fix(photos): deterministic drive photo names and duplicate check integration
- [x] Task 1: Per-Claim Directory Handle Storage (`claim-folder-store.ts`).
- [x] Task 2: Claim Header Folder Allocation Button & Permission Chip.
- [x] Task 3: Universal Document Ingestion Pipeline (`ingest.ts`).
- [x] Task 4: Fix Details Tab Direct Uploads & Add Phone Scans Support.
- [x] Task 5: Automatic Output Filing for Final, Re-inspection, and Spot Reports.
- [x] Task 6: Photo Upload De-duplication & Drive Hygiene.
- [x] Task 7: Full System Verification, Vitest, TypeScript & Scan Drift Tests.

---

## Done: Custom Domain (surveyos.in) Sign-in & OAuth Debugging (2026-11-04, Antigravity)
- [x] Diagnosed sign-in failure on new custom domain `https://surveyos.in` (`auth/unauthorized-domain` + OAuth origin mismatch).
- [x] Identified missing Firebase Auth Authorized Domains and Google Cloud Console OAuth 2.0 Web Client origins.
- [x] Guided owner through adding `surveyos.in` to Firebase Auth and Google Cloud Console.
- [x] Verified live: owner confirmed Google Sign-In and trial onboarding are fully functional on `surveyos.in`.
- [x] Session log created: `Sessions/2026-11-04-custom-domain-auth-debugging.md`.

---

## Done: Re-inspection Surveyor Conclusion & Remarks Editable Defaults (2026-11-04, Antigravity)
- [x] Defined `DEFAULT_REINSPECTION_REMARKS` constant in `src/types/assessment.ts`: "We have re-inspected the captioned vehicle and have found that the repairs / replacement made there were strictly followed as per our final survey report. The salvage of the replaced parts was also verified by me."
- [x] Seeded default in `createBlankClaim()` in `src/types/claim.ts` so new claims start with the standard remark populated.
- [x] Auto-seeded empty observations in `ReinspectionTab.tsx` when opening claims that had empty observations, so surveyors see actual text rather than a ghost placeholder.
- [x] Changed textarea text styling to `text-foreground` and added "Reset to default" button to quickly restore standard phrasing if modified.
- [x] Updated `buildReinspectionHTML` in `reinspection-report-builder.ts` to fallback to `DEFAULT_REINSPECTION_REMARKS` when observations is empty, preventing blank reports.
- [x] Added unit tests in `src/lib/reports/__tests__/reinspection-report.test.ts` for default vs overridden observations. All 2358 tests pass.
- [ ] Owner: verify in Re-inspection tab on a claim and test print/export.

---

## In Progress: User onboarding (2026-11-04, Handed over to Google Antigravity)
- **Handover complete:** Antigravity read all handover documents, protocol, specs, and existing onboarding code (`lib/onboarding/`, `components/onboarding/`).
- Spec and plan: `Specs/2026-11-04-user-onboarding-design.md`, `Sessions/2026-11-04-antigravity-onboarding-takeover.md`.
- [x] Phase 0: disabled tabs explained, AI key labels (provider names stay hidden), empty state, survey type lines, blank-profile banner in Report Center. "Open saved" and the sidebar folder button now work. Deployed.
- [x] Phase 1: welcome, 3-step profile setup, Getting Started checklist. Deployed.
- [ ] Owner: live check feedback on Phases 0 & 1 with a fresh trial account (any feedback comes before new work).
- [ ] Owner: review proposed tab wording for Phase 2A and approve Phase 2 plan (digital garage PDF advice integrated).
- [x] Design review & brainstorming: audited Executive Platinum style with `/ui-ux-pro-max` (slim banner, touch targets, contrast) and completed `/multi-agent-brainstorming` review.
- [ ] Owner: confirm whether the admin-key fallback is on in live `ai_config/routing`; if so the AI key row could say optional.
- [x] Phase 2A: First-visit tips on each tab (`tab-help.ts`, `TabTip.tsx`) with digital PDF guidance and survey-aware next tab.
- [x] Phase 2B: Always-available Help button (`HelpDialog.tsx`, sidebar footer, claim header, mobile drawer).
- [x] Phase 2C: Desktop Dashboard tour using `driver.js` (`dashboard-tour.ts`, 4 stops, reduced-motion safe).
- [x] User Requested: Renamed "Power Print" buttons and labels across the app to "Print PDF" (`SpotActions.tsx`, `SurveyActions.tsx`, `BillCheckTab.tsx`, `FeesTab.tsx`, `ReinspectionTab.tsx`).
- [x] Phase 3: Report section guide in Report Center (`report-guide.ts`, `ReportSectionGuide.tsx`) with insurer check explanations and direct jump-to-fix navigation.
- [x] Phase 4: Admin progress column in `SurveyorsTab.tsx` showing onboarding milestone badges (0/5, 3/5, Ready 5/5) and full onboarding checklist in expanded row (`admin-progress.ts`, `useAdminData.ts`).

---

## In Progress: Past prices for a part (2026-11-03, Claude Code)
- [x] Clock icon + popup on assessment rows (`components/claim/PartHistoryButton.tsx`, `lib/claims/part-history.ts` + tests).
- [x] Deployed 2026-11-03 (motorsurveyos-in).
- [ ] Owner: check in the app on a claim whose model has past claims.

## In Progress: SurveyOS Scan Marketing Video & Google Play Store Launch
- [x] Spec & Design: In-viewer gallery photo stamp mode chips (`[Full]` / `[No Date]` / `[No Stamp]`) with zero empty lines when GPS is missing, lossless restamp from original, and batch application for gallery photos (`Specs/2026-11-05-scan-gallery-stamp-mode-design.md`).
- [x] Implementation Plan: `Specs/2026-11-05-scan-gallery-stamp-mode-implementation-plan.md` created using `writing-plans` superpower.
- [x] Scan Implementation: Added `COMPACT_PHOTO` (~100 KB) & `BALANCED_PHOTO` (~250 KB) to `ImageSizing.kt`, `photoQualityForSize` dynamic quality inferencing, stamp mode detection & transitions in `PageStamp.kt`, `PageFileEdits.restamp` universal redraw, `Dao.setPageStamp`, `Repository` stamp mode & compression batch operations, `ClaimViewModel` reactive bindings, and `PhotoViewer.kt` with live size in KB, 1-tap Compress dialog, and Stamp filter chips with batch apply confirmation dialog.
- [x] Unit Tests: Expanded `StampTextTest.kt` covering mode detection, transitions, zero lines on missing GPS, and quality ranges.
- [x] Documented full Google Play Store Launch Blueprint in `docs/marketing/2026-11-02-surveyos-scan-marketing-video-plan.md` (Accounts, AdMob release guards, upload keystore, `ad_free` IAP, privacy policy URL hosting, 14-day Closed Testing track).
- [x] Documented comprehensive SurveyOS Scan status and updates (WhatsApp/Email document chasing in EN/HI/MR, rejection reasons, "Waiting for" filter chip, Drive sync, on-site fee bill notes, geo-stamped photos).
- [x] Established 5-Act problem-first marketing video narrative sequence (Chaos without app -> Problem defined -> Prominent SurveyOS brand reveal -> Step-by-step transformation -> Resolution & CTA).
- [ ] Next step: Write individual scene prompts (visual direction, camera angles, voiceover, on-screen text) for AI video generators / production crews.
- [x] Owner step: Generated upload keystore, set AdMob IDs, hosted privacy policy, and uploaded signed AAB v1.3 (versionCode 4) to Play Console.

---

## In Progress: Drive cleanup (Plan 4 Task 4, built 2026-11-01 on main, NOT deployed or pushed)
- [x] `lib/drive/cleanup.ts` (`groupForCleanup`, `cleanupTargets`, `trashFolder`) + Profile tab `DriveCleanupSection`; `ClaimData.driveTrashedAt`.
- [ ] Owner: try in a signed-in browser with a completed claim (not tried against real Drive yet).

---

## In Progress: Import phone scans from Drive (Plan 4 Task 2, built 2026-11-01 on main, NOT deployed or pushed)
- [x] `drive-source.ts` + `importScanFiles` core: import Scan's Drive folder, move files into Prime's claim folder, `driveFileId` on documents.
- [ ] Owner: try with a phone on Drive backup › Full (not tried in a browser yet).

---

## In Progress: Scan Drive status sync (Plan 3 Task 5, built 2026-11-01 on main, NOT deployed or pushed)
- [x] `src/lib/drive/scan-status.ts`: port of Scan's `StatusFile` codec and merge (same tests). `scan-status-sync.ts`: find `SurveyOS/Phone Scans/<folder>` by `appProperties.claimId`, read/merge/write `_surveyos-status.json`.
- [x] Claim open (`AuthSyncWrapper`) refreshes `scanChase` from the file; a document upload (`sink.ts`, source `upload`) marks the base DocType slot received by Prime.
- [ ] Owner: try in a signed-in browser with a phone that has Drive backup on (not tried yet).
- [ ] Plan 4: Prime writes `status: "completed"` when the claim is completed.
- [ ] Deferred: asks logged in Prime's Ask dialog are not written to the file (contract: Prime writes the slot only).

---

## In Progress: Scan chase import and Ask for documents (built 2026-11-01 on main, NOT deployed or pushed)
- [x] `planChase`: fill blank insured/workshop fields from Scan's manifest `chase`, store `scanChase` + `scanClaimId`, refuse a zip from another phone claim. Commits `155e618c`, `a46ee91b`.
- [x] Ask message templates (EN/HI/MR) shared with Scan, pinned by Scan's `AskTemplatesTest`. Commit `7fbd16aa`.
- [x] Ask for documents dialog on the Documents tab (WhatsApp or email), slot-key normalisation. Commits `8dc3b150`, `77bd5faa`.
- [ ] Owner: review and approve a push and deploy.
- [ ] Plan 2 says the claim shows slot states and the ask log. Only the Ask dialog reads them so far; confirm before calling it done.
- [x] Rejected slots listed with reason in Ask. Missing slots Prime has since received a document for are dropped; claim-id conflict now asks to relink (2026-11-01).
- [ ] Deferred: insured email field in Prime (Ask uses Scan's email only).
- [ ] Deferred: show slot states and the ask log on the claim outside the Ask dialog.
- [ ] Deferred: mobile number normalisation (Prime's number is stored as typed).

---

## In Progress: Parser-first extraction (built 2026-11-01 on main; deployed to SANDBOX 2026-11-01, not prod, not pushed)
- [ ] Owner: on surveyos-v2-antigravity-in.web.app, upload a few digital estimates and confirm the "Read from the PDF text" note (sandbox deployed 2026-11-01).
- [x] Maruti estimate + final bill and Tata DTC / INTRA / Consolidated layouts (2026-11-01): all 23 sample PDFs read with 0 calls, all match printed totals.
- [ ] Owner: send digital PDFs from other makes (Honda, Mahindra, Toyota, Renault, MG, Skoda/VW, Hyundai estimates) to extend coverage.
- [ ] Phase 2: image-PDF hardening (spec §8): page-coverage retry, per-page totals message.
- [ ] Deferred review minors: see `.superpowers` ledger summary in the session log.

## In Progress: Extraction bench (built 2026-10-31 on main, NOT deployed or pushed)
- [x] Page-order fix, PDF text lines, per-page text/image, `/bench` (sandbox only), limits grouping (empty table), `?sandbox=true` production guard. See `Sessions/2026-10-31-extraction-bench.md`.
- [ ] Owner: approve the sandbox deploy (functions `aiProxy` + hosting `surveyos-v2-antigravity-in`).
- [ ] Owner: on the sandbox `/bench`, add the Pawar PDF, confirm its profile, lock its gold key, enter keys and run.
- [ ] Spec checklist §6.6 A–F before any `page-limits.ts` table goes to production.

## Done: Auto-Split Multi-Page Row Ordering Bug (fixed 2026-10-31, commit fb851ec5: gap-fill appended rows; now page order)
- [x] **Fix Inverted Row Order on Multi-Page Auto-Split:**
  - **Observed Behavior:** In sandbox testing with Ollama (`gemma4:31b`), extracting the first 2 pages of Pawar Brothers' merged estimate PDF triggered the in-flight auto-split fallback (`"Re-reading page 1 of 2 individually..."`, `"Re-reading page 2 of 2 individually..."`). However, Page 2's line items appeared *first* in the assessment sheet, followed by Page 1's items.
  - **Inspection Targets:**
    1. `src/lib/ai/processor.ts` lines 585–601: Check `mergeResponse` and `singleResp` error handling; if page 1 threw during individual pass, `rowCheck` start-gap detector called `fillGaps` which appended page 1 rows after page 2.
    2. `src/stores/slices/aiDataSlice.ts` (`buildEstimateRows`): Sort built rows by printed `srNo` (ascending) when present so items 1..N always precede items N+1..M regardless of network resolution order.
    3. `src/lib/ai/ai-pages.ts` & `src/lib/photos/pdf-to-images.ts`: Verify `apiImages` array order matches `resolveAIPages`.
  - **Verification:** Test with Pawar Brothers estimate pages 1 & 2 on Ollama `gemma4:31b` in sandbox (`https://surveyos-v2-antigravity-in.web.app`).

---

## Multi-Estimate Mode, Auto-Split Fallback & Zero-Login Sandbox (Built 2026-10-30 on main)
- [x] Anonymous Firebase Auth for Sandbox (`src/lib/sandbox.ts`): calls `signInAnonymously(auth)` in the background so backend Cloud Functions (`aiProxy`, `nvidiaProxy`) receive a valid Firebase Auth token without requiring Google OAuth or any login popups.
- [x] Cloud Function BYOK Proxy Exemption (`functions/index.js`): permits anonymous callers in `aiProxy` / `nvidiaProxy` without demanding a paid subscription record in Firestore since the caller supplies their own provider key (BYOK), enabling Ollama (`gemma4:31b`) and NVIDIA NIM in the sandbox. Deployed live to `asia-south1`.
- [x] Zero-Login Sandbox Bypass (`src/lib/sandbox.ts`): auto-detects sandbox environments (hostname containing `sandbox` or `surveyos-v2-antigravity-in`, or query `?sandbox=true`), seeds a virtual authenticated surveyor session (`sandbox-surveyor`), connects virtual Google Drive, activates compliant subscription profile, and drops surveyors directly into the live **Assessment Tab** (`SANDBOX-TEST-01`, `MH-12-AB-1234`) with zero login prompts or Google OAuth popups.
- [x] Eliminated Google OAuth Origin Mismatch (`Error 400: origin_mismatch`): guarded `silentlyRestoreDriveToken()`, `linkGoogleDrive()`, and `uploadFileToDrive()` in `src/lib/drive/index.ts`, guarded `useCloudSync()` and `useSessionHeartbeat()`, and bypassed `signInWithGoogle()` and `signOutUser()` in `src/lib/firebase/auth.ts` during sandbox sessions so Google Identity Services (GIS) never communicates with Google OAuth endpoints from unauthorized preview origins.
- [x] Protected Live Production: Whitelisted bypass strictly for sandbox domains/params; live production users on `https://motorsurveyos-in.web.app` remain 100% guarded by Google Sign-In and cloud Firestore sync.
- [x] Added "Another Estimate (Estimate 2, 3...)" mode (`'another'`) to `EstimateModeDialog.tsx` and `aiDataSlice.ts` (`applyEstimate`). Keeps original printed serials (1..N) without renumbering, keeps all existing assessment rows, and assigns distinct `estimateId` (e.g. `Quote 2`) with automatic view switching via `EstimateViewSwitcher`.
- [x] Implemented Start-of-Document Gap Detection in `src/lib/ai/row-check.ts` (`gapsIn`): flags serials `1..present[0].sr-1` when extracted rows start at `sr > 1`, ensuring early-page drops are immediately detected and targeted for re-read by Smart Fix.
- [x] Implemented In-Flight Auto-Split in `src/lib/ai/processor.ts`: multi-page chunks (2 pages) that fail JSON parsing (e.g. dense 70+ item pages overflowing token caps) automatically split into 1-page-at-a-time calls on the fly, eliminating silent drops.
- [x] Zero prompt changes: `src/lib/ai/prompts.ts` strictly untouched in battle-tested state.
- [x] Sandbox Deployed to Both Channels: `https://motorsurveyos-in--sandbox-izvlcn5z.web.app` and `https://surveyos-v2-antigravity-in.web.app`.
- [x] Full test suite passing (227 files, 1,999 tests); `npx tsc --noEmit` clean (0 errors); Next.js production build verified.

---

## Scan Fee Bill Notes & Unified Inspection Date/Time (Built 2026-10-30 on main)
- [x] Implemented store-level bi-directional sync in Prime (`src/stores/slices/claimSlice.ts`, `src/stores/slices/vehicleSlice.ts`) for Survey/Inspection Date & Time (`dateOfSurvey`/`timeOfSurvey` ↔ `surveyDatetime` ↔ `inspectionDate`), Place (`placeOfSurvey` ↔ `inspectionPlace`), Odometer (`odometer`), Enclosures (`enclosures`), Allotment Date (`dateOfAllotment` ↔ `allotmentDate`), and Report Date (`dateOfReport` ↔ `reportDate`) (commits `83753194`, `5a9dd9f0`).
- [x] Upgraded Valuation Tab in Prime to `type="datetime-local"` labeled "Date & Time of Inspection"; added robust cross-fallbacks across Valuation Report builder (`valuation-report-builder.ts`) and Spot Fee Bill builder (`spot-fee-bill-builder.ts`) (commits `d9a44f29`, `d7f6c5a6`, `068f6a67`, `af743391`).
- [x] Updated Handover Contract (`SurveyOS Scan/docs/handover/prime-notes-import.md`) and Prime Scan Import Engine (`src/lib/scan-import/notes.ts`) with allow-list for 16 `feeBill.*` paths, boolean/number parsing, and survey datetime/place backfills into Spot, Final, and Valuation claim state (commits `7931736b`, `a3b454bf`, Scan `0c4bf85`).
- [x] Upgraded Scan Valuation inspection date to `NoteControl.DATE_TIME`; implemented `SHARED_SYNC_MAP` cross-section draft sync in Room SQLite (`NotesViewModel.kt`) for date/time, place, odometer, and enclosures (commits Scan `13e72204`, `9aeff5b`).
- [x] Defined 16 Fee Bill fields across 6 sections (`BILL`, `FEES`, `TRAVEL`, `PHOTOS`, `EXPENSES`, `TAX`) in Scan (`FeeBillFields.kt`); implemented sticky rate preferences (`ratePerKm: "10"`, `photoRate: "15"`, `includeGST: "yes"`) via SharedPreferences (`FeeRatesStore.kt`); exported `Fee Bill Notes.txt` and `notes.feeBill` snapshot in `_surveyos-scan.json` (commit Scan `ff3227ce`).
- [x] Added 3-way chips (`Spot`, `Valuation`, `Fee Bill`) with horizontal scroll in Scan; built `FeeBillNotes.kt` screen with live calculation cards (`TravelLiveCard`, `PhotosLiveCard`, `TaxLiveCard`), photo count suggestion chip, and guarded sticky rate persistence (commits Scan `e9660f5`, `b55b0b9`).
- [x] All unit tests passing in both repositories: Prime Vitest (227 files, 1,998 tests) and Scan Gradle (`:app:testDebugUnitTest`, 337 tests); `npx tsc --noEmit` clean (0 errors); 100% contract coupling verified.

---

## Unify Goods Description, HPA/Financier, and Valuation Odometer (Built 2026-10-30 on main)
- [x] Implemented store-level bi-directional sync in `src/stores/slices/claimSlice.ts` and `src/stores/slices/vehicleSlice.ts` between `spotDetails.loadDesc` and `vehicle.natureOfGoods`/`vehicle.detailsOfGoodsCarried`, between `policy.hpaWith` and `vehicle.hypothecation`/`vehicle.rcEndorsement`, and between `vehicle.odometer` and `valuationDetails.odometer` (commit `9ffa4788`).
- [x] Consolidated "Nature of Goods" and "Description of Goods" in `src/components/claim/AtAccidentForm.tsx` into a single authoritative "Nature / Description of Goods" input; wired fallback displays and dual-store updates across `PolicyForm.tsx`, `VehicleForm.tsx`, `SurveyForm.tsx`, and `ValuationTab.tsx` (commit `960ff541`).
- [x] Synchronized AI document extraction in `src/stores/slices/aiDataSlice.ts` across `applyRC`, `applyPolicy`, and `applyLokChallan` so HPA, goods description, and odometer update all paired fields uniformly without impacting extraction accuracy (commit `2d4267e3`).
- [x] Added robust cross-fallbacks across report builders (`SpotPrintReport.tsx`, `standard-report-builder.ts`, `uiic-final-builder.ts`, `UIICPrintReport.tsx`, `valuation-report-builder.ts`) ensuring no blank fields appear regardless of where data was entered (commit `04b07835`).
- [x] Full test suite passing (226 test files, 1,987 tests); `npx tsc --noEmit` clean with 0 errors; zero drift on SurveyOS Scan coupling.

---

## Unify GVW, ULW, and Accident Load (Built 2026-10-29 on main)
- [x] Implemented store-level bi-directional sync in `src/stores/slices/vehicleSlice.ts` and `src/stores/slices/claimSlice.ts` between `vehicle.registeredLoadWeight`/`vehicle.grossWeight`/`vehicle.unladenWeight` and `spotDetails.gvw`/`spotDetails.ulw`/`spotDetails.loadCapacity`, plus automatic computation of `spotDetails.loadCapacity` (`gvw - ulw`) (commit `236ec70c`).
- [x] Deduplicated "Goods Weight at Accident" in `src/components/claim/AtAccidentForm.tsx`, leaving single authoritative "Load at Accident (KG)" input with two-way sync to both `spotDetails.actualLoad` and `vehicle.goodsWeightAtAccident` / `vehicle.actualPayload` (commit `49c20d93`).
- [x] Added cross-tab fallback display and synchronized updates between `src/components/tabs/SpotTab.tsx` and `src/components/claim/VehicleForm.tsx` (commit `d3cdea4d`).
- [x] Added robust cross-fallbacks across all report builders (`SpotPrintReport.tsx`, `standard-report-builder.ts`, `uiic-final-builder.ts`, `UIICPrintReport.tsx`) so reports never render blank/missing weights regardless of where data was originally entered (commit `a4d690a9`).
- [x] Synchronized AI document extraction in `src/stores/slices/aiDataSlice.ts` across `applyRC`, `applyFitness`, and `applyLokChallan` (commit `753a1dce`).
- [x] Full test suite passing (223 test files, 1,937 tests); `npx tsc --noEmit` clean with 0 errors; zero drift on SurveyOS Scan coupling.

---

## Fix Browser Storage Exhaustion & Memory Cleaner (Built 2026-10-29 on main)
- [x] Switched default photo canvas compression in `src/lib/photos/compress-image.ts` and `src/hooks/usePhotoUpload.ts` from lossless PNG (1.6 MB) to high-quality JPEG 0.85 (~40 KB), reducing photo payload by ~95% in `claim.photos` (commit `7bbf6703`).
- [x] Guarded `uploadFileToDrive` and `usePhotoUpload` in `src/lib/drive/index.ts` to prevent hoarding raw uncompressed camera files in `driveQueue` when Google Drive is unlinked (commit `2ca322fe`).
- [x] Added `getStorageUsageSummary()`, `clearDriveQueue()`, and `clearRecoveredClaims()` to `src/lib/storage/indexeddb.ts` with unit tests in `src/lib/storage/__tests__/prune-storage.test.ts` (commit `75366034`).
- [x] Built `StorageCleanerSection.tsx` with live storage metric cards and 1-click memory cleanup; factored `SubscriptionSection.tsx` out of `ProfileTab.tsx` to reduce file size from 950 to 729 lines (≤ 800 line rule compliance) (commit `a28bdccb`).
- [x] Full test suite (220 files, 1,906 tests) passing; `tsc --noEmit` clean with 0 errors; zero impact on SurveyOS Scan coupling.

---

## Unify Survey Date & Time in Claim Details (Built 2026-10-28 on main)
- [x] Resolved duplicate survey date and time inputs across Spot and Final claims in `src/components/claim/SurveyForm.tsx`.
- [x] Consolidated into a single `datetime-local` input labeled "Date & Time of Survey" across both claim types; removed separate "Time of Survey" and spot-specific "Survey Datetime (Actual)".
- [x] Implemented synchronized updates to both `accident.dateOfSurvey` / `accident.timeOfSurvey` and `spotDetails.surveyDatetime` to maintain 100% backward compatibility.
- [x] Updated `src/components/print/SpotPrintReport.tsx` (headers and section C) to cross-fallback between `spotDetails.surveyDatetime` and `accident.dateOfSurvey` / `accident.timeOfSurvey`, preventing discrepancies or blank spots in printed reports.
- [x] Updated `src/lib/claims/survey-date.ts` with fallback support for spot claims.
- [x] Added unit tests in `src/components/claim/__tests__/SurveyForm.test.tsx` and updated `src/lib/claims/__tests__/survey-date.test.ts`. All 216 test files (1,894 tests) passing; `tsc --noEmit` clean; SurveyOS Scan Android unit tests passing with zero drift.

---

## Estimate View Lenses, Prompt Overhaul & Lean Header (Built 2026-10-28 on main)
- [x] Rewrote `RAW_PROMPTS['estimate']` and `RAW_PROMPTS['final-bill']` in `src/lib/ai/prompts.ts` with Footer-First Deductive Reconciliation, full assessment fields (`part_number`, `hsn_sac`, `quantity`, `unit_price`, `taxable_amount`, `gst_percent`, `total_amount`, `category`), and `_audit` envelope.
- [x] Added `AuditCard` to `AIReviewDialog.tsx` showing tax posture badge, columns detected, reconciliation notes, and warnings. `stripPageTags()` removes `_audit` prior to persistence.
- [x] Added `estimateId` to `AssessmentRow` and auto-derived in `buildEstimateRows()` (`aiDataSlice.ts`).
- [x] Streamlined Assessment tab header into a lean ~36px toolbar, recovering >200px vertical table space; converted `PolicyCheckStrip` into an inline badge chip with popover card.
- [x] Added `EstimateViewSwitcher` lens and `EstimateTallyBanner` above `AssessmentGrid` for multi-quotation filtering and live totals tally without mutating the underlying flat row array.
- [x] Added visual left-border color accents to `AssessmentSectionTable` rows when 2+ estimates exist.
- [x] All 215 test files (1,890 tests) passing; zero regressions. Commits on `main`.

---

## Surveyor feedback round 1 — built 2026-10-27 (on main, not pushed/deployed)

- [x] Closed the last "Fix estimate reading" gap: repeat copies of a row the re-read *changed* are no longer offered as "missing" (88f1ccd1).
- [ ] Owner in-app check on one real claim: all 9 items (see session log 2026-10-27-surveyor-feedback-round-1).
- [ ] Owner: open a UIIC final + bill-check Word download in Word and confirm page breaks.
- [x] Deployed hosting to motorsurveyos-in 2026-10-27 (verified live). Not pushed to GitHub.
- [x] Nav cleanup: hidden Insured Report behind admin gate; removed Learning and Feature Overview tabs (a3ae84a6). Deployed to motorsurveyos-in.

---

## Bill Check Reference Serial Numbers
- [x] Brainstorming & specification approved: `Specs/2026-10-27-bill-check-reference-serial-design.md` (2026-10-27).
- [x] Implementation plan creation & execution following Ponytail design principles.
- [x] Model & Grid: `refSrNo` + `refStatus` on `AssessmentRow`; `baseDocument` + `refColumnTitle` on `BillCheckDetails`.
- [x] Grid UI: Added editable Reference column (`width: 80px`, red italic font) with click-to-rename header and amber dot for ambiguous rows.
- [x] 400-Line Ergonomics: Added "Review Ref Numbers (N)" toggle filter in `BillCheckGrid` to filter down to uncertain/unmatched items without review fatigue.
- [x] Standard Report: Appended Reference column on far right of section 9 (`width: 4.5%`, deducted from particulars; currency widths preserved); subtotal rows use merged trailing span to avoid whitespace waste; header customizable (`refColumnTitle` or defaults to `Bill No.` / `Est. No.`).
- [x] UIIC Report: Appended Reference column as 13th column in `buildUIICBillCheckHTML`; red italic font; all sections and subtotals aligned to 13 columns; UIIC regular final report unaffected (12 columns preserved).
- [x] Automated matching: `applyFinalBill` extracts `srNo` from invoice lines and tags matched estimate rows with `refSrNo` and `refStatus` (`clean` vs `ambiguous`).
- [x] Unit Tests: Created `src/lib/reports/__tests__/bill-check-ref-sr-no.test.ts` (10 tests passing); updated existing column span tests; 36 report test files (348 tests) passing; `tsc --noEmit` clean.

---

## Bramha — Next Steps (Phase 2)

- [ ] **Admin Simulator UI** — hidden admin page to run test RAG queries against `bramha_memories` and tune prompts
- [ ] **Fraud detection UI** — query `bramha_memories` by policyNumber/vehicleRegistration to flag repeat claimants
- [ ] **Hotspot map** — aggregate `placeOfAccident` field from `bramha_memories` and display on map
- [ ] **Node.js runtime check** — `functions/package.json` already declares `"node": "22"`; confirm in the Firebase console that the deployed functions run on Node 22 before 2026-10-30 (Node 20 decommissioned that day).
- [ ] **firebase-functions upgrade** — current version outdated; upgrade has breaking changes, do carefully

## Reported Bugs

- [ ] **Sign-in loop** — Google Auth completes but returns to landing page; no Drive connection request shown. Needs investigation in auth flow + Drive token handling.

## In Progress

- [ ] **Use phone files — browser checks** (2026-10-25). A **Use phone files** button picks imported phone (`'scan'`) files on Assessment → Upload Estimate, Bill Check → invoice, and the Photos tab (**Phone photos** dialog: grouped, Select all, nothing reaches the sheet without **Add to photo sheet**; already-added photos are disabled). On `main`, **NOT pushed, NOT deployed, not tried in a signed-in browser.**
  - **Owner:** run the "Use phone files" checks U1–U12 in `Sessions/2026-10-25-bring-phone-scans.md`.

- [ ] **Bring phone scans — enable Picker API + browser checks** (2026-10-25). Prime imports SurveyOS Scan zips (from Drive or this computer) with a vehicle check, a phone notes review and Phone files ticks. The Documents tab is cleaned up, and Scan no longer syncs to Drive. All on `main` in both repos, **NOT pushed, NOT deployed, not tried in a signed-in browser.**
  - **Owner/controller one-time step:** enable the **Google Picker API** in `surveyos-v2-antigravity-in`. If the Firebase web key is API-restricted, add the Picker API to it, or set `NEXT_PUBLIC_GOOGLE_PICKER_API_KEY`. Until then, "From Google Drive" falls back to the local chooser.
  - **Owner:** run checks 1–18 in `Sessions/2026-10-25-bring-phone-scans.md`.
  - **Controller:** run the Scan phone checks.
  - A future CSP must allow `apis.google.com`, `docs.google.com` and `www.googleapis.com`.

- [ ] **Claim Details layout — live check** (2026-10-25) — regrouped by document with dates on the right, vehicle type switch, tax/overload/span fixes; commit ea2a9ed6, deployed to motorsurveyos-in 2026-10-25 10:18. **Owner: open one spot, one final and one valuation claim; flip the vehicle switch once; scan an RC and confirm fields fill.** Session log `Sessions/2026-10-25-claim-details-layout.md`.

- [ ] **Surveyor feedback batch — live check** (2026-10-22) — date/time parsing, AI Review evidence viewer, select/unselect all, Rephrase with AI, page jump: all deployed to motorsurveyos-in 2026-10-22 15:54. **Owner: on one real claim, re-read the claim form → check accident date/time, press Rephrase on the cause, click a field in AI Review/Reconciliation and confirm it opens the right page.** Add more of Vikram's paragraphs to `EXAMPLES` in `src/lib/ai/rephrase-cause.ts` when available (3 so far). Session log `Sessions/2026-10-22-surveyor-feedback-batch.md`.

- [ ] **Portal fill extension — multi-portal** (2026-10-16) — **2026-10-17: Stage A done on `main` (v0.4.0: Check page + redesigned card), NOT deployed, card not yet tried in a browser. Next: Stage B on the live NIA portal (owner logs in; Claude in Chrome, read-only). Owner: run the fixture walk-throughs (`extension/README.md`, load `dist/unpacked-dev`) and approve a hosting deploy (map versions moved: NIA 3, UIIC 2).** Earlier: — roadmap `docs/superpowers/plans/2026-10-16-portal-extension-roadmap.md`. Phases 1–2 done on `main` (fcfff741): multi-portal core + **UIIC claim-survey fill**, extension v0.3.0. Hosting deployed to motorsurveyos-in 2026-10-16 (hosted maps NIA v2, UIIC v1 verified live). Extension not tried in a browser. Owner: fixture walk-throughs (NIA + UIIC) on the v0.3.0 zip; Phase 0 in India (NIA + UIIC Stage 0 on closed claims, capture sweep); decide uiicText space-vs-delete. Next code: Phase 3 (NIA tie-ups, needs a spec) or Phase 4 (National Insurance) after captures. Session logs `Sessions/2026-10-16-portal-extension-phase-1.md`, `…-phase-2.md`.

- [ ] **Claim document kit — Phases 1–2** (2026-10-21) — built on `main` (commits 7181ae3c..f510fbae): document types and page labels, per-device fingerprints, free page recognisers, identity checks, portal recipes (NIA non-tieup, NIA KIA tie-up provisional, UIIC), Ready/Check/Missing checklist, upload files in `Portal Upload/`, Review, folder choice, three Documents-tab panels. **NOT deployed, not tried in a browser. Owner: confirm recipe defaults in spec §8(b)–(d). Next: Phases 3–5 (Google Drive online picker, opt-in AI "Guess the rest", extension upload).** Spec `docs/superpowers/specs/2026-10-20-claim-document-kit-design.md`, plan `docs/superpowers/plans/2026-10-20-claim-document-kit.md`.

- [ ] **Phone site capture — phone checks + deploy** (2026-10-03) — P1–P3 deployed to motorsurveyos-in 2026-10-03 (hosting, 93f625b0). Owner: run the phone checklist in `Sessions/2026-10-03-phone-site-capture.md`. Then P4 plan (phone restyle of form tabs + deferred items listed there).
- [ ] **Phase 2-C admin steps + L11** (2026-09-17) — deployed (hosting, 96098c6f). Owner: Admin → Save, then Probe all, review Excluded (L11).
- [ ] **Live check L10** (2026-09-16) — Phase 2-A deployed (hosting, e7c1a997). L10 in `Sessions/2026-09-16-quota-aware-ranking.md`.
- [ ] **Live check L9** (2026-09-16) — Smart Fix deployed (hosting, 56b44714). Run L9 (`npm run dev`, open with `?ai-drop=38`, upload DTC Proforma Invoice-1.PDF as estimate — expect one extra single-page call and a clean dialog).
- [ ] **AI fallback — Phase 1 live checks** (2026-09-16) — code deployed; L0–L8 from `docs/superpowers/plans/2026-09-15-ai-fallback-phase-1.md` Task 14 still to run in the live app with the owner's AQ. + Ollama keys (`?ai-fault=503|429-minute|429-day|429-zero` for induced failures).
- [ ] **AI fallback — Phase 2-B/D** — 2-B discovery + models.dev deprecation filter + persistent NEW detection (no accuracy benchmark — owner rejected); 2-D Profile provider rows with Test buttons, remove surveyor model pickers + legacy `models`/`defaultModel`/`resolveEnabledModel`/`AIControls` picker; consider a fourth `other` tier for non-Gemini non-gemma models. Carried minors in the 2026-09-16 session logs.

- [ ] **IndexedDB memory optimization** — 40 MB photo storage bloat
  - **Plan:** Client-side compression + schema splitting + soft archiving (50 claim limit)
  - **Status:** Planning complete, no code changes yet
  - **Next step:** Implement compression in `src/stores/claim-store.ts`
  - **Key files:** `claim-store.ts`, `src/lib/storage/indexeddb.ts`, `src/types/claim.ts`, `PhotosTab.tsx`

---

## Pending — High Priority

- [ ] Rotate Firebase API key (leaked in git history — see [[Security_Audit]])
  1. Firebase Console → Project Settings → Regenerate Web API Key
  2. Update `.env.local` and `.env.production`
  3. `npm run build && firebase deploy --only hosting`
- [ ] Move Google Drive OAuth token from localStorage to secure storage
- [ ] Add CSP headers to `firebase.json`
- [ ] Sanitize claim text before injecting into AI prompts (H-3)

## Pending — Medium Priority

- [ ] Firebase App Check integration
- [ ] GDPR data deletion endpoint
- [ ] Unit test coverage to 80% (currently 3 test files)
- [ ] Client-side rate limiting for AI extraction (free-tier: 10 RPM gemini-2.5-flash)
- [ ] Session timeout for authentication (currently no expiry)
- [ ] Role-based access beyond active/pending/dismissed
- [ ] Fix profile path — sync.ts writes `profile/main`, AdminDashboard reads `profile/current` (M-4)
- [ ] Firestore field-level validation + doc size limits (M-3)

## Pending — Low Priority / Open Questions

- [ ] Insured Report dialog reads policy images from a dead sessionStorage key (`evidence_<claimId>_policy`, nothing writes it) — falls back to an upload, so it works; switch to the evidence store's blob files.

- [ ] AI PDF page selection — auto-suggest junk pages from the local text layer (heuristic pre-ticking). Follow-up from `docs/superpowers/specs/2026-09-17-ai-pdf-page-selection-design.md` Non-Goals.
- [ ] AI PDF page selection — text-instead-of-image optimisation for digital PDFs (skip rasterizing pages with a clean text layer). Separate investigation, same spec's Non-Goals.
- [ ] AI upload PDF page selection — deployed to motorsurveyos-in 2026-09-17 (d13d28fc). Manual E2E (spec §5) still pending on live site.
- [ ] Should report numbers sync to Firestore for multi-device access?
- [ ] Should Standard and UIIC report formats get parity enforcement?
- [ ] Update ANTIGRAVITY_BIBLE.md (AI model reference is outdated)

---

## Blocked

- (none)

---

## Recently Completed

- [x] Portal fill extension Phase 1 — multi-portal core, v0.2.0 (2026-10-16) — maps chosen by host + exact route, one map per flow in storage (v0.1.0 `map` key migrated), wrong-portal packets refused, controller-less scope lookup, build/test over every overlay. 1424 tests.
- [x] Portal fill extension v0.1.0 (2026-09-21) — NIA non-tieup filler, `extension/`; spec `docs/superpowers/specs/2026-09-20-portal-fill-extension-design.md`. Stage 0 on live portal pending.
- [x] Claim Documents (2026-09-21) + vehicle/insurer folder names, folder scan, one-time tidy-up (2026-09-22/23).
- [x] NIA Assessment Excel generator (2026-09-18) — spec `docs/superpowers/specs/2026-09-18-nia-assessment-excel-design.md`.
- [x] UIIC portal summary panel (2026-08-31) — spec `docs/superpowers/specs/2026-08-31-uiic-portal-summary-design.md`.

- [x] AI upload PDF page selection (2026-09-17) — multi-page PDFs into any AI upload (estimate, final bill, RC/DL/policy, Documents, Sync) get a page picker; unticked pages are never rasterized (zero tokens). `ai-pages.ts` WeakMap carrier, shared `PdfPageGrid`, `needsReview` gate extended. 1239 tests. deployed to motorsurveyos-in 2026-09-17. Manual E2E (spec §5) not run — no credentials in session. Session log: `Sessions/2026-09-17-ai-pdf-page-selection.md`.
- [x] AI fallback — Phase 2-C admin ranked lists + veto (2026-09-17) — schema 2, guard rails, shared `poolFromProbes`, editable limits, tab split. 1222 tests. Session log: `Sessions/2026-09-17-admin-ranked-lists.md`.
- [x] AI fallback — Phase 2-A quota-aware ranking (2026-09-16) — tier + per-key daily budget ordering, Pacific-day ledger, Ollama 1 h rest, Flash reserved for estimates. 1184 tests. Session log: `Sessions/2026-09-16-quota-aware-ranking.md`.
- [x] Smart Fix — missed-row detection (2026-09-16) — serial-gap + printed-gross check, page-targeted gap fill, gross-only second opinion, review-dialog card. Spec/plan `2026-09-16-smart-fix-missed-rows*`. 1150 tests. Session log: `Sessions/2026-09-16-smart-fix-missed-rows.md`.
- [x] AI fallback — Phase 1 (2026-09-16) — Google's AQ. keys broke extraction (fixed 2026-09-15, 7b1ff921); the follow-up redesign makes model choice automatic: every call declares a job (heavy/light/text), a pure ranker orders every reachable model, the loop hops models before keys and never retries a 503 in place (measured: a 503 takes up to 194 s to return). Gemini 429s are classified by `quotaId`; Ollama Cloud's free Gemma 4 is a proxied fallback (measured Δ0.01 % on a 5-page estimate); thinking is off for extraction (2.5 Flash was truncating); a document whose rows don't add up is re-run once on the next model. NVIDIA keys had been leaking to Firestore — stripped and purged. Spec: `docs/superpowers/specs/2026-09-15-ai-fallback-and-job-routing-design.md`; plan: `docs/superpowers/plans/2026-09-15-ai-fallback-phase-1.md`. 1105 tests. Session log: `Sessions/2026-09-16-ai-fallback-phase-1.md`.
- [x] Reinspection fields — sync all RI/print data to Reinspection tab (2026-09-15) — Reinspection tab now captures every field the RI report prints: RI ref, place of survey, RI/authority/estimate dates. Two-way sync with Report No, insurer, offices, accident and survey dates. Photo sheet Report No is session-local (never persisted). RI report drops Date of Report, Survey Ref No, Survey Date. Place of survey fallback: `ri.placeOfSurvey || accident.placeOfSurvey`. Dead fields `ri.surveyRef` and `ri.surveyDate` remain on type for old data but nothing reads them. Session log: `Sessions/2026-09-15-reinspection-fields.md`.
- [x] Salvage — basis and a Bill Check figure of its own (2026-08-21) — the suggested salvage range was struck on the garage's estimate for metal parts, pre-GST, over every metal row including ones the surveyor rejected; new `salvageBasis(rows, lens)` in `src/lib/calculations/salvage.ts` strikes it on allowed metal parts only, at their assessed amount, with each row's own GST. The Bill Check shared the final report's `salvageValue` with no box to change it, so a part the workshop never replaced kept earning salvage the insurer never receives; new optional `feeBill.billSalvage` is bill-check-only — a typed figure wins outright, otherwise `resolveBillSalvage` rescales the final report's salvage by how far the metal basis moved (both directions, never written back to `salvageValue`). One `SalvageInput` component now serves both tabs; the Bill Check tab renders it beside Final Liability. Both bill-check report builders print the resolved figure — the standard builder branches on `mode`, since it serves the Final Survey Report from the same salvage read, and a regression test pins that the filed report never prints a bill-check figure. Every figure is a suggestion; nothing overrides a number the surveyor has typed. Spec: `Specs/2026-08-21-salvage-basis-and-bill-check-salvage-design.md`; plan: `docs/superpowers/plans/2026-08-21-salvage-basis-and-bill-check-salvage.md`. 863 tests passing. Screen behaviour (the box, the carried-over note, the live band) not verifiable without a real login — needs exercising on a live claim.
- [x] Bill Check — the cap, the flags and the estimate figures (2026-08-20) — three parts, ten tasks, deployed. **Estimates:** `calculateAssessmentSummary` summed `estimatePartsBase` over every row but split it by material over allowed rows only, so every summary table printing both showed a heading its own breakdown did not add up to; the `allowed` guard is gone from the split and the Standard builder's private duplicate of that maths is deleted in favour of the engine's. §8 column now reads `Estimated (before GST)`; §9 gained Estimate and Assessed subtotals (its label used to span six columns and swallow them); §8's Billed total ties to the invoice, deducting rejected-but-billed items on one aggregate line. **Cap:** `billCheckAssessed` returns `min(assessed, billedTaxable)` — the bill caps the claim per item, bill-check only, never touching the Final Survey Report. **Flags:** new `bill-check-flags.ts` derives one rule in both directions (billed under over-claims against the insurer, billed over leaves the insured paying), diagnosed by the estimate as the third number; a mark per row opens an in-place explanation, a two-tier banner carries bulk actions, and blocking flags gate printing. `partial` status retired (it changed no arithmetic and compared against the wrong number); `billVerified` added. Spec: `Specs/2026-08-18-bill-check-cap-and-flags-design.md`; plan: `docs/superpowers/plans/2026-08-18-bill-check-cap-and-flags.md`. 836 tests passing. Screen behaviour not verifiable without a real login — needs exercising on a live claim.
- [x] UIIC report — Depreciation Amount column (2026-08-18) — rupee value beside `Part Depreciation` %, in both the UIIC final report and the UIIC bill check item table. Shipped alongside the labour/paint column split ("Part with GST" / "Labour with GST" / Paint) and per-line tax and depreciation throughout.
- [x] Standard Bill Check report + grid alignment (2026-08-18) — new `mode: 'bill-check'` on the Standard Final Survey builder (row projection, no new calculations); Standard | UIIC toggle on the Bill Check tab; `billAllowed` field + AllowanceScopeDialog so a bill-check allowance can't silently rewrite an issued Final Survey Report; PendingRowsDialog blocks printing on unchecked items; MissingRemarkDialog warns (non-blocking) on undocumented rows; Bill Check grid gained Dep%/Net/Price+GST and corrected column labels via a shared `grid-columns.ts`. Spec: `Specs/2026-08-18-standard-bill-check-design.md`; plan: `docs/superpowers/plans/2026-08-18-standard-bill-check.md`. 742 tests passing.
- [x] Fixed UIIC "Repairs As Per Assessment" defaulting to YES with no reinspection on record (2026-08-18)
- [x] Project reorganization and vault restructure (2026-05-21)
- [x] Excel-style grid paste for AssessmentGrid (2026-05-16)
- [x] Pass 2.5 AI enrichment for insured reports (2026-05-15)
- [x] Subscription lifecycle system (2026-05-17)
- [x] Hide/Show financial summary toggle (2026-05-17)
- [x] Dashboard navigation race condition fix (2026-05-12)
- [x] DL expiry reporting fix (2026-05-12)
- [x] GVW/RLW & seating capacity regression fix (2026-05-12)
- [x] Valuation / break-in inspection report (2026-04-26)

---

## Key Decisions (Carry Forward)

1. All 3 spot report formats must stay identical — SpotPrintReport.tsx is source of truth
2. 4 report renderers exist (UIIC, Standard, Word, PDF) — only spot reports have parity enforcement
3. Admin access = `isAdmin` flag OR master UID — prevents lockout if Firestore resets
4. Report numbers are local (localStorage only, not synced, reset yearly)
5. Cloud sync distinction: "Auto Push Files" = photos/docs only; profile backup always syncs
6. Photo Sheet Generation feature MUST be kept (not deleted)
