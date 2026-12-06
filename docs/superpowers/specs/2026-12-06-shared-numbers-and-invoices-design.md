# Shared report & invoice numbers, invoice list, staff rights — design

Date: 2026-12-06 · Status: draft for owner approval · Trimmed with ponytail (cuts listed in §8)

**Principle (owner, 2026-12-06): few constraints.** Every block is a future complaint. Hard guardrails
only where a mistake is costly and silent: no duplicate number, no deleted or reused invoice number,
staff rights. Everything else is free to edit, or at most a note that does not block.

## 1. Why

Diligent Insurance Surveyors (owner Brijesh Jain, prospect; mostly non-motor) has staff in several
cities on one GST number. Whoever issues a fee bill next must get the next invoice number, e.g. the
Gujarat surveyor at 1:00 gets `DIS/26-27/834`, the Pune drafter at 1:05 gets `835`. Winning Diligent
brings more leads.

Prime today cannot do this, and has the same fault for **report numbers**: the "next number" is worked
out from each device's own copy of the profile (`profile-store.ts` `getNextReportNumber`), so two
devices (owner + assistant, or phone + laptop) can hand out the same number.

## 2. Evidence (Diligent's 20 fee bills, `Downloads\brijesh-audit\`)

- Format `DIS/26-27/834`; one series for every department and office; restarts each April.
- Number given when the bill is issued, not when the claim is made (Bholaram: loss Jul 2025, bill #477 Aug 2026).
- Numbers and dates rise together (035 on 16 Apr … 872 on 14 Nov) — about 115 bills a month.
- Every bill goes to an insurer office and prints that office's GSTIN (e.g. Tata AIG `24…`, ICICI `27…`).

## 3. Decisions (owner)

| # | Decision |
|---|---|
| D1 | Approach A: the app takes the next number in one database transaction; no Cloud Function. |
| D2 | Report numbers move to the same shared counter, in this work. |
| D3 | The surveyor or drafter assigns the invoice number with a button, like report numbers. |
| D4 | No e-invoicing (IRN/QR): Diligent expected to stay under ₹5 crore. |
| D5 | Platform admin (Niraj) sets the firm's ceiling; the firm owner (key user, Brijesh) sets each staff member's rights inside it. |
| D6 | Staff seeing other cities' claims/invoices is fine by default (same firm account). |
| D7 | A bill stays editable after its number is assigned, at any time; every change is logged. No month lock. The invoice date is editable too. |
| D8 | Cancelled numbers are never reused and stay in the list (GSTR-1 Table 13). Reason optional. |
| D9 | Few constraints (principle above). Hard guardrails only: unique numbers, invoices never deleted, the number itself never edited, staff rights. |

## 4. Approaches

- **A. Client transaction on a counter doc (chosen).** Fast, free, nothing new to deploy. Rules guard who may write.
- B. Callable Cloud Function. Same result, 1–3 s cold start, one more thing to deploy. Not needed.
- C. Number blocks per device. Works offline but numbers leave date order — wrong for GST. Rejected.

## 5. Design

### Piece 1 — shared counter, report numbers moved onto it

- **Counter docs** `users/{firmUid}/counters/{series}`, series = `report-spot` | `report-final` | `invoice`.
  Fields: `last` (last number handed out, string), `lastAt` (server timestamp). `firmUid` = the workspace uid (team members already resolve to it).
  Firestore allows a write if *any* rule allows it, so the catch-all `users/{userId}/{collection}/**`
  rule must **exclude `invoices`**, which gets its own rules (§5 Piece 3, Enforcement). Counters
  stay under the catch-all: owner + team may move `last` (staff need to assign) — nothing else to guard.
- **One function** `takeNextNumber(firmUid, series, extraWrites?)` in `src/lib/numbering/counter.ts`:
  `runTransaction` → read counter → `next = incrementReportNo(last)` (reuse; it already turns
  `DIS/26-27/834` into `835`) → write counter and any `extraWrites` (the invoice doc) in the same
  transaction → return `next`. Firestore retries the transaction on clash, so two people never get
  the same number.
- **First use (migration):** counter missing → seed `last` from the firm owner's profile
  `lastSpotReportNo` / `lastFinalReportNo` (or today's default `SPO|FIN/YYYY/000`). Existing users
  carry on from their own last number. Staff devices never pushed their profile
  (`useCloudSync.ts`), so a staff member's private series is not carried over — the firm's series is
  the owner's.
- **First invoice number:** no invoice counter yet → the Assign button asks "First invoice number?"
  (Diligent will type `DIS/26-27/873`). Same dialog as the new-year prompt below. The dialog
  and the Profile "Next number" fields show a live "After that: …" preview, so any firm's format
  is checked by eye before use (the app adds one to the last digits; a format whose running
  number is not last, restarts monthly, or splits by department needs a pattern field — cut, §8).
- **New financial year (invoice only):** if `lastAt` is before this FY's 1 April, the Assign button
  first asks "New financial year — first invoice number?" prefilled with a guess (`26-27`→`27-28`,
  sequence → `001`, same width). The person confirms or edits. Report numbers keep today's
  follow-the-pattern behaviour (no prompt).
- **Callers:** `NewClaimDialog` (claim creation) and the wand button on `DetailsTab` call
  `takeNextNumber`. Offline → toast "Needs a connection to assign the number"; the claim is still
  created, number blank, assign later with the wand.
- **Manual edit:** typing a report number on the claim no longer moves the series. Moving the series
  is a "Next number" field per series in Profile (owner, or staff who can assign). Setting it
  backwards shows a note "numbers after this may repeat old ones" — it does not block. Delete `getNextSpotNumber`,
  `getNextFinalNumber`, `getNextReportNumber` from `profile-store` once unused; keep
  `incrementReportNo`.

### Piece 2 — invoices

- **Invoice docs** `users/{firmUid}/invoices/{autoId}` — kept apart from claims so deleting a claim
  (`deleteClaimEverywhere`) never removes an invoice. Fields: `number`, `date` (IST `YYYY-MM-DD`,
  defaults to today, editable), `claimId`, `claimKind` (`motor`|`nonMotor`), `claimLabel` (vehicle no. or insured),
  `insurer`, `billToGstin`, `taxable`, `cgst`, `sgst`, `igst`, `total`, `status`
  (`issued`|`cancelled`), `cancelReason`, `issuedBy` (email), `history: {by, at, what}[]`.
- **Assign invoice number** button on both fee bill screens: motor `FeesTab.tsx`, non-motor
  `FeeBillPage.tsx`. It calls `takeNextNumber(firmUid, 'invoice', [create invoice doc])`. The claim
  shows its invoices with a query `where claimId == id` — no back-reference stored on the claim.
- **Several invoices per claim allowed.** If the claim already has a live invoice, Assign asks
  "This claim already has DIS/26-27/834. Assign another?" — a confirm, not a block. Covers interim +
  final bills. The claim's invoice view lists them all. Cancel: one click, reason optional.
- **Invoice date:** defaults to the day the number is assigned; anyone who can assign may change it
  (the motor "Bill Date" field becomes this date once a number exists; non-motor gets a date field).
  No block for back-dating or out-of-order dates.
- **Printing:** fee bills print the claim's latest live invoice number and date; with none they print
  `DRAFT` and no number. Motor fee bill gets an "Invoice No." row beside "Report No."
- **Edits after issue (D7):** on each print of an issued bill, the snapshot (amounts, GSTIN, date)
  is refreshed and a `history` entry added if anything changed. Never blocked. (No syncing on every
  keystroke; printing is when a bill leaves the office.)
- **Non-motor reference:** the typed `ourRef` ("Bill Ref") stays as it is — no shared series for it
  (non-motor has no report number today). The invoice number prints in its own "Invoice No." row.
- **Bill-to GSTIN:** a text field on both fee bills. A wrong-looking GSTIN gets a small note, never a block. On non-motor,
  IGST vs CGST+SGST is suggested from the first two digits vs the firm's own GSTIN (the existing
  select stays the decider). Motor's printed bill keeps its single "GST @ 18%" line (worked out in `FeesTab.tsx` and
  `spot-fee-bill-builder.ts`, not `calculateFeeGST`); the invoice record stores it as CGST = SGST =
  half. Note for the owner/CA, not changed here: motor prints SAC 998549, non-motor SAC 997162.
- **Invoices list** (one screen for the firm): filter by financial year, month, status; totals of
  taxable, CGST, SGST, IGST, total; cancelled rows shown struck through. "Download Excel" (exceljs,
  already installed) with GSTR-1 columns: number, date, insurer, bill-to GSTIN, taxable, CGST, SGST,
  IGST, total, status, cancel reason. Where it sits in
  navigation is left to the builder, following `ui-refactor-guardrails` (don't disturb `AppTab` IDs).

#### Piece 2 addendum — fee bill layout from Diligent's bills (owner, 2026-12-06)

Diligent's 20 bills share one layout. The non-motor fee bill (`FeeBillPage.tsx`) already has the same
fee lines; it gains the top half:
- Title "Professional Fee Bill Cum Advance Receipt".
- **Invoice To:** insurer office name, address, GSTIN (`billTo: { office, address, gstin }` on the claim).
  The firm remembers the last bill-to used per insurer and offers it on the next claim of that insurer
  (one settings doc, not an office list).
- **Insured** block: the claim's insured name/address (header "Insured") and a contact person field.
- Invoice No + Date of Issue (DRAFT until assigned), Date of Loss, Date of Survey, Claim No, Policy No.
- IGST vs CGST+SGST is set from the bill-to GSTIN's first two digits vs the firm's GSTIN when the GSTIN
  is entered; the select can still change it.
- Bank details add branch and MICR (new optional profile fields).
- Motor fee bill: only the Invoice No row, invoice date, and bill-to address/GSTIN under "To".
- The invoice record stores the whole `billTo` (not only the GSTIN), so a reprint has the address.
- Rules: the `invoices` rules land in Piece 2 (owner + team, active subscription; no delete; number and
  claim never change; a cancelled invoice stays cancelled). Piece 3 adds the per-staff rights on top.
- Known gap until Piece 3: staff with "hide earnings" on cannot open the motor Fees tab, so cannot
  assign motor invoices.

### Piece 3 — rights

- **Platform admin ceiling:** new admin-only profile field `allowedModules`
  (`motor`, `engineering`, `fire`, `marine`, `misc`, `invoicing`). Added to the rules' protected-keys
  list so only an admin can change it, and stripped from `pushProfileToCloud` (sync.ts) the same way
  `maxTeamSeats` is — otherwise a stale local copy makes every later profile save fail. Field missing = today's behaviour, so existing users are
  untouched. Admin panel gets the toggles beside team seats. The Profile → Departments switch can
  only turn on what is allowed.
- **Key user per staff** on the existing `team_members/{email}` doc (the owner already writes it):
  `modules` (subset of the ceiling), `canAssignInvoice` (default yes), `canCancelInvoice` (default
  = same as assign), `seesEarnings` (default = today's firm-wide `hideEarningsFromTeam` reversed). Edited per
  member in `TeamManagementSection`. The firm-wide hide-earnings switch is replaced by the
  per-member one.
- **Enforcement:** the UI hides what is not allowed. Rules trust a staff right only after checking
  `team_members/{lower-cased email}.firmOwnerUid == userId`. Rules enforce only the money/compliance part:
  creating an invoice needs owner or `canAssignInvoice`; setting `status: cancelled` needs owner or
  `canCancelInvoice`; invoices can never be deleted; `number` can never change. Everything else on an invoice is editable.

## 6. Prime ↔ Scan impact

None. Scan's `INVOICE` doc type is the garage invoice, not the fee bill, and Scan never sends a
report number (`docs/handover/prime-notes-import.md`, 2026-10-24). No manifest, folder or label change.

## 7. Checks to leave behind

- Unit: `incrementReportNo` already tested; add FY cases (`DIS/26-27/834`→`835`) and the new-year
  guess (`DIS/26-27/872` → `DIS/27-28/001`), the IST financial-year helper, GSTIN state compare.
- One test of `takeNextNumber` with two concurrent calls returning different numbers (emulator if the
  project has it, else a mocked transaction).
- Cost: each assign = 1 read + 2 writes. ~115/month for Diligent — inside the free tier.

## 8. Cut by ponytail (add when asked)

| Cut | Add when |
|---|---|
| Credit notes | The CA needs a bill changed after its GST return is filed |
| Month lock | The CA asks for filed months to be frozen |
| Series per state GSTIN | A customer registers GST in a second state |
| Payment / TDS tracking per invoice | Piece 4 — extend the existing payment matching |
| Insurer office list with GSTINs | Typing the GSTIN each time hurts |
| "See only own city / own claims" | A firm asks; needs an office field on staff and claims |
| Rules enforcing the module ceiling | Abuse is seen; today it is a UI check |
| Tally export | The CA asks; Excel first |
| IGST on motor fee bills | A motor user bills an out-of-state insurer office |
| E-invoicing | A customer crosses ₹5 crore |
| Number pattern field (`{FY}`, `{MM}`, `{NNN}`), series per department | A customer's format has its running number not last, restarts monthly, or splits by department |

## 9. Left to the builder

Navigation placement of the Invoices list; exact wording; where the "Next number" fields sit in
Profile; IST date helper location (reuse one if it exists).
