## 2026-12-12 (Claude Code + Antigravity) — Invoice series switch (NOT DEPLOYED, NOT PUSHED)
- feat(invoices): separate invoice numbering is off unless the firm owner turns it on (`profile.useInvoiceSeries`). Off: no Invoices page, Assign panel or DRAFT; the motor bill prints "Report / Invoice No.", the non-motor bill "Bill / Invoice No" from Bill Ref. Already-issued invoices still print.
- feat(profile): the choice sits in "Report & invoice numbers" with a header pill; team rights hide invoice switches while off.
- test: vitest 478 files / 4,425 tests passed, `tsc --noEmit` and `next build` clean. Prime <-> Scan impact: none. Session: `Sessions/2026-12-12-invoice-series-switch.md`.

## 2026-12-11 (Claude Code) — Claim Check Plan 1: guided mode for Marine (DEPLOYED 2026-12-12 hosting motorsurveyos-in + surveyos.in, admin-only; NOT PUSHED, not browser-tested)
- feat(claim-check): parsers for the NotebookLM answers (facts, doubts, questions, suggestion, section blocks); draft checks (citations, numbers, percent and number words, "we observed" needs a Seen note, locked sections); the two NotebookLM messages; apply and confirm of the suggested origin / loss / outcome.
- feat(claim-check): Firestore `users/{uid}/nonMotorClaims/{claimId}/claimChecks/{runId}`; Guided steps and review screen at `?view=check` (Marine only); first-run privacy notice.
- test: print snapshot locked and unchanged; both real trials run through the parsers and checks (`docs/ideas/marine-gemini-trial/04-parser-check.md`). `tsc --noEmit` clean; vitest 478 files passed, 1 skipped / 4,380 tests (after review fixes `a22eb1dc9`, `2fd6b79df`, `a273e096b`); eslint on the new folders: only the existing ClaimEditor `react-hooks/refs` error. Prime <-> Scan impact: none. Session: `Sessions/2026-12-11-claim-check-guided-mode.md`.
- feat(claim-check): shown to admin accounts only while the owner tries it (1798ee72e); drop the isAdmin condition in `DepartmentNav.tsx` and `ClaimEditor.tsx` to release.

## 2026-12-09 (Claude Code) — Slow load and storage: remaining causes (DEPLOYED 2026-12-09 hosting to -in, PUSHED, not browser-tested)
- perf(sign-in): Firestore reads at sign-in start together; session write not awaited; profile read once, not twice.
- perf(claims): cloud badge, claims list, delta push, pull merge, flush and Drive backup no longer read every claim with its photos (`getClaimStamps`, `getClaimsWhere`; `saveClaim` sends the saved claim and a per-tab message).
- perf(startup): landing page loaded only when signed out.
- fix(storage): recovered copies after a sync conflict leave out photos (live claim keeps them); max 3 per claim.
- feat(storage): Storage Cleanup shows MB; Shrink old photos; Remove old data from other sign-ins.
- Skipped: Firestore persistent cache (adds storage); Drive queue shrink (files still due to Drive).
- test: `tsc --noEmit` clean; vitest 463 files passed, 1 skipped / 4,195 tests. Prime ↔ Scan impact: none. Session: `Sessions/2026-12-09-slow-load-and-storage.md`.

## 2026-12-08 (Claude Code) — Owner's issue list: bigger previews, one-page non-motor fee bill, logo, lighter start, storage (DEPLOYED 2026-12-08 hosting to -in, PUSHED, not browser-tested)
- feat(previews): Report Center, fee bill / re-inspection panel, floating preview, photo sheet and annexure previews fill the screen height and open at whole-page zoom (`aec89a603`).
- feat(non-motor): fee bill typed on the page; invoice number assigned from the page; extra charges (saved for next time), deductions before GST, note (`fbb58b8cb`, `2e3a59598`).
- feat(profile): logo printed left of the name on every letterhead, synced like the stamp (`fac4e6aff`).
- fix: review fixes — saved Invoice To no longer overwrites typed edits, zero rows don't print, bill never below nil, letterhead images must be plain base64 (`a58b5e3dc`).
- perf(startup): ExcelJS and pdf-lib off the first page; first-load JS 3.61 → 2.23 MB (`7882c29ca`).
- fix(storage): Drive downloads kept at upload size; service worker drops old deploys' chunks (`ac9601861`).
- test: `tsc --noEmit` clean; vitest 461 files passed, 1 skipped / 4,186 tests. Prime ↔ Scan impact: none.

## 2026-12-07 (Claude Code) — Departments own their pages, invoices follow the place (DEPLOYED 2026-12-07 hosting to -in incl. fixes b30bfd49a, NOT PUSHED, not browser-tested)
- feat(invoices): the Invoices list follows the department picker's place. All = every invoice; Motor = motor invoices only; a department = that department's invoices only, found by its claim ids from `listNonMotorClaims`. On `/` the place is motor when lastPlace is Motor, else all. Heading "Invoices" / "Motor invoices" / "{Dept} invoices". Totals and the Excel register use the filtered rows. A failed department claims load shows "Could not load {Dept} claims." with Retry. No invoice data or Firestore rules change.
- feat(shell): department pages own Claims and Invoices. Sidebar group labelled with the department name; Claims → `/w/{dept}/`, Invoices → `/w/{dept}/?tab=invoices` (Workspace renders InvoicesTab with place={dept}). Payment Reconciliation is not on department pages. Current item has `aria-current`. Profile and Settings still go to `/?tab=<id>`. Not-allowed page says "Back to Claims".
- feat(shell): without the Motor module, `/` hides the motor stat cards, motor table, archived toggle and motor New claim; the other-departments list shows under the heading "Claims". Sidebar hides motor New claim and Open claim, the claim badge, the claim/output groups and Payment Reconciliation.
- Commits `514fb2697`, `25e034e8f`, `db5e9e7db` on main. Prime ↔ Scan impact: none.
- Parked (cosmetic / test-only): Claims not highlighted when tab=invoices without the invoicing module; empty state "No departments are turned on" untested.

## 2026-12-06 (Claude Code) — One app shell (DEPLOYED 2026-12-07 hosting to -in, NOT PUSHED, not browser-tested)
- feat(shell): sidebar labels "Dashboard" → "Claims" and "Survey Fees Bill" → "Fee bill", new "FIRM" group. AppTab IDs and URLs unchanged. Motor-only people see only the label change.
- feat(shell): `DepartmentPicker` replaces the `DepartmentSwitch` strip (button with `aria-expanded`, in-place list of links, `aria-current="page"`, Esc returns focus). Places helper `src/lib/navigation/places.ts`.
- feat(shell): Sidebar `current` prop and department mode in `DepartmentNav.tsx` (Firm and Settings links to `/?tab=`; This claim: Report and Fee bill; New claim dialog portalled to body). Leaving a dirty non-motor claim asks "Changes are not saved yet. Leave anyway?" first.
- feat(shell): `/w/{dept}` pages render inside the shell; ClaimEditor view comes from `?view=fee`; dirty flag published to ui-store `nonMotorDirty` (not persisted).
- feat(shell): "All departments" on the Claims screen with an "Other departments" list (`OtherDepartmentsList.tsx`); persisted ui-store key `lastPlace` (default `all`) and landing hook `useLandOnLastPlace.ts`.
- Earlier today, separately: clicking an invoice on the Invoices screen opens its claim's fee bill (`16cbcd97f`).
- Commits `e6450cc04`..`f8190794e` on main (8 commits). test: `tsc --noEmit` clean; vitest 459 files passed, 1 skipped / 4,118 tests passing. Prime ↔ Scan impact: none.

## 2026-12-06 (Claude Code) — Staff rights, Piece 3 (DEPLOYED 2026-12-06 with invoice restyle + grey fixes — hosting + firestore:rules on -in; NOT PUSHED, not browser-tested; fix wave 7c91e3fb7)
- feat(rights): admin sets a module ceiling per firm (`allowedModules` on the profile, admin-only; missing = everything). The owner sets per staff member: modules, `canAssignInvoice`, `canCancelInvoice`, `seesEarnings` on `team_members/{email}`. The firm-wide hide-earnings toggle is gone from Team management (old `hideEarnings` still decides the default). Rules: staff need `canAssignInvoice` to issue and `canCancelInvoice` to cancel (ownership checked against `firmOwnerUid`); the module ceiling is UI-only.
- UI: sidebar, invoices and earnings follow the rights; departments and Motor New claim follow the ceiling and the staff modules ("{Dept} is not part of your plan.", "Motor is not part of your plan.", Profile switch off and disabled with "Not in your plan"; `enabledDepartments` is never rewritten, no data deleted). Existing motor claims stay openable. DepartmentSwitch omits the Motor link without the motor right.
- Also in this piece: non-motor claims are read and saved in the firm workspace, so staff share them (`0448e0d32`).
- Commits `88ea9044e`..`be218eeb2` plus the Task 7 commit. Earlier unpushed, undeployed commits on top of the 2026-12-06 deploy: invoice restyle `be091587e`, theme greys `58c943802`.
- DEPLOY NEEDS hosting AND `firestore:rules` on `surveyos-v2-antigravity-in`. Rights changes reach a signed-in staff member at their next sign-in; the rules apply at once.
- Prime <-> Scan impact: none (Scan never reads rights, `team_members` or `nonMotorClaims`).

## 2026-12-06 (Claude Code) — Invoices, Piece 2 (DEPLOYED 2026-12-06 to -in with hosting + firestore:rules, NOT PUSHED, not browser-tested)
- feat(invoices): one invoice series `invoice` on the shared counter; invoice docs at `users/{firmUid}/invoices/{autoId}`; Assign invoice number on the motor and non-motor fee bills (first / new-FY number prompt, duplicate and offline handling, bill-to, GSTIN note, cancel with reason); fee bills print the number (unassigned prints DRAFT); firm-wide Invoices screen (sidebar "Invoices", hidden for restricted team members like Payment Reconciliation) with FY / month / status filters, totals of issued only, and Excel register `Invoices_FY{label}.xlsx` (GSTR-1 style columns). Task 7 files: `InvoicesTab.tsx`, `register-xlsx.ts`.
- Final-review fixes `20d8b5ac7`: equal CGST/SGST halves (paise), motor Bill Date follows the invoice, offline and loading guards, preview print refreshes the invoice. Deployed with Piece 1 on 2026-12-06 (hosting + firestore:rules, surveyos-v2-antigravity-in); live chunks checked on surveyos.in. Owner check pending.
- Prime <-> Scan impact: none (Scan's notes export writes `feeBill.*` per field; the new optional `feeBill.billTo` is not in its table and Prime's `updateFeeBill` merges per key).

## 2026-12-06 (Claude Code) — Shared report-number counter, Piece 1 (DEPLOYED 2026-12-06 with Piece 2, NOT PUSHED, not browser-tested)
- Task 4 commits `e90f0812f` (set next number for the whole firm) and `db32a9814` (ignore a late counter read after the firm changes). Final-review fix, this commit: fix(numbering): fail fast offline (no 8-10 s freeze; Create shows "Getting number…", Cancel disabled meanwhile), wand skips the update with a toast if the claim changed during the wait, clearer restart note in the Next number card (this commit).
- feat(numbering): report numbers (spot and final) come from one counter per firm at `users/{firmUid}/counters/{series}`, taken in a single transaction, so team members and devices no longer hand out the same number. Pure logic `next-number.ts` (`af296ea75`), counter `counter.ts` (`e48bed06c`), callers use it (`8e6af9f8b`), guard against taking a number twice on a double-click and a toast when signed out (`afe5e3f2c`).
- feat(numbering, Profile): "Next number" card (`NumberSeriesSection`) with a spot and a final row: prefilled from the counter, Save sets what the next report gets for the whole firm; note when going backwards; preview of the number after the typed one ("After that: ..."). Failures show a message, never silent.
- fix(spot): the spot report prints the claim's report number, not a stale copy (`6111e20a9`, DEPLOYED 2026-12-06).
- Prime <-> Scan impact: none. Piece 1 deployed 2026-12-06 with Piece 2.

## 2026-12-05 (Claude Code) — Site video, both apps (NOT DEPLOYED, NOT PUSHED, not phone-tested)
- feat(video, Scan): film with the phone's own camera app (no length limit, no new permission). The stamp is stored as data. At send, Scan makes a small 720p file with date, time and place burned in; the phone's sound is kept unless the surveyor switches it off for that video, and then it is removed. Sent to the claim's Drive folder `Videos/` as `Spot|Final|RI Video N.mp4`. Wi-Fi only unless "Send now"; per video choice incl. keep on phone only; Drive mode must be Full. Manifest `_surveyos-scan.json` gets an additive `videos` key (sent videos only). Scan commits `4debdfb`..`9bdf66c`.
- feat(video, Prime): reads `videos` into `claim.phoneVideos`; Videos card on the Photos tab; the play button opens the Drive file. Prime never downloads, prints or uploads videos; they are not read by AI and not in the report, photo sheet, zip export or portal uploads. Prime commits `f9efc8bab`..`5c1af1306`.
- docs: privacy page, `scan-privacy.html`, Play Data safety table (Videos: collected, in the user's own Drive, not shared), and both CLAUDE.md coupling lists now name the `videos` key and `Videos/` folder.
- HDR clips are converted to normal colour; that needs Android 10+, and older phones show "Couldn't prepare this video" for an HDR clip. APK grows about 270 KB (Media3). Encode time and file size: to measure on the owner's phone.
- Owner phone checks still to do: Video button opens the camera app, a 5 min clip comes back with the right length, the long-press camera pick is remembered (incl. "Phone's camera (default)"), cancel saves nothing, numbering (Final Video 1 after two Spot videos); player shows the stamp with a ticking clock, Change time / No Date / No Stamp work, sound switch works, delete warns about the only copy; the send sheet choice sticks; Wi-Fi-only waits on mobile data and Send now sends; editing after send updates the same Drive file; Drive not Full says so; Try again after a failed prepare; final file readable (number plate at 2 m), portrait stays portrait, HDR phone colours look normal, cancel leaves no half file; then open the claim in Prime and check the Videos card and play button.
- SurveyOS Scan impact: this is the Scan feature itself; manifest `videos` key and `Videos/` folder are the contract (see Scan `docs/handover/`).

## 2026-12-05 (Claude Code) — Walk-round: no silent misses (DEPLOYED 2026-12-05, hosting only; live chunk 0znd73gxevsp0.js on motorsurveyos-in.web.app and surveyos.in)
- fix(walkround): asking Drive for the recordings retries once after 2 s; if it still fails, a toast that stays ("Couldn't get the walk-round recording from Drive." + Try again) instead of silently showing no recording. A failed ask no longer also says "No notes or documents found".
- fix(walkround): an empty answer from Gemini (no transcript) is now an error with Read now, never cached and never marked applied as "nothing new". Unapplied empty cache entries are read again.
- Files: `FromPhoneButton.tsx`, `RecordingReviewDialog.tsx`, `walkround-read.ts` + tests. test: documents/scan-import/claim 31 files / 264 tests passing; `tsc` clean. Not deployed, not pushed, not browser-tested. SurveyOS Scan impact: none (manifest and recordings unchanged).
## 2026-11-22 (Claude Code) — Non-motor departments Plan 1: foundation + Marine (DEPLOYED 2026-11-22, hosting only; live chunk 05xx0coz0~zeo.js on motorsurveyos-in.web.app and surveyos.in)
- feat(non-motor): department registry and types; ordered money chain with movable gross-assessed marker; GIPSA fee bill (min 3,000, Marine 9,000/visit, IGST/CGST+SGST/none); Marine template; `users/{uid}/nonMotorClaims` storage; Profile Departments toggle; sidebar department switch (hidden for motor-only); `/w/[dept]/` workspace; report page edited in print shape + print through shared shell; fee bill page + print.
- Commits `834a1b0c`..`15cddc9f`. test: vitest 3,870 passing; `tsc` clean; build OK. Motor files unchanged. Not deployed, not pushed, not browser-tested. SurveyOS Scan impact: none (547/547).

## 2026-11-22 (Claude Code) — Light claim list, Mark done, green scanned docs (DEPLOYED 2026-11-22, hosting only; live chunk 0wxuk54n8.bwf.js on motorsurveyos-in.web.app and surveyos.in)
- feat(dashboard): claim rows restyled to the app's light theme: 15px vehicle no + parties line, stage pill (amber when on you, grey otherwise) with owner word for screen readers, days pill (amber late / red overdue). No table header, no sideways scroll; flex-wrap stacks on phones. Group headings get icon + count. Selected chip is amber. Open saved button and its tour step removed (sidebar keeps it).
- feat(progress): `stepsDoneAt` (step id -> ISO) on the claim; `claimProgress` treats a hand-marked step as done. Sidebar "Mark done" marks the current step, toast has Undo. Hold box reads "On hold because…" (any text still puts the claim On hold on the dashboard).
- feat(documents): "x / y scanned" bar removed; scanned cards use the success green (border, icon tile, pill, hint).
- Commit `a9168472`. test: affected 21 files / 146 tests passing (full run otherwise green); `tsc --noEmit` clean; Scan `:app:testDebugUnitTest` exit 0. Not browser-tested, not pushed. SurveyOS Scan impact: none (styling; `stepsDoneAt` is Prime-only).

## 2026-11-21 (Claude Code) — New claim from phone, dashboard grouped by stage (DEPLOYED 2026-11-22, hosting only; live chunk 0sa.pm51-8dt6.js on motorsurveyos-in.web.app and surveyos.in)
- fix(progress): removed the "Documents verified" step (all 7 flags had to be YES/N.A., and new claims start at NO, so every claim said "Waiting: Documents"). Final now 10 steps, spot 8. `documentVerification` and the checklist stay for the UIIC report.
- feat(new-claim): the dialog lists Phone Scans folders no claim uses (`unlinkedPhoneFolders`), read-only (`findRootFolder` + `loadDriveIndexStrict(root)`, never creates the root). Tap or single typed match picks it ("Don't use" declines); create hands it to `FromPhoneButton.handleSelectFolder` via ui-store `pendingPhoneFolder`. From Phone removed from the Fees tab.
- feat(dashboard): `claimStage()` (`src/lib/claims/stage.ts`) maps the next step to owner (you/garage/insurer/held/done), label and days; urgency limits you 3/7, garage 7/15, insurer 30/60. New `ClaimsTable` + `ClaimRowMenu` (native `<details>`, bottom sheet below md) grouped by owner with chips (On you, Garage, Insurer fee + outstanding, Overdue); courier date, portal, fee, complete, archive, restore, delete moved into the menu. Hero and 4 stat cards removed; Dashboard.tsx 810 → ~548 lines.
- Commits `c3305e56`..`fa1c813a`. test: vitest 421 files passed, 1 skipped / 3,778 tests; `tsc --noEmit` clean. Not deployed, not browser-tested, not pushed. SurveyOS Scan impact: reads folder name + claimId only, no contract change.

## 2026-11-21 (Claude Code) — OIC Excel: disposal parts depreciated before the disposal % (NOT DEPLOYED)
- fix(oic): the OIC assessment Excel entered a disposal part at price x disposal %, skipping age depreciation (metal 10,000, 40% dep, 50% disposal: 5,000 instead of the report's 3,000), so the Excel disagreed with the step-3 initial loss figure. Now depreciated at the row's real rate first, as the report, NIA and UIIC do; still sent at 0% so OIC does not depreciate it twice. Nil-dep and hand-set 0% rows unchanged.
- Checked alongside: NIA Excel already right (IMT-23, hand-set rates, disposal); standard report (NIA/OIC/NIC) prints no headline Depreciation figure; amount-in-words fix is shared. NIC has no portal code yet (asked owner what the portal takes).
- Files: `src/lib/reports/oic-assessment-excel.ts`, `src/lib/reports/__tests__/oic-assessment-excel.test.ts`. test: reports/portal/dialogs 70 files / 665 tests passing. Full-suite failures at the time were only in another session's in-progress files (dispatch, sidebar). Not deployed. SurveyOS Scan impact: none.

## 2026-11-21 (Claude Code) — Claim progress: one completed flag, step marks, courier dates, Next button (NOT DEPLOYED)
- fix: header Mark completed and dashboard Mark completed now both set `completedAt` + `isCompleted` and sync to Scan (header-complete used to leave reports printing as draft and archive blocked).
- feat: `claimProgress` step table per survey type (`src/lib/claims/progress.ts`); print records `printedAt` (`src/lib/claims/printed.ts`, `auto-file-report.ts`, spot react-to-print); dispatch helpers and claims-list progress summary (`src/lib/claims/dispatch.ts`, `useClaimsLoader`); dashboard row progress, courier date, portal tick (`ClaimRowProgress`); batch courier date (`CourierBatchBar`); sidebar tab marks, waiting line, hold note (`SidebarClaimProgress`); "Reinspection needed" tick (`ReinspectionTab`); Next button (`NextTabButton`).
- Commits `711e0b27`..`23becae0`. test: vitest 415 files passed, 1 skipped / 3,731 tests passing; `tsc --noEmit` clean; Scan `:app:testDebugUnitTest` BUILD SUCCESSFUL. Not deployed, not browser-tested, not pushed. SurveyOS Scan impact: none.

## 2026-11-21 (Claude Code) — UIIC portal figures, page-1 Depreciation, amount in words (NOT DEPLOYED)
- fix(uiic-portal): the United India portal entry boxes (Assessment grid -> UIIC summary, and the extension packet) put IMT-23 parts in at full price; the portal has no IMT-23 field, so its net parts total did not match and it blocked submission (MH40BG5830, MOTOR/929/2026: ~17,506 too much before depreciation). Boxes now use the post-IMT-23 basis (`effectiveAssessed`). Rows with a surveyor-set rate (`0%*`, any depOverride) go to the Nil box at their net, because the portal would apply its own fixed rate to them.
- fix(uiic-report): page-1 "Depreciation" (Final and Bill Check) and the Final Report parts SUB TOTAL depreciation cell counted every disposal row's whole basis as depreciation (5,31,777.58 instead of 2,83,777.58). Now the depreciation actually taken, row by row.
- fix(words): `numberToWords` truncated 639999.9999 to "...NINE HUNDRED NINETY NINE" under a printed 640000.00. Rounds to paise first, then drops paise. Every report uses it.
- Files: `src/lib/calculations/uiic-portal-summary.ts`, `src/lib/reports/uiic-final-builder.ts`, `src/lib/calculations/utils.ts`, tests in `uiic-portal-summary.test.ts`, `imt23-uiic-report.test.ts`, new `number-to-words.test.ts`.
- test: vitest 409 files / 3,689 tests passing. `tsc --noEmit`: one error, in the in-progress claim-progress test (not this work). Not committed, not deployed, not browser-tested. Known limit: the portal rounds each box after depreciation, so a whole-rupee box can still leave the portal total 1 rupee off; the existing rounding note covers it. SurveyOS Scan impact: none.

## 2026-11-21 (Claude Code) — Parser reads split short amounts (Tata-style estimates) (DEPLOYED TO PRODUCTION)
- fix(parser): a digital Tata-style estimate (`Estimate for parser.pdf`, 137 rows, Gross 276,332.18) was declined. Its narrow "Taxable Amt" column makes pdf.js split numbers over two lines (`265.2`/`5`, `13,76`/`4.41`); `repairNumbers` only joined longer forms, so 99 taxable amounts were garbled and no GST rate could be settled. It now also joins a short one-decimal number and a number ending in a two-digit comma group, when the tail sits at the same x (within 1.5 pt) and under 10 pt below. Parts 99, labour 27, painting 11 now tie to the printed totals with no AI call.
- Commit `dbedb54f`. Files: `src/lib/ai/row-parser.ts`, `src/lib/ai/__tests__/row-parser.test.ts`. Deployed to `motorsurveyos-in` + `surveyos-v2-antigravity-in` (hosting only); live chunk `0g~gr05ml6mkh.js` contains the new rule on both motorsurveyos-in.web.app and surveyos.in.
- test: vitest `src/lib/ai` 60 files / 650 tests passing. Parser corpus: 28 other real PDFs identical before and after. Not browser-tested.
- Known limit: two values within 10 pt of each other in one column, in a layout not in the corpus, could be joined wrongly. A wrong join should fail the printed-total tie and fall back to AI. SurveyOS Scan impact: none.

## 2026-11-21 (Claude Code) — Parser-miss samples: keep declined digital bills for review (NOT DEPLOYED)
- feat(parser): when the row parser declines a genuinely digital estimate or final bill (every page has a text layer), the PDF is written to Firestore `parserSamples/{sha256}`, with pieces in `parserSampleChunks` (≤900,000 bytes each, ≤6,000,000 bytes per file, was 8 MB: Firestore 10 MiB request limit). Scanned/image PDFs and forced Text mode on a scan are never sent. Silent to the surveyor; failures are swallowed. Re-sending the same file is denied (create-only), and the browser remembers sent ids (localStorage `surveyos.parserSamplesSent`, last 200) to skip them. Deploy firestore rules FIRST, then hosting. TTL deletes typically run within ~24 h after expireAt, sample and pieces separately. Team members send only if their own profile is active/trial.
- rules: create by active/trial accounts only; pieces must arrive in the same batch as their sample; admin read and delete only; no updates.
- admin: Dev Notes → "Bills the parser couldn't read" card. Download asks for a save location first, then saves, and deletes the sample and its pieces only after a confirmed save.
- Commits `38bda1cf`, `ea14609f`, `06eeb1bc`, `82ac0a9b`, `83e9acbb`, `d93022ba`. Files: `src/lib/ai/parser-sample.ts`, `src/lib/ai/parser-first.ts`, `src/lib/ai/processor.ts`, `firestore.rules`, `src/components/admin/ParserSamplesCard.tsx`, `src/components/admin/tabs/DevNotesTab.tsx`.
- Not deployed. TTL not on. Open DPDP item: silent collection with no notice to the surveyor; Terms/Privacy line not added. SurveyOS Scan impact: none.

## 2026-11-21 (Claude Code) — Photos from Drive now saved to the vehicle folder (DEPLOYED TO PRODUCTION)
- fix(photos): the Photos tab "Check Google Drive" button and the new-photos-on-Drive banner added photos to the claim only, never to the PC folder (surveyor complaint "only documents reach the folder"). `downloadDrivePhotos` now also saves damage photos through the sink into `Damage Photos/`; photos already in the folder (same Drive file id, e.g. from From Phone) and document photos (`doc_` names) are not written. No folder yet → the folder window asks.
- Not changed (owner's call): From Phone still skips photos the phone has sent but not yet listed in its manifest; Prime's "Damage Photos" vs Scan's "Final Photos" folder name.
- test: vitest 405 files / 3,643 tests passing; `tsc --noEmit` clean. SurveyOS Scan impact: none.

## 2026-11-21 (Claude Code) — One folder window for every claim (DEPLOYED TO PRODUCTION)
- fix(storage): one way to set a claim's folder. The New Claim window's own "Claim Local Folder" picker (saved the pick as is, no vehicle folder) is removed; Create now opens the one folder window (`ClaimFolderPromptHost`, mounted once in Dashboard, opened by `askForClaimFolder`). From Phone and the Documents tab use the same window instead of their own copies.
- fix(documents): a save with no claim folder is no longer silent. The sink keeps it in memory, opens the folder window, and writes it once a folder is chosen; Skip shows a red "NOT saved to your PC" (once per claim, then on each save, never re-asking). Phone/Firefox unchanged.
- fix(storage): deleting a claim (here or from another device) also deletes its `claim-handles` record, so IndexedDB does not fill with dead claims. Waiting saves are memory-only.
- test: vitest 404 files / 3,642 tests passing; `tsc --noEmit` clean. SurveyOS Scan impact: none.

## 2026-11-21 (Claude Code) — Reports filed once, Drive keeps one copy, phone download progress (DEPLOYED)
- deploy: `e6d189b1` built and deployed to `motorsurveyos-in` (`surveyos-v2-antigravity-in`); live chunk `0uxh_zv550zuy.js` HTTP 200 on surveyos.in, contains the new progress text.
- fix(documents): each report and the photo sheet are filed ONCE in the vehicle folder, under the vehicle-first name (`MH12AB1234_Final_Survey_Report_1.pdf`, `MH12AB1234-Photo-Sheet.pdf`), through the one folder writer (`FolderInput.keepName`). The direct second write in `auto-file-report.ts` is gone. The printed PDF still replaces its HTML; a reprint (DRAFT → FIN-001, or a same-size correction) replaces the old file; an old vehicle-first file left by the previous code is taken over, not duplicated. (`d546d86f`, `4f0ed039`, `2f134c36`)
- feat(documents): new doc types `photoSheet` ("Photo Sheet") and `valuationReport` ("Valuation Report"); the photo sheet is no longer filed as a damage photo, the valuation report no longer as "Final Survey Report". Both hidden from Ask for documents. `billCheckFileName` → `..._Bill_Check_Report_...`. (`2ccc3691`, `975ab899`)
- fix(documents): a second laptop recognises the vehicle-first names on a folder rescan; surveyors' own files ("Towing Fee Bill.pdf") are not mistaken for reports (fallback only for `_`/`-` names, whole words). (`2f134c36`)
- fix(drive): the Drive mirror replaces the same-name file (PATCH, newest first, never DELETE) instead of adding a copy per print; the printed PDF is now backed up to Drive too. (`26fec396`, `f09fe510`)
- fix(scan-import): From Phone shows "Bringing phone files: 3 of 12" and stops without saving or moving anything if another claim is opened mid-download; the older one-root-folder setup no longer asks for a claim folder each time. (`27405d19`, `f09fe510`)
- test: vitest 403 files / 3,641 tests passing; `tsc --noEmit` clean. SurveyOS Scan impact: two enum lines in `PrimeContract.kt` + `docs/handover/prime-photo-sheet-valuation-types.md` (Scan `2d9ad28`); `:app:testDebugUnitTest --rerun` BUILD SUCCESSFUL, PrimeContractTest 10/10. Not browser-tested.

## 2026-11-20 (Claude Code) — Phone scans now save into the vehicle folder
- fix(scan-import): `importScanFiles` checked only the old one-root folder, so with a per-claim folder every phone import stopped at "needs-folder": nothing downloaded, no folder made. It now uses the claim's own folder first (`getClaimFolderHandle`), the root folder second.
- fix(storage): `pickClaimFolder` makes the vehicle folder (`MH 12 AB 1234 - NIA`) inside a general pick such as `D:\Claims`, so claims never land loose together. A picked folder whose name has the vehicle number is used as is. Fixes all three pickers (prompt dialog, header button, storage popover).
- fix(scan-import): files on Drive without `_surveyos-scan.json` (Scan uploads it last) now say "The phone is still sending files to Drive" instead of "No phone files"; nothing half-sent is imported. Handover step 1c (invent a manifest) not built, by owner's choice.
- RC/DL/Policy/Estimate source: no new dialog. Once a phone import works, the existing "From phone — click to read" card line and "Use phone files" buttons read from the vehicle folder. Handover step 4 not built (ponytail, owner's choice).
- test: vitest 401 files / 3,627 tests passing; `tsc --noEmit` clean. SurveyOS Scan impact: none (manifest, folder layout and naming unchanged).

## 2026-11-20 (Antigravity) — Phone Scan & Claim Storage Workflow (DEPLOYED TO PRODUCTION)
- deploy: built with `npm run build` (25/25 static pages) and deployed to Firebase Hosting (`surveyos-v2-antigravity-in`, site `motorsurveyos-in`, custom domain `https://surveyos.in`). Live chunk `05htj_w4kba-j.js` verified via `curl.exe` with HTTP 200.
- feat(reports): auto-file all deliverables (Final Survey Report, UIIC Final, Reinspection Report, Valuation Report, Spot Fee Bill, Bill Check, Photo Sheet, NIA Excel) into the connected vehicle folder (`saveReportToClaimFolder` in `src/lib/reports/auto-file-report.ts`) with background Google Drive mirror and Executive Platinum toast feedback. (commit `f8d32cd8`)
- feat(storage): implement Choice 2 per-claim local PC folder selection gate in `ClaimFolderPromptDialog.tsx` and `claim-folder-store.ts`, prompting surveyor to assign their preferred directory per vehicle (`MH 12 AB 1234`) and auto-resuming pending phone scan imports upon selection. (commit `07a25e3f`)
- feat(documents): completely eliminate the confusing 3-option modal from `FromPhoneButton.tsx`, directly opening the surveyor-friendly `PhoneFolderPickerDialog` with direct folder import support (`explicitFolderId` in `drive-source.ts`). (commit `54866ce4`)
- fix(scan-import): harden Drive scan folder inspection error handling in `drive-notes.ts`, filter subfolders from item counts, and bound relative time calculations against clock drift. (commit `48bd115d`)
- feat(scan-import): enrich Google Drive phone scan folders with live relative timestamps ("5 mins ago", "Today at 3:15 PM"), item counts (photos, documents, field notes readiness), and eliminate all raw `.json` / manifest jargon from `PhoneFolderPickerDialog.tsx`. (commit `7ff6cb21`)
- fix(documents): enforce SHA-256 content deduplication on multi-file photo saves (`damagePhotos`, `spotPhotos`) in `src/lib/documents/folder.ts`, preventing duplicate numbered files (`Damage Photos 2.jpg`) for identical photo bytes. (commit `9662ee31`)
- test: vitest 401/401 test suites passing, 3,623/3,623 unit and integration tests passing (100%); `tsc --noEmit` 0 errors. SurveyOS Scan drift: verified 0 drift.

## 2026-11-20 (Antigravity) — SurveyOS Scan Field Usability, Continuous Camera, Swipe & Sync Fixes
- feat(capture): added continuous field camera capture in `PhotoCapture.kt` and `ClaimScreen.kt` for site inspections; automatically re-launches camera on `RESULT_OK` until surveyor backs out.
- feat(claim): added direct auto-save for targeted scans in `ClaimScreen.kt`, eliminating redundant "Save as Policy" confirmation screen.
- feat(photos): implemented full-screen horizontal swipe navigation and `X of Y` counter pill in `PhotoViewer.kt` using Jetpack Compose `HorizontalPager`.
- feat(claim): synchronized top photo stage filter chips (Spot, Final, RI) with camera capture destination `ClaimVisit.kind` in `ClaimScreen.kt`.
- fix(drive): fixed `TextSync._state` staying `null` on up-to-date passes, persisted `last_sync_at` across restarts, and displayed `Last synced: [time]` in `DriveBackupSection.kt` and `HomeScreen.kt`.
- feat(settings): restructured uniform `SettingsScreen.kt` into 6 Material 3 `SettingsCard` containers with vector category icons, and moved licences text to a dialog.
- test: `SurveyOS Scan` `./gradlew :app:testDebugUnitTest :app:assembleDebug` passed 100% (46/46 tasks); `SurveyOS Prime V2` `npx vitest run` passed (3,593/3,593 tests); `tsc --noEmit` clean. Prime ↔ Scan drift: 0.

## 2026-11-20 (Antigravity) — Deterministic Zero-AI Remittance Parsers (DEPLOYED TO PRODUCTION)
- feat(reconciliation): implemented deterministic zero-AI regex parsers in `src/lib/reconciliation/deterministic-parsers.ts` for Axis Bank CMS (`Straight2axis@axis.bank.in`), UIIC automated emails (`policy.noreply@service.uiic.co.in`), and New India Assurance tabular notices (`NIAHO@newindia.co.in`). Runs in <1ms with 0 token consumption.
- feat(reconciliation): wired deterministic short-circuit and digital PDF text-layer extraction (`pageTexts`) in `src/lib/ai/payment-advice-extractor.ts`. Bypasses image rendering and AI calls for digital PDF and text remittances.
- feat(reconciliation): added non-financial text heuristic guard and downgraded fallback AI tiers from `'heavy'` to `'text'` (for text advice) and `'light'` (for scanned photo PDF advice).
- deploy: built with `npm run build` (25/25 static pages) and deployed to Firebase Hosting (`surveyos-v2-antigravity-in`, site `motorsurveyos-in`, custom domain `https://surveyos.in`). Live chunk `0v-20a_~7jmx-.js` verified with `curl.exe`.
- test: vitest 147/147 tests passing across full suite; `tsc --noEmit` clean with 0 errors. SurveyOS Scan impact: none.

## 2026-11-20 (Antigravity) — Configurable Scan Scope & Smart Skip Reconciliation (DEPLOYED TO PRODUCTION)
- feat(reconciliation): implemented persistent IndexedDB deduplication and cache engine in `src/lib/reconciliation/advice-cache.ts` (`surveyos-reconciliation` database with `processed-emails` and `cached-advices` stores). Skips settled and dismissed emails on subsequent scans, and reuses cached payment voucher extractions to eliminate redundant Gemini AI calls.
- feat(reconciliation): added lightweight two-stage message ID listing (`listGmailMessageIds` in `gmail-fetcher.ts`), enabling instant pre-filtering of 25 to 100 email references against local IndexedDB in milliseconds before downloading full message payloads.
- feat(reconciliation): created `src/lib/reconciliation/smart-sync-service.ts` supporting configurable scopes, real-time stage callbacks, instant cancellation via `AbortSignal`, and pure client-side auto-matching (`checkCachedAdvicesAgainstClaims`) for newly registered claims.
- feat(reconciliation): created `src/components/reconciliation/ScanScopeSelector.tsx` offering quick presets (15d/10, 30d/25 default, 60d/50, 90d/100) and custom scope modal (1-180 days, 5-100 emails limit) with localStorage persistence and Executive Platinum light-mode styling.
- feat(reconciliation): created `src/components/reconciliation/ScanProgressModal.tsx` modal featuring live progress percentage bar, dynamic phase feedback, live summary pills (Found, Skipped, Cache Reused, AI Parsed), and an immediate `[ Cancel Scan ]` button.
- feat(reconciliation): integrated scope selector and `[ ⚡ Force Full Rescan ]` button into `ReconciliationKPICards.tsx`, wired `markEmailSettled` upon claim settlement, and hooked up automatic instant local matching on claim updates in `PaymentReconciliationTab.tsx`.
- deploy: built with `npm run build` (25/25 static pages) and deployed to Firebase Hosting (`surveyos-v2-antigravity-in`, site `motorsurveyos-in`, custom domain `https://surveyos.in`). Live chunk `0eh7yts6y.4-b.js` verified with `curl.exe`.
- test: vitest 123/123 tests passing across 9 test files; `tsc --noEmit` clean with 0 errors. SurveyOS Scan impact: none.

## 2026-11-20 (Antigravity) — Real-World Insurer Formats, ZIP Attachment Parsing & Fee Shortfall/Disallowance Tracking (DEPLOYED)
- feat(reconciliation): implemented automatic in-memory ZIP archive unpacking using `readZip` in `src/lib/ai/payment-advice-extractor.ts` and `PaymentReconciliationTab.tsx`. Unpacks CMS bank zip files (such as Axis Bank `Straight2axis@axis.bank.in` `.zip` files containing `CN...pdf`) and extracts detailed claim vouchers directly in browser memory.
- feat(reconciliation): added explicit parsing instructions and patterns for major Indian motor insurer payment notifications:
  - United India Insurance (`policy.noreply@service.uiic.co.in`): text pattern `disbursed at Rs. X/-( gross=Y, TDS=Z )` with claim, policy, vehicle number, and surveyor report number.
  - New India Assurance (`NIAHO@newindia.co.in`): table layout with separate line items, vehicle numbers, and negative TDS rows.
  - Axis Bank CMS Advice: vehicle registration and claim number parsing from `Enrichment:` header blocks.
- feat(reconciliation): implemented fee shortfall and insurer disallowance tracking across data models and UI:
  - Added `disallowedAmount` to `FeeBill` and `PaymentAdviceClaimItem`; added `shortfall` and `disallowed` to `PaymentMatchResult`.
  - Updated `matcher.ts` to compute exact shortfall when `billedTotal > (netPaid + tds)`.
  - Highlighted shortfall in `PaymentMatchQueue.tsx`: `⚠️ Shortfall: -₹{shortfall} (Billed ₹{billedTotal})`.
  - Added `[ ⚠️ Partial / Deducted ]` status badge and `-₹{shortfall} ded.` indicator in `ClaimsLedgerTable.tsx`.
  - Added `totalDisallowed` KPI metric and disallowance alert banner in `ReconciliationKPICards.tsx`.
- deploy: built with `npm run build` (25/25 static pages) and deployed to Firebase Hosting (`surveyos-v2-antigravity-in`, site `motorsurveyos-in`, custom domain `https://surveyos.in`). Verified live chunk `0cckjupkn0y0f.js` via `curl.exe`.
- test: vitest 54/54 tests passing; `tsc --noEmit` clean. SurveyOS Scan impact: none.

## 2026-11-20 (Antigravity) — Scoped Gmail OAuth Client, Actionable 403 Diagnosis, and Paste Email Ingestion (DEPLOYED)
- fix(reconciliation): resolved root cause of `Gmail Check Failed: Gmail API permission denied or insufficient scope`. Decoupled Gmail OAuth from Google Drive tokens into dedicated `src/lib/reconciliation/gmail-auth.ts`, properly requesting `https://www.googleapis.com/auth/gmail.readonly` and storing separate `surveyos_gmail_token`.
- feat(reconciliation): added actionable diagnosis for Google Cloud 403 error responses (`parseGmailErrorResponse` in `gmail-fetcher.ts`), detecting when Gmail API is disabled in GCP Console and guiding the user to enable it.
- feat(reconciliation): added zero-friction `[ 📋 Paste Email ]` modal (`src/components/reconciliation/PasteAdviceModal.tsx`) with light-mode UI, sample remittance template, and instant Gemini AI extraction & claim matching that works 100% offline without any Google API setup.
- deploy: built with `npm run build` (25/25 static pages) and deployed to Firebase Hosting (`surveyos-v2-antigravity-in`, site `motorsurveyos-in`, custom domain `https://surveyos.in`, commit `2db3f503`). Verified live HTTP 200 via `curl.exe`.
- commits: 2db3f503.

## 2026-11-20 (Antigravity) — Payment Reconciliation & Received Fees Cockpit (DEPLOYED TO PRODUCTION)
- fix(reconciliation): eliminated all rogue dark-mode classes (`bg-neutral-900`, `bg-neutral-800`, `bg-emerald-950`, `bg-amber-950`, `bg-blue-950`, and dark-mode text colors) across `ReconciliationKPICards.tsx`, `PaymentMatchQueue.tsx`, `ClaimsLedgerTable.tsx`, and `SenderManagerModal.tsx`. Restored clean light-mode cards (`bg-white`), light header strips (`bg-neutral-50`, `bg-neutral-100`), white search inputs, and high-contrast status pills matching Prime V2's Executive Platinum theme.
- deploy: built with `npm run build` (25/25 static pages) and deployed to Firebase Hosting (`surveyos-v2-antigravity-in`, site `motorsurveyos-in`, custom domain `https://surveyos.in`). Live chunk `14w2fuu31d3w7.js` verified with `curl.exe`.
- feat(reconciliation): implemented 3-zone visual Payment Reconciliation cockpit and master fee ledger in `src/components/tabs/PaymentReconciliationTab.tsx`. Surfaces real-time KPI metrics (Total Billed, Received in Bank, Pending Outstanding, TDS Withheld for Form 26AS), matching queue with 1-click settlement, and responsive master claims table with ageing alerts.
- feat(reconciliation): implemented strict identifier-first matching engine in `src/lib/reconciliation/matcher.ts`. Strictly matches on normalized Claim Number or Vehicle Registration Number. Enforces domain rule: zero blind amount-only matching.
- feat(reconciliation): added verified insurer sender store (`src/lib/reconciliation/sample-store.ts`) pre-seeded with 7 Indian insurer and CMS senders, customizable with browser persistence.
- feat(reconciliation): added client-side Gmail scoped fetcher (`src/lib/reconciliation/gmail-fetcher.ts`) using surveyor's active OAuth token for surgical payment advice search.
- feat(reconciliation): added Gemini multimodal payment advice extractor (`src/lib/ai/payment-advice-extractor.ts`) for text, image, and PDF remittance advice vouchers with automatic 10% TDS deduction calculation (u/s 194J).
- feat(navigation): added `Payment Reconciliation` to main sidebar (`requiresClaim: false`), registered in `ui-store.ts`, updated Dashboard reconcile CTA, and enforced `shouldHideFees` assistant privacy guard.
- commits: b8b88b4e, 8c47d51d, c43ddece, 01f7a004, 593bf2e9, b88cd20b, 17506a12, b321d46a, d6daaf7f.
- verification: vitest 52/52 passed, `tsc --noEmit` 0 errors, Next.js build 25/25 static pages generated. SurveyOS Scan impact: none.

## 2026-11-19 (Claude Code) — Cash loss settlement basis
- feat(assessment): "Settlement basis" panel on the Assessment tab: cash loss switch and surveyor notional % (`claim.cashLoss`); figures from `cashLossBasis` in `src/lib/calculations/cash-loss.ts`.
- feat(report): 8A table in the standard Final and UIIC Final; Cash Loss column in the Total Loss comparison; UIIC Amount Payable = cash net. Bill Check held while cash loss is on; fee bill and portals unchanged.
- feat(insured-report): one line on the insured report giving the notional % and amount.
- feat(documents): doc type `cashLossConsent` ("Cash Loss Consent of Insured"), a required checklist box only when cash loss is on; never built into the portal upload set, never blocks Build.
- commits: 76d8d97b, 026c4183, 3c196107, 55336853 and the insured report/consent commit. Not deployed, not browser-tested.
- SurveyOS Scan impact: new doc type mirrored (`DocType.CASH_LOSS_CONSENT`); handover note `docs/handover/prime-cash-loss-doc-type.md`.

## 2026-11-19 (Claude Code) — K.O. parts and liability comparison
- feat(assessment): K.O. (kept open) mark on rows, stored as `allowed: false` + `keptOpen: true`; `keptOpenRows`/`keptOpenTotal`/`liabilityComparison` in `src/lib/calculations/kept-open.ts`.
- feat(report): Repair Basis build-up, K.O. row and missing items in the liability comparison: standard Final/Bill Check, UIIC Final (new table after Details of Assessment), UIIC Bill Check.
- feat(report): insured report shows K.O. status only; NIA export excludes K.O. rows.
- feat(bill-check): printing held while any part is K.O.; amber banner with a button to the Assessment tab.
- verification: vitest and `tsc --noEmit` clean at the last code commit; not deployed, not browser-tested. SurveyOS Scan impact: none (assessment rows are not a coupling point).

## 2026-11-18 (Antigravity) — Documents Recon Dock, Vehicle-First Naming, Transparent Auto-Save & PDF Page Breaks
- feat(documents): added sticky floating Reconciliation Action Dock at the bottom of the viewport in `DocumentsTab.tsx` (`fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40`). Prominently surfaces data conflicts across scanned documents with animated amber alert badge and single-click `[ Review & Reconcile → ]` opening `ReconciliationDialog`. Added compact floating pill when no conflicts but multiple scanned docs exist. Keeps top banner while eliminating the scroll disconnect.
- feat(naming): implemented vehicle-first deliverable and Drive folder naming. Added and exported `sanitizeRegNo` in `src/lib/reports/auto-file-report.ts`. Updated `finalSurveyFileName`, `reinspectionFileName`, `uiicFinalFileName`, `spotFeeBillFileName`, `valuationFileName`, and `billCheckFileName` to prepend `${regNo}_`. Updated `performClaimBackup` in `src/lib/drive/index.ts` to name Google Drive backup folders primarily by vehicle registration number (`${regNo}_${claimId.slice(-6)}`).
- feat(storage): made deliverable auto-saving and storage prompts transparent. In `PhotoSheetDownloadButton.tsx`, ensured single-part download directly invokes `triggerBlobDownload` to guarantee immediate browser download alongside local folder filing, accompanied by toast feedback. In `src/lib/documents/print-followup.ts`, replaced confusing `"Saved the ... as a PDF? File the PDF"` prompt with direct `"Save printed PDF to vehicle folder (${regNo})"` with action `"Select & Store in Folder"`. Added fee bill auto-file feedback in `FeesTab.tsx`.
- feat(reports): replaced continuous unbroken preview canvas with physical A4 multi-page visualization and page break guides in `ReportTab.tsx` and created `src/components/tabs/report/ReportPageSheet.tsx`. Multi-section reports (e.g. UIIC format) render as distinct individual A4 sheets separated by margin gaps. Overflowing continuous reports display visible A4 cut lines (`─── ✂️ Page Break (End of Page X) ────── [ Page Y Starts Below ↓ ] ───`) at every 297mm height multiple via `ResizeObserver`. Added total page count badge (`📄 X A4 Pages`) and repeated DRAFT watermarks.
- test: added `DocumentsTabReconDock.test.tsx`, `ReportTabPageBreaks.test.tsx`, `print-followup.test.ts`, and updated `auto-file-report.test.ts` and `PhotoSheetDownloadButton.test.tsx`. 373 test files passed, 3,370 vitest tests passing (0 failures). TypeScript `tsc --noEmit` 0 errors. Zero impact on SurveyOS Scan.

## 2026-11-18 (Antigravity) — Claim Details Quick Jumper & DL "Authorised to Drive" Default
- feat(claim-details): implemented unfilled fields Quick Jumper in `DetailsTab.tsx` with live remaining count badge, smooth scrolling, focus, pulse outline, single-slot sonner toast feedback, and <kbd>Alt</kbd>+<kbd>J</kbd> shortcut.
- feat(claim-driver): defaulted DL "Authorised to Drive" to `'YES'` in `createBlankClaim` (`src/types/claim.ts`), removed the empty `"—"` option in `DriverForm.tsx`, and added an automatic migration hook for legacy claims with blank driver values.
- feat(lib-claims): created `src/lib/claims/unfilled-fields.ts` pure DOM scanner utility with comprehensive JSDOM test coverage (`unfilled-fields.test.ts`), safely ignoring disabled, readonly, hidden, file inputs and exempting "Not applicable" select options.
- test: added `DriverAuthorisedToDrive.test.tsx` and `DetailsTabQuickJumper.test.tsx`.
- verification: `tsc --noEmit` 0 errors; all 175 tests across claim, tabs, and claim utilities pass; zero impact on SurveyOS Scan.

## 2026-11-18 (Antigravity) — Assistant Lifecycle, Acceptance Flow & Pre-Authorized Seats (DEPLOYED RULES & HOSTING)
- feat(team): added `TeamInvitationDialog.tsx` modal component for invited assistant surveyors. Displays firm name and IRDAI licence, with explicit **[Accept & Join Firm Workspace]** and **[Decline & Continue Solo]** actions.
- feat(onboarding): updated `OnboardingGate.tsx` to completely suppress `SetupDialog` and dashboard tour for team members (`isTeamMember`), preventing assistants from being prompted to enter IRDAI license and personal bank details.
- feat(admin): updated `useAdminData.ts` to enrich pending signups in `newSignups` with firm affiliation from `team_members` in parallel, and updated `ApprovalQueueTab.tsx` to prominently display `🏢 Assistant under [Firm Name] (Licence: [Licence])`.
- fix(security): deployed official `match /team_members/{email}` rules to Firebase production with target `firestore` (Job ID: `1794981652692`).
- fix(db): seeded canonical active team record for `patilviraj03@gmail.com` under Vikram Patil (`pvnMbsYZAVf9HW5Fer62TqKsakj2`), immediately resolving firm claims.
- deploy(hosting): built Next.js 16 production export (25 static pages) and deployed to Firebase Hosting site `surveyos-v2-antigravity-in` (Job ID: `1794984559401`, 100% success).
- verification: `tsc --noEmit` 0 errors; vitest 3323 passed; Scan unit tests (`gradlew :app:testDebugUnitTest`) 28 tasks passed; live deploy confirmed 100%.

## 2026-11-17 (Antigravity) — Fix Team Workspace Resolution & Claims Sync for Assistants (DEPLOYED RULES)
- fix(security): added missing `match /team_members/{email}` rules in `firestore.rules`. Previously, `team_members` writes and reads were rejected with `PERMISSION_DENIED`, causing assistant logins to fall back to an empty solo workspace instead of the firm owner's workspace. Deployed to production via Firebase MCP.
- fix(team): updated `TeamManagementSection.tsx` to immediately sync `teamEmails` and `hideEarningsFromTeam` into `users/{effectiveOwnerUid}/profile/current` on add/remove/toggle, ensuring `isTeamMember(ownerUid)` security checks in `firestore.rules` pass immediately without debounce lag.
- fix(sync): updated `useClaimsLoader.ts` to depend on `activeWorkspaceUid` and listen to `surveyos_claims_updated` custom window event dispatched by `pullClaimsFromCloud` in `sync.ts` and `saveClaim` in `indexeddb.ts`, eliminating the same-tab blank dashboard race condition on first login.
- verification: `firebase_validate_security_rules` 100% OK; `firebase_deploy` (only: firestore:rules) Job ID `1794939356506` completed 100%; `tsc --noEmit` clean; vitest 3323 passed; Scan unit tests (`gradlew :app:testDebugUnitTest`) 28 tasks up-to-date and passed.

## 2026-11-17 (Claude Code) - Final bill / Estimate switch audit + 2 fixes (DEPLOYED 2026-11-17, `a7dc1ea8`, not pushed)
- audit: `src/stores/slices/__tests__/bill-check-switch-audit.test.ts` (26 checks) covers state, titles and both Bill Check reports for the switch in both directions.
- fix(bill-check): switching mode now drops a custom `billCheck.refColumnTitle` (only when the mode really changes), so the reference column heading is never the other document's.
- fix(uiic): Bill Check report summary prints a dash under "Estimated" on a from-bill claim until estimate heads are confirmed; before, the bill's own figures sat under that heading.
- known, unchanged: the document already saved keeps its first filing type; Standard Final report's "Estimated (before GST)" column on from-bill claims not changed (value not verified).
- verification: vitest 3323 passed; tsc clean. Impact on SurveyOS Scan: none.

## 2026-11-17 (Antigravity) — Knowledge Base Synchronization & Understand-Anything Integration
- feat(knowledge): integrated `Understand-Anything` (`Egonex-AI/Understand-Anything`) to convert both the codebase and knowledge vault into interactive visual knowledge graphs.
  - Linked and built `@understand-anything/core` with Tree-Sitter parsers for Antigravity (`install.ps1 antigravity`).
  - Standardized `SurveyOS-Antigravity-Prime-V2-KnowledgeBase` into a full Karpathy-pattern LLM Wiki with `index.md` (content catalog with wikilinks across 9 categories) and `log.md` (chronological operations timeline).
  - Executed deterministic knowledge base scan (`parse-knowledge-base.py` and `merge-knowledge-graph.py`), generating `SurveyOS-Antigravity-Prime-V2-KnowledgeBase/.ua/knowledge-graph.json` with 172 nodes, 105 edges, 10 layers, and 9 tour steps.
  - Executed full AST codebase extraction via `extract-import-map.mjs` (2,670 import edges across 763 files), Louvain community clustering (`compute-batches.mjs`), and `merge-batch-graphs.py` across 1,319 files, generating `.ua/knowledge-graph.json` with 3,385 nodes, 4,945 edges, 10 architectural layers, and 7 guided tour steps.
- docs(architecture): fully updated `Architecture/Codebase_Architecture_Map.md` to reflect all recent architecture and logic changes up to 2026-11-17:
  - 4-Stage Progressive Tally Engine (`src/lib/tally/`): Stage 1 Part Numbers, Stage 2 Semantic Automotive Matcher, Stage 3 Surveyor-Triggered AI Matching, Stage 4 Disallowed Isolation with ₹0 liability & insurer savings.
  - Accessible Modal Dialog Architecture (`BillCheckUploadDialog.tsx`, `ReconciliationWizardDialog.tsx`) and Brand Orange theme compliance.
  - Bill Check Grid column order and "Allowed only" toggle (`BillCheckGrid.tsx`).
  - UIIC spot survey date isolation (`reinspection.spot*`) in `uiic-final-builder.ts`.
  - Universal AI model selection in `callAIGateway` with session defaults and `lastUsedModelLabel()` feedback.
  - 2-decimal rupee financial precision in calculation utilities and assessment summaries.
- docs(handover): updated `HANDOVER.md` Section 6 status to 2026-11-17, and updated `Architecture/Overview.md`.
- verification: tsc clean (0 errors); vitest passing; Prime ↔ Scan coupling: none.

## 2026-11-17 (Claude Code) - Deploy of main at f2a0452b
- Pushed `main` and deployed hosting (both sites on surveyos-v2-antigravity-in; surveyos.in checked live, release 16:08) from a clean worktree of HEAD, so the owner's uncommitted edits (about 25 files: rupee 2-decimals, insured report, bill-check) were NOT shipped. This release also put the previously undeployed cockpit Stage 3/4 and Bill Check column-order commits live. Not browser-tested by the agent.

## 2026-11-17 (Claude Code) - Bill Check: Final bill / Estimate switch restored (DEPLOYED 2026-11-17)
- fix(bill-check): wrong document answered in Assessment (estimate that was really a bill, or the reverse) had no way back without a new upload. The `[Final bill] [Estimate]` buttons removed in `9393a6e6` are back in `BillCheckHeader` (tooltips say which document the claim is made from). They switch in place, no re-read, with the existing confirm (`switchPrompt`); assessed amounts and allowed flags are kept. Known gap: the file already saved stays filed under its first type. Impact on SurveyOS Scan: none.

## 2026-11-17 (Claude Code) - UIIC spot dates, AI model pick everywhere, "done by" note (DEPLOYED 2026-11-17)
- fix(uiic): the UIIC final report's "SPOT SURVEY DETAILS" column printed the final survey's dates, because the store mirrors `accident.dateOfSurvey/appointmentDate` and `claim.reportDate` into `spotDetails.*`. The column now reads new `reinspection.spotAppointmentDate/spotSurveyDate/spotReportDate`, asked in the UIIC "Before printing" dialog (blank allowed). Store sync untouched.
- fix(ai): `callAIGateway` with no session (rephrase cause, bill-check AI match, insured report, bank statement) now honours the surveyor's provider/model pick (default session via `newSession`).
- feat(ai): small "done by <model>" note: `lastUsedModelLabel()` in `service.ts`; shown beside Undo after rephrase, in the extraction review ("Read by ..."), and as a toast detail for bill match, insured report, bank statement, estimate re-read.
- verification: vitest 3297 passed (365 files, 1 skipped); tsc clean. Not browser-tested. Impact on SurveyOS Scan: none (`spotDetails.*` paths, labels and manifest untouched).

## 2026-11-16 (Claude Code) - Bill Check column order and allowed-only view (DEPLOYED 2026-11-17)
- feat(bill-check) `83292612`: grid shows allowed rows only by default; "Allowed only" toggle (on each time; off shows disallowed items the workshop billed).
- fix(bill-check) `ce6767af`: counts follow the rows shown in the allowed-only view.
- fix(bill-check) `521fd622`: footer totals via tested `sectionFooterTotals`; totals unchanged.
- feat(bill-check) `ea296fb8`: one column order in both cases: base | Assessed | uploaded amount | its item no. | Status | GST | Disposal | Dep% | Net | Price+GST | Remarks. Case 1 "Estimate (taxable)" / "Billed (taxable)" / "Bill Item No."; Case 2 "Bill (taxable)" / "Estimated (taxable)" / "Est. Item No."; old locked "Billed Taxable" column removed; Case 2 footer shows bill total under base and estimate total under uploaded.
- verification: vitest 3277 passed (360 files, 1 skipped); tsc clean; build ok. Not browser-tested. Not pushed. Impact on SurveyOS Scan: none.

## 2026-11-16 (Claude Code) - Cockpit Stage 3 / Stage 4 rework (DEPLOYED 2026-11-17)
- feat(bill-check) `db9556cf`: Stage 3 shows assessment rows and remaining uploaded lines side by side before AI is asked; cards say "Assessment" / "<doc> line"; dialog bigger; one-line instruction box.
- feat(bill-check) `7db85bad`: Stage 4 opens on assessed rows not linked (Link to, Not in bill / Not in estimate, typed ref), then uploaded lines not linked; disallowed, not-in-bill and seal in a collapsed Summary.
- verification: vitest 3260 passed; tsc clean; build ok. Not browser-tested. Not pushed. Impact on SurveyOS Scan: none (no doc types, folder layout or manifest touched).

## 2026-11-16 (Claude Code) - Bill Check / Assessment document-kind fixes (NOT deployed - owner holding)
- fix(bill-check) `07008b88`: `isTallyCandidate` lets unmatched/labour rows reach Stages 1-3 on from-bill claims; Keep keeps the bill figure.
- fix(bill-check) `d1af624d`: upload dialog honours Cancel and files under the chosen kind.
- fix(bill-check) `fee88f50`: cockpit wording/colours follow the uploaded document; from-bill estimate-lower-than-assessed = amber; Mark-All hidden; Stage 3 prompt says "repair estimate".
- feat(assessment) `67ca0865`: asks Bill/Estimate on every upload (preselected, warns before switching a claim with rows); "Upload Document" button; "Billed(taxable amount)" headings on from-bill claims.
- fix(bill-check) `409373fc`, `40bf3ef9`: single scroll box so sideways scrollbar stays visible; Extra Bill Items inside it, pinned left, still shown on an empty grid.
- verification: vitest 3231 passed; tsc clean; build ok. Not browser-tested. Not pushed. Impact on SurveyOS Scan: none (drift tests: 537 tests, 0 failures).

## 2026-11-16 (Antigravity) — Bill Check: Orange-Themed Upload Dialog & Modal Reconciliation Wizard (DEPLOYED)
- refactor(bill-check): surgically removed redundant in-header `[Final bill]` and `[Estimate]` toggle buttons from `BillCheckHeader.tsx`. Document disambiguation happens cleanly within `BillCheckUploadDialog`, presenting a single clean Brand Orange `[Upload Document]` button. Live deployment chunk verified.
- feat(bill-check): overhauled the Bill Check user experience following a comprehensive UI/UX audit and Google Chrome Modern Web Guidance:
  - Document Upload Disambiguation (`BillCheckUploadDialog.tsx`): Clicking `[Upload Document]` opens a dedicated modal dialogue box prompting whether the uploaded file is a "Final Workshop Bill / Tax Invoice (Recommended)" or a "Repair Estimate / Quotation", with integrated drag-and-drop dropzone.
  - Dedicated Modal Wizard (`ReconciliationWizardDialog.tsx`): Relocated the 4-stage reconciliation workflow out of the tab body into a focused full-screen modal wizard dialog with accessible ARIA semantics (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `Escape` key handling).
  - 100% Brand Orange Theme: Replaced all foreign blue and purple classes with the canonical SurveyOS Brand Orange (`#F59E0B`, `bg-primary`, `hover:bg-amber-600`), warm amber accents (`#FEF3C7`, `border-amber-300`, `text-amber-900`), and clean white cards on platinum (`#F8F9FA`).
  - Stage 4 Segregation: Strictly enforces ₹0 liability and red alert styling for surveyor-disallowed parts, emerald badges for insurer savings, and amber badges for extra items flowing to the tray.
  - Workspace Stability: The spreadsheet grid (`BillCheckGrid`) remains permanently mounted and visible as the primary workspace at all times. Added header pill `[Reconciliation Cockpit (N)]` to re-open wizard anytime.
- verification: tsc clean (0 errors); vitest 3,200/3,200 tests passed (355 test files); Next.js 16 build passed with 25 static pages compiled; Prime ↔ Scan coupling: none.

## 2026-11-16 (Antigravity) — Bill Check: Surveyor-Controlled Progressive Tallying Cockpit (4-stage workflow)
- feat(tally): built 4-stage progressive tallying engine & UI in Bill Check tab (`docs/plans/2026-11-16-surveyor-controlled-tallying-cockpit.md`). Replaces the single-pass auto-link and bottom red error box with an authoritative, surveyor-driven workflow:
  - Stage 1 (`stage1-part-number.ts`): Part Numbers only. Matches exact and normalized part numbers, displays price difference, enables single-click Unlink.
  - Stage 2 (`stage2-name-cost.ts`): Automotive Name & Cost. Normalizes terminology (`ORVM`, `W/S`, `LH`/`RH`, `Bonnet`/`Hood`), enforces strict directional lock (LH never matches RH), filters out >40% price divergences.
  - Stage 3 (`stage3-ai-matcher.ts`, `StageAITrigger.tsx`): Surveyor-Triggered AI. Runs on remaining unmatched items ONLY when surveyor clicks button. Displays plain-English reasons with Accept/Reject controls.
  - Stage 4 (`stage4-tally-matrix.ts`, `StageAuditView.tsx`): Disallowed & Savings Tally. Isolates workshop-billed disallowed parts with enforced ₹0 liability and audit remark; provides one-click `Mark All Remaining Allowed as Not in Bill (Saving)`; reconciles invoice with ₹0 gap seal.
  - UI (`BillCheckStepper.tsx`, `StageReviewTable.tsx`, `tallySlice.ts`): Clean top stepper with live counts, stage filtering, and standard grid toggle.
- verification: tsc clean; vitest 3,178/3,178 tests passed (including 45 new tally/stage tests); Prime ↔ Scan impact: none.

## 2026-11-16 (Claude Code) — Bill Check: same cell selection as Assessment (deployed 2026-11-16)
- feat(bill-check): reuses `useGridSelection` (now works on div grids): click / Shift+click / Shift+↑↓ select within a column; Esc clears; Ctrl+C copies; Ctrl+D fills the selection; one value pasted over a selection fills it; Sum/Count bar (Allowed, Billed). Row delete is now instant with Undo (shared `deleteRowWithUndo`); duplicate edge and row tints shared (`rowTintClass`).
- open (owner to decide): Bill Check edits of Particulars/Part No/Qty/Estimate, Allow toggle, type dropdown, smart remarks, price history, IMT-23, estimate switcher, estimate-low red. Row drag left out (serials).
- verification: tsc clean; suite 3133/3133; sonnet review (2 fixes: copy guard, stale selection). Live chunk checked on both sites. Not browser-tested by Claude. Not pushed. Commit 304547f3. Prime ↔ Scan: none.

## 2026-11-16 (Claude Code) — Both grids: Excel keys, no number stepping, one look (deployed 2026-11-16)
- feat(grids): number boxes in Assessment, Bill Check and their totals no longer step with arrows / mouse wheel (`DecimalInput`, text box + number keypad, keeps "12." while typing). Plain ↑/↓ and Enter move a row in text boxes (dropdowns, Particulars keep native keys). Ctrl+D copies the cell above (Bill Check new, Assessment single cell). Formulas in Bill Check Allowed + Disposal %. Sum/Count bar for an Assessment selection. Sr + Particulars frozen when scrolling sideways. Shared `ColumnPicker`; Bill Check spacing/headings match Assessment.
- dropped as risky (owner agreed): grid-wide Ctrl+Z, multi-column block select, sort, find & replace, fill-handle drag, column reorder, Delete clears cells, Particulars autocomplete.
- verification: tsc clean; suite 3131/3131; sonnet review (decimal-point regression + sticky width fixed). Live chunk checked on motorsurveyos-in.web.app and surveyos.in. Prompt WIP (`prompts.ts`) stashed during build, restored. Not browser-tested by Claude; owner tests live. Not pushed. Commit 505c1936. Prime ↔ Scan: none.

## 2026-11-16 (Claude Code) — Bill Check grid: keyboard moves, Excel paste, sticky headings (deployed 2026-11-16)
- feat(bill-check): Shift+arrows move between editable boxes like the Assessment tab (locked boxes skipped; never changes a value at the edges). Paste a column from Excel into GST %, Disposal %, Allowed, Dep %, Billed or Remarks: fills down in screen order, skips locked boxes, Indian-format numbers ("1,20,000", "₹1,200.00") read correctly, one toast with Undo. Allowed paste sets Bill Check's figure only (never `assessed`). Ref No. keeps its own paste.
- feat(bill-check): the grid is one scroll box — column headings stick, the sideways scrollbar is always on screen (`maxHeight calc(100dvh - 240px)`, `scrollPaddingTop 44`).
- plan `docs/superpowers/plans/2026-11-16-bill-check-grid-keys-paste.md`; pure logic `src/lib/reports/grid-fill.ts`. Subagent-driven (ruflo), opus final review (1 Critical + 3 Important fixed in one wave, re-review clean).
- verification: tsc clean; suite 3127/3127 (Plan 2 Task 7 files stashed during build, restored). Live chunk checked on both sites. Not browser-tested by Claude; owner tests live. Not pushed. Prime ↔ Scan: none.

## 2026-11-16 (Claude Code) — Simplify + deploy Plans 2 and 3a (deployed 2026-11-16)
- refactor: Assessment files the upload at once (8 s deferred filing and its gate removed; Undo now only flips the claim mode for the same claim and says to re-upload if filed under the wrong name). In claims made from the bill, Bill Check's Billed amount and Status are locked (they are the bill's own figures).
- deploy: hosting to motorsurveyos-in + surveyos-v2-antigravity-in; live chunks checked on motorsurveyos-in.web.app and surveyos.in. Plan 2 Task 7 (prompt wording) kept OUT of the build (stashed during build, restored, still uncommitted). Owner tests on the live site; not browser-tested by Claude. Not pushed (31 commits ahead). Commit 3ef5c5b2.

## 2026-11-16 (Claude Code) — Say what the document is at upload (Plan 3a) — DEPLOYED 2026-11-16
- feat(documents): Documents tab's "Final Garage Bill" card removed (owner). Bills are read in Assessment (claims made from the bill) or Bill Check. Phone-scanned invoices now listed in Phone files (`CARD_DOC_TYPES` excludes 'final-bill'). `FIELD_KEY_TO_DOC_TYPE`, Scan import, new-claim drop unchanged.
- feat(bill-check): uploads filed as `invoice` (Final bill) or `estimate` when reading starts; Drive copy `invoice.<ext>`/`estimate.<ext>`; phone files never filed twice.
- feat(assessment): first upload of a claim asks "What is this document? Estimate / Final bill" with one explanation line; the answer sets `billCheck.baseDocument`, so Bill Check starts on the right choice. 8 s "Undo" toast; filing waits for it and is bound to the claim. Bill photos pickable in Assessment.
- resolves Plan 2's open I3-N1 (no Documents-tab bill read any more).
- verification: tsc clean; suite 3100/3100 (excl. parked Plan 2 Task 7 test); Scan `testDebugUnitTest` BUILD SUCCESSFUL; opus final review "ready to merge". Not browser-tested. Commits f4330b57..bff721ae. Prime ↔ Scan: none.

## 2026-11-15 (Claude Code) — Bill Check: claims built from the bill (Plan 2) — DEPLOYED 2026-11-16 (without Task 7)
- feat(bill-check): "Final bill | Estimate" choice next to the upload button (`billCheck.baseDocument`). In a claim built from the bill (UIIC): an estimate upload fills only Ref No. and `estimateAmount` (never billed figures or bill header); allowed rows billed at their own figures ("reset all", owner-confirmed; re-applied when Bill Check opens and at print); mode switches ask before clearing; Link/Unlink touch only the ref; rows never print No Bill; "billed above/below" replaced by a screen-only "billed more than the estimate" note.
- feat(bill-check): labour and paint matched by identical wording (both sides without part numbers). Parts never by wording.
- feat(uiic): UIIC Bill Check "Estimated" column prints surveyor-confirmed heads from a confirm-and-edit dialog at UIIC print (D12). `estimateAmount`/`estimateHeads` never reach liability.
- Plan `docs/superpowers/plans/2026-11-15-bill-check-mode-and-labour.md`, spec D0/D4a/D6/D12, study `docs/research/2026-11-15-estimate-amount-in-bill-check-study.md`. Subagent-driven (ruflo coder/reviewer per task, opus final review + one fix wave). Commits c010b104..d8ca9716.
- open before deploy: (1) a Documents-tab bill read in a from-bill claim still overwrites the stored estimate read (I3-N1); (2) Task 7 (prompt wording) edits uncommitted — its builder's shell was blocked; (3) in from-bill mode the billed input / status still editable but re-billed on open/print.
- verification: tsc clean; suite 3089/3089 (excl. parked Task 7 test). Not browser-tested. Prime ↔ Scan coupling: none.

## 2026-11-15 (Claude Code) — Bill Check: paste Ref Nos. from a spreadsheet (deployed 2026-11-15)
- feat(bill-check): paste into any Ref No. cell (spec D10, plan `docs/superpowers/plans/2026-11-15-bill-check-ref-paste.md`). One column fills that row and the rows below in on-screen order (honours "needs a ref"; blank cells leave a row alone; a header line is dropped). Two columns Sr No. → Ref No. go by the serial the grid shows, within the section pasted into; a sheet that repeats a serial (spans sections) is refused: one section at a time. Values kept as typed ("61, 65, 71", "E1-301 / E2-43"). One message with counts and Undo.
- safety: pasted refs are `manual`. A ref of plain serials is checked against every line Bill Check read (stored read + unmatched + matched lines, same section): a serial not on it, or a different part number, makes the row `ambiguous` — not printed, blocks print, and the flag says why. A changed ref returns its old line to the unmatched list.
- verification: `ref-paste.test.ts` (22) + flag test; full suite 3031/3031, tsc clean, build OK. Fresh whole-branch review: 1 Critical (wrong section on two-column paste) + 4 Important fixed, each RED→GREEN; 7 minors deferred. Live chunk checked on motorsurveyos-in.web.app and surveyos.in. Not yet tried by the owner in the app. Commits 39fdae94..22af5035. Prime ↔ Scan coupling: none.

## 2026-11-15 (Claude Code) — Bill Check: refs by part number only; AI page answers no longer lost (deployed 2026-11-15)
- investigation: owner's copy of MH40BG5830 (UIIC; invoice as estimate, estimate 2 scan uploaded in Bill Check). AI read 300/300 rows with 2 misread part numbers; failures were in code: 54 rows lost, 51 wrong refs (words linked different part numbers), labour never matched. Design `docs/superpowers/specs/2026-11-15-bill-check-reference-finder-design.md` (owner-approved; 4 plans, Plan 1 shipped).
- fix(ai): a page answer wrapped in a list (`[ {…} ]`) was filed under key "0" and its rows dropped silently (`asFragment` in `merge-results.ts`, used at every page-answer parse; also single-page RC/DL-style answers). Model that read each document stored as `extractedData[key]._models` (hidden from Review). Commits 9af8a682, cc8ef1aa, 7934f345.
- feat(bill-check): a Ref No. is written only on an exact part number (`matchBillItemsToRows`); words/amount no longer link. Different part numbers never score as the same part; one-character slip with identical words is labelled (`scorePair`). Repeats: one row + several lines → amounts summed, serials "61, 65, 71"; several rows → paired in serial order, allowed rows first, extra rows share the ref with no money (`refMatch.also` / `refOnly`).
- feat(bill-check): surveyor refs (`manual`) never re-matched; their bill lines held by identity, never re-given or re-listed. Reports print a Ref No. only when sure or manual (`printableRef`, both builders). Legacy refs between different part numbers demoted on opening Bill Check and hidden in print from any tab. Doubtful line now blocks the print gate; bulk "Not in Bill" skips shared-ref rows and warns while bill lines are unmatched.
- impact: normal claims where neither document has part numbers now leave every bill line in "Bill Items Not Matched" for the surveyor to Link (Plan 3 panel will make this quicker).
- verification: full suite 3008/3008, tsc clean on touched files; fresh whole-branch reviews on both changes (7 + 2 Important findings fixed, each RED→GREEN). Live chunk checked on motorsurveyos-in.web.app and surveyos.in. Not yet re-run on the MH40BG5830 claim in the app. Commits d058d404..a0e8bf5f. Prime ↔ Scan coupling: none.

## 2026-11-14 (Claude Code) — Parser learns an unknown bill layout from one small AI call (deployed 2026-11-14)
- feat(parser): when the built-in rules decline a digital bill, the app first tries layouts kept on this device, then makes one light AI call that is sent only the heading lines with word positions (page 1 + last page, ~1.5k tokens). The AI names each column; the rows are still read in code (`layout-learning.ts`, `parseFirst` in `parser-first.ts`, `readRows(…, layout)` in `row-parser.ts`). A layout that works is kept in localStorage (`surveyos.parserLayouts`, max 20), so the next bill like it needs no call. Nothing leaves the device but the heading lines; the surveyor sees no new step.
- safety: a learned layout must tie to the printed totals, have qty × rate match the row amount on ≥ 80 % of rated rows, and leave ≤ 25 % of rows with an unclear part no./HSN. Otherwise the bill goes to the full AI read as before. A failed or non-JSON call is a decline; a cancel is passed on.
- fix(parser): CGST/SGST/IGST/UTGST lines are kept out of item rows (they could wipe the next row's description). Corpus of 28 samples unchanged.
- verification: new `layout-learning.test.ts` + learned-layout cases in `row-parser.test.ts` (made-up VW two-table fixture); `page-runs-flow.test.ts` expects the layout call. Real VW `Invoice.pdf` (declined before) reads 2 labour + 1 painting + 24 parts, gross 91,591 ties, with a hand-written AI answer. Not tried with a real model in the app. Commit 7d97a381. Prime ↔ Scan coupling: none.

## 2026-11-14 (Claude Code) — Assessment / Bill Check usability batch 1 (deployed 2026-11-14)
- feat(policy): the policy check pops up by itself when the Assessment tab opens and it is unfinished. Outside click / Escape do not close it; Done stays off until all four are answered; "Answer later" closes it, printing stays blocked as before and it returns on the next visit (`PolicyCheckStrip autoOpen`).
- fix(policy): the toolbar Depreciation dropdown now sets the Nil Dep answer (`setPolicyCheck`), so the two can no longer disagree.
- feat(assessment): Allowed tick box replaced by a round ✓ / ✕ icon button in an "Allow" column between Price+GST and Action, so it cannot be mistaken for the square Select box. Select box grey (was red), aria-labels added. Disallowed rows: struck-through name, readable text (was 40 % opacity).
- feat(assessment): IMT 23 column hidden when the policy check says No / N.A., unless a row is ticked (`imt23ColumnShown`). Row delete is immediate with a 6 s Undo that puts the row back in place (`insertRowAt`).
- feat(assessment): one scroll box for the grid rows: column headings stick, one sideways scrollbar, card toolbar always visible. Summary scrolls in its own column with TOTAL LIABILITY pinned at its bottom. Grid toolbar buttons wrap instead of squashing.
- feat(print): Print ▾ in the Assessment toolbar (Final / UIIC final, through `usePrintGate`) and the Bill Check toolbar (standard / UIIC, through `useBillCheckPrintGate`). New `components/tabs/report/PrintMenu.tsx`.
- fix(bill-check): every delete ("Delete Selected", row trash, "Remove 0 Amount") now says it also removes the item from the Assessment and the Final Survey Report, and points to "Not in Bill". Help text no longer mentions a "Partial" status; the Ref Item No. box is plain unless the match is doubtful or missing.
- Audit: `docs/research/2026-11-14-assessment-billcheck-ux-audit.md`.
- verification: components + hooks 64 files / 435 tests, tsc clean on touched files. Checked in sandbox (`localhost:3000/?sandbox=true`): pop-up and its lock, sticky headings after scrolling, ✓/✕ toggle, IMT 23 hide/show, Undo order, IMT 23 sub-row alignment after the column move, both Print menus reach their gates. Prime ↔ Scan coupling: none (no doc types, labels, folder layout or manifest touched).
- fix(ui): `globals.css` mapped `--font-sans` to itself, so the loaded Inter font was never used and the app rendered in Times New Roman. Now `var(--font-inter)`; mono uses the system stack (Geist Mono was never loaded). Committed 4ea5512c, deployed 2026-11-14, live CSS checked on both sites.

## 2026-11-14 (Antigravity) — Full Codebase Deep Dive & Authoritative Architecture Map
- feat(docs): conducted line-by-line inspection of all 807 production source files (116,108 lines of code in `src/`, `extension/`, and `functions/`) across prompts, deterministic DMS parsers, report builders, IRDAI calculations, storage isolation, and Chrome portal-fill extension.
- feat(architecture): authored permanent comprehensive architectural map in `SurveyOS-Antigravity-Prime-V2-KnowledgeBase/Architecture/Codebase_Architecture_Map.md` featuring 4 core Mermaid diagrams: Ecosystem Topology, Subsystems Interconnections, End-to-End Claim Lifecycle Data Flow, and Developer Change Impact Decision Tree.
- verification: 329 test suites passing (2,945 tests, 100% green), `tsc --noEmit` clean. Prime ↔ Scan coupling: none.

## 2026-11-14 (Claude Code) — Parser also runs with the PDF mode switch on Text (deployed 2026-11-14)
- fix(parser): any PDF mode other than Auto switched the parser off, so a surveyor on Text (described as "best for digital PDFs") or Vision got 12 page-by-page AI calls on the Prabal invoice. `parserEligible` now only stops for Vision; with Text the parser goes first and declines on a page with no text.
- verification: real PDF through `extractDocument` with AI mocked: Text → parser, 1 call; Vision → AI, 12 calls. AI tests 56 files / 593 tests, tsc clean. Found from the owner's live run on Ollama. Prime ↔ Scan coupling: none.

## 2026-11-14 (Claude Code) — Parser reads the BharatBenz DMS invoice; blank pages skipped (deployed 2026-11-14)
- fix(parser): a 13-page Prabal Motors tax invoice (330 rows) went to AI as 12 text calls + 1 image call. Three column mix-ups in the stacked-header reader (`row-parser.ts`): the heading "Parts" (section title, "Total Parts Amount") was taken as Part No.; an all-digit HSN column was taken as an amount column, so the wrapped "00" of 7318|15 00 dropped; "Total Parts Amount" was not the line total. Labour pages (no "Qty", they print "Std Hrs" / "SAC Code") reused the parts columns. Grand total "Total Invoice Value" / "Balance Payable" added. Now read in code: 280 parts + 50 labour, part no., 8-digit HSN, labour hours, gross 12,70,368 ties.
- fix(pdf): a page with no text, no image and < 50 drawing operators is skipped (`processor.ts` `isBlankPage`): never rendered, never sent. It also no longer switches the parser off for the whole file.
- feat(parser): `checkFields` (parser path only) blanks a part no. printed like an amount or an HSN/SAC that is not 4/6/8 digits, and warns the surveyor which rows — a blank to check instead of a confident wrong value.
- test: opt-in `parser-corpus.test.ts` snapshots real sample PDFs kept outside the repo (`PARSER_CORPUS`, `PARSER_SNAP`). Before/after on 28 samples: only the Prabal invoice changed; a stricter "Part" rule that broke Tata ("Part#/Job") and a wide "total…amount" rule that broke Tata GST were caught and narrowed.
- Spec: `docs/superpowers/specs/2026-11-14-parser-robustness-design.md`.
- verification: full suite 330 files / 2951 tests, tsc clean. Not tried in the live app (needs login + key). Prime ↔ Scan coupling: none.

## 2026-11-12 (Claude Code) — Phone notes from backup / Drive picker lost fields (deployed 2026-11-12)
- fix(scan-import): `normalizer.ts` read Scan's `_surveyos-backup.json` with the wrong names. Fee bill notes are stored under `fee_bill` (Prime read `feeBill`), and rows are tagged `spot` / `valuation` (Prime kept only `spotDamageRows` / `valuationPartRows`). So every fee bill field, damage row and part row from a "Text only" zip or a Drive backup was dropped. Both names are now read; the old ones are kept as a fallback.
- fix(scan-import): the Drive folder picker hands the whole `_surveyos-scan.json` to the normalizer. That fell into the "notes object" branch and found nothing, so it said "nothing new to import". A whole manifest now unwraps its `notes` and keeps `vehicle` / `claimId`.
- test: the normalizer fixture was a made-up shape; it is now what Scan's `backupJson()` writes, plus a whole-manifest case. Both failed before the fix.
- Report: `docs/scan-notes-import-gaps-2026-11-12.md`.
- verification: scan-import 11 files / 96 tests, no tsc errors in scan-import. Not tried with a real phone zip or Drive folder (needs login). Prime ↔ Scan coupling: Scan change none — Scan's output was already right.

## 2026-11-11 (Claude Code) — One From Phone button for the Scan zip (deployed 2026-11-11)
- feat(phone-import): Documents, Spot, Valuation and Fees tabs share one **From Phone** button that opens one dialog. Picking the Scan zip once brings notes (through the existing review), documents and photos. Replaces the Notes/Scans menu and the "Use Phone Notes" button; dead `UsePhoneNotesButton.tsx` and `BringPhoneScans.tsx` deleted.
- fix(phone-import): with no claim folder linked (or not desktop Chrome) the notes still come in, with "Documents and photos were not saved: link the claim folder…"; no folder prompt on top of the notes review. A zip with only `_surveyos-backup.json` gives notes only; an unreadable one says "Couldn't read the notes in this zip."
- Spec/plan: `docs/superpowers/specs/2026-11-11-phone-import-and-gallery-duplicates-design.md`, `docs/superpowers/plans/2026-11-11-one-button-phone-import.md`.
- verification: 328 files / 2936 tests at task 3, then scan-import + documents 105 tests and tsc clean after review fixes. Not browser-checked (needs login). Prime ↔ Scan coupling: none — zip/manifest unchanged; Scan handover line updated to name From Phone.

## 2026-11-11 (Claude Code) — Driver Date of Birth on the UIIC Final report (not deployed)
- feat(uiic-report): the Driving Licence block prints "Date of Birth" (DD.MM.YYYY) under the licence holder name. Covers UIIC print, Word download and preview (same HTML). The rest of the chain already carried DOB: DL prompt → applyDL → Details form → cross-check → portal packet → Spot and Standard Final reports.
- verification: new test in `uiic-workshop-and-dl-validity.test.ts`; report/tab/dialog suites 63 files / 546 tests, tsc clean. Prime ↔ Scan coupling: none.

## 2026-11-11 (Claude Code) — Load challan / E-way bill uploads now read and fill the claim (not deployed)
- fix(extraction): the Load Challan card sends key `load-challan`, but the prompt and the Apply step were filed under `lok-challan`. Every challan read with the generic "extract everything" prompt and Apply saved nothing. Both now use `load-challan`; the evidence viewer labels too.
- feat(prompt): one prompt for load challan / LR / E-way bill / tax invoice. It names the document kind, then reads only what the surveyor needs (no., date, E-way valid-until, vehicle no., from/to, goods in detail with quantity and packing, goods value, hazardous mark, weight + unit); blank when not printed.
- feat(apply): `applyLoadChallan` fills challan no/date, from/to, load description (goods + value + hazardous), nature of goods, weight converted to kg in TS (MT/tonne/quintal), and marks Documents Obtained → Load Challan YES with "E-way Bill No. … dt …, valid until …" unless the surveyor typed a note. The challan's vehicle no. joins the Registration Number cross-check.
- verification: new `load-challan.test.ts`; 329 files / 2943 tests, tsc clean. Not tried on a real challan or E-way bill (needs login + AI key). Prime ↔ Scan coupling: none (card id and doc type unchanged; Scan does not reference the prompt).

## 2026-11-11 (Claude Code) — Portal fill notices OIC's Next (extension 0.4.1, not live-checked)
- fix(portal-fill): OIC's Next changes the step without changing the URL, and the card stopped re-reading the page after a fill, so step 3 still showed step 2's results. The probe now reports the step on screen (`visibleStep`: the step with the most fields showing); a stepped card keeps re-reading after a fill and resets to "Step N is open" when the step changes.
- verification: extension 15 files / 218 tests. Not tried on the live OIC page yet. Prime ↔ Scan coupling: none.

## 2026-11-11 (Claude Code) — Dep% typed by surveyor reset to 0 on reopen (Vikram Patil; deployed 2026-11-11)
- fix(sync): the cloud save turned every blank field into `null`. A row with no Dep% override (box cleared, or the typed rate equals the IRDAI rate) was saved as `depOverride: null`, and reopening read that as a 0% override (empty amber box, Net = Assessed). `sanitize` now drops undefined keys; the push is a full `tx.set`, so the field is still cleared.
- fix(dep): every `depOverride` check (grid, Bill Check, rowDepRate, standard/UIIC/NIA/OIC reports, insured report, UIIC summary) treats `null` as no override, so claims already saved with null fix themselves on open.
- verification: 327 files / 2924 tests, tsc clean. Not checked on Vikram's real claim or in the browser (needs login). Prime ↔ Scan coupling: none (Scan doesn't read assessment rows).

## 2026-11-11 (Antigravity) — SurveyOS Scan Batch Photo Share Limit & Transaction Batching Fix
- fix(scan-share): Increased MAX_SHARED_URIS from 20 to 200 in ShareInbox.kt, allowing surveyors to share full albums of 25-100+ photos into Spot/Final/RI photos without truncation.
- perf(scan-vm): Refactored importSharedPhotos, importSharedAsNamedDoc, and importShared in ClaimViewModel.kt to ingest image batches atomically via ingest(target, imageUris, ...) in a single Room database transaction.
- test(scan): Added unit test maxSharedUrisAllowsLargeBatchPhotoSharing in ShareInboxTest.kt.
- chore(release): Bumped version to 1.5.1 (code 7) and built signed release AAB bundle (11.64 MB) for Google Play Console.
- verification: Android unit test suite (./gradlew.bat :app:testDebugUnitTest) 100% green; release bundle signed and verified; Prime <-> Scan coupling: None.

## 2026-11-10 (Claude Code) — OIC Excel estimate = billed; Bill Check allowed may not exceed the bill (not deployed)
- fix(oic-excel): Estimated Amount is the billed amount before GST (owner), painting totals too; the estimate is only a fallback. A bill above the estimate no longer holds the Excel.
- feat(bill-check): an item allowed above its billed amount shows a red Allowed cell and holds the Bill Check print/Word and the OIC Excel (`overBilledRows`). Replaces the estimate-vs-billed check.
- feat(oic-excel): the Excel waits while an item it would carry has no billed amount ("enter the bill, mark Not in Bill, or disallow") (`billPendingRows`). Not billed / not allowed items stay out.
- Assessment rule unchanged: estimate >= assessed, red cell, holds the assessment print.
- verification: 327 files / 2921 tests, tsc clean. Grid/dialog colours not browser-checked (needs login). Prime ↔ Scan coupling: none.

## 2026-11-10 (Antigravity) — SurveyOS Scan Direct Share Photos (Spot/Final/RI) & Document Field Naming
- feat(scan-share): Added direct photo ingestion targets (**Final Photos**, **RI Photos**, and **Spot Photos**) to `ShareSlotPicker` in `ShareInScreens.kt` when shared intent holds images (`hasImages = true`), displaying current photo counts and camera icons.
- feat(scan-vm): Implemented `importSharedPhotos(kind, items)` in `ClaimViewModel.kt`, ingesting images with `Quality.PHOTO` (`PageFilter.NATURAL`, EXIF/GPS metadata preserved) directly into `repo.photoDoc(claimId, kind)` (`spotPhotos`, `damagePhotos`, `riPhotos`).
- feat(scan-share): Replaced blind `"Imported document"` generation on `+ New document` with interactive `NameSheet` chooser populated with `vm.neededTypes()` suggestions, categorized document groups, and custom name input.
- feat(scan-vm): Implemented `importSharedAsNamedDoc(type, title, items)` in `ClaimViewModel.kt`, safely provisioning the chosen document slot via `repo.docForScan(claimId, type, title, null)` or `repo.addOtherDoc(claimId, title)` with document scanning quality (`prefs.quality(claimId)`).
- fix(scan-share): Updated `shareSlotOrder` in `SharePickOrder.kt` to filter out photo documents (`!it.doc.isPhotos`), keeping the document list strictly focused on non-photo documents.
- test(scan): Added unit test `photoDocsExcludedFromSlots` in `SharePickOrderTest.kt`.
- verification: Android test suite (`./gradlew.bat :app:testDebugUnitTest`) 100% green; Prime Vitest suite (327 files / 2,915 tests) 100% green; `npx tsc --noEmit` clean (0 errors). Prime ↔ Scan coupling: None.

## 2026-11-11 (Antigravity) — SurveyOS Scan Batch Photo Share Limit & Transaction Batching Fix
- fix(scan-share): Increased MAX_SHARED_URIS from 20 to 200 in ShareInbox.kt, allowing surveyors to share full albums of 25-100+ photos into Spot/Final/RI photos without truncation.
- perf(scan-vm): Refactored importSharedPhotos, importSharedAsNamedDoc, and importShared in ClaimViewModel.kt to ingest image batches atomically via ingest(target, imageUris, ...) in a single Room database transaction.
- test(scan): Added unit test maxSharedUrisAllowsLargeBatchPhotoSharing in ShareInboxTest.kt.
- chore(release): Bumped version to 1.5.1 (code 7) and built signed release AAB bundle (11.64 MB) for Google Play Console.
- verification: Android unit test suite (./gradlew.bat :app:testDebugUnitTest) 100% green; release bundle signed and verified; Prime <-> Scan coupling: None.

## 2026-11-10 (Claude Code) — OIC live check fixes + estimate floor (not deployed)
- fix(portal-fill): live OIC step 2/3 fixes: licence type in OIC's wording, paced writes (OIC's handler dropped one of two same-tick writes), InputNumber via onChange, DD-MM-YYYY placeholder counts as empty, RTO from the DL's first 4 characters, date/place of survey, always-Yes defaults replace OIC's saved-blank "No".
- fix(extension-build): Chrome injects a script file once per frame, so libs shared by the panel and the MAIN-world filler never ran in MAIN ("The portal page didn't answer" on every portal since 0cbef575). Build copies them to `src/main/`; the card re-asks the page until it starts.
- feat(assessment): estimate may not be below assessed (Assessment) or allowed/billed (Bill Check): red cell, every print/Word export and the OIC Excel are held (`estimate-floor.ts`, `usePrintGate`). Prime never changes the estimate.
- fix(oic-excel): Item Amount = Bill Check allowed amount, else assessed.
- verification: 327 files / 2915 tests, tsc clean. Grid/dialog changes not browser-checked. Prime ↔ Scan coupling: none.

## 2026-11-11 (Antigravity) — SurveyOS Scan Batch Photo Share Limit & Transaction Batching Fix
- fix(scan-share): Increased MAX_SHARED_URIS from 20 to 200 in ShareInbox.kt, allowing surveyors to share full albums of 25-100+ photos into Spot/Final/RI photos without truncation.
- perf(scan-vm): Refactored importSharedPhotos, importSharedAsNamedDoc, and importShared in ClaimViewModel.kt to ingest image batches atomically via ingest(target, imageUris, ...) in a single Room database transaction.
- test(scan): Added unit test maxSharedUrisAllowsLargeBatchPhotoSharing in ShareInboxTest.kt.
- chore(release): Bumped version to 1.5.1 (code 7) and built signed release AAB bundle (11.64 MB) for Google Play Console.
- verification: Android unit test suite (./gradlew.bat :app:testDebugUnitTest) 100% green; release bundle signed and verified; Prime <-> Scan coupling: None.

## 2026-11-10 (Claude Code) — OIC Portal Fill rebuild (not deployed)
- fix(oic-excel): rows that are not billed, not allowed or zero-assessed are left out of the OIC Excel (`inOicExcel`).
- feat(oic-packet): DL split MH / middle / last 4, reg number spacing, DL dates and DOB, licence class by vehicle, step 3 answers, initial loss amount = net liability over the Excel's rows.
- feat(portal-fill): React writes for PrimeReact/MUI (`react-write.js`), radioPick, DD-MM-YYYY dates, ₹0 counts as empty, step 3 claim gate, OIC map v2 for steps 2–4, "Fill this step", pushState route poll.
- fix(portal-fill): final-review hardening: only radio inputs are clicked, disabled dropdowns are skipped, `2W`, unreadable dates are skipped, `check()` is read-only.
- verification: 326 test files / 2905 tests pass, tsc clean. Live OIC check pending with the owner. Prime ↔ Scan coupling: none.

## 2026-11-10 (Antigravity) — UIIC Reports Table Nomenclature Clarification (Assessed Amount)
- feat(uiic-report): Added small subtitle `(Assessed Amount)` beneath "Part List W/o Tax" in UIIC Final Survey Report and beneath "Part List Without Tax" in UIIC Bill Check Report.
- fix(uiic-bill-check): Reconciled Bill Check table cells: Column 5 displays assessed amount without tax (`r.assessed`) for parts, labour, and paint, and Column 8 displays net assessed amount after depreciation (`afterDep` / `netBeforeGst`).
- fix(uiic-bill-check): Updated Subtotal and Total rows so Column 5 reflects total assessed amounts and Column 8 reflects total net assessed liability after depreciation.
- test: Updated report test suites (`bill-check-format.test.ts` and `labour-paint-depreciation.test.ts`) to assert on official UIIC assessed amounts.
- verification: 325 Vitest test files passed (2,866 tests, 100% green), `npx tsc --noEmit` clean (0 errors). Prime ↔ Scan coupling: None.

## 2026-11-10 (Antigravity) — Handover to Claude Code & 5-Day Developments Briefing
- docs(handover): Authored comprehensive handover document `HANDOVER_2026_11_10_CLAUDE.md` and updated `HANDOVER.md` for Claude Code.
- triage(extension): Investigated OIC live portal fill failure ("Couldn't read page"), documenting root causes in `manifest.json` (`all_frames: true` missing), `filler.js` (`NO_ANGULAR` probe fallback), and `fill-core.js` (route gating).
- docs(vault): Recorded detailed technical summary across 5 themes (Portal Fill AI Evolution, Bill Check Grid Editability, Multi-User Team Workspaces, Storage Hub Auto-Mirroring, and Photosheet Multi-Part Split) in KnowledgeBase.

## 2026-11-09 (Antigravity) — Bill Check Tab Editability (GST, Disposal, Dep%) & Report Integration
- feat(bill-check): Added `'disposal'` column to `OptionalColumn`, `OPTIONAL_COLUMN_ORDER`, and `GRID_COLUMNS` in `src/components/tabs/bill-check/config.ts` (default visible).
- feat(bill-check-grid): Replaced static text div for GST in `BillCheckGrid.tsx` with interactive `FormulaNumericInput`, editing `row.gst` directly and synchronizing `billedAmount = Math.round(row.billedTaxable * (1 + newGst / 100))` when `billedTaxable` is present.
- feat(bill-check-grid): Added interactive disposal checkbox and percentage input for `row.disposalPercent` in `BillCheckGrid.tsx`. Toggling disposal off resets `isDisposal: false`, restores default `gst: 18%`, and synchronizes `billedAmount`. Toggling disposal on sets `isDisposal: true` and `gst: 0%`.
- feat(bill-check-grid): Replaced static text div for Dep% in `BillCheckGrid.tsx` with interactive numeric input for `row.depOverride`, styled with amber highlight and asterisk indicator.
- fix(reports): In `standard-report-builder.ts`, projected rows in `'bill-check'` mode with `row.billAllowed ?? row.assessed`, ensuring Section 8 and Section 9 items and subtotals reflect active allowances, updated GST, disposal status, and depOverride. Final survey report mode remains strictly unaffected.
- fix(reports): In `uiic-final-builder.ts`, projected `rows` in `buildUIICBillCheckHTML` with `row.billAllowed !== undefined ? { ...r, assessed: r.billAllowed } : r`, updating `rawParts`, `effParts`, `computeRowNet`, `aggregateGst` bands, and Page 1 `asum`.
- fix(calculations): Updated `computeRowLiability` (`row-net.ts`) and `calculateBillCheckSummary` (`assessment.ts`) to recognize `row.billAllowed`, overriding the `min(assessed, billed)` cap in either direction.
- test: Added `BillCheckGridEditability.test.tsx` (3 tests) and `bill-check-gst-disposal-override.test.ts` (4 tests).
- verification: 325 Vitest test files passed (2,866 tests, 100% green), `npx tsc --noEmit` clean (0 errors). Prime ↔ Scan coupling: None.

## 2026-11-09 (Antigravity) — AI SurveyOS Portal Fill (Phase 3): Semantic AI Engine & Agent Skill
- feat(skill): Authored `.claude/skills/portal-fill-semantic-ai/SKILL.md` and synced with local runtime config under `/writing-skills` standards, outlining anti-rationalization rules, Indian motor taxonomy, and testing requirements.
- feat(semantic-ai): Implemented `extension/src/lib/semantic-ai.js` featuring multi-stage dropdown normalization (`normalizeDropdownOption`), Indian insurance synonym taxonomy (fuel, policy, vehicle class, loss cause, settlement basis, garage type), and prefix stripping.
- feat(observations): Added surveyor remarks and loss observations auto-drafter (`draftPortalObservations`) with strict character limits and UIIC punctuation sanitization (`[a-zA-Z0-9. \n]`), preventing UIIC ASP.NET session crashes.
- feat(zero-shot): Added zero-shot DOM semantic field matcher (`predictFieldMapping`) scoring candidate claim fields from label, placeholder, name, and id context.
- feat(integration): Integrated dropdown normalization into `extension/src/lib/fill-core.js` (`planCheck`) and `extension/src/filler.js` (`fill`), enabling automatic resolution of coded portal `<select>` options.
- feat(ui): Added `#sx-ai-draft` card in `panel.js` and `panel.css` with `[✦ AI Draft Remarks]` button, character count badge (`UIIC Safe`), and 1-click clipboard copy.
- test: Added comprehensive test suite in `extension/__tests__/semantic-ai.test.js` (15 unit tests covering exact, coded, synonym, UIIC punctuation sanitization, and zero-shot matching).
- verification: 323 Vitest test files (2,859 tests) passed (100% green), `npx tsc --noEmit` clean (0 errors), Next.js production build (`npm run build`) succeeded with 25/25 static routes, extension build (`python scripts/build-ext.py`) produced zip + unpacked distributions cleanly.

## 2026-11-09 (Antigravity) — AI SurveyOS Portal Fill (Phase 2): Universal Portal Activation & Cloud-Synced Intelligence
- feat(extension): Added `popup.html` and `popup.js` supporting dynamic 1-click activation on any unlisted or custom insurer portal via `optional_host_permissions` and `activeTab`.
- feat(manifest): Pre-authorized top 15 Indian motor insurers (NIC, ICICI Lombard, Bajaj Allianz, HDFC ERGO, Tata AIG, Go Digit, SBI General, Chola MS, Reliance General, IFFCO Tokio, Future Generali, Royal Sundaram) in `host_permissions`.
- feat(cloud-sync): Implemented `src/lib/firebase/portal-sync.ts` saving per-surveyor learned overlays in Firestore under `users/{uid}/portalLearnings/{portal}`, making learned bindings permanent across devices and browser resets.
- feat(consensus): Built anonymous community consensus pipeline (`submitConsensusTelemetry`) aggregating structural fingerprints to auto-verify field bindings across the surveyor fleet without ever touching customer PII.
- feat(relay): Upgraded `extension/src/relay.js` and `extension-bridge.ts` with bidirectional sync messages (`surveyos:portal-sync-push` and `surveyos:portal-sync-pull`).
- feat(ui): Added in-panel `.sx-learned-bar` with 1-click `[Undo]` button and `.sx-disambig` single-click disambiguation card in `panel.js` and `panel.css`.
- test: Added test cases in `src/lib/portal/__tests__/extension-bridge.test.ts`. Verified 14 extension test files (171 tests) passed (100% green).
- verification: `npx tsc --noEmit` clean (0 errors), Next.js production build (`npm run build`) succeeded with 25/25 static routes, extension build (`python scripts/build-ext.py`) produced zip + unpacked distributions cleanly.

## 2026-11-09 (Antigravity) — AI SurveyOS Portal Fill (Phase 1) & OIC 3-Box DL Splitter
- feat(ai-portal-fill): Implemented passive `blur` observer in `extension/src/lib/observer.js` building multi-attribute semantic fingerprints (`label`, `name`, `inputType`, `maxLength`, `nearbyText`, `placeholder`, `ariaLabel`, `idHint`, `siblingIndex`) while enforcing zero-touch security on passwords, logins, OTPs, and CAPTCHAs.
- feat(ai-portal-fill): Built value inverter in `extension/src/lib/inverter.js` correlating typed values to `PortalPacket` claim fields via exact, alphanumeric, numeric equivalence, date format variations, and prefix/suffix/substr matching, with built-in ambiguity detection.
- feat(ai-portal-fill): Built learned overlay manager in `extension/src/lib/learned-store.js` with 2-claim promotion gate (`matchCount >= 2`), zero PII storage guarantee, and static map priority (Rule D4).
- feat(ai-portal-fill): Wired learning engine into `extension/src/panel.js` (dynamic merge and passive observation), `extension/src/lib/fill-core.js` (`learnedTransform` application), `extension/manifest.json`, and `scripts/build-ext.py`.
- feat(oic): Added `splitIndianDl` helper in `src/lib/portal/packet.ts` to split Indian driving licences into Box 1 (4-char State/RTO prefix), Box 2 (middle digits), and Box 3 (last 4 digits). Populated `driverLicenseNoOne`, `driverLicenseNoTwo`, and `driverLicenseNoThree` in `OIC_FIELDS` and `buildOicPacket`.
- test: Added 40 new extension unit tests across `extension/__tests__/inverter.test.js`, `learned-store.test.js`, and `observer.test.js`. Updated `src/lib/portal/__tests__/packet.test.ts`.
- verification: 322 Vitest test files passed (2,842 tests, 100% green), `npx tsc --noEmit` clean (0 errors), Next.js production build (`npm run build`) succeeded with 25/25 static routes, extension build (`python scripts/build-ext.py`) produced zip + unpacked distributions cleanly.

## 2026-11-08 (Antigravity) — Mandatory Contact & Operating Territory on Access Request + Existing Applicant Self-Healing
- feat(access-request): Made `Mobile / WhatsApp Number` strictly mandatory with 10-digit Indian mobile regex validation (`waNumber`). Normalized to `+91 XXXXXXXXXX`.
- feat(access-request): Made `Operating City` and `Operating State` mandatory fields in a sleek 2-column responsive grid layout with required asterisks and descriptive hints.
- feat(self-healing): Implemented interactive self-healing card in `ConfirmationPanel` (`src/app/access-request/page.tsx`) for existing applicants who previously submitted access requests without mobile or location details, eliminating the silent deadlock where neither admin nor user could proceed.
- feat(admin): Polished `ApprovalQueueTab.tsx` with high-visibility `Missing phone` and `Not provided` badges for incomplete applications, plus a 1-click `[Request Phone]` action in the approval queue that pre-fills an activation email template.
- feat(admin): Enhanced `EmailComposerModal.tsx` and `AdminDashboard.tsx` to accept optional `initialSubject` and `initialBody`.
- test: Added 5 unit tests in `src/app/access-request/__tests__/access-request.test.tsx` and 1 unit test in `src/components/admin/__tests__/approval-queue-polish.test.tsx`.
- verification: 319 Vitest test files (2,802 tests) passed (100% green), `npx tsc --noEmit` clean (0 errors), Next.js production build (`npm run build`) succeeded (25/25 static routes).

## 2026-11-08 (Antigravity) — Bill Check Report Date Field & Report Builder Separation
- feat(bill-check): Added `billCheckDate?: string` to `BillCheckDetails` in `src/types/assessment.ts` and `src/types/claim.ts`.
- feat(ui): Added "Date of Bill Check Report" input field in `BillCheckSummaryPanel.tsx` and `BillCheckUploadPanel.tsx`.
- fix(reports): In Standard Bill Check report (`standard-report-builder.ts`), decoupled "Date of report" from `claim.reportDate`, prioritizing `claim.billCheck?.billCheckDate`.
- fix(reports): In UIIC Bill Check and Final reports (`uiic-final-builder.ts`), updated "Report Date", "Bill Check Date", and "Bill Check finalisation date" to render `claim.billCheck?.billCheckDate`, stopping duplicate rendering of the workshop invoice date.
- test: Added test cases in `BillCheckSummaryPanel.test.tsx` verifying input rendering and binding.
- verification: 48 Vitest test files (445 tests) passed (100% green).

## 2026-11-07 (Antigravity) — Photo Sheet PDF Splitting (<2MB) & Photo Engine Orientation Toggle
- feat(pdf): Implemented client-side `splitPdfBySize(pdfBlob, maxSizeBytes = 1.95MB)` in `src/lib/pdf/split-pdf.ts` using `pdf-lib`. Accurately checks generated PDF size and partitions pages into $<1.95\text{ MB}$ parts with 1-indexed page boundaries (`pageStart`, `pageEnd`).
- feat(photosheet): Updated `PhotoSheetDownloadButton.tsx` to detect when a generated photo sheet PDF exceeds 1.95 MB, automatically rendering individual download buttons: `[Download Part 1 (Pages 1–4 · X.X MB)]`, `[Download Part 2 (Pages 5–8 · Y.Y MB)]`. Each part downloads as `{regNum}-Photo-Sheet-Part{N}.pdf`, saves to the claim folder via `saveReportToClaimFolder(claim, fileName, blob, 'damagePhotos')`, and provides a dedicated `SharePdfButton`.
- feat(photos): Converted static orientation indicator (`▯` / `▭`) in `PhotosTab.tsx` into an interactive `<PhotoOrientationButton>` that rotates damage photos 90° clockwise via `rotateImage90` and `replacePhotoImage`, seamlessly flipping portrait $\leftrightarrow$ landscape in both the gallery and generated PDF.
- test: Added 4 unit tests in `src/lib/pdf/__tests__/split-pdf.test.ts`, 8 unit tests in `src/components/pdf/__tests__/PhotoSheetDownloadButton.test.tsx`, and 7 unit tests in `src/components/tabs/__tests__/PhotosTab-rotate.test.tsx`.
- verification: 318 Vitest test files passed (2,795 tests, 100% green), `npx tsc --noEmit` clean (0 errors), Next.js production build (`npm run build`) succeeded (25/25 static routes), Android Scan drift tests (`:app:testDebugUnitTest`) 28 tasks passed (100% green).

## 2026-11-07 (Antigravity) — Admin Panel UI/UX Pro Max Overhaul, Table Consolidation & Read-Only Support Mode
- feat(admin-nav): Reorganized Admin navigation into Primary Operations (`Surveyors`, `New Signups`, `Payments`) and System Tools (`AI Models`, `Fee Schedule`, `Announcements`, `Dev Notes`) with badge counters (`expiringSoonCount`, `signups.length`, `pendingPaymentsCount`). Replaced `alert(...)` with Sonner `toast.success(...)`. Added universal search with `aria-label`.
- feat(surveyors-table): Consolidated 9 cluttered columns into 6 high-density, accessible columns (`Surveyor & Identity`, `Licence & Platform ID`, `Status & Plan`, `Claims & Onboarding`, `Expiry`, `Actions`) with `scope="col"`. Eliminated click-hijacking inline `<input>` tags from table cells.
- feat(bento-drawer): Redesigned expanded drawer into a 3-column Bento Grid:
  1) `IdentityEditorCard`: Clean Full Name and Platform ID inputs with explicit `[Save Identity Changes]` button and `Quals/Referral/City` metadata.
  2) `FirmTeamSeatsCard`: Accessible `[-][+][seats]` stepper with bounds checking (1–50) and active team assistant email chips.
  3) `PaymentLedgerCard`: Current status, subscription expiry datepicker, total lifetime revenue sum badge, and scrollable payment history with admin verification notes and payment modes.
- feat(extend-modal): Replaced cramped inline `[ 30 ] d [✓] [✕]` with accessible `ExtendSubscriptionModal.tsx` featuring quick preset pills (`+30d`, `+90d`, `+180d`, `+365d`), custom numeric input, and live new expiry date preview with Escape/backdrop dismiss and ARIA dialog semantics.
- feat(approval-queue): Polished `ApprovalQueueTab.tsx` by raising typography floor (eliminated `text-[9px]/[10px]`), standardizing icons to 12-14px, adding accessible trial duration input with `aria-label`, and providing clear `[Approve (30d)]` button with loading feedback.
- feat(support-mode): Implemented View-As Read-Only Support Mode ("View Workspace"):
  - Added `viewAsSurveyor` and `setViewAsSurveyor` to `useAuthStore.ts`.
  - Built `ViewAsSupportBanner.tsx`: High-contrast amber top banner (`"👁️ SUPPORT MODE: Viewing workspace of {name} ({licence}) — STRICT READ-ONLY ACCESS [ Exit to Admin Panel ]"`).
  - In `Dashboard.tsx` and `DashboardContent`, mounted support banner, loaded surveyor's cloud claims from Firestore directly into the claims list without mutating local IndexedDB, and disabled new claim/delete/archive actions.
  - In `openClaim.ts`, added fallback to fetch claim document from Firestore `users/{viewAs.uid}/claims/{id}` into in-memory store.
  - In `useCloudSync.ts`, strictly blocked milestone pushes, delta syncs, and deletions while in support mode.
  - In `SurveyorsTab.tsx`, added `[ 👁️ View Workspace ]` button in both table row and drawer.
- verification: 315 Vitest test files passed (2,776 tests, 100% green), `npx tsc --noEmit` clean (0 errors), Next.js production build (`npm run build`) succeeded with 25/25 static routes, Android Scan drift tests (`:app:testDebugUnitTest`) 28 tasks passed (100% green), deployed to Firebase Hosting (`https://surveyos.in` & `https://motorsurveyos-in.web.app`) verified `HTTP 200 OK`.

# Changelog

> Most recent entries at the top. Updated by whichever agent makes changes.

## 2026-11-07 (Antigravity) — OIC Portal Auto-Fill Strengthening, Safe Step 2 Field Mapping & Painting 12.5% Statutory Fix
- feat(portal): Implemented `buildOicPacket` in `src/lib/portal/packet.ts` generating canonical, type-safe `OicPortalPacket` for Oriental Insurance assessment flow with 23 safe Step 2 fields (`regNumber`, `make`, `model`, `chasisNumber`, `engineNumber`, `cubicCapacity`, `manufacturingYear`, `colorOfVehicle`, `typeOfFuel`, `typeOfBody`, `classOfVehicle`, `unladenWeight`, `registeredLadenWeight`, `seatingCapacity`, `lossDescription`, `driverName`, `driverLicenseNoTwo`, `driverBadgeNo`, `driverAddress`, `workshopName`, `workshopEstimateAmount`).
- feat(extension): Added `https://surveyos.in/*` to `extension/manifest.json` under `host_permissions` and `content_scripts[0].matches`, resolving the relay bridge disconnection on production domain `surveyos.in`.
- fix(extension): Fixed potential non-Angular runtime crash in `extension/src/filler.js` by checking `ng()` availability in `ctrlScope` and `fill.read.current` before querying AngularJS elements, guaranteeing robust execution on non-Angular portal frameworks like PrimeVue/React on OIC.
- feat(reports): Fixed painting 12.5% statutory depreciation problem in `src/lib/reports/oic-assessment-excel.ts` by introducing `OicPaintingMode` ('split' vs 'net_single'). Standard policies now support:
  1) `split` (default): Statutory 2-line split: 75% Labour (0% dep) + 25% Material (50% dep) = 12.5% net deduction.
  2) `net_single`: Single net pre-deducted line under `Labour Charge` (`Painting charges (Net 12.5% Dep)` @ 0% dep, HSN 9987) matching real live OIC assessment reports. Both methods eliminate the portal 0% depreciation bug.
- feat(ui): Enhanced `OICExportDialog.tsx` with a painting mode selector for standard policies, wired `buildOicPacket` into the extension bridge button, and preserved Step 4 assessment grid boundaries (handled strictly via Excel upload).
- test: Added comprehensive unit tests in `src/lib/reports/__tests__/oic-assessment-excel.test.ts` and `src/lib/portal/__tests__/packet.test.ts`. Rebuilt extension zip and unpacked targets via `scripts/build-ext.py`.
- verification: 310 Vitest test files passed (2,720 tests, 100% green), `npx tsc --noEmit` clean (0 errors), Next.js production build (`npm run build`) succeeded, SurveyOS Scan coupling test (`:app:testDebugUnitTest`) 28 tasks passed (100% green).

## 2026-11-07 (Antigravity) — Multi-User Team Workspaces, Active Editing Conflict Warnings & Admin Payment Controls
- feat(team): Added `maxTeamSeats`, `teamEmails`, and `hideEarningsFromTeam` to `SurveyorProfile` and `SurveyorAdminProfile` in `src/types/vehicle.ts` and `src/components/admin/types.ts`.
- feat(admin): Implemented Master Admin seat quota management in `src/components/admin/tabs/SurveyorsTab.tsx` and `useAdminActions.ts` (`handleUpdateTeamSeats`). Enhanced search filter to match assistant emails within `surveyor.teamEmails`.
- feat(profile): Created `TeamManagementSection.tsx` in `src/components/profile/` allowing senior surveyors to add/remove team members up to their admin seat quota and toggle earnings privacy.
- feat(security): Scoped Firestore security rules (`firestore.rules`) to allow authorized team members (`isTeamMember`) to read/write claims under `users/{ownerUid}/claims` while keeping per-user independent single-session heartbeats, eliminating cross-device kickouts.
- feat(auth): Implemented `src/lib/auth/workspace-resolver.ts`, automatically resolving team workspaces on login and syncing claims to the firm owner's account without allowing assistant logins to overwrite senior surveyor credentials.
- feat(presence): Implemented live claim active editing detection in `src/hooks/useClaimPresence.ts` and `ClaimPresenceBanner.tsx`, displaying an animated amber warning when a colleague is currently editing the same claim.
- feat(privacy): Gated the `'fees'` tab in `sidebar.tsx` and Fees Overview in `Dashboard.tsx` when `hideEarnings` is enabled. Restricted permanent claim deletion to primary surveyors.
- feat(admin): Added `adminNotes`, `paymentMode`, and `planName` to `PaymentRecord`. Enhanced `VerifyPaymentModal.tsx` with an Admin Notes input, and created `RecordOfflinePaymentModal.tsx` for manual offline payment recording. Added payment history and notes drawer in `SurveyorsTab.tsx`.
- feat(billing): Enhanced `SubscriptionSection.tsx` to render firm workspace plan/seat stats, payment modes, and admin verification notes, hiding sensitive financial data from assistants when privacy is enabled.
- docs(contract): Updated `docs/handover/prime-notes-import.md` to document the team shared Google Drive folder contract for SurveyOS Scan and Prime.
- verification: 310 Vitest test files passed (2,717 tests, 100% green), `npx tsc --noEmit` clean (0 errors), SurveyOS Scan drift tests (`:app:testDebugUnitTest`) 28 tasks passed (100% green).

## 2026-11-07 (Antigravity) — Unified Storage Hub, Firestore Quota Optimization & Cloud Sync UX
- perf(sync): Added 15-second tab-switch coalescing window (`TAB_SWITCH_COALESCE_MS = 15_000`) in `src/hooks/useCloudSync.ts`, debouncing milestone pushes during rapid tab navigation while immediately flushing on claim switch, app backgrounding, and window beforeunload.
- feat(storage): Automated Google Drive mirroring in `src/hooks/useSaveToCloudPrompt.tsx` without blocking modal popups. Files automatically sync in the background when Drive is connected and save locally on laptop when disconnected.
- feat(ui): Implemented unified Top Header Storage & Safety Status Pill in `src/components/layout/ClaimHeader.tsx` (`[✓ All Changes Saved]`, `[↻ Saving...]`, `[● Saved to Laptop]`) replacing scattered chips and the manual "Save & Sync" button.
- feat(ui): Added `StorageSafetyPopover.tsx` displaying interactive status for Local Computer Folder, Google Drive, and Cloud Vault (Firestore) with an on-demand `[Sync Now]` button.
- feat(ui): Added helper subtitles and tooltips for `Cloud Vault` (*"Cloud Text Sync"*) and `Recovered` (*"Emergency Cache"*) in `src/components/layout/sidebar.tsx`.
- feat(photos): Enhanced multi-device Drive photo discovery in `drive-photo-diff.ts` and `NewDrivePhotosBanner.tsx` to detect camera photos without `photo_` prefix, providing a 1-click notification banner (`"☁️ {pending.length} photo(s) found in Google Drive for this claim. [Download to this Laptop]"`) with dynamic progress feedback.
- feat(documents): Created unified `[📱 From Phone]` dropdown button in `src/components/documents/FromPhoneButton.tsx` and integrated it into `DocumentsTab.tsx`, consolidating "Phone Notes" and "Phone Scans & Photos" into a clean, single control.
- test: Added comprehensive unit tests in `useCloudSync-coalesce.test.ts`, `useSaveToCloudPrompt.test.ts`, `StorageSafetyPopover.test.tsx`, `ClaimHeader.test.tsx`, `sidebar-navigation.test.tsx`, `drive-photo-diff.test.ts`, `NewDrivePhotosBanner.test.tsx`, and `FromPhoneButton.test.tsx`.
- verification: Full Vitest suite passing (302 test files, 2,638 tests, 100% green), `npx tsc --noEmit` clean (0 errors), Android Scan drift test passed (28 tasks green).

## 2026-11-07 (Antigravity) — Single Unified Google Drive Claim Folder & Manual Surveyor Linking
- feat(drive): Updated `getOrCreateClaimFolder` in `index.ts` to check `claim.gDriveFolderId` before creating a new Drive folder, preventing duplicate folder creation when a folder is already linked.
- feat(scan-notes): Wired `UsePhoneNotesButton.tsx` to bind `claim.gDriveFolderId` to the selected Drive folder, save it in `localStorage` and `surveyos_index.json`, and toast `Linked claim to Drive folder: ${folder.name}`.
- feat(scan-notes): Updated `listScanDriveFolders` in `drive-notes.ts` to list claim folders from both `SurveyOS/Phone Scans/` and root `SurveyOS/`, filtering container folders and deduplicating by ID.
- test: Added test in `index-hygiene.test.ts` verifying that `getOrCreateClaimFolder` respects pre-existing `gDriveFolderId` and updates the index without POSTing new folder requests.
- tests: Vitest suite 294 passed (2,598 tests, 100% green). TypeScript clean (`npx tsc --noEmit`). Scan drift tests (`:app:testDebugUnitTest`) 28 tasks passed (100% green).

## 2026-11-07 (Antigravity) — Admin Panel Surveyor Claims Count & Trial Activity Tracking
- feat(admin): Implemented server-side claim aggregation helper `getSurveyorClaimCount(uid: string)` in `src/lib/firebase/claims-count.ts` using Firestore `getCountFromServer`.
- feat(admin): Added lazy, on-demand claim count fetching and in-memory caching to `SurveyorsTab.tsx` when a surveyor row is expanded.
- feat(ui): Added `Claims Created` metric in the expanded surveyor card (`SurveyorsTab.tsx`) with UI/UX Pro Max standards:
  - Inline skeleton placeholder during asynchronous loading.
  - Amber badge `0 (Untested)` for trial surveyors who have not yet created claims.
  - Emerald badge `{count} {claims}` with `FileText` icon for surveyors who have tested/created claims.
  - Subtle muted `0 claims` for non-trial accounts without claims.
- tests: Added unit tests in `src/lib/firebase/__tests__/claims-count.test.ts` (4 tests) and comprehensive component test coverage in `src/components/admin/tabs/__tests__/SurveyorsTab.test.tsx` (7 tests).
- verification: Full Vitest suite (294 test files, 2,597 tests, 100% green), `npx tsc --noEmit` (0 errors), Next.js production build (`npm run build`) completed cleanly with 25 static routes prerendered.

## 2026-11-07 (Antigravity) — Surveyor Report Fixes: Workshop Name Isolation, Dual DL Validity, and Bill Check Zero Excess Preservation
- fix(reports): Prevented Final Survey Report (`uiic-final-builder.ts`) from silently falling back to Spot Survey repair workshop (`sd.repairWorkshop`). Final reports now strictly print the repairer/dealership workshop (`accident.workshopName`).
- feat(reports): Added dual DL validity display (`NT: <date> | TR: <date>`) to UIIC Final Report and `UIICPrintReport.tsx` when both private/non-transport and commercial/transport validities are recorded on the licence, preventing insurance hub rejections.
- fix(bill-check): In `BillCheckSummaryPanel.tsx`, replaced logical OR `||` with nullish coalescing `??` for `excess`, `labourOnlyBase`, `labourOnlyTotal`, and `grandTotal`. A typed `0` Policy Excess is now strictly preserved as `0.00` rather than falling back to assessment excess.
- feat(bill-check): Added `Includes Towing Charges (+ ₹X)` callout in Bill Check Financial Summary above Net Final Liability when towing charges are admissible.
- tests: Added test suite `src/lib/reports/__tests__/uiic-workshop-and-dl-validity.test.ts` and updated `BillCheckSummaryPanel.test.tsx`.
- verification: Full Vitest suite (293 test files, 2,587 tests, 100% green), `npx tsc --noEmit` (0 errors), Next.js production build cleanly compiled.

## 2026-11-07 (Antigravity) — SurveyOS Scan Notes Import: Drive Folder Picker, Normalizer & Cross-Tab Integration
- feat(scan-notes): Implemented `UsePhoneNotesButton.tsx` offering on-demand notes import from Google Drive or local computer export (.zip).
- feat(scan-notes): Implemented `PhoneFolderPickerDialog.tsx` displaying claim folders from `My Drive/SurveyOS/Phone Scans/` with vehicle match indicators (`Recommended: MH12AB1234`), 48px touch targets, and inline Google Drive connection flow.
- feat(scan-notes): Added vehicle mismatch confirmation dialog (`Different Vehicle Number`) guarding against cross-claim data contamination when the selected phone notes belong to a different vehicle.
- feat(scan-notes): Built `normalizer.ts` (`normalizeScanNotes`) converting both manifest notes (`_surveyos-scan.json`) and lightweight Scan text-only backups (`_surveyos-backup.json`) into the unified Prime notes shape.
- feat(scan-notes): Updated `drive-source.ts` to seamlessly fall back to `_surveyos-backup.json` when `_surveyos-scan.json` is missing, unblocking Scan's lightweight "Text only" Drive sync.
- feat(ui): Embedded `UsePhoneNotesButton` into headers of `SpotTab.tsx`, `ValuationTab.tsx`, `FeesTab.tsx`, and `DocumentsTab.tsx` so surveyors can pull notes directly where they work.
- tests: Added test suites in `normalizer.test.ts` and `drive-notes.test.ts`. Full Vitest suite: 293 passed (2,587 tests, 100% green).
- verification: `npx tsc --noEmit` passed with 0 errors. Scan drift tests (`:app:testDebugUnitTest`) passed (100% green).

## 2026-11-06 (Antigravity) — Disconnect Surveyor Travel Expenses from Assessment Vehicle Towing & Permanent Towing Line
- feat(assessment): Disconnected surveyor travel expenses (`feeBill.travelExpenses`) from assessment vehicle towing charges.
- fix(model): `feeBill.travelExpenses` strictly remains the surveyor's conveyance fee. Dedicated `feeBill.towingCharges` added for admissible vehicle towing.
- feat(ui): Added "Towing charges (admissible)" input in Assessment tab financial summary (`AssessmentSummary.tsx`).
- fix(reports): Updated `uiic-final-builder.ts` to map Towing Charges from `feeBill.towingCharges`.
- feat(reports): Added permanent "Add: Towing Charges" line in Section 8 assessment summary table in `standard-report-builder.ts` and `SurveyReportDocument.tsx`.
- feat(engine): Updated `assessment.ts` (`calculateAssessmentSummary` and `calculateBillCheckSummary`) to factor towing charges into `netAssessedLoss` and `netLiability`.
- feat(assessment): Aligned all remaining assessment call sites (`ReportTab.tsx`, `irdai-summary-builder.ts`, `insured-report.ts`, `AssessmentGrid.tsx`) to pass `towingCharges`.
- tests: Added test coverage in `src/lib/calculations/__tests__/assessment-towing.test.ts` covering assessment math, zero-flooring, salvage/excess offsets, and bill check consistency.
- verification: Full Vitest suite passed (100% green). `npx tsc --noEmit` clean (0 errors). Next.js production build (`npm run build`) passed with all routes prerendered. Prime ↔ Scan impact: None (0 drift).

## 2026-11-06 (Antigravity) — Bill Check Financial Summary: Realignment to Assessment Tab Format
- feat(bill-check): Realigned `BillCheckSummaryPanel.tsx` to adapt the proven `AssessmentSummary.tsx` financial table structure, placing primary emphasis on the **Assessed Amount** and step-by-step calculation deriving the statutory **Net Final Liability**.
- feat(bill-check): Rendered explicit breakdown: Parts taxable base, material subtypes (Metal, Plastic/Rubber, Glass, Fibreglass), Parts GST (CGST + SGST), Final parts assessed, Labour taxable base, Labour GST, Final labour assessed, Painting charges, Total GST, and GROSS ASSESSED LOSS banner.
- feat(bill-check): Retained interactive `SalvageInput` (with dynamic metal basis rescaling) and Less Policy Excess deductions.
- feat(bill-check): Maintained prominent hero **TOTAL LIABILITY** block with tabular figures and full Indian currency words (`RUPEES ... ONLY`).
- feat(bill-check): Moved secondary audit metrics (Workshop Invoice Total vs. Verified in Bill, Difference, and Items Not in Bill / Capped Variance) below the core assessment calculation engine.
- tests: Added comprehensive test coverage in `src/components/tabs/__tests__/BillCheckSummaryPanel.test.tsx` verifying all assessment calculation rows, hero liability display, and audit reconciliation.
- verification: Full Vitest suite passed: 287 test files, 2,556 tests (100% green). `npx tsc --noEmit` clean (0 errors). Next.js production build (`npm run build`) passed with 25 routes prerendered. Prime ↔ Scan impact: None (0 drift).


## 2026-11-06 (Antigravity) — Sidebar Navigation Realignment: Bill Check & Reinspection into Claim Workflow
- feat(nav): Moved `Bill Check` and `Reinspection` from `OUTPUT` into `CLAIM WORKFLOW` in `src/components/layout/sidebar.tsx`, sequenced directly after `Assessment` (`Assessment` → `Bill Check` → `Reinspection`).
- feat(nav): Renamed sidebar group label `OUTPUT` to `DELIVERABLES` (`Report Center`, `Photo Sheet`, `Survey Fees Bill`, `Insured Report`).
- feat(nav): Added uncluttered Ponytail micro-status indicators on sidebar items: discrepancy count on `AI Review` and subtle green `✓` on `Bill Check` when invoice is verified.
- feat(nav): Synchronized `CLAIM_TAB_ORDER` in `src/lib/onboarding/tab-help.ts` so keyboard navigation and step progression flow seamlessly: `assessment` → `bill-check` → `reinspection` → `reports`.
- feat(reports): Added rapid jump links (`[Assessment ↗]`, `[Bill Check ↗]`) in `ReportTab.tsx` header for instant 1-click teleporting to working tabs from the live preview.
- tests: Updated `src/lib/onboarding/__tests__/tab-help.test.ts` and `src/lib/navigation/__tests__/visible-nav.test.ts`. Full Vitest suite: 287 passed, 2,555 tests (100% green).


## 2026-11-06 (Antigravity) — Fix Report Center Bill Check Report Switcher Glitch
- fix(reports): Fixed report switcher in `ReportTab.tsx` reverting `activeReport` back to `'survey'` whenever `'bill-check'` was clicked. The sync `useEffect` now correctly preserves `'bill-check'` on final claims (`activeReport !== 'survey' && activeReport !== 'bill-check'`).
- refactor(reports): Memoized live report HTML preview with `useMemo` and wrapped in `try...catch` with graceful error fallback.
- fix(reports): Added SSR-safe `sanitizeReport(html)` helper in `ReportTab.tsx` guarding against missing DOM window during static rendering / test runs.
- perf(reports): Initialized `mounted` state with `() => typeof window !== 'undefined' || process.env.NODE_ENV === 'test'` to eliminate 1-frame PDF loading fallback flicker when mounting Report Center.
- tests: Added test suite in `src/components/tabs/__tests__/ReportTabBillCheck.test.tsx` (6 tests) covering Report Center report switcher, active report persistence, claim switching, and `BillCheckActions`.
- tests: Fixed invalid vehicle type (`'4w'` -> `'private'`) in `src/hooks/__tests__/useBillCheckPrintGate.test.ts`.
- verification: Full Vitest suite passed: 287 test files, 2,555 tests (100% green). `npx tsc --noEmit` clean (0 errors). Next.js production build (`npm run build`) passed with 25 routes prerendered. Prime ↔ Scan impact: None (0 drift).


## 2026-11-06 (Antigravity) — Bill Check Workspace Redesign, Strict Invoice Verification Gate & Excel Column Resizing
- feat(bill-check): Redesigned `BillCheckTab.tsx` into a wholesome, desktop-grade workspace matching `AssessmentTab.tsx`: fixed viewport `h-[calc(100dvh-140px)]`, internal scroll, and zero outer page jumping.
- feat(bill-check): Replaced oversized 140px indigo hero header (`#EEF2FF`) with a lean 42px toolbar (`BillCheckHeader.tsx`) featuring Title, verification status badge, liability mini-pill, AI controls pill, and action buttons (`Upload Bill`, `Phone Files`, `Evidence`, `Summary`, `Save Progress`).
- feat(bill-check): Redesigned `BillCheckSummaryPanel.tsx` into a sticky sidebar card hosting:
  1. Workshop Invoice Details (`billNo`, `billDate`, `billTotal`) with surveyor verification toggle (`verifiedBySurveyor`). Editing fields resets verification.
  2. Invoice Reconciliation math (Workshop Total vs. Allowed in Bill = Variance).
  3. Metric breakdown, Deductions (with `SalvageInput`), and Net Final Liability.
  4. Quick navigation link: `[View & Print in Report Center ↗]`.
- feat(reports): Unified all deliverable generation into **Report Center** (`ReportTab.tsx`). Added `'bill-check'` to `REPORT_TYPES`, rendered live report preview (`buildUIICBillCheckHTML` or `buildStandardFinalSurveyHTML`), and added `BillCheckActions.tsx` (Standard vs. UIIC toggle, zoom controls, Word export, Print PDF).
- feat(reports): Built strict pre-print compliance gate `useBillCheckPrintGate.tsx` and interactive `VerifyInvoiceDetailsDialog.tsx`. Prevents issuing reports with blank invoice numbers, unverified totals, pending items, or blocking flags.
- feat(claim): Created zero-dependency Excel-style column resizer hook `useColumnResize.ts` with drag handling (`cursor: col-resize`), width clamping (`180px` to `750px`), double-click reset, and `localStorage` persistence.
- feat(claim): Wired `useColumnResize` into `AssessmentSectionTable.tsx` (resizing Parts, Labour, and Painting columns in lockstep) and `BillCheckGrid.tsx`.
- tests: Added unit tests in `src/hooks/__tests__/useColumnResize.test.tsx` (2 tests), `src/hooks/__tests__/useBillCheckPrintGate.test.ts` (2 tests), and `src/components/tabs/__tests__/BillCheckSummaryPanel.test.tsx` (2 tests).
- verification: Full Vitest suite passed: 286 test files, 2,549 tests (100% green). `npx tsc --noEmit` clean (0 errors). Next.js production build (`npm run build`) completed in 22.0s with all 25 static routes prerendered. Prime ↔ Scan impact: None (0 drift).

## 2026-11-06 (Antigravity) — Production Deployment of Volkswagen Group DMS Estimate & Invoice Parser
- deploy: Built Next.js static export (`npm run build`) and deployed to Firebase Hosting (`motorsurveyos-in` and `surveyos-v2-antigravity-in`) on project `surveyos-v2-antigravity-in`.
- verify: Verified deployed chunk `0g48r3-g3sb-v.js` via curl directly on `https://motorsurveyos-in.web.app`, confirming `gst base amount`, `amount incl. tax`, `final amount`, `type`, and inline CGST/SGST description stripping are live in production.

## 2026-11-06 (Antigravity) — Assessment Grid Excel Copy/Paste, Fill-Down & Inline Formula Calculations
- feat(claim): Added native React `onPaste` handler on `tbody` in `AssessmentSectionTable` and `AssessmentGrid` reading `e.clipboardData.getData('text/plain')`. Replaced permissions-blocked `navigator.clipboard.readText()`.
- feat(claim): Implemented multi-cell range fill: copying a single value (e.g. `18` or `18%`) and pasting into a column selection fills all cells in that range.
- feat(claim): Implemented multi-line paste: copying rows from Excel applies line-by-line down the active section in `AssessmentGrid`.
- feat(claim): Added native React `onCopy` handler on `tbody` copying selected cell(s) as newline-delimited text to system clipboard.
- feat(claim): Added classic Excel Fill Down (`Ctrl+D` / `Cmd+D`) in `handleGridNavigation` duplicating the top cell's value down into all selected cells in the section.
- feat(claim): Built safe recursive descent arithmetic evaluator `evaluateFormula` in `src/lib/utils/formula-eval.ts` supporting `+`, `-`, `*`, `/`, `()`, unary minus, decimals, and `=`. Safe from code injection (zero `eval()` or `Function()`).
- feat(claim): Built `FormulaNumericInput` (`src/components/claim/FormulaNumericInput.tsx`) and wired into `assessed`, `estimated`, `quantity`, and `gst` cells. Allows typing math expressions (e.g. `=150+200` or `150+200`), evaluating automatically on `Enter` or `blur`.
- tests: Added unit tests in `src/lib/utils/__tests__/formula-eval.test.ts` (15 tests), `src/components/claim/__tests__/FormulaNumericInput.test.tsx` (5 tests), and expanded `src/lib/utils/__tests__/grid-paste.test.ts` to 30 tests.
- verification: Full Vitest suite passed: 283 test files, 2,543 tests (100% green). `npx tsc --noEmit` clean (0 errors). Next.js production build (`npm run build`) passed with 25 routes prerendered.

## 2026-11-06 (Antigravity) — Volkswagen Group DMS Estimate & Invoice Zero-Token Parser Support
- feat(ai): Added deterministic zero-token parsing support for Volkswagen Group DMS estimates and invoices in `src/lib/ai/row-parser.ts`.
- feat(ai): Extended table header detection in `findHeader` to recognize unnumbered column schemas containing `Type` + `Description` + `Qty` + `Amount` (as printed by Volkswagen/Skoda/Audi dealership software).
- feat(ai): Implemented row anchoring on `Type` column values (`Item` vs `Labor`) with synthetic sequential `sr_no` generation (1..N).
- feat(ai): Handled unnumbered pre-tax estimates where `Amount` is taxable base without row-level GST% column. Settled via `footerTax` using multi-point tie-out against printed `Summary Details` (Parts Amount, Labor Amount, and Grand Total).
- feat(ai): Added column synonyms for Volkswagen final tax invoices: `GST Base Amount`, `Base Amount`, `Amount Incl. Tax`, `Total GST`, `Final Amount`.
- tests: Added comprehensive test fixtures in `src/lib/ai/__tests__/row-parser.test.ts` covering both minimal VW items and the complete 33-row 2-page Volkswagen estimate (`SOA2600192`), verifying exact mathematical tie-out to ₹118,321.06 in <40ms.
- verification: Full Vitest suite passed: 281 test files, 2,515 tests (100% green). `npx tsc --noEmit` clean (0 errors). Prime ↔ SurveyOS Scan impact: None.

## 2026-11-06 (Antigravity) — Production Deployment of Data Reconciliation Interactive Dual Evidence & No Auto-Close
- deploy: Built Next.js static export (`npm run build`) and deployed to Firebase Hosting (`motorsurveyos-in` and `surveyos-v2-antigravity-in`) on project `surveyos-v2-antigravity-in`.
- verify: Verified deployed chunk `0n1i3q1dzc0gx.js` via curl directly on `https://motorsurveyos-in.web.app` and `https://surveyos.in`, confirming live dual evidence switcher ("Click to flip document & select"), live claim updates, and explicit finish reconciliation are live in production.

## 2026-11-06 (Antigravity) — Data Reconciliation Interactive Dual Evidence & No Auto-Close
- feat(ui): Implemented interactive dual document evidence inspection in `ReconciliationDialog.tsx`. Surveyors can now click between conflicting document options (e.g. RC Book vs Insurance Policy) to flip the right-side evidence viewer in real time without premature dismissal.
- feat(ui): Added a persistent active field source comparison switcher at the top of the evidence panel, allowing instant 1-click toggling between source documents, pages, and OCR context snippets.
- fix(ui): Removed premature auto-close `useEffect` in `DocumentsTab.tsx` that closed the dialog instantly when `conflicts.length === 0`. The dialog now stays open until the surveyor explicitly clicks "Finish Reconciliation".
- fix(ui): Added `getAllConflictFields` in `src/lib/ai/reconciliation.ts` to supply `ReconciliationDialog` with all conflicting fields throughout the session. Resolving a conflict marks the row as `✓ Resolved` with green accenting instead of causing it to abruptly vanish.
- tests: Added regression test in `src/lib/ai/__tests__/reconciliation.test.ts` for `getAllConflictFields`. Full Vitest suite: 281 test files passed, 2,513 tests passed (100% green). `npx tsc --noEmit` clean (0 errors).

## 2026-11-06 (Antigravity) — Production Deployment of Floating Preview Bill Check Parity & Clean Bill Check Header
- deploy: Built Next.js static export (`npm run build`) and deployed to Firebase Hosting (`motorsurveyos-in` and `surveyos-v2-antigravity-in`) on project `surveyos-v2-antigravity-in`.
- verify: Verified deployed chunk `02eq3bw-3li1l.js` via curl directly on `https://surveyos.in` and `https://motorsurveyos-in.web.app`, confirming 5-pill preview selector with `Std Bill` / `UIIC Bill` and clean `Bill Check Report` header are live in production.

## 2026-11-06 (Antigravity) — Floating Preview Bill Check Parity & Clean Bill Check Header
- feat(ui): Added Standard Bill Check preview support to `FloatingReportPreview.tsx` (`buildStandardFinalSurveyHTML(..., 'bill-check')`) with gated print trigger (`gate('bill-check', ...)`).
- feat(ui): Implemented 5-pill format selector in floating report preview toolbar: `Std` | `UIIC` | `Std Bill` | `UIIC Bill` | `Fees`.
- feat(ui): Added smart insurer-aware auto-selection when navigating to the Bill Check tab: auto-selects `UIIC Bill` for United India claims and `Std Bill` for other insurers.
- refactor(ui): Removed the clunky 48px height minimise button from `FloatingReportPreview.tsx`, keeping the clean Close (`X`) button that docks back into the floating bubble pill.
- refactor(ui): Updated `BillCheckHeader.tsx` to display universal "Bill Check Report" title instead of hardcoded "UIIC Bill Check Report".
- tests: Added unit test in `src/components/layout/__tests__/FloatingReportPreview.test.tsx`. Vitest suite: 281 test files passed, 2,512 tests passed (100% green). `npx tsc --noEmit` clean (0 errors).

## 2026-11-06 (Antigravity) — Production Deployment of Standard Bill Check Net Liability Fix
- deploy: Built Next.js static export (`npm run build`) and deployed to Firebase Hosting (`motorsurveyos-in` and `surveyos-v2-antigravity-in`) on project `surveyos-v2-antigravity-in`.
- verify: Verified deployed chunk `0es4-_7.7_kel.js` via curl directly on `https://surveyos.in` and `https://motorsurveyos-in.web.app`, confirming `NET LIABILITY` row and reconciled assessed loss calculation are live in production.

## 2026-11-06 (Antigravity) — Standard Bill Check Net Liability Calculation Reconciliation
- fix(reports): Reconciled Standard Bill Check Report (`buildStandardFinalSurveyHTML` in `bill-check` mode in `src/lib/reports/standard-report-builder.ts`). Disconnected assessment rows from `projectForBillCheck` so Column 3 (`Assessed (after Dep.)`), Column 4 (`Incl. GST`), `grand`, and `net` are derived strictly from the surveyor's true assessed loss instead of capped workshop billed amounts.
- fix(reports): Wired Column 2 (`Billed`) in Section 8 to explicit workshop billed taxable base totals (`col2PartsBase`, `col2LabBase`, `col2Metal`, `col2Plastic`, `col2Glass`, `col2Fbr`, `col2LabOnly`, `col2PaintOnly`), providing a clear comparison between workshop billing and surveyor assessment.
- fix(reports): Labeled Section 8 final total as `NET LIABILITY` in bill check mode, and guaranteed $grand - salvage - excess = net$ without deducting salvage/excess from billed figures.
- fix(reports): In Section 9 item table, preserved the surveyor's true assessment in the `Assessed ₹` column, and populated the `Bill ₹` column with `r.billedTaxable ?? r.estimated` (or `No Bill` for `not-in-bill`).
- fix(calculations): In `src/lib/calculations/assessment.ts` (`calculateBillCheckSummary`), accumulated `assessedGrandTotal += assessedNet` across allowed items, updated `netLiability = Math.max(0, assessedGrandTotal - salvage - totalExcess)`, and set `grandTotalAssessed: assessedGrandTotal`. This ensures the Bill Check tab summary card displays final liability based on assessed loss.
- tests: Added regression unit test in `src/lib/reports/__tests__/standard-bill-check.test.ts`. Full Vitest suite: 280 test files passed, 2,509 tests passed (100% green). `npx tsc --noEmit` clean (0 errors).

## 2026-11-06 (Antigravity) — Production Deployment of UIIC Bill Check Net Liability Fix
- deploy: Built Next.js static export (`npm run build`) and deployed to Firebase Hosting (`motorsurveyos-in` and `surveyos-v2-antigravity-in`) on project `surveyos-v2-antigravity-in`.
- verify: Verified deployed chunk `0ggmzt3b_5lsd.js` via curl directly on `https://surveyos.in` and `https://motorsurveyos-in.web.app`, confirming `Towing Charges` row and reconciled `Less: Voluntary / Imposed Excess` deduction stack are live in production.

## 2026-11-06 (Antigravity) — UIIC Bill Check Net Liability Calculation Reconciliation
- fix(reports): Reconciled UIIC Bill Check Net Liability calculation in `src/lib/reports/uiic-final-builder.ts` (`buildUIICBillCheckHTML`). Net Liability is now strictly derived as $\text{Total Assessed (After Dep + GST)} - \text{Salvage} - \text{Voluntary Excess} - \text{Compulsory Excess}$.
- fix(reports): Removed misleading `Total Billed by Workshop` row from the Page 2 bottom summary table so the vertical deduction stack cleanly balances from the Assessed gross figure to Net Liability. Updated words amount and Service Hub confirmation block to match `net` exactly.
- fix(reports): Corrected Page 1 summary table: left column now displays `Towing Charges: ${fa(tow)}` instead of duplicate billed total, and right column displays `Net Liability: ${fa(net)}` reconciling $gross - salvage - excess = net$ without arithmetic discrepancy.
- tests: Added regression test in `src/lib/reports/__tests__/bill-check-report.test.ts`. Full Vitest suite: 280 test files passed, 2,508 tests passed (100% green). `npx tsc --noEmit` clean (0 errors).

## 2026-11-06 (Antigravity) — Claim Folder Deduplication, Silent Auto-Replace & 3-Touchpoint Allocation
- feat(documents): Implemented silent auto-replace for single-file document slots (`rc`, `dl`, `policy`, `permit`, `fitness`, `reinspectionReport`, `surveyReport`, etc.) in `src/lib/documents/folder.ts`. Eliminates `(old)`, `(old 2)` file clutter by overwriting files under clean canonical names (`RC Book.pdf`).
- feat(documents): Added in-folder deduplication in `folder.ts` that checks existing file size and name to skip redundant writes when an identical file already exists on disk. Automatically removes discarded files with previous extensions (e.g. replaced `.html` report with `.pdf`).
- feat(ui): Added proactive folder allocation in `NewClaimDialog.tsx` (Touchpoint 1), allowing surveyors to optionally select a local claim folder right at claim creation.
- feat(ui): Created `ClaimFolderPromptDialog.tsx` (Touchpoint 3) providing a non-blocking, accessible `/ui-ux-pro-max` dialog prompting for folder allocation when triggering folder actions (`Bring phone scans`, `Use phone files`, `Print PDF`) on unallocated claims.
- refactor(ui): Streamlined `DocumentsTab.tsx` (Option A) by removing the redundant legacy `<FolderLine>` (`No claim folder · Connect`) from below the reconciliation hub. Cleaned top actions row to host `AskForDocumentsButton` and `BringPhoneScans`.
- tests: Added 16 new unit tests across `folder-silent-replace.test.ts` (8 tests) and `ClaimFolderPromptDialog.test.tsx` (8 tests). Full Vitest suite: 280 test files passed, 2,507 tests passed (100% green). TypeScript check clean (0 errors).
- Scan coupling: Verified Android sibling app `../SurveyOS Scan` with `./gradlew :app:testDebugUnitTest` (BUILD SUCCESSFUL, 0 drift).


## 2026-11-06 (Antigravity) — Production Deployment of OIC Excel Generator & Portal Mapping
- deploy: Built Next.js static export (`npm run build`) and deployed to Firebase Hosting (`motorsurveyos-in`) on project `surveyos-v2-antigravity-in`. Verified live chunk `0e3uv-_6it7cw.js` directly on `https://surveyos.in` and `https://motorsurveyos-in.web.app`.

## 2026-11-05 (Antigravity) — Oriental Insurance (OIC) Assessment Excel Generator & Portal Mapping
- feat(reports): Implemented OIC assessment Excel workbook builder (`src/lib/reports/oic-assessment-excel.ts`) generating 2-sheet workbook (`Invoice` and `Items`) matching `9400ExcelOICL.xlsx` and official sample report. Implemented statutory painting adapter: splits standard painting into 75% Labour (0% dep) and 25% Plastic (50% dep) yielding the exact statutory 12.5% deduction, while keeping SurveyOS Final Survey Reports 100% pure. Injected exact OIC formula `=ROUND((E{row}-(E{row}*F{row}/100))*(G{row}/100),2)` in Column K.
- feat(ui): Added `OICExportDialog.tsx` with bill-check verification gate, statutory painting translation preview chip, and auto-filing directly into the claim folder via `saveOrDownloadReport`.
- feat(claim): Added indigo-themed `OIC Excel` export button in `AssessmentGrid.tsx` toolbar alongside UIIC and NIA. Registered `oicAssessmentExcel` in `src/types/documents.ts` and `src/lib/portal/extension-bridge.ts`.
- feat(portal): Created `scripts/portal-map/oic-assessment.overlay.json` mapping 25+ fields from OIC portal Step 2 ("Basic Details"). Compiled to `extension/maps/oic-assessment.json` and `public/portal-maps/oic-assessment.json`.
- feat(extension): Updated `extension/manifest.json`, `extension/src/background.js`, and `extension/src/lib/packet-validate.js` for OIC portal (`oic: ['assessment']`). Enhanced `panel.js` and `filler.js` to support ID selector matching (`#<id>`), HTML5 pushState path matching, and React Synthetic Event tracking (`_valueTracker`).
- contract(scan): Updated Android sibling app `../SurveyOS Scan` (`PrimeContract.kt`) with `OIC_ASSESSMENT_EXCEL` to maintain 100% contract parity with zero drift. All Scan unit tests pass (`:app:testDebugUnitTest`).
- tests: Full Vitest suite: 278 test files passed, 2,491 tests passed (100% green). Extension tests: 10 test files passed, 124 tests passed (100% green). TypeScript check clean (0 errors).
- feat(storage): Implemented per-claim directory handle isolation store (`src/lib/storage/claim-folder-store.ts`) under IndexedDB `surveyos-local-sync` (version 2, store `claim-handles`). Allows surveyors complete freedom to allocate any local folder on their PC per claim (Spot, Final, Valuation, or custom hierarchy) with zero folder guessing or name collisions.
- feat(ui): Added `ClaimFolderButton.tsx` in `ClaimHeader.tsx` displaying the current allocated folder name, folder picker ("Set Folder"), and permission status ("Grant Folder Access") with 1-click synchronous Chromium user-gesture handling.
- feat(documents): Built universal document ingestion pipeline (`src/lib/documents/ingest.ts`) orchestrating: Disk write -> Evidence Viewer registration (`storeFiles`) -> AI optical extraction -> Google Drive sync (`uploadWithDuplicateCheck`).
- fix(details-tab): Wired `handleFileChange` in `DetailsTab.tsx` to `ingestDocument` so raw files from "Scan RC", "Scan DL", and "Scan Policy" are never lost in memory. Added "Use phone files" pickers (`UsePhoneFiles`) to `VehicleDetailsForm`, `DriverDetailsForm`, and `PolicyDetailsForm`.
- feat(reports): Built `auto-file-report.ts` and integrated automatic output filing across all report builders (`reinspection-report-builder.ts`, `standard-report-builder.ts`, `uiic-final-builder.ts`, `spot-fee-bill-builder.ts`, `valuation-report-builder.ts`, `PhotoSheetDownloadButton.tsx`). Reports auto-write directly into the claim folder with canonical filenames (`Final_Survey_Report_<ReportNo>.html`, `Reinspection_Report_<ReportNo>.html`, `Spot_Fee_Bill_<ReportNo>.html`, `Valuation_Report_<ReportNo>.html`, `Bill_Check_<ReportNo>.html`, and `Photo_Sheet.pdf`).
- fix(photos): Replaced `Date.now()` photo naming in `usePhotoUpload.ts` with deterministic indexed names (`final_photo_01_<name>.jpg`). Integrated `uploadWithDuplicateCheck`.
- fix(drive): Hardened `saveDriveIndex` and `getOrCreateClaimFolder` in `src/lib/drive/index.ts` to abort before overwriting the index file with an empty map on network or authentication flakes.
- tests: Added 58 new unit tests across `claim-folder-store.test.ts`, `ClaimFolderButton.test.tsx`, `folder-per-claim.test.ts`, `ingest.test.ts`, `DetailsTabUploads.test.tsx`, `auto-file-report.test.ts`, `usePhotoUploadDedupe.test.ts`, and `index-hygiene.test.ts`. Full Vitest suite: 276 test files passed, 2,475 tests passed (100% green).
- typecheck: `npx tsc --noEmit` clean (0 errors).
- Scan coupling: Verified Android sibling app `../SurveyOS Scan` with `./gradlew :app:testDebugUnitTest` (BUILD SUCCESSFUL, 0 drift).


## 2026-11-05 (Antigravity) — SurveyOS Scan In-Viewer Gallery Photo Stamp Modes & 1-Tap Compression
- chore(scan/release): Bumped `versionCode` to 4 (`versionName = "1.3"`) for Google Play Store release. Built and signed production bundle `app-release.aab` (12.18 MB). Commit `f633e78`.
- feat(scan/photo): In-viewer photo stamp mode chips (`[ Full ]`, `[ No Date ]`, `[ No Stamp ]`) in `PhotoViewer.kt` and `PageStamp.kt`. `No Date` omits timestamp for pre-stamped gallery imports. When GPS coordinates are absent, zero blank lines or empty text boxes are rendered.
- feat(scan/compress): Live photo file size display in `PhotoViewer` header (`sizeText(item.page.sizeBytes)`). Added 1-tap `[ Compress ]` button opening dialog with target pills:
  - `~100 KB · Photo Sheet / Email Friendly (1280px · 60% quality · Optimal for 6-up A4 report sheets)`
  - `~250 KB · Balanced (1600px · 70% quality)`
  - `Original Full Resolution (1920px · 75% quality · Full survey detail)`
- feat(scan/batch): Safe batch application confirmation dialog when editing gallery photos (`source == "GALLERY"`), prompting to apply to all gallery photos in the claim or just this one. On-site camera photos retain original evidence.
- feat(scan/engine): Lossless re-render architecture in `PageFileEdits.kt` and `JpegEncoder.kt` rebuilds working JPEG from untouched `originalFile`. Added `photoQualityForSize` to preserve chosen compression preset across stamp/time edits without database migration.
- tests(scan): Unit tests added in `StampTextTest.kt` verifying stamp mode detection, transitions, zero-line generation on missing GPS, and quality range boundaries. All 28 tasks passed. Commit `8ddf370` on `main`.
- Prime impact: None. SurveyOS Prime V2 is 100% compatible without changes.

## 2026-11-05 (Antigravity) — User Onboarding Phase 3 & 4 + "Power Print" renamed to "Print PDF"
- refactor(ui): Renamed legacy "Power Print" buttons and labels across the app to "Print PDF" (`SpotActions.tsx`, `SurveyActions.tsx`, `BillCheckTab.tsx`, `FeesTab.tsx`, `ReinspectionTab.tsx`) per surveyor request.
- feat(onboarding): Phase 3 Report Section Guide in Report Center (`ReportTab.tsx`, `ReportSectionGuide.tsx`, `report-guide.ts`). Collapsible executive guide explaining what insurers inspect in each section across Final Survey (Standard & UIIC), Spot Survey, and Valuation reports, with direct 1-click jump-to-fix navigation to source tabs (`details`, `assessment`, `profile`). Carries `print:hidden` to protect exported PDFs.
- feat(admin): Phase 4 Admin Onboarding Progress column in `SurveyorsTab.tsx` with `getSurveyorOnboardingProgress` helper (`admin-progress.ts`, `useAdminData.ts`). Displays milestone badge (`0/5`, `3/5`, `Ready 5/5`) in table and full interactive milestone checklist in expanded surveyor row.
- tests: Added 11 new unit tests across `ReportSectionGuide.test.tsx`, `report-guide.test.ts`, `admin-progress.test.ts`, and `SurveyorsTab.test.tsx`. All 268 test files (2,393 tests) pass; TypeScript check 100% clean.
- Scan impact: None. Sibling repo `../SurveyOS Scan` is unaffected.

## 2026-11-04 (Antigravity) — User Onboarding Phase 2 (Tips, Help button, Dashboard tour)
- feat(onboarding): Phase 2A first-visit tips (`TabTip.tsx`, `tab-help.ts`) with digital garage PDF guidance on estimate and bill tabs, next-tab workflow navigation, and deep-merge safe acknowledgment tracking in `profile.onboarding.tipsSeen`.
- feat(onboarding): Phase 2B always-available Help button (`HelpDialog.tsx`) in sidebar footer and claim header, featuring screen-specific advice, 1-click setup guide replay, FAQ link, and direct surveyor support email.
- feat(onboarding): Phase 2C desktop Dashboard tour (`dashboard-tour.ts`) using lightweight `driver.js` (~5 KB gzipped, MIT, ₹0), highlighting New Claim, Open Saved, Claims Registry, and Profile. Guarded against mobile, reduced motion, and open dialogs.
- tests: Added 24 new unit tests across `tab-help.test.ts`, `TabTip.test.tsx`, `HelpDialog.test.tsx`, and `dashboard-tour.test.ts`. All 263 test files (2,376 tests) passing; type check clean.
- Scan impact: None.

## 2026-11-04 (Antigravity) — Live check guide & Phase 2C tour confirmation
- docs: Formulated structured verification checklist for the owner covering all Phase 0 and Phase 1 changes on the live site.
- design: Logged owner confirmation for Phase 2C (Dashboard Tour); planned implementation using `driver.js` (~5 KB, MIT licence, ₹0).
- Scan impact: None.

## 2026-11-04 (Antigravity) — Onboarding design review & digital PDF recommendation
- design: Incorporated owner's instruction to prompt surveyors for original digital PDFs from garages/workshops.
- ui/ux: Applied `ui-ux-pro-max` guidelines (Executive Platinum system alignment, slim ergonomic banner height, 44px touch targets, 4.5:1 contrast, no emojis).
- review: Executed `multi-agent-brainstorming` structured design review across Skeptic, Constraint Guardian, User Advocate, and Arbiter roles.
- Scan impact: None.

## 2026-11-04 (Antigravity) — User onboarding handover takeover & Phase 2 plan
- docs: Antigravity assumed responsibility for User Onboarding workstream from Claude Code. Read all handover briefs, design specs, and codebase files in `src/lib/onboarding` and `src/components/onboarding`.
- docs: Formulated Phase 2 implementation plan (first-visit tab tips in 2A, permanent Help button in 2B, tour inquiry for 2C) with cost/resource estimate (₹0 / 0 dependencies) and proposed tab copy.
- ops: Verified git working tree is on `main`; commit `11790138` (reinspection) verified already live and pushed.
- Scan impact: None.

## 2026-11-04 (Claude Code) — Reinspection remarks deployed, GitHub brought up to date
- ops: deployed `main` to motorsurveyos-in at 22:12 IST (hosting only); the reinspection chunk checked on both motorsurveyos-in.web.app and surveyos.in. 2358 tests pass, type check clean. Not browser-tested.
- ops: pushed `main` to GitHub `origin/main`. Older "not pushed" notes in `Tasks.md` no longer apply to anything committed up to this entry.
- Scan impact: none.

## 2026-11-04 (Antigravity) — Custom domain (surveyos.in) Google/Firebase sign-in operational
- ops(auth): Diagnosed and resolved authentication failures on newly mapped custom domain `https://surveyos.in`.
- ops(firebase): Authorized `surveyos.in` and `www.surveyos.in` in Firebase Authentication settings and Google Cloud OAuth 2.0 Web Client credentials.
- Verified: User sign-in and trial onboarding flows verified operational live by owner.
- Scan impact: None.

## 2026-11-04 (Antigravity) — Re-inspection conclusion & remarks default and editable field
- feat(reinspection): pre-filled standard surveyor conclusion in sentence case: "We have re-inspected the captioned vehicle and have found that the repairs / replacement made there were strictly followed as per our final survey report. The salvage of the replaced parts was also verified by me." (`DEFAULT_REINSPECTION_REMARKS` in `src/types/assessment.ts`).
- fix(reinspection): `observations` is no longer merely a placeholder that disappears and forces retyping. It is pre-populated in `createBlankClaim()` and seeded into existing claims on opening `ReinspectionTab` if blank, rendering as actual editable text.
- feat(reinspection): added "Reset to default" button in `ReinspectionTab.tsx` so surveyors can instantly revert customized remarks back to the standard text.
- fix(reports): `reinspection-report-builder.ts` falls back to `DEFAULT_REINSPECTION_REMARKS` when `observations` is empty, ensuring printable Re-inspection reports always include surveyor verification.
- tests: Added test coverage in `src/lib/reports/__tests__/reinspection-report.test.ts` for default vs overridden observations. All 2358 tests pass. Next.js production build clean.
- Scan impact: None (Prime-only field; no Scan coupling points or manifest touched).

## 2026-11-04 (Claude Code) — User onboarding, Phases 0 and 1
- feat(onboarding): once-only welcome, 3-step profile setup (report details, signature and stamp, AI key with a test button), and a self-ticking Getting Started checklist on the Dashboard. Progress is on `profile.onboarding`, carried by the existing profile sync. "Show setup guide" on Profile replays it.
- fix(onboarding): disabled tabs say why; AI key headings explain themselves with provider names still hidden; better empty state; New claim explains Spot and Final; Report Center warns when name, licence, signature or stamp are missing.
- fix: "Open saved" and the sidebar folder button did nothing (`isClaimsListOpen` had no reader). They now scroll to the claims table. `openClaim` extracted to `lib/claims/open-claim.ts`.
- Blank name prefilled from the Google name and licence from `irdaiLicence` after sync, so reports stop printing "SURVEYOR NAME".
- Checklist limit: "Check what was read" and "See your first report" tick on opening those screens; the app does not record review or report generation.
- Stack/cost: none. No new dependency, no AI calls except the optional key test, one small field on the profile doc.
- Not browser-tested (needs login). Deployed 2026-11-04 to motorsurveyos-in (hosting only, live chunk checked). Not pushed.
- Scan impact: none (no doc types, insurer table, folder layout, field labels, claim paths or manifest touched; Scan's drift tests not run).

## 2026-11-04 (Claude Code) — Simple documents try Gemma first
- fix(ai): `light` job (RC, DL, policy and other non-estimate documents) now ranks Gemma, then Flash-Lite, then Flash (`LIGHT_TIER` in `lib/ai/rank.ts`). Gemma on Google (direct, 14 400/day) goes before Ollama Gemma (via `aiProxy`). `heavy` and `text` order unchanged. With no Gemma reachable the order is as before.
- fix(ai): after the parser reads an estimate or bill, the header call runs as `light`, not `heavy`, so it no longer spends Flash (20/day).
- Finding, no code: the sandbox site has no extra parsing to port. `src/lib/ai` is identical between its build (2026-11-01 23:36) and live, and both serve the same parser chunk. The `sandbox` preview channel (2026-10-30, expires 2026-11-06) is older and has no parser.
- Stack/cost: no new provider, no extra calls per document. Gemma has not been benched on RC/DL (the bench reads estimates only). Google Gemma has not been tried with JSON mode; a rejection hops to the next model.
- Not browser-tested. Deployed 2026-11-04 to motorsurveyos-in (live chunk checked).
- Scan impact: none (model choice is Prime-only; no coupling file touched).

## 2026-11-03 (Claude Code) — Bill Check: match score and review of doubtful matches
- fix(bill-check): matcher (`matchBillItemsToRows`) now scores every estimate row against every bill line, 0–100 with reasons (`lib/reports/bill-match-score.ts`), best pairs first. Was: row-by-row passes where an amount-only match, LH vs RH, or front vs rear came out "clean".
  - LH/RH, front/rear, upper/lower, inner/outer clashes cap the score below "sure". Short names no longer fully match longer ones (Dice, not overlap-of-smaller). "Assy" ignored.
  - Bands: ≥85 sure, 40–84 check (`refStatus: 'ambiguous'`), <40 not matched (goes to unmatched bill items). A runner-up within 10 points also makes it "check".
  - Row keeps `refMatch` (bill line snapshot + score + reasons). "Ambiguous match — please verify" is no longer written into `billRemarks`.
- feat(bill-check): the amber "?" card for a doubtful match shows estimate row and bill line side by side, clashing words in red, score and reasons, next-best unmatched lines with "Use this", and "Right line" / "Wrong line — unlink". Prev/Next steps through flagged rows. Link list in unmatched items is ranked by score.
  - `linkExtraBillItem` sets refSrNo + `refStatus: 'manual'` and returns the row's previous line to unmatched; new `unlinkBillMatch`.
  - Doubtful matches stay amber (never block print), per the banner's existing rule; the match flag shows before the price flag.
- Stack/cost: none. Plain code, no AI calls. 400×400 match ≈ 0.35 s.
- Not browser-tested (needs login + real claim). Not deployed.
- Scan impact: none (bill matching is Prime-only; no coupling file touched).

## 2026-11-03 (Claude Code) — Past prices for a part (assessment grid)
- feat(assessment): clock icon next to each row's part name (shows on hover, like the Evidence icon). Click opens a popup with the surveyor's own past claims for the same part on the same make/model: date, workshop, estimate, assessed (or "Disallowed"), newest first, 5 at a time. Click a line to open that claim (current claim saved first). Esc / click outside closes.
- Matching (`lib/claims/part-history.ts`): OEM part number when both rows have one, else a part-name key (case, word order, punctuation, F/Frt/R/Rr, "assy" ignored). Variant and year ignored. Read-only: never flags, never writes a figure.
- Stack/cost: none. Reads IndexedDB claims already on the device; no server, AI or Firestore reads.
- Not browser-tested (grid needs login + real claims). Deployed 2026-11-03 to motorsurveyos-in (live chunk checked).
- Scan impact: none (reads Prime claim data only; no coupling file touched).

## 2026-11-02 (Antigravity) — SurveyOS Scan Play Store Launch Playbook & Marketing Video Strategy
- docs(marketing): Added comprehensive blueprint and strategy in `docs/marketing/2026-11-02-surveyos-scan-marketing-video-plan.md`.
  - Full Google Play Store launch process for SurveyOS Scan (`in.surveyos.scan`): developer accounts, AdMob release guards, upload signing keys, `ad_free` IAP product, privacy policy hosting, and 14-day Closed Testing requirements.
  - Up-to-date Scan feature dossier: WhatsApp/Email document chasing in EN/HI/MR, document rejection states with reasons, "Waiting for" filter chip, Drive text/full sync with Prime, mobile fee bill notes & rate memory, geo-stamped damage photos.
  - 5-Act problem-first marketing video narrative structure (Current chaos -> Core bottleneck -> Prominent SurveyOS brand reveal -> Step-by-step transformation -> Life after SurveyOS & CTA).
- docs(vault): Session log `Sessions/2026-11-02-scan-launch-and-marketing-video.md` and `Tasks.md` updated for handoff.
- Scan impact: None to Scan code.

## 2026-11-01 (Claude Code) — Plan 4 final fixes (status time, reconcile, cleanup lookup)
- fix(drive): Scan's status file gains `statusAt` (Prime-only, written with `status` on Mark completed / Reopen). `ClaimData.statusChangedAt` stores that time. On claim open, `syncScanStatus` rewrites `status`/`statusAt` when the file disagrees with the claim (`reconcileCompletion`): repairs an offline write or one lost to a concurrent Scan merge; a newer `statusAt` in the file is left alone.
- Reopen clears `driveTrashedAt` (`completionPatch`), so a re-completed claim shows in Drive cleanup again.
- Cleanup lookup is read-only: `findRootFolder` (find, never create) and Phone Scans resolved once for all claims.
- Scan impact: Scan reads `statusAt` (newer than its own Done/Reopen and its restored marker wins); contract `SurveyOS Scan/docs/handover/scan-drive-status.md` updated in the same wave.

## 2026-11-01 (Claude Code) — Drive cleanup (Plan 4 Task 4)
- feat(drive): Profile tab, "Drive cleanup" (`components/profile/DriveCleanupSection.tsx`, shown when Drive is linked). Lists completed claims (`completedAt`, not yet trashed) by year then month, newest first, with vehicle, insurer, and Prime folder (Drive index) / Scan folder (by `scanClaimId`) each "found" or "not on Drive". Tick a claim or a year; two confirmations (dialog, then type the number of claims); then `trashed=true` PATCH on each folder (`lib/drive/cleanup.ts`, never DELETE).
- `ClaimData.driveTrashedAt` (ISO) set on success; the claim stays in Prime and drops off the list. Nothing local is deleted.
- Scan impact: none. Scan folders are trashed on Drive (recoverable ~30 days); Scan's local copy and Drive copy rules are unchanged.

## 2026-11-01 (Claude Code) — Import phone scans from Drive (Plan 4 Task 2)
- feat(scan-import): "Import from Drive" (Documents tab, shown when Drive is connected) imports the claim's SurveyOS Scan folder (`SurveyOS/Phone Scans/<folder>`, Scan's Full mode) like a zip, then moves each file into Prime's claim folder (`moveFile`: PATCH addParents/removeParents, same file id). Contract: `SurveyOS Scan/docs/handover/scan-drive-status.md`.
  - `import.ts`: core is `importScanFiles(Map<path, Blob>)`; the zip path builds the map as before. A Drive source skips manifest files already moved ("nothing new" when none are left); a single-file type with moved pages is rewritten whole from the claim's own copies.
  - `drive-source.ts`: folder by `scanClaimId`, else by manifest vehicle (the surveyor picks when several match); newest same-name file wins; bytes must match the manifest `sha256` or the file waits for the next import.
  - `ClaimDocument.driveFileId`: set on imported files; `isOnDrive` stops the estimate and phone-photo paths from uploading them again. A failed move keeps the document ("Saved, but couldn't move on Drive") and is retried on the next import.

## 2026-11-01 (Claude Code) — Shipped model defaults refreshed
- fix(ai): built-in backup list and defaults moved to live-checked models: Gemini `gemini-3.5-flash-lite` (pinned), `gemini-3.1-flash-lite`, `gemini-3.5-flash`; Groq `qwen/qwen3.8-27b` (vision), `openai/gpt-oss-120b` (text); NVIDIA `nvidia/nemotron-3.5-super-vl-120b-a12b`. Saved profiles using now-dead ids (gemini-2.5-flash, qwen3.6, llama-3.3-70b, llama-3.1-8b) migrate. Commit `b4bc3469`. Not deployed.
- Finding: the Admin probe (manual, ~20–30 min) last ran 2026-10-28 from the owner's account. NVIDIA was skipped ("No admin key for this provider"), so its results date from 2026-08-11 and include models that now 404/410. Ollama's probe failed (key rejected during rollout), so Ollama uses the backup list.
- Scan impact: none.

## 2026-11-01 (Claude Code) — Scan Drive status sync
- feat(drive): Prime reads and writes SurveyOS Scan's `_surveyos-status.json` in `SurveyOS/Phone Scans/<folder>/` (folder found by `appProperties.claimId`, oldest first). Contract: `SurveyOS Scan/docs/handover/scan-drive-status.md`.
  - `scan-status.ts`: codec + merge ported from Scan's `StatusFile.kt` (newest `at` wins per slot/contact field, ties keep local, asks union by at+to, `status` from remote only, whole-second IST times).
  - On claim open: `scanChase` (slots, contacts, asks) refreshed from the file, unless a later manifest import is fresher.
  - On a document upload into a claim with `scanClaimId`: slot `<DocType>` = `{state:"received", by:"prime", at}` merged and written (PATCH in place, else create).
  - No token, no folder or a network error: nothing happens, one console warning per session, no toast. Prime never writes `status: "completed"` yet (Plan 4).
  - `driveRequest` and `findFolder` in `src/lib/drive/index.ts` are now exported.
- Not pushed, not deployed. Session log `Sessions/2026-11-01-scan-drive-status.md`.
- Scan impact: none to Scan code; Prime now follows the existing contract `scan-drive-status.md`. A change to Scan's `StatusFile` merge rules needs the same change in `scan-status.ts`.

## 2026-11-01 (Claude Code) — Parser reads Maruti and Tata
- feat(ai): `row-parser.ts` now reads Maruti estimates and final bills, and Tata DTC / INTRA / Consolidated invoices.
  - Total labels "Net Estimate Amounts", "Net Bill Amount", "Gross Amount"; serial heading "Srl.".
  - Maruti rows that print no tax rate: the one GST rate whose with-tax subtotal is printed is applied; otherwise the rows are taken as tax-inclusive (rate left blank, app default 18%).
  - Tata headings over several lines: amount columns found by where the amounts right-align, named by the heading words above (fallback reading, only after the normal one declines).
  - Quantities like "2.000" were read as 1; fixed.
- Real-PDF check: all 23 sample PDFs (owner's 18 + 5 new) read with 0 calls, every gross = printed total. Deployed to the sandbox (hosting `surveyos-v2-antigravity-in` + `aiProxy`); not prod, not pushed.
- Scan impact: none.

## 2026-11-01 (Claude Code) — Scan chase import and Ask for documents
- feat(scan-import): `planChase` (`src/lib/scan-import/chase.ts`) reads the manifest `chase` object. It fills blank insured name/mobile and workshop name/phone/email only (Prime's value wins), stores `scanChase` and `scanClaimId`, and refuses a zip from a different phone claim.
- feat(chase): `src/lib/chase/ask-message.ts` ports Scan's EN/HI/MR ask templates. `ASK_COPY` is exported and pinned by Scan's `AskTemplatesTest`.
- feat(documents): "Ask for documents" dialog on the Documents tab (WhatsApp or email). Logs each ask to `scanChase.asks` in the manifest shape.
- Commits `155e618c`, `a46ee91b`, `7fbd16aa`, `8dc3b150`, `77bd5faa`. Not pushed, not deployed. Session log `Sessions/2026-11-01-prime-chase-import.md`.
- Scan impact: Scan's contract doc `docs/handover/scan-manifest-chase.md` has a matching changelog line. Changing the ASK_COPY strings needs a Scan change too.

## 2026-11-01 (Claude Code) — Parser-first extraction for digital estimates and bills
- feat(ai): `row-parser.ts` reads estimate/final-bill rows from pdf.js text positions with **no AI call**, and accepts them only when every section ties to a labelled subtotal (₹1) and the grand total ties; otherwise the AI path runs unchanged.
  - Merged PDFs (a second estimate after the first grand total) always decline.
  - A bare Tax figure is used only when it implies a standard GST rate.
- feat(ai): one small header-only AI call (page 1 + last page) fills the header fields. `source: 'parser' | 'ai'` lives on `ExtractionResult` only; the review dialog notes "Read from the PDF text — totals match".
- feat(bench): `/bench` has a "Row parser (no AI)" method.
- Real-PDF check (owner's 18 PDFs): 9 read with 0 calls, 0 accepted wrongly. Maruti and Tata layouts decline to AI for now.
- Commits `b8a18753..c17346e3` (spec, plan, 15 code commits). Not pushed, not deployed. Session log `Sessions/2026-11-01-parser-first-extraction.md`.

## 2026-10-31 (Claude Code) — Extraction bench, page-order fix, per-page text/image
- fix(ai): gap-filled rows keep page order (`orderByPage`). This was the cause of page 2's rows showing before page 1's.
- feat(ai): digital PDF text keeps lines and columns; text or image is decided per page; grouping by model limits from `page-limits.ts` (empty, so no change yet).
- feat(bench): sandbox-only `/bench`: call meter, per-call pacer, scoring, agreement, IndexedDB v8 store, step-up runner, limits export.
- fix(sandbox): `?sandbox=true` is ignored on `motorsurveyos-in.*`.
- Commits `78ea329e..c8f01875`; 2125 tests pass. Not deployed or pushed. Session log `Sessions/2026-10-31-extraction-bench.md`.

## 2026-10-31 (Antigravity) — Comprehensive Handover to Claude Code
- docs(kb): **Comprehensive Handover Document & Knowledge Base Synchronization** (`HANDOVER.md`, `Tasks.md`, `Sessions/2026-10-31-handover-to-claude.md`).
  - Documented all 7 workstreams completed between 2026-10-27 and 2026-10-31.
  - Recorded active investigation on auto-split multi-page row ordering (Page 2 appearing before Page 1 during individual chunk fallback on dense multi-page PDFs with Ollama `gemma4:31b`).
  - Synced git status, test status (227 Vitest test suites, 1,999 tests passing, `tsc` clean), and deployment status across production (`motorsurveyos-in.web.app`), dedicated sandbox (`surveyos-v2-antigravity-in.web.app`), and Cloud Functions in `asia-south1`.

## 2026-10-30 (Antigravity) — Anonymous Firebase Auth & BYOK Proxy Exemption for Sandbox
- feat(ai): **BYOK Proxy Access for Anonymous Sandbox Sessions** (`functions/index.js`, `src/lib/sandbox.ts`).
  - Added anonymous caller exemption in Cloud Functions `aiProxy` and `nvidiaProxy`: anonymous sessions bringing their own API key (BYOK) are permitted without requiring an active paid subscription record in Firestore.
  - In `initSandboxSession()` (`src/lib/sandbox.ts`): calls `signInAnonymously(auth)` in the background so the browser obtains a genuine Firebase Auth ID token automatically without any Google login prompt or account popup.
  - Enables all AI providers (Ollama `gemma4:31b`, NVIDIA NIM, Gemini, Groq) to work seamlessly in the sandbox testing environment.
  - Deployed `aiProxy` and `nvidiaProxy` to `asia-south1`; re-deployed sandbox hosting builds.

## 2026-10-30 (Antigravity) — Zero-Login Sandbox & OAuth Bypass for Multi-Estimate Testing
- feat(sandbox): **Zero-Login Bypass for Sandbox Environments** (`src/lib/sandbox.ts`, `src/hooks/useAuth.ts`, `src/app/page.tsx`, `src/components/layout/SubscriptionGuard.tsx`, `src/components/auth/AuthGate.tsx`, `src/hooks/useRouteSync.ts`).
  - Implemented `isSandbox()` to auto-detect preview/sandbox URLs (`motorsurveyos-in--sandbox-*.web.app`, `surveyos-v2-antigravity-in.web.app`, or `?sandbox=true`).
  - Implemented `initSandboxSession()`: seeds virtual surveyor session (`sandbox-surveyor`), sets Google Drive connected with mock email, marks profile subscription active & compliant with legal consent, seeds/persists isolated working claim (`SANDBOX-TEST-01`, `MH-12-AB-1234`, Pawar Brothers), and drops the surveyor directly into the live **Assessment Tab**.
  - Bypasses landing page, drive gate, and subscription guards.
- fix(auth): **Eliminated Google OAuth Origin Mismatch (`Error 400: origin_mismatch`)** (`src/lib/drive/index.ts`, `src/hooks/useCloudSync.ts`, `src/hooks/useSessionHeartbeat.ts`, `src/lib/firebase/auth.ts`, `src/components/layout/ClaimHeader.tsx`).
  - Guarded `silentlyRestoreDriveToken()` and `linkGoogleDrive()` in `src/lib/drive/index.ts` to skip GIS `google.accounts.oauth2.initTokenClient` calls when in sandbox mode.
  - Guarded `useCloudSync()` and `useSessionHeartbeat()` to avoid background Firestore sync or Drive token requests during sandbox sessions.
  - Guarded `signInWithGoogle()` and `signOutUser()` in `src/lib/firebase/auth.ts` to seamlessly initialize sandbox sessions without triggering Firebase Google OAuth popups.
  - Added sandbox visual indicator in `ClaimHeader.tsx`: `SANDBOX (NO LOGIN REQUIRED)` badge; made Save button save locally without cloud sync errors.
- ops(deploy): **Deployed to Sandbox Channels** (`motorsurveyos-in--sandbox-izvlcn5z.web.app` and `surveyos-v2-antigravity-in.web.app`).
  - Production (`motorsurveyos-in.web.app`) remains untouched.

## 2026-10-30 (Antigravity) — Multi-Estimate Mode, Start Gap Detection & Auto-Split Fallback (Sandbox)
- feat(assessment): **"Another Estimate (Estimate 2, 3...)" Mode** (`src/components/dialogs/EstimateModeDialog.tsx`, `src/stores/slices/aiDataSlice.ts`).
  - Added 4th option in `EstimateModeDialog` when an existing assessment is on the sheet: "Another estimate (Estimate 2, 3...)".
  - In `applyEstimate`: keeps all existing rows intact, preserves printed document serial numbers (`1..N`), and tags new rows with a distinct `estimateId` (e.g. `Quote 2`). Existing rows are tagged as `Quote 1` if previously untagged, enabling instant lens switching via `EstimateViewSwitcher`.
  - Added unit test suite in `src/stores/slices/__tests__/aiDataSlice.test.ts`.
- feat(ai): **Start-of-Document Gap Detection** (`src/lib/ai/row-check.ts`, `src/lib/ai/__tests__/row-check.test.ts`).
  - Updated `gapsIn` to detect missing opening serials when the first extracted item starts at `sr > 1`.
  - Missing serials `1..present[0].sr-1` are flagged and attributed to candidate pages `0..minPage`, triggering Smart Fix gap fill and surfacing to the surveyor.
  - Added unit test in `src/lib/ai/__tests__/row-check.test.ts`.
- feat(ai): **In-Flight Auto-Split Fallback on JSON Parse Failures** (`src/lib/ai/processor.ts`).
  - When a multi-page chunk (2 pages) fails `JSON.parse` (due to dense 70+ item pages truncating JSON output tokens), `mergeResponse` auto-splits the chunk and calls each page individually.
  - Recovers dense pages without dropping items or requiring surveyor intervention.
- ops(deploy): **Isolated Firebase Hosting Sandbox Deploy** (`firebase.json`, `npx firebase deploy --only hosting:surveyos-v2-antigravity-in`).
  - Added multi-site hosting definition in `firebase.json` for secondary site `surveyos-v2-antigravity-in`.
  - Deployed sandbox build to: `https://surveyos-v2-antigravity-in.web.app`.
  - Solves the `Error 400: origin_mismatch` caused by dynamic preview channels: `surveyos-v2-antigravity-in.web.app` is pre-registered as an Authorized Domain and JavaScript Origin in Google Cloud Console OAuth 2.0.
  - Live production site (`https://motorsurveyos-in.web.app`) remains 100% untouched.

## 2026-10-30 (Antigravity) — Revert Over-engineered Estimate/Bill Extraction Prompts
- revert(ai): **Restored Battle-Tested Estimate & Final Bill Prompts** (`src/lib/ai/prompts.ts`, `src/lib/ai/__tests__/prompts-estimate.test.ts`).
  - Reverted experimental footer-first deduction rule, top-level `_audit` envelope, and extra per-row fields that had caused token limit blowouts and unparseable truncated JSON on dense bills (e.g. Pawar quotation pages 1–2).
  - Restored clean, direct row extraction into `spare_parts`, `labour_items`, and `painting_items` with standard fields (`sr_no`, `description`, `part_number`, `hsn_sac`, `taxable_amount`, `cgst_amount`, `sgst_amount`, `total_amount`, `gst_percent`, `category`).
  - All 227 test files (1,997 tests) passing; `next build` static export clean; deployed live to Firebase Hosting.

## 2026-10-30 (Antigravity) — Scan Fee Bill Notes & Unified Inspection Date/Time
- feat(store): **Store-Level Bi-Directional Sync for Shared Inspection Metadata** (`src/stores/slices/claimSlice.ts`, `src/stores/slices/vehicleSlice.ts`).
  - Added two-way state synchronization between `accident.dateOfSurvey` & `accident.timeOfSurvey`, `spotDetails.surveyDatetime`, and `valuationDetails.inspectionDate`.
  - Added two-way state synchronization between `accident.placeOfSurvey`, `spotDetails.placeOfSurvey`, and `valuationDetails.inspectionPlace`.
  - Added two-way state synchronization between `accident.dateOfAllotment` and `valuationDetails.allotmentDate`, and `accident.dateOfReport` and `valuationDetails.reportDate`.
  - Added two-way state synchronization between `spotDetails.enclosures` and `valuationDetails.enclosures`.
  - Added unit test suite in `src/stores/slices/__tests__/inspection-fields-unification.test.ts` (22 tests).
- feat(ui): **Valuation Tab Datetime Upgrade & Report Fallbacks** (`src/components/tabs/ValuationTab.tsx`, `src/components/claim/SurveyForm.tsx`, `src/lib/reports/valuation-report-builder.ts`, `src/lib/reports/spot-fee-bill-builder.ts`).
  - Upgraded Valuation Inspection Date input to `type="datetime-local"` labeled "Date & Time of Inspection".
  - Wired robust cross-fallbacks for inspection date, place, odometer, and enclosures in Valuation Report builder and Spot Fee Bill builder.
  - Added unit test suite in `src/lib/reports/__tests__/valuation-report-fallbacks.test.ts` (4 tests).
- feat(scan-import): **Handover Contract & Fee Bill Notes Import** (`SurveyOS Scan/docs/handover/prime-notes-import.md`, `src/lib/scan-import/notes.ts`).
  - Added specification for 16 `feeBill.*` fields and `Fee Bill Notes.txt` format.
  - Allow-listed 16 `feeBill.*` paths, added boolean/number parsing, and auto-backfilled survey datetime/place across Spot, Final, and Valuation claim state.
  - Added unit tests in `src/lib/scan-import/__tests__/notes.test.ts` (16 tests).
- feat(scan-android): **SurveyOS Scan: Valuation Datetime & Cross-Section Draft Sync** (`ValuationFields.kt`, `ValuationExport.kt`, `NotesViewModel.kt`, `ValuationNotes.kt`).
  - Upgraded Valuation inspection date control to `NoteControl.DATE_TIME` ("Date & Time of Inspection").
  - Implemented `SHARED_SYNC_MAP` cross-section draft sync in Room SQLite for date/time, place, odometer, and enclosures.
  - Added unit tests in `ValuationFieldsTest.kt` and `ValuationExportTest.kt`.
- feat(scan-android): **SurveyOS Scan: Fee Bill Fields, Sticky Rates, and Export** (`FeeBillFields.kt`, `FeeRatesStore.kt`, `FeeBillExport.kt`, `NotesExport.kt`, `ValuationExport.kt`, `Exporter.kt`, `SafExport.kt`, `Repository.kt`).
  - Defined 16 fee billing fields across 6 sections (`BILL`, `FEES`, `TRAVEL`, `PHOTOS`, `EXPENSES`, `TAX`) plus calculation helpers.
  - Implemented sticky rate preferences (`ratePerKm: "10"`, `photoRate: "15"`, `includeGST: "yes"`) via SharedPreferences.
  - Exported `Fee Bill Notes.txt` and `notes.feeBill` snapshot in `_surveyos-scan.json`.
  - Added unit tests in `FeeBillFieldsTest.kt`, `FeeBillExportTest.kt`, and `NotesExportTest.kt`.
- feat(scan-android): **SurveyOS Scan: Fee Bill Notes UI & Live Calculations** (`FeeBillNotes.kt`, `NoteFields.kt`, `NotesTab.kt`, `ClaimScreen.kt`).
  - Added 3-way chips (`Spot`, `Valuation`, `Fee Bill`) with horizontal scrolling.
  - Built `FeeBillNotes.kt` screen with live calculation cards (`TravelLiveCard`, `PhotosLiveCard`, `TaxLiveCard`), photo count suggestion chip, and guarded sticky rate persistence.
- tests: Full test suites passing in both projects: Prime Vitest (227 files, 1,998 tests) and Scan Gradle (`:app:testDebugUnitTest`, 337 tests); `npx tsc --noEmit` clean (0 errors); 100% coupling verified.

## 2026-10-30 (Antigravity) — Unify Goods Nature/Description, HPA/Financier, and Valuation Odometer
- feat(store): **Bi-Directional Store Sync for Goods, HPA, and Odometer** (`src/stores/slices/claimSlice.ts`, `src/stores/slices/vehicleSlice.ts`).
  - Added two-way state synchronization between `spotDetails.loadDesc` and `vehicle.natureOfGoods` / `vehicle.detailsOfGoodsCarried`.
  - Added two-way state synchronization between `policy.hpaWith` and `vehicle.hypothecation` / `vehicle.rcEndorsement`.
  - Added two-way state synchronization between `vehicle.odometer` and `valuationDetails.odometer`.
  - Added unit test suite in `src/stores/slices/__tests__/goods-hpa-odometer-sync.test.ts` (8 tests).
- fix(claim): **Form Consolidation & Fallbacks across Claims and Valuation** (`src/components/claim/AtAccidentForm.tsx`, `src/components/claim/PolicyForm.tsx`, `src/components/claim/VehicleForm.tsx`, `src/components/claim/SurveyForm.tsx`, `src/components/tabs/ValuationTab.tsx`).
  - Replaced separate "Nature of Goods" and "Description of Goods" inputs in `AtAccidentForm.tsx` with a single unified input: "Nature / Description of Goods" (`c-goods`).
  - Wired cross-fallbacks for HPA / Financier across `PolicyForm.tsx` and `VehicleForm.tsx`.
  - Wired cross-fallbacks for Odometer across `SurveyForm.tsx` and `ValuationTab.tsx`.
  - Added unit tests in `src/components/claim/__tests__/AtAccidentForm.test.tsx` and `src/components/claim/__tests__/HpaAndOdometerFormSync.test.tsx` (16 tests).
- feat(ai): **AI Extraction Alignment for HPA, Goods, and Odometer** (`src/stores/slices/aiDataSlice.ts`).
  - `applyRC`: sets `vehicle.hypothecation`, `vehicle.rcEndorsement`, `policy.hpaWith`, and synchronizes odometer to both `vehicle` and `valuationDetails`.
  - `applyPolicy`: propagates `hpa_with` to `policy.hpaWith`, `vehicle.hypothecation`, and `vehicle.rcEndorsement`.
  - `applyLokChallan`: synchronizes `data.goods_description` across `spotDetails.loadDesc`, `vehicle.natureOfGoods`, and `vehicle.detailsOfGoodsCarried`.
  - Added unit tests in `src/stores/slices/__tests__/aiDataSlice.test.ts`.
- fix(reports): **Robust Cross-Fallbacks in Report Builders** (`src/components/print/SpotPrintReport.tsx`, `src/lib/reports/standard-report-builder.ts`, `src/lib/reports/uiic-final-builder.ts`, `src/components/print/UIICPrintReport.tsx`, `src/lib/reports/valuation-report-builder.ts`).
  - Spot Report & Standard Final Report fall back across `spotDetails.loadDesc`, `vehicle.natureOfGoods`, and `vehicle.detailsOfGoodsCarried`.
  - HPA / Financier falls back across `policy.hpaWith`, `vehicle.hypothecation`, and `vehicle.rcEndorsement` in Spot, Standard, UIIC Final, and UIIC Print.
  - Valuation Report builder falls back to `vehicle.odometer` when `valuationDetails.odometer` is blank.
  - Added unit tests in `src/lib/reports/__tests__/tp-and-load-challan.test.ts` (23 tests).
- tests: Full test suite passing (226 files, 1,987 tests); `npx tsc --noEmit` clean (0 errors); zero drift on SurveyOS Scan coupling.

## 2026-10-29 (Antigravity) — Unify GVW, ULW, and Accident Load
- feat(store): **Store-Level Bi-Directional Synchronization** (`src/stores/slices/vehicleSlice.ts`, `src/stores/slices/claimSlice.ts`).
  - Added two-way state synchronization between `vehicle.registeredLoadWeight`/`vehicle.grossWeight`/`vehicle.unladenWeight` and `spotDetails.gvw`/`spotDetails.ulw`/`spotDetails.loadCapacity`.
  - Automatically calculates Legal Load Capacity (`(gvw > ulw && ulw > 0) ? gvw - ulw : (gvw || 0)`) whenever either weight changes in either slice.
  - Synchronizes `spotDetails.actualLoad` (number) and `vehicle.goodsWeightAtAccident` / `vehicle.actualPayload` (string).
  - Added unit test suite in `src/stores/slices/__tests__/weights-and-load-unification.test.ts` (11 tests).
- fix(claim): **Deduplicate Accident Load in AtAccidentForm** (`src/components/claim/AtAccidentForm.tsx`).
  - Removed redundant "Goods Weight at Accident" input (`v-goods-weight`), leaving a single authoritative "Load at Accident (KG)" input (`c-actual-load`).
  - Synchronizes changes to both `spotDetails.actualLoad` and `vehicle.goodsWeightAtAccident`/`vehicle.actualPayload`.
  - Added unit tests in `src/components/claim/__tests__/AtAccidentForm.test.tsx` (4 tests).
- feat(claim): **Cross-Tab Weight Reflection** (`src/components/tabs/SpotTab.tsx`, `src/components/claim/VehicleForm.tsx`).
  - `SpotTab` Load Capacity card now displays fallback values from `vehicle.registeredLoadWeight` and `vehicle.unladenWeight` and automatically computes payload capacity.
  - Updates in `SpotTab` synchronize back to `vehicle` and vice versa.
  - Added unit tests in `src/components/tabs/__tests__/SpotTabWeights.test.tsx` (7 tests).
- fix(reports): **Robust Cross-Fallbacks Across All Report Builders** (`src/components/print/SpotPrintReport.tsx`, `src/lib/reports/standard-report-builder.ts`, `src/lib/reports/uiic-final-builder.ts`, `src/components/print/UIICPrintReport.tsx`).
  - Spot Report Section C and Section E now cross-fallback across `spotDetails` and `vehicle` for GVW, ULW, legal capacity, and actual load.
  - Standard Final Report Section 2 and Section 5 cross-fallback to `spotDetails.gvw` and `vehicle.goodsWeightAtAccident`.
  - UIIC Final and UIIC Print reports cross-fallback across `registeredLoadWeight`, `grossWeight`, and `spotDetails.gvw`.
  - Added test cases in `src/lib/reports/__tests__/tp-and-load-challan.test.ts` and `src/components/print/__tests__/spot-report-sections.test.tsx`.
- feat(ai): **AI Document Extraction Alignment** (`src/stores/slices/aiDataSlice.ts`).
  - `applyRC`, `applyFitness`, and `applyLokChallan` now uniformly populate both `vehicle.*` and `spotDetails.*` pairs.
  - Added unit tests in `src/stores/slices/__tests__/aiDataSlice.test.ts`.
- tests: Full test suite passing (223 files, 1,937 tests); `npx tsc --noEmit` clean (0 errors); zero drift on SurveyOS Scan coupling.

## 2026-10-29 (Antigravity) — Fix Browser Storage Exhaustion & Memory Cleaner
- fix(photos): **Default Photo Compression to JPEG 0.85** (`src/lib/photos/compress-image.ts`, `src/hooks/usePhotoUpload.ts`).
  - Switched default canvas export format from lossless `image/png` to high-quality `image/jpeg` with quality `0.85`.
  - Drops base64 payload size from ~1.6 MB down to ~40 KB per photo (~95% reduction), eliminating rapid IndexedDB quota exhaustion when importing 20–30 claim photos.
  - Added unit test in `src/lib/photos/__tests__/compress-image-jpeg.test.ts`.
- fix(drive): **Guard Drive Queue Against Unlinked Accumulation** (`src/lib/drive/index.ts`, `src/hooks/usePhotoUpload.ts`).
  - Prevents `uploadFileToDrive` and `usePhotoUpload` from dumping uncompressed raw camera blobs into IndexedDB `driveQueue` (which accumulated up to 500 MB) when Google Drive is disconnected or never linked.
  - Added unit test in `src/lib/drive/__tests__/unlinked-queue-guard.test.ts`.
- feat(storage): **Storage Usage Summary & Queue Pruning** (`src/lib/storage/indexeddb.ts`).
  - Added `StorageSummary` interface and exported `getStorageUsageSummary()`, `clearDriveQueue()`, and `clearRecoveredClaims()`.
  - Added unit tests in `src/lib/storage/__tests__/prune-storage.test.ts` verifying counts and byte aggregation.
- feat(profile): **Storage & Memory Cleaner Section & Modular Profile** (`src/components/profile/StorageCleanerSection.tsx`, `src/components/profile/SubscriptionSection.tsx`, `src/components/tabs/ProfileTab.tsx`).
  - Added live storage metrics card in Profile Settings displaying active claims, pending Drive queue size (MB), and recovery snapshots.
  - Added 1-click "Clean Up Storage" button with toast notification to immediately flush stuck queues and restore Chrome quota without deleting saved claims.
  - Factored out `SubscriptionSection.tsx` (217 lines), shrinking `ProfileTab.tsx` from 950 lines down to 729 lines (strict ≤ 800 line rule compliance).
  - Added unit tests in `src/components/profile/__tests__/StorageCleanerSection.test.tsx`.
- tests: All 220 test files (1,906 tests) passing; `tsc --noEmit` clean; zero impact on SurveyOS Scan coupling.

## 2026-10-28 (Antigravity) — Unify Survey Date & Time in Claim Details
- fix(claim): **Unified Survey Date & Time Input** (`src/components/claim/SurveyForm.tsx`).
  - Replaced separate "Date of Survey" and "Time of Survey" inputs (and the duplicate spot-only "Survey Datetime (Actual)") with a single unified `datetime-local` input labeled **"Date & Time of Survey"**.
  - Synchronizes changes to both `accident.dateOfSurvey` / `accident.timeOfSurvey` (used by Final reports) and `spotDetails.surveyDatetime` (used by Spot reports and Scan coupling).
  - Eliminates data entry discrepancies where one field was filled while the other remained empty or default.
- fix(print): **Spot Print Report Dual Fallback** (`src/components/print/SpotPrintReport.tsx`).
  - Line 172 (Header table) and Line 346 (Section C table) now both cross-fallback between `spotDetails.surveyDatetime` and `accident.dateOfSurvey` + `accident.timeOfSurvey`.
  - Guarantees both print locations show matching, non-blank values regardless of whether the claim was populated via Spot flow, Final flow, or mobile Scan.
- fix(lib): `claimSurveyDate` (`src/lib/claims/survey-date.ts`) falls back to `accident.dateOfSurvey` for spot claims if `spotDetails.surveyDatetime` is empty.
- tests: Added `src/components/claim/__tests__/SurveyForm.test.tsx` verifying single unified input on both Final and Spot claims, and updated `src/lib/claims/__tests__/survey-date.test.ts`. All 216 test files (1,894 tests) passing.
- Scan impact: None — Spot schema fields preserved with bidirectional syncing; Scan Android unit tests passing (`./gradlew :app:testDebugUnitTest`).

## 2026-10-28 (Antigravity) — Estimate View Lenses, Prompt Overhaul & Lean Header
- feat(ai): **Footer-First Deductive Reconciliation** prompt overhaul for estimates and final bills (`src/lib/ai/prompts.ts`).
  - Eliminates blind `÷ 1.18` division bugs on tax-exclusive quotations (e.g. Dhanashree, Schwing Stetter).
  - Footer reconciliation checks whether item amounts sum to Subtotal (exclusive base) or Grand Total (inclusive gross).
  - Captures full assessment fields: `part_number`, `hsn_sac`, `quantity`, `unit_price`, `taxable_amount`, `gst_percent`, `total_amount`, and `category` (including `rubber` & `fiberglass`).
  - Returns `_audit` envelope with `tax_posture`, `columns_detected`, `reconciliation_note`, and warnings.
- feat(dialogs): **AI Review Dialog Audit Card** (`AIReviewDialog.tsx`) displays tax posture badge, column detection overview, and reconciliation feedback notes to the surveyor. `_audit` is stripped by `stripPageTags` before persisting.
- feat(model): Added `estimateId` to `AssessmentRow` (`assessment.ts`), automatically computed in `buildEstimateRows` from `workshop_name + estimate_number + estimate_date`.
- refactor(ui): **Lean Assessment Tab Header** (`AssessmentTab.tsx`, `PolicyCheckStrip.tsx`):
  - Collapsed stacked header controls into a single lean 36px toolbar, recovering >200px vertical table space.
  - Converted Policy Depreciation into an inline select badge and Policy Check into a compact pill chip (`Policy checked` / `Policy check: 2 of 4 [⚠️ 1]`) with a floating popover overlay.
- feat(claim): **Estimate View Switcher & Tally Banner** (`EstimateViewSwitcher.tsx`, `EstimateTallyBanner.tsx`):
  - Added segmented view lens pills above the assessment grid (`[ All (N) ] [ Vendor A (X) ] [ Vendor B (Y) ]`) when 2+ distinct quotations are present.
  - Display-layer only: underlying flat `assessmentRows` array, serial numbers, calculations, and report generation remain completely untouched.
  - Tally Banner shows live taxable base, estimated GST, and gross sum for the active quotation to cross-check against paper documents.
- feat(claim): **Multi-Estimate Row Accent Borders** (`AssessmentSectionTable.tsx`):
  - Rows are highlighted with distinct left-border color accents (`border-l-4 border-l-blue-500`, etc.) in "All" view to visually distinguish items from different estimates at a glance.
- tests: Added test suites for prompt audit structure, review dialog cards, estimate tagging, view switcher, and row accent borders. All 215 test files (1,890 tests) passing; zero regressions.
- Scan impact: None — display-only views and prompt changes do not touch Scan coupling.

## 2026-10-27 (Antigravity) — Bill Check Reference Serial Numbers
- feat(bill-check): **Reference Serial Number column (`refSrNo`)** added across Bill Check grid and generated reports (both Standard and UIIC formats).
  - Cross-references Estimate item serial numbers against Final Bill item numbers (or vice versa in bill-first UIIC flow).
  - Rendered as the **last column** in red italic font (`#d32f2f`, `italic`, `font-weight: 600`).
  - Column title defaults to `Bill No.` (or `Est. No.` if `baseDocument === 'final-bill'`), and is directly editable in-place on the Bill Check grid header or stored in `claim.billCheck.refColumnTitle`.
  - Grid cell is directly editable in-place; shows amber indicator dot for ambiguous matches.
  - Added **"Review Ref Numbers (N)"** toggle button in the grid toolbar to filter down to uncertain/missing rows in high-volume claims (up to 400 lines) with zero fatigue.
- feat(ai): `applyFinalBill` extracts invoice line serial numbers (`sr_no`, `item_no`, `serial_no`) and writes `refSrNo` and `refStatus` (`clean` | `ambiguous`) into matched assessment rows.
- feat(reports):
  - Standard Bill Check Report: Added reference column on the far right of section 9 (`width: 4.5%`); column width deducted purely from Particulars so all monetary amounts retain uninterrupted currency formatting; subtotal rows use merged trailing span to avoid whitespace waste. Regular final survey report layout preserved.
  - UIIC Bill Check Report: Added reference column as the 13th column; all headers, item rows, tax lines, and subtotals aligned to 13 columns. UIIC regular final survey report preserved at 12 columns.
- tests: Added `src/lib/reports/__tests__/bill-check-ref-sr-no.test.ts` (10 tests); updated existing column count tests; 36 report test files (348 tests) passing; `tsc --noEmit` clean.
- Scan impact: None — no shared schema or coupling points touched.
- feat(assessment): **Fix estimate reading** toolbar button + dialog replaces the floating "Fix Extraction" pill. One AI re-read with the surveyor's note; the review lists only rows **missing on the sheet** (ticked) and **changed** rows (old → new, unticked, "Accept all changes"). Never deletes; a surveyor-edited assessed figure is kept and the row gets an on-screen "Re-read" badge. Original/Supplementary toggle. Removes the old path that could wipe edited estimate rows after Apply.
- feat(upload): **More pages of the same estimate** (continuation: rows join the original estimate, numbering carries on) and **More pages of the same bill** (keeps bill no./date, takes a printed total, doesn't re-match billed rows).
- feat(policy): **Policy check** — Nil Dep, IMT 23, consumables, excess. AI policy read only *suggests* ("AI read: Yes"); notice strip on Assessment and Report Center; final + bill-check Print/Word blocked until all four answered. Nil Dep answer ↔ depreciation dropdown kept in sync.
- feat(print): **Before printing — UIIC** step on every UIIC final / bill-check Print or Word: RI appointment, repair auth, est./actual completion dates, repairs as per assessment (same fields as the Reinspection tab).
- fix(word): Word export keeps UIIC page breaks (verified in Word: each page starts at the surveyor name).
- feat: Dashboard **Survey Date** + **Last Edited** columns; Recovered list shows vehicle no.; **Add row** also below each section (Assessment and Bill Check).
- refactor: **Site tab retired** (Scan replaces it); phone opens a claim on Claim Details; `?tab=site` falls back to Details; `getAt/setAt` moved to `src/lib/scan-import/path.ts`.
- Scan impact: none beyond the path move; Scan unit tests pass.
- fix: the re-read no longer offers repeat copies of a row it changed (multi-page text PDFs return each row once per page) — 88f1ccd1.
- tests: 209 files / 1865 passing, tsc clean. Commits 469aaa51..88f1ccd1 on main. Not pushed, not deployed, not tried in a signed-in browser. Spec/plan: `docs/superpowers/{specs,plans}/2026-10-27-surveyor-feedback-round-1*`.

## 2026-10-25 (Claude) — Use phone files (Assessment, Bill Check, Photos)
- feat(assessment, bill-check): **Use phone files** beside Upload Estimate (`estimate`, `supplementaryEstimate`) and the invoice upload (`invoice`). A pick runs the same handler as the file chooser, so the estimate mode dialog and the read and review run unchanged.
- feat(photos): **Use phone files** beside Gallery / Browse opens **Phone photos**: phone photos grouped by type (Final Photos, Spot, Front/Rear/Left/Right, Chassis, Odometer) with lazy thumbnails (3 read at a time, object URLs revoked on close), per-photo ticks and **Select all** per group. **Add to photo sheet** runs the same compress-and-add path as Gallery / Browse. Nothing lands without that click.
  - Tags carry over (a chassis photo arrives tagged `chassis`; Final Photos arrive as plain Damage).
  - `PhotoItem.sourceDocId` (new, optional) records the source document; already-added photos show "Added" and are disabled, so adding twice adds nothing. Photos stored without an id are matched by name.
  - Phone photos are not saved into the claim folder a second time; the Drive save prompt is unchanged.
- Buttons are hidden when the claim has no matching phone files. No change to Scan. No AI call, no running cost.
- tests: `npm test` green, tsc clean. Commits 3946c2d0 and the Photos commit. Not pushed, not deployed, not tried in a signed-in browser.

## 2026-10-25 (Claude) — Bring phone scans (SurveyOS Scan → Prime)
- feat(documents): **Bring phone scans** button: From Google Drive (Google Picker, existing `drive.file` token) or From this computer.
  - A vehicle mismatch asks Import anyway / Cancel.
  - The import needs a connected claim folder.
  - Files are de-duped by content and saved as source `'scan'`.
  - No AI calls.
- feat(documents): **Phone notes** review with three parts:
  - Will fill, ticked by default.
  - Phone notes differ, with Keep Prime (default) / Use phone.
  - Rows to add.
  - Nothing is written until Apply. A re-import never asks again (`claim.scanImport.decided`), and `isInsurable` is never auto-filled.
- feat(documents): cards show "From phone — click to read". New Phone files list with "Checked N of M" portal ticks.
- refactor(documents): removed the Pages grid, Portal list, "Documents · N" and "Files on Drive". The claim folder is now one line.
- Scan repo: Sync to Drive removed. Every import arrives as a zip. The handover doc is clarified.
- Owner step: enable the Google Picker API in `surveyos-v2-antigravity-in`.
- tests: `npm test` green, tsc clean.
  - Prime commits 7611cc83..6ad6a0d7, plus the import entry commit.
  - Scan commits b8b1248..0da6f79, plus the handover commit.
  - Not pushed, not deployed, not tried in a signed-in browser. Session log `Sessions/2026-10-25-bring-phone-scans.md`.

## 2026-10-25 (Claude) — Claim Details regrouped by document, dates on the right
- feat(claim): sections follow the source papers: Assignment, Policy & Insured, RC, Driving Licence, Permit & Fitness, Accident, At the Time of Accident, Survey & Workshop, Documents Obtained, Spot Findings; shared `DocSection` puts every date field in one right-hand column
- feat(claim): Scan RC / DL / Policy buttons in their section headers (replace the three big tiles); sticky processing banner
- feat(claim): vehicle type switch (Private / Comm. Goods / Comm. Passenger) in the report-number strip; only shows or hides type-specific fields, stored values stay
- style(claim): "used in spot report" dots removed, red empty-borders only on core fields, neutral section titles, Spot section restyled to match; Word Report button removed from this tab (Report tab has it)
- fix(spot): "Log Book / Tax Paid" saved into `spotDetails.fitnessType` and printed as Fitness Type; now `spotDetails.taxPaid` (old value still shown); UIIC prints `vehicle.fitnessType` only
- fix(claim): overload prompt showed for any load on final claims (capacity 0); capacity falls back to RC GVW − ULW, unknown = no prompt
- fix(claim): screen-width column spans inside container grids broke rows with the Evidence panel open; all spans container-based
- Storage paths unchanged; fitness/route/goods hidden for private vehicles, passenger/load hidden for valuation (not printed there)
- tests: 1744 passing, tsc clean. Commit ea2a9ed6 on `main`. Deployed to motorsurveyos-in 2026-10-25 10:18 (hosting; new strings verified in the live chunk). Not tried in the signed-in app. Session log `Sessions/2026-10-25-claim-details-layout.md`.

## 2026-10-22 (Claude) — Surveyor feedback: date/time, evidence viewer, select-all, rephrase, page jump
- fix(ai): accident time parsed from "4.30 pm", "16.30 hrs", "1630 hrs", "02:30 PM" (AM/PM kept); an unreadable date keeps the existing value instead of writing a blank "T00:00"; Reconciliation writes a valid datetime-local and no longer shows a false date-vs-datetime conflict
- fix(review): AI Review tab uses the shared inline Evidence Viewer (its old copy read a sessionStorage key nothing writes, so it never showed a document)
- feat(documents): Select all / Unselect all on the shared PDF page grid (AI reading and Photos annexure pickers)
- feat(claim): "Rephrase with AI" beside Cause and Nature of Accident (now a 3-line textarea); translates and rewrites in a senior surveyor's house style, never adds facts, Undo restores; ~1k tokens per press
- feat(evidence): extraction tags each value with its PDF page/file; AI Review, Details and Reconciliation open the document at that page ("page N" in the header)
- tests: 1734 passing, tsc clean. Commits 7bc9132e, 565919af, 877ab9f8 on `main`. Deployed to motorsurveyos-in 2026-10-22 15:54 (hosting, owner-run; live chunks verified). Not tried in the signed-in app.

## 2026-10-21 (Claude) — Claim document kit, Phases 1–2
- feat(documents): KYC and portal document types with page labels; per-device file fingerprints, so a changed file resets its labels
- feat(documents): free page recognisers from the text layer and file names (no AI); identity checks that a document belongs to this claim (registration, chassis, policy, names; KYC compares names only)
- feat(documents): portal recipes for New India non-tieup, New India KIA tie-up (provisional) and United India; Ready / Check / Missing checklist with a copy-ready missing-documents message
- feat(documents): upload files built with pdf-lib (split and merge); upload files written into `Portal Upload/<portal>/` only for confirmed boxes; Review upload set, where a source or claim-field change marks a box stale until rebuilt
- fix(documents): final-review fix wave: labels tied to the exact file (Scan and labelling fingerprint every file; Build refuses a changed one); HTML stand-ins never built; boxes build independently with per-box errors; `Portal Upload/<portal>/` cleared of files the review doesn't cover; boxes go stale on any source, not-needed or identity-field change; identity checks that haven't run count as "Still checking"; continuation pages (policy terms, card backs) no longer a mismatch; encrypted PDFs refused; Windows-safe file names
- feat(documents): folder location choice (this computer, or Google Drive for desktop with a guide); three Documents-tab panels: Portal checklist, Pages, Review
- chore(deps): `pdf-lib@^1.17.1`, the only new dependency
- tests: 1721 passing, tsc clean. Commits 7181ae3c..f510fbae, fix wave 287d7113..5f1bb70a, on `main`. Not deployed; not tried in a browser. Owner to confirm recipe defaults in spec §8(b)–(d). Next: Phases 3–5 (Google Drive online picker, opt-in AI "Guess the rest", extension upload). Spec `docs/superpowers/specs/2026-10-20-claim-document-kit-design.md`, plan `docs/superpowers/plans/2026-10-20-claim-document-kit.md`.

## 2026-10-17 (Claude) — Portal fill v0.4.0: page check and redesigned card
- feat(extension): **Check page**, a read-only button that reports per field whether Fill would work (structure, value and wrong-claim modes); writes nothing; text and money values never shown
- feat(extension): redesigned card: docked right and centred, collapsible 40 px tab, Esc and keyboard support, screen-reader roles, draggable header, problems listed first, click a line to jump to the field, summary, next-step hint, legend, Copy report
- chore(extension): map labels and next-step hints in the overlays (NIA map v3, UIIC v2); README: Check page, updated fixture walk-throughs, read-only live-check steps
- tests: 1507 passing, tsc clean. Not deployed (hosting needs the owner's go-ahead); card not yet tried in a browser.

## 2026-10-16 (Claude) — Portal fill extension Phase 2: UIIC (v0.3.0)
- feat(extension): UIIC claim-survey map (28 fields: survey date/time/place, mobile, report no, IRDAI parts buckets, GST slabs, labour, invoice no, salvage, excesses, fee bill), generated from the capture (renamed `uiic-claimsurvey-survey.json`)
- feat(extension): `uiicText` (portal's `[a-zA-Z0-9. ]` pattern, 500 cap), `hour`/`minute` split; any map field can read another packet field via `from`
- feat(uiic): `buildUiicPacket` (bill-check basis, R12) + Send to extension in the UIIC summary dialog, behind the bill-check tick
- fix(extension): unmatched select option reported rejected, not filled; new maps load on worker start; panel text portal-neutral; panel re-boots after removal; results survive a map refresh; remote maps shape-checked; fill-core wrapped in an IIFE; flow-list drift test; build fails on field/file key clash
- tests: 1456 passing, tsc clean. Commits 2019832f..fcfff741. Deployed to motorsurveyos-in.web.app (hosting) 2026-10-16; hosted maps verified live. No browser run of the extension.

## 2026-10-16 (Claude) — Portal fill extension Phase 1 (multi-portal core, v0.2.0)
- docs: roadmap `docs/superpowers/plans/2026-10-16-portal-extension-roadmap.md` — Phase 0 (live checks + capture sweep) through Phase 6 (store listing)
- feat(extension): `pickMap(maps, host, hash)` — exact route match, so `#/WorklistSurvey` never catches `#/WorklistSurveyNew`; map headers gain `host` and `modelRoot`
- feat(extension): background keeps `maps` (one per flow, `MAP_IDS`), migrates v0.1.0's `map` key, loads maps when the worker starts with none
- feat(extension): panel re-picks its map on every route change; `packetGate` refuses a packet built for another portal/flow; validator reads `KNOWN_FLOWS`
- feat(extension): scope found from the claim-number / field elements when a map names no controller (UIIC)
- chore(extension): `build-ext.py` builds and zips every `*.overlay.json`; fixture scope generated from model paths; NIA map version 2
- tests: 1424 passing. Commits e62a61fa..2019832f. Not deployed; no browser walk-through run (needs an unpacked extension in Chrome).

## 2026-09-18 → 09-23 (Claude) — back-filled
- feat(nia): NIA Assessment Excel generator with nil-dep painting and bill-check gate (09-18)
- feat(extension): Portal Fill extension v0.1.0 for NIA non-tieup; `src/lib/portal/packet.ts` + Send to extension in the NIA dialog (09-21)
- feat(documents): Claim Documents typed index + disk folder; folders named by vehicle + insurer short form; Scan folder; one-time Tidy up (09-21 → 09-23)

## 2026-10-04 (Claude) — Phone layout bug-fix pass
- fix(layout): sidebar now slides off-screen below 1024 px (it was always visible and covered the left 258 px)
- fix(evidence): Details/Review evidence panel closed by default on phones, opens as a full-screen overlay; shared `useEvidencePanel` + `EvidencePanelSlot` replace two copies
- fix(layout): `h-screen`/`100vh` → `dvh`; report preview fits phone width and no longer clips left; hover-only row/photo actions visible on touch; hamburger hidden on phones with a claim open; notifications dropdown fits the phone drawer
- chore: Playwright MCP added to the project (extension mode, Pixel 7) for phone-layout verification
- tests: 1408 passing. Commits 472dbc5b, c1fcd3ed..47c9f8f6. Deployed to motorsurveyos-in.web.app (hosting) 2026-10-04. Visual check via Playwright pending (needs Bridge extension + session restart).

## 2026-10-03 (Claude) — Phone site capture (P1–P3)
- feat(photos): Camera button (opens the phone's own camera app) on Photos and on each document card; shared `usePhotoUpload` hook; "save to Drive?" asked once per claim; photos remember their Drive filename (`PhotoItem.driveName`)
- feat(sync): "N waiting to upload" chip for the Drive queue; banner offers photos uploaded from another device (per-device ignore list; deleted photos never re-offered); Restore from Drive no longer duplicates
- feat(pwa): installable (manifest, icons, iPhone icon), hand-written service worker caches the app shell + chunks, opens without signal, 4 s weak-signal fallback, skips `/__/` auth handler
- feat(site): new `AppTab 'site'` — phones land on it: capture buttons, still-missing / confirm checklist per survey type, dictated site notes → allow-listed fields via one AI text call with review (never assessment, amounts or identity; never overwrites), navigate + tap-to-call; phone bottom bar; `isNavItemVisible` is the single tab-visibility rule
- feat(share): Share button for Photo Sheet and Document Annexure PDFs
- tests: 1408 passing. Spec `docs/superpowers/specs/2026-10-02-phone-site-capture-design.md`, plan `docs/superpowers/plans/2026-10-02-phone-site-capture.md`, session log `Sessions/2026-10-03-phone-site-capture.md`. Commits 5db7c5b2..b949bb11. Deployed to motorsurveyos-in.web.app (hosting) 2026-10-03. Phone checks not run — no credentials or device in session.

## 2026-09-17 (Claude) — AI upload PDF page selection
- feat(ai): multi-page PDFs dropped into any AI upload (estimate, final bill, RC/DL/policy, Documents tab, Sync picker) get a page picker — the surveyor unticks pages before the document is sent; unticked pages are never rasterized, so they cost zero tokens
- feat(ai): `ai-pages.ts` — `setAIPages`/`getAIPages` WeakMap carrier tags the selection onto the `File` object itself, four calls deep into the rasterize chain, with no signature change; Re-scan, Smart Fix and the bank-statement extractor inherit it for free. Pure `resolveAIPages` clamps out-of-range picks
- feat(documents): `needsReview` gate now opens the review sheet for a single multi-page PDF too (previously multi-file only); `PdfPageGrid` extracted from the photos annexure picker into a shared component; `DocumentReviewSheet` shows a per-PDF grid, page-aware counts/warnings, survives crop edits, zero-ticked PDF excluded from Send, unreadable PDF falls back to sending whole
- chore(ai): `AssessmentTab`, `BillCheckTab`, `DetailsTab` now route their uploads through the review sheet when the gate says so
- tests: 1239 passing. Spec `docs/superpowers/specs/2026-09-17-ai-pdf-page-selection-design.md`, session log `Sessions/2026-09-17-ai-pdf-page-selection.md`. Not deployed. Manual E2E (spec §5) not run — no credentials in session.

## 2026-09-17 (Claude) — Admin ranked lists (Phase 2-C)
- fix(ai): non-Google models (Groq/NVIDIA/Ollama non-gemma) now rank in an `other` tier after gemma for every job — L11 showed Groq qwen #1 for licences and NVIDIA above gemma4 for estimates; a 429/5xx/timeout in the vision probe keeps the previous verdict (3.6-flash had been recorded text-only). Deployed.
- feat(admin): AI Models tab is veto-based — every probe-ok model is in the surveyor chain unless excluded; guard rails auto-exclude slow / preview / transcribe / robotics / tts / image / embedding / audio / live / omni ids with a visible reason and an Include button
- feat(admin): three ranked lists (Estimates & bills / Licence · RC · policy / Letters & text) computed by the loop's own ranker; per-row editable calls/day (overrides the quota table; 0 = off); Exclude refused on the last eligible model; discovery line per provider
- feat(ai): config schema 2 (`excluded`, `excludedReason`, `keep`, `limits`, `notes`) with pure migration from the tick list; `poolFromProbes` shared by request path and admin; surveyors load `ai_config/model_probes`; legacy `models` field kept as a mirror of the chain for stale tabs (delete in 2-D)
- chore(admin): removed per-model checkbox, ★ default, size buckets, accuracy test, benchmark card, `probe-reconcile.ts`
- tests: 1222 passing. Spec `docs/superpowers/specs/2026-09-17-admin-ranked-lists-design.md`, plan `docs/superpowers/plans/2026-09-17-admin-ranked-lists.md`, session log `Sessions/2026-09-17-admin-ranked-lists.md`. Deployed to motorsurveyos-in.web.app (hosting only) 2026-09-17; admin Save + Probe pending.

## 2026-09-16 (Claude) — Quota-aware ranking (Phase 2-A)
- feat(ai): free-tier budgets drive the model order — Google gives every Flash model 20 calls/day per key, Flash-Lite 500, Pro 0 (`quota.ts`); a per-key spend ledger resets at Pacific midnight (`health.ts`)
- feat(ai): heavy (estimate/bill) runs on the strongest tier whose key can still finish the whole document (budget re-checked per chunk, never a half-read); light (RC/DL/policy) never spends Flash while Flash-Lite or gemma is available
- feat(ai): non-Gemini 429 (Ollama usage window) rests that key:model one hour; day-limit toast also fires when the ledger has spent every key; once-a-day "Flash quota used up" nudge
- chore(ai): surveyor's saved Gemini model pick no longer steers ranking (picker inert until 2-D); status badge shows "Gemini · auto"
- tests: 1184 passing. Spec `docs/superpowers/specs/2026-09-16-quota-aware-ranking-design.md`, plan `docs/superpowers/plans/2026-09-16-quota-aware-ranking.md`, session log `Sessions/2026-09-16-quota-aware-ranking.md`. Deployed to motorsurveyos-in.web.app (hosting only).

## 2026-09-16 (Claude) — Smart Fix
- feat(ai): missed-row detection replaces the subtotal math check — rows carry their page; serial (`sr_no`) gaps and duplicates are found after the merge; the gross is checked against row sums only (text mode: only when its digits are printed); section subtotals are never checked (they cried wolf on a perfect 80-row DTC read)
- feat(ai): a gap is filled with ONE single-page vision call for its page, merged by serial; a whole-document second opinion runs only when the gross is off and no serial gap explains it, and is accepted only when it reconciles. Clean read = zero extra calls.
- feat(ui): Smart Fix moves out of the toast into the review dialog — one amber "Check before applying" card above the fields with the button inside; closing the dialog or re-scanning cancels a running fix; Apply is locked while it runs
- fix(ai): unnumbered bills (model numbers each page 1..n itself) keep every row — duplicates are dropped only when ≤ 10 % of serials
- fix(ai): retry any Gemini 400 once without thinking and remember it per model; retired Gemini ids dropped from the chain; page-level subtotal noise no longer triggers a second read (50c2e994, fd732a06, 2b20fde9)
- chore(ai): dev-only `?ai-drop=<sr_no>` simulates a missed row for live check L9
- tests: 1150 passing (processor flow now driven end-to-end in node via a FileReader stub). Spec `docs/superpowers/specs/2026-09-16-smart-fix-missed-rows-design.md`, plan `docs/superpowers/plans/2026-09-16-smart-fix-missed-rows.md`, session log `Sessions/2026-09-16-smart-fix-missed-rows.md`. deployed to motorsurveyos-in.web.app (hosting only) after a surveyor hit the 3.5-flash-lite 400 on auth/fitness docs.

## 2026-09-16 (Claude)
- feat(ai): job-aware fallback loop — every AI call declares heavy/light/text; the ranker orders every reachable model; on 503/429 the app hops to the next Gemini model before rotating keys or leaving Gemini; no in-place 503 retry; per-call timeouts (heavy 120 s)
- feat(ai): Gemini 429s classified by `quotaId` — per-model/minute hops, per-model/day marks the model dead till Pacific midnight, per-project/day marks the key, day+minute together = zero quota (Pro on a free key)
- feat(ai): Ollama Cloud (Gemma 4 31B, free vision) as a proxied fallback; `nvidiaProxy` generalised to `aiProxy` with a host allowlist; Ollama key row in Profile
- feat(ai): Gemini extraction runs with thinking off (2.5 Flash was truncating at MAX_TOKENS); 400-on-thinking retries once without it
- feat(ai): a document whose extracted rows don't add up is re-run once on the next model; whichever passes the math wins
- feat(probe): Ollama catalogue and ping; 402 recorded as a durable `paid` status
- fix(sync): `nvidiaApiKeys` was reaching Firestore — now stripped and purged (`deleteField`) for one release
- chore(ai): dev-only `?ai-fault=` injection for live fallback tests
- deploy: live at motorsurveyos-in.web.app (project surveyos-v2-antigravity-in); 1105 tests passing. Live checks L0–L8 pending. Session log: `Sessions/2026-09-16-ai-fallback-phase-1.md`

## 2026-09-15 (Claude)
- feat(ri): Reinspection tab now holds every field the RI report prints (RI ref, place, RI/auth/est dates, plus two-way Report No / insurer / offices / accident & survey dates). RI report drops Date of Report, Survey Ref No, Survey Date. Photo sheet Report No editable with "Use RI Ref".

## 2026-08-21 (Claude)
- feat(salvage): `salvageBasis(rows, lens)` in `src/lib/calculations/salvage.ts` — allowed metal parts only, assessed before depreciation, each row's own GST, replacing a basis struck on the unfiltered estimate
- feat(salvage): the Assessment tab's suggested band reads the new basis instead of `estimateMetalBase`
- feat(bill-check): `feeBill.billSalvage` (optional, no default) plus `resolveBillSalvage` — a typed figure wins, otherwise the final report's salvage is rescaled by how far the metal basis moved, both directions, never written back to `salvageValue`
- refactor(claim): `SalvageInput` extracted from `AssessmentSummary.tsx` into `src/components/claim/SalvageInput.tsx`, used by both the Assessment and Bill Check tabs
- feat(bill-check): salvage box added to `BillCheckSummaryPanel`, beside Final Liability, with a note when a figure has been carried over and rescaled
- feat(bill-check): both bill-check report builders print the resolved salvage figure; the standard builder branches on `mode` since it serves the Final Survey Report from the same read, pinned by a regression test
- deploy: live at motorsurveyos-in.web.app (project surveyos-v2-antigravity-in); 863 tests passing

## 2026-08-20 (Claude)
- fix(calc): stop filtering the per-material estimate split — `estimatePartsBase` summed every row while Metal/Plastic/Glass/Fibre summed allowed rows only, so every summary table printing both disagreed with itself
- fix(report): Standard builder reads the engine's estimate figures instead of its own filtered duplicate; §8 column relabelled `Estimated (before GST)`
- feat(report): §9 subtotals the Estimate and Assessed columns — the label used to span six columns and swallow them
- feat(bill-check): §8's Billed total ties to the invoice, deducting rejected-but-billed items on one aggregate line
- feat(bill-check): the billed amount caps the assessment per item (`billCheckAssessed`), bill-check only — the Final Survey Report is never touched
- refactor(bill-check): `billVerified` in, `partial` status out — it changed no arithmetic and compared against the estimate rather than the assessment
- feat(bill-check): `bill-check-flags.ts` — one divergence rule in both directions, diagnosed by the estimate; plus invoice reconciliation, a rejected-item-billed advisory and a low-confidence-match advisory that the screen already detected and never showed
- feat(bill-check): per-row flag mark with an in-place explanation, a two-tier attention banner with bulk actions, and a print gate on blocking flags
- deploy: live at motorsurveyos-in.web.app (project surveyos-v2-antigravity-in); 836 tests passing

## 2026-05-25 (Claude)
- feat: duplicate upload detection for Google Drive (DuplicateUploadDialog + upload-with-check.ts)
- feat: per-claim Drive file listing with IDB cache (useClaimDriveFiles hook, DB_VERSION=4)
- feat: city/state fields in access-request form + profile store
- feat: admin SurveyorsTab expandable detail rows (9 fields: email, mobile, IRDAI, city, state, qualifications, referral, join date)
- feat: admin ApprovalQueueTab Location column
- feat(bramha): gate archive button behind isCompleted in Dashboard.tsx and NewClaimDialog.tsx
- feat(bramha): new Cloud Function `onClaimArchived` — archive-triggered Gemini embedding pipeline
- feat(bramha): `bramha_memories` supports RAG + fraud detection + civic hotspot analysis
- chore(bramha): deleted old `processCompletedClaim` Cloud Function
- chore(bramha): added functions config to SurveyOS-Prime/firebase.json
- deploy: all changes live at motorsurveyos.web.app; functions at us-central1
- chore: pushed 18 commits to GitHub (pniraj1/antigravity-surveyos-prime-v2)

## 2026-05-21 (Claude)
- chore: project reorganization — purged 473+ auto-generated vault files
- chore: restructured vault into Architecture/, Features/, Rules/, Operations/, Specs/, Reference/
- docs: created AGENT_PROTOCOL.md — universal rules for all AI agents
- docs: created Rules/ (File_Placement, Naming_Conventions, Documentation_Protocol, Handoff_Protocol)
- docs: created 10 Feature docs from source code audit
- docs: created HTML project map at docs/project-map.html
- chore: deleted unused IDE configs (.cursorrules, .windsurfrules, .opencode.json)
- chore: deleted stale .claude/worktrees/, Cinematic landing page/, claude_handover.md
- chore: updated .gitignore (added open-design/, ruvector.db, .venv/, functions/node_modules/)
- chore: rewrote CLAUDE.md and GEMINI.md as thin pointers to vault

## 2026-05-17 (Claude)
- fix: move Hide/Show Summary button next to Show Evidence button
- feat: add toggle button to hide/show financial summary panel in AssessmentTab
- feat: implement subscription lifecycle system with trial, payments, and referrals
- fix: add missing bg prop to CHAPTERS and style passthrough to GlassCard
- fix: prompt clarification — CGST+SGST must be summed for gst_percent (9+9=18)

## 2026-05-16 (Claude)
- feat: wire Ctrl+V paste, Escape, and cell highlight ring into AssessmentGrid
- feat: add cell selection state and mouse handler to AssessmentGrid
- feat: add grid-paste utility with parseClipboardValue and buildPasteUpdates
- fix: separate 'approved' from 'safe' category — approved in full vs no damage
- fix: recolor shared DocumentEvidenceViewer to light mode
- chore: exclude open-design from tsconfig to fix build

## 2026-05-15 (Claude)
- feat: wire Pass 2.5 enrichTaggedRows into runAssessmentAnalysis
- refactor: split buildPreClassifiedExplanations into autoClassified + taggedRows
- feat: add buildTaggedRowEnrichmentPrompt for Pass 2.5 enrichment
