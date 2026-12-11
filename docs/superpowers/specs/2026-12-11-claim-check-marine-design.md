# Claim Check (Marine first) — design

Status: DRAFT v3 for owner approval, 2026-12-11 (v3 adds the Guided-mode backup plan, 6.10, and web-guidance rules in section 7, at the owner's request). Drafted on Sonnet with Fable advising; reviewed by a Fable reviewer, whose fixes are applied below (section 13 lists what was applied and what was kept as the owner asked). Nothing is built until approved.

## 1. Intent and why

A surveyor's real work is linking 30 to 40 documents and photos and spotting what does not agree. Two manual trials in the Gemini notebook (Chetan Meditech, Ebyts Motion, 2026-12-10/11) showed this works: facts came back with file and page, and the doubts list caught errors that sit in Brijesh's signed reports (wrong invoice date, a cancelled truck on the e-way bill, 10% added on duty and GST, a Delhi arrival date that does not fit tracking). Drafted section text was usable for about half of the sections.

**Claim Check** automates the surveyor's own loop: Prime prepares the request, a Prime Chrome extension drives the surveyor's own NotebookLM tab, and Prime splits the answer into a doubts checklist, facts and section drafts. It runs on each surveyor's own free or Pro NotebookLM, so SurveyOS pays nothing.

Owner's priorities: low cost; the report format identified correctly and never changed; the surveyor decides everything (see [[assessment-surveyor-made-only]]); Marine first, built so other departments cost less. Other surveyors will use the extension, not only the owner.

## 2. Goals, non-goals, anti-goals

Goals
- A manual Prepare / Paste path that always works (built first; the fallback).
- One click "Check in NotebookLM" through the extension; the surveyor can keep working.
- Doubts checklist, facts with file/page, section drafts with Insert / Edit / Drop.
- Prime suggests the report shape (sub-type); the surveyor confirms.
- Self-check that says in plain words why a run cannot start, plus a repair path.

Non-goals (this build)
- Other departments' templates, motor claims, paid NotebookLM Enterprise API, unofficial cookie libraries, a desktop wrapper, Gemini by API.
- Prime re-reading documents itself to cross-check Gemini; date and quantity arithmetic over the fact sheet.
- A scheduled daily health run (a manual "Test NotebookLM" button instead).
- Combined PDFs with index pages (raw files first; see 6.3).

Anti-goals (failure even if it "works")
- AI writes or changes any figure, any header field, or any locked section.
- The printed report differs in any way from today.
- A silent auto-repair that clicks the wrong thing.
- More admin for the surveyor than doing it by hand.

## 3. Constraints

- Prime owns layout, headings, money table, printing. AI text goes only inside existing sections, matched by section key (titles are editable on screen, so never by title).
- Locked to the surveyor: Adequacy of Packing, Liability Under Policy, Assessment of Loss, Results & Recommendation, every section with `money: true` except Insured's Claim (so Salvage and Excess are locked), and every `custom-*` section. Derived from the template by key, not stored, so existing Firestore claims need no migration. AI never writes header fields.
- Figures: in an unlocked section, a sentence containing a number that does not appear verbatim in the fact it cites is withheld and shown flagged (not silently edited). Insured's Claim may quote the claimed amount, checked against the claim's own claimed total. Percentages (the +10% is a decision) are always flagged.
- Insert never replaces a non-empty section body without a confirm.
- "We observed" in a draft must rest on the Seen box of the site notes, else flagged.
- Never upload a document typed "surveyor's own calculation" (the Consent Mail lesson from trial 1).
- Light theme; new screens use the existing `?view=` pattern; no change to navigation or routing (`ui-refactor-guardrails`).
- Authoritative sources for format: `src/lib/non-motor/templates/marine.ts` and the raw FSRs. `docs/ideas/department-similarities.md` (Gemini's comparison) is background only: it has verified errors (it says Ebyts basis is CIF+10%; the FSR prints "Import: FOB + 10 %"; it misstates the Ebyts excess base, which the FSR works on invoice + 10% BOV = INR 94,23,009).
- Privacy: DPDP is set aside by the owner for now, but with other surveyors uploading insureds' documents from their own Google accounts, the app shows a first-run notice saying what goes where, and the owner revisits it before wide release.
- Prime↔Scan rule: see section 9.

## 4. Approaches considered

A. Extension drives NotebookLM in the surveyor's Chrome (CHOSEN). Free, uses their own account at human speed, reuses the portal-fill pattern. Weak: breaks when Google changes the page or differs by language/plan; desktop Chrome only; terms are a grey area for surveyors' Google accounts.
B. Manual Prepare / Paste (BUILT FIRST, kept as the fallback).
C. Prime calls Gemini by API: rejected (free-tier limits; owner prefers the app's limits).
Rejected: unofficial cookie libraries, desktop wrapper, NotebookLM Enterprise API (paid), Open Notebook server (server, API keys, weak on photos).

B is a subset of A, so the build is B then A. If A's go/no-go checks fail, B ships alone.

## 5. Format identification (owner's top priority)

- Marine sub-types in the samples: domestic vs import (decides where the +10% sits and whether duty and currency conversion appear); kind of loss (damage, shortage, non-delivery); outcome (settled vs withdrawn).
- The request asks NotebookLM to propose the sub-type from the policy and documents, with evidence. Prime shows "Suggested: Import, shortage — based on AWB, BOE, police report". The surveyor accepts or changes it.
- What the confirm does (matched to the real code): it sets the claim's `ending` (settled / withdrawn, which already hides money sections through `claim.ending` and `section.money`) and lists optional sections it suggests hiding; the surveyor toggles `included` themselves. Nothing is overwritten (there is no "touched" record on `included`). A low-confidence or unparseable suggestion changes nothing.
- The policy is a must-have document. If missing, Prime warns before the run that excess and basis of valuation cannot be checked (Ebyts lesson).
- The request's section list and the answer parsing come from the template, never from the AI.

## 6. The system

6.1 Claim files. Non-motor claims have no documents or Drive folder today. Add a Drive folder per Marine claim (reusing `src/lib/drive`) and a new typed document list on the claim (`documents: {id, name, type, driveFileId, localCopy?}`). Do NOT reuse the template `checklist`: it is unused, not copied to claims, lists "Consent letter", and is pinned by a test. Types: policy, invoice, packing list, transit document (LR / AWB / BL), customs (BOE), claim form/bill, police report, carrier monetary notice, damage certificate, technical/estimate report, photos, and "surveyor's own calculation (never uploaded)". Files come in by drag and drop or from the claim's Drive folder; the surveyor tags a type, with a suggestion from the file name. Local PC backup (owner asked for it) is required but built last: the surveyor picks a PC folder once and Prime copies files there (File System Access API; Chrome asks permission again each browser session).

6.2 Site notes. Three boxes on the claim: Seen by me / Told to me / Done by me.

6.3 Prepare. Step one is the plain request text and the list of files to upload from the claim folder, uploaded raw (NotebookLM cites sources itself). Combining into a few PDFs with an index page is added only if a claim exceeds the account's source limit (50 on free) or raw files measurably do worse in a trial.

6.4 Request. Two messages as proven in the trial (v2): Message 1 facts with IDs and sources, doubts, questions, plus the suggested sub-type; Message 2 section blocks `=== key ===` for the unlocked template sections only, fact IDs per sentence, short style, doubts never inside sections, "NO FACTS" where empty. Style rules start from `docs/ideas/marine-gemini-trial/01-style-rules.md`.

6.5 Extension module. Distribution first: other surveyors cannot Load-unpacked, so the extension goes to the Chrome Web Store as unlisted. Before building the module there is a go/no-go: will the Store accept it? Points to settle: single-purpose policy (portal fill plus NotebookLM may need a separate extension); it automates a Google product; request the NotebookLM host at runtime through the existing `optional_host_permissions` rather than a new required host (a new required host disables the extension until re-accepted); remove `http://localhost:3000/*` from shipped relay matches; Store review takes days.
The module creates a notebook named after the claim, adds the files, pastes message 1, waits, reads the answer, pastes message 2, reads it, and hands both back to Prime. It finds controls by visible names from a remote selector JSON.
That JSON is a supply-chain surface: it carries labels only for a fixed action list coded in the extension (create notebook, add source, chat box, send), is schema-checked, has a bundled fallback, and can never name Share or Delete. It is a new code path, not a new map ID (`refreshMaps` rejects JSON without `host/route/fields`; `KNOWN_FLOWS` rejects non-portal packets).
Facts about today's extension: Prime talks to it by `window.postMessage` through `relay.js`; the file cap is about 1 MB with one slot (`assessmentExcel`) in `packet-validate.js`; no `externally_connectable`; no generic wait-for-element helper.
Transport go/no-go (first, before the module): choose ONE transport and test it: files chunked into the extension's IndexedDB through the background service worker (content scripts cannot reach extension IndexedDB directly), then injected into the NotebookLM page. Pass means three runs in a row on a made-up claim of 8 files totalling at least 20 MB, on a second PC, with a free account and with a non-English NotebookLM, reading a 2,000-word answer back. A fail means the manual path ships alone and no other transport is tried without the owner's say-so.

6.6 Checks and answer handling (Prime, plain code, v1)
- Split the answer by `=== key ===` against template keys; ignore text outside blocks.
- Every cited fact ID must exist in the fact sheet, else the sentence is dropped.
- Number check and percentage flag as in section 3; locked sections discarded.
- "We observed" without a Seen note is flagged.
- Missing document types are listed before the run.
- Doubts: a tick per doubt (done) with an optional note.

6.7 Storage. Run, facts, doubts and drafts live in a separate subcollection `users/{uid}/nonMotorClaims/{id}/claimChecks/{runId}` (the existing Firestore rule wildcard already covers it), not in the claim: `saveNonMotorClaim` rewrites the whole document with `setDoc` and Firestore documents cap at 1 MiB. Inserting a draft goes through the existing `setClaim`. The Prime page writes everything to Firestore; the extension only carries text and files.

6.8 Screen. A new `?view=check` on the claim page: Run button and status; suggested sub-type with confirm; doubts checklist; facts table with file/page; drafts per section with Insert / Edit / Drop; locked sections marked "Yours". Light theme, existing components.

6.9 Self-check and repair. Before every run the extension confirms every needed control exists. If not, it stops safely and says the cause in plain words ("set NotebookLM to English", "daily limit reached", "NotebookLM is off for this Google account", "signed in to more than one account"), and Prime offers the manual path. A "Test NotebookLM" button in the popup runs the same self-check on a made-up claim. Repair: on failure the probe writes the page's visible labels to a file; Claude proposes a new selector JSON from it; the owner approves; it goes live through a normal deploy. Code changes need a Web Store update. Claude never drives a browser on a schedule (`no-verify-without-creds`). Reuse or delete a claim's notebook so notebook-count limits are not hit.

6.10 Guided mode (the backup plan if the extension fails). Owner's requirement: work must never stop. The same `?view=check` screen has a "Guided" mode that works with no extension at all, and Prime switches to it by itself whenever the extension is missing, blocked, broken, or its self-check fails, saying why in plain words. It is a short numbered path, one decision per step, each step marked done by the surveyor:
1. "Open NotebookLM and make a new notebook named <claim name>." (button: open NotebookLM in a new tab)
2. "Add these files" with the claim's file list (names, types, sizes) and a one-line note on what to do with Excel/Word files (save as PDF first) and with more than 50 files. If the policy is missing: a warning with what that will not check.
3. "Copy message 1 and paste it into the chat." (Copy button; shows the text; a visible and spoken "Copied" or "Could not copy, select and copy by hand")
4. "Copy NotebookLM's answer and paste it here." (paste box; Prime parses it as soon as it is pasted and shows what it found, or says exactly what looks wrong)
5. "Check the suggested report type, then copy message 2." (sub-type confirm, Copy button)
6. "Paste the answer here." (paste box)
7. Review: doubts, facts, drafts, as in 6.8.
Each step shows the surveyor-facing words to say or click, written in plain language, and what to do if NotebookLM says it cannot (daily limit, file refused). When the extension works, it performs steps 1 to 6 itself and the same screen shows the progress, so the surveyor sees the same path either way and can take over at any step. This is built first (step 1 in the order of work) and is what ships if the transport or Store checks fail.

## 7. Guards (agents and tests)

- Step 0: a full print snapshot of `reportHtml` on a fixture Marine claim, added in `src/lib/non-motor/__tests__/print-report.test.tsx` (the existing tests only check substrings).
- Format guard after every task: layout owned by Prime; matching by key; locked sections locked; no AI figures or header fields; "we observed" rule; printed report unchanged.
- UI/UX guard: light theme, existing patterns, no routing/nav change, mobile-safe, plain wording, one decision per screen. Web rules from `modern-web-guidance` (to be re-fetched by the builder before coding, with `search` then `retrieve`; guides read now: `copy-button`, `forms`, `progress`): copy buttons use `navigator.clipboard.writeText` in one shared function, show a visible and `role="status"` announced result including failure (clipboard can be denied), and need HTTPS or localhost; the guided path shows progress with the native `<progress>` plus labelled steps with `aria-current="step"`, never moving focus to the progress element; paste boxes and forms are real labelled form controls with validation on blur or submit, not on every keystroke, and results announced with `role="status"`; the PC backup uses the File System Access API behind feature detection with a plain download fallback.
- Code reviewer on every task; security reviewer on the extension (host permission, file handling, remote JSON).
- Tests as success criteria: parser, fact-ID check, number check, locked-section derivation, sub-type confirm to `ending`, print snapshot, extension self-check against a made-up HTML fixture of the NotebookLM page.

## 8. Who does what

Fable: design, plan, final review. Sonnet: building and tests, each task followed by the three guards. Antigravity (Gemini): mechanical first drafts only (fixture HTML, first-draft tests for pure functions, docs), never real claim files. Claude owns templates, checks, extension permissions and anything touching Scan.

## 9. Prime↔Scan impact

Non-motor claims get a Drive folder, which touches claim folder naming. Non-motor folders use a distinct prefix so they cannot be mistaken for motor folders. Document types here are new and do not touch `documents.ts` aliases. Expected impact on Scan: none. This is not yet verified: Scan's drift tests (`./gradlew :app:testDebugUnitTest`) must be run when the folder helper is built.

## 10. Cost

API: 0. Surveyor time: about 3 minutes by hand, about one click with the extension. The Chrome Web Store developer fee is one small payment. Build: Marine only.

## 11. Open risks

- The Store may refuse or delay; terms risk for each surveyor's Google account; surveyors must be told.
- Google changes NotebookLM often; UI language, plan and daily limits differ per surveyor.
- Trials so far are 2 claims (one with a spoiled input); more runs are needed before promising quality.
- Privacy across many surveyors' accounts (notice added; owner to revisit).
- Desktop Chrome only.

## 12. Order of work

0. Full print snapshot.
1. Request builder, Paste parser, checks and the `?view=check` screen with the Guided mode (6.10) and sub-type shown; the surveyor uploads files by hand to their own notebook as in the trials; site notes boxes included. This ships alone and is the permanent backup if the extension ever fails.
2. Transport go/no-go and Chrome Web Store go/no-go.
3. Extension module with self-check and the remote selector JSON.
4. Claim files: Drive folder, typed documents, upload area.
5. Local PC backup.
6. Repair loop and the "Test NotebookLM" button.
Other departments afterwards, as templates only.

## 13. Review record

Fable reviewer, 2026-12-11: verdict "approve after listed fixes". Applied: lock all money sections but Insured's Claim; number check instead of silent stripping; Insert confirm; sub-type sets `ending` not `included`; match by key; one-transport spike on a second PC, free account, non-English UI; Web Store go/no-go and the extension security points; remote JSON constrained to a fixed action list with a bundled fallback; language, plan and quota causes in the self-check; separate typed document list, checklist untouched; full print snapshot; build order starts with the manual path. Kept as the owner asked: local PC backup (moved last), health check and repair (daily run deferred), sub-type suggestion (shown in step 1). Combined PDFs moved to "only if needed". Unverified by the reviewer: Chrome Web Store policy and NotebookLM quota details (to be confirmed at the go/no-go), and the Scan impact.
