# New Claim From Phone + Dashboard Stage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pick the phone (Scan) claim while creating a claim, stop tracking documents in Prime, and turn the dashboard row into "what is this claim waiting on, who holds it, for how long".

**Architecture:** Three parts, each shippable alone, in this order.
- **A:** delete the documents step from `claimProgress`.
- **B:** `NewClaimDialog` lists unlinked Scan folders. The picked folder is handed to the existing `FromPhoneButton.handleSelectFolder` through one ui-store field, so all import safety stays in one place.
- **C:** a pure `claimStage()` maps `claimProgress().next` to owner, label and age. The dashboard table is extracted from `Dashboard.tsx` and rebuilt around it.

**Tech Stack:** Next.js 16, React, Zustand, Vitest, Tailwind tokens in `src/app/globals.css`.

**Spec:** this session's decisions, recorded here:
- Documents are Scan's job, not the dashboard's.
- The dashboard shows one stage per claim: who holds it, and days in stage coloured by urgency.
- New claim suggests phone claims.
- Vehicle type stays editable in Details (`DetailsTab.tsx:398`), so a wrong pick at creation is fixable.

## Global Constraints

- Commit straight to `main`. No branches.
- No new dependencies. Use native `<details>` for the row menu (there is no menu component in `src/components/ui`).
- Colour encodes urgency only. Use the existing `--color-status-warning` and `--color-status-danger`. Owner is shown with an icon and words, never colour.
- Urgency limits in days, late/overdue:
  - you: 3/7
  - garage: 7/15
  - insurer: 30/60
- Drive is read-only in this work. No new folder creation, no new index writes outside `handleSelectFolder`.
- Copy is sentence case, with no "please".
- Run `npx vitest run <file>` per task. Run `npx tsc --noEmit` before each commit.

## Review Focus

1. **Drive not connected or offline when New claim opens.** The dialog must work exactly as today, with no list and no error toast. *Test:* Task 3, `listScanDriveFolders` rejects → no "From phone" section.
2. **Two phone folders for one vehicle** (two insurers). Typing must not auto-pick. Both are listed and the surveyor taps one. *Test:* Task 3.
3. **Surveyor picks a folder, then edits the vehicle number to another vehicle.** The pick must be dropped, so the wrong scans aren't imported. *Test:* Task 3.
4. **Claim switched before the pending import runs.** `FromPhoneButton` must only consume a pending folder whose `claimId` equals the open claim. *Test:* Task 4.
5. **Claim with `heldNote` or completed.** The stage must read "On hold: <note>" or "Closed", with urgency `ok`, never red. *Test:* Task 6.

---

## Part A: Drop the documents step

### Task 1: Remove `docs` from claim progress

**Files:**
- Modify: `src/lib/claims/progress.ts:24-28,38,81` (delete `DOC_IDS` and `docs`, and remove `docs` from the `final` and `spot` lists)
- Test: `src/lib/claims/__tests__/progress.test.ts`, `src/lib/claims/__tests__/dispatch.test.ts`

**Interfaces:**
- Produces: `claimProgress()` unchanged in shape. Final has 10 counted steps, spot 8, valuation 8.

- [ ] **Step 1: Update the tests first**
  - `progress.test.ts`:
    - Blank final: `next.id === 'estimate'`, `total === 10`.
    - Spot: `total === 8`.
    - Tolerance test (bare claim): `next.id === 'estimate'`.
    - Delete the two docs-only tests: "blank checklist values…" and "docs needs all seven ids…".
  - `dispatch.test.ts`: blank final gives `label === 'Waiting: Estimate received'`, `total === 10`, `nextTab === 'documents'`.
- [ ] **Step 2: Run and confirm they fail.**
  - Run: `npx vitest run src/lib/claims/__tests__/progress.test.ts src/lib/claims/__tests__/dispatch.test.ts`
  - Expected: FAIL on the totals and next ids.
- [ ] **Step 3: Delete `DOC_IDS`, the `docs` StepDef, and its two list entries.** Leave `documentVerification` itself alone: `DocumentChecklist` and the UIIC report still use it.
- [ ] **Step 4: Run the same command, then `npx vitest run src/components`.**
  - Expected: PASS. The sidebar and row tests use generic regexes.
- [ ] **Step 5: Commit**
  - `git commit -m "fix(progress): documents are Scan's job, not a progress step"`

---

## Part B: New claim from a phone folder

### Task 2: `unlinkedPhoneFolders` helper

**Files:**
- Modify: `src/lib/scan-import/drive-notes.ts` (add below `onePhoneFolderFor`)
- Test: `src/lib/scan-import/__tests__/unlinked-folders.test.ts`

**Interfaces:**
- Produces: `unlinkedPhoneFolders(folders: ScanDriveFolderItem[], index: Record<string, string>, linkedScanIds: Set<string>): ScanDriveFolderItem[]`. This keeps the input order and drops a folder when its `id` is any value in `index`, or its `scanClaimId` is in `linkedScanIds`.

- [ ] **Step 1: Write the test** `it('drops folders used by a claim (by index or scanClaimId), keeps order')`
  - Inputs:
    - folders: `a` (id `f1`), `b` (id `f2`, scanClaimId `s2`), `c` (id `f3`)
    - index: `{ x: 'f1' }`
    - linkedScanIds: `new Set(['s2'])`
  - Expect: `[c]`.
- [ ] **Step 2: Run** `npx vitest run src/lib/scan-import/__tests__/unlinked-folders.test.ts`. Expected: FAIL, not exported.
- [ ] **Step 3: Implement as one `filter`** over a `Set` of the index values.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(scan-import): list phone folders no claim uses"`

### Task 3: "From phone" in New claim

**Files:**
- Modify: `src/components/dialogs/NewClaimDialog.tsx`
- Modify: `src/stores/ui-store.ts` (add the field below)
- Test: `src/components/dialogs/__tests__/NewClaimDialog.phone.test.tsx`

**Interfaces:**
- Consumes:
  - `unlinkedPhoneFolders` (Task 2)
  - `listScanDriveFolders()` (non-strict: returns `[]` on any failure)
  - `loadDriveIndex()` from `src/lib/drive/index.ts`
  - `sameVehicle` from `src/lib/scan-import/manifest.ts`
  - `getAllClaims()` (already called on open), for the `scanClaimId` set
- Produces, in ui-store:
  - `pendingPhoneFolder: { claimId: string; folder: ScanDriveFolderItem } | null`
  - `setPendingPhoneFolder(v)`

**Behaviour:**
- **On open:** load the unlinked folders into `phoneFolders` state. Show up to 5 of them (newest first, as listed) above the vehicle input, under the label "From phone". Each row reads `vehicle · folder name · formatSyncTime(modifiedTime)`.
- **Tapping a row:**
  - sets `vehicleNo = folder.vehicle`
  - sets `picked = folder`
- **Typing:**
  - If `picked` exists and `!sameVehicle(picked.vehicle, vehicleNo)`, clear `picked`.
  - If no `picked`, and exactly one phone folder matches `sameVehicle`, set `picked` to it and show "Phone scans found: <name>. They'll be brought in."
  - With two or more matches, show only the matching rows and pick nothing.
- **Create, with `picked`:**
  - skip `askForClaimFolder` (the import asks once, itself)
  - `setPendingPhoneFolder({ claimId, folder: picked })`
  - land on `surveyType === 'valuation' ? 'valuation' : 'documents'`
- **Create, without `picked`:** unchanged.
- While you're in this file, fold the two copies of the active-claims loader (lines 167-181 and 186-200) into one local `loadActive()`.

- [ ] **Step 1: Write the tests.** Mock `listScanDriveFolders`, `loadDriveIndex` and `getAllClaims`.
  - `it('lists unlinked phone folders and tapping one fills the vehicle number')`
  - `it('Drive failure: no From phone section, dialog still creates')`. `listScanDriveFolders` resolves `[]`; `loadDriveIndex` rejects.
  - `it('two folders for the typed vehicle: none picked, both shown')`
  - `it('editing the vehicle after a pick drops the pick')`. Create, then expect `pendingPhoneFolder === null`.
  - `it('create with a pick sets pendingPhoneFolder and skips askForClaimFolder')`
- [ ] **Step 2: Run** `npx vitest run src/components/dialogs/__tests__/NewClaimDialog.phone.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement the ui-store field and the dialog behaviour above.**
- [ ] **Step 4: Run.** Expected: PASS. Then run `npx tsc --noEmit`.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(new-claim): pick the phone claim while creating"`

### Task 4: `FromPhoneButton` consumes the pending folder

**Files:**
- Modify: `src/components/documents/FromPhoneButton.tsx` (one `useEffect` next to the folder-updated listener)
- Modify: `src/components/tabs/FeesTab.tsx:171` (remove `<FromPhoneButton />` and its import; the fee page has no phone input)
- Test: `src/components/documents/__tests__/FromPhoneButton.pending.test.tsx`

**Interfaces:**
- Consumes: `pendingPhoneFolder` and `setPendingPhoneFolder` (Task 3), and the existing `handleSelectFolder(folder)`.

**Behaviour:**
- When `pendingPhoneFolder?.claimId === currentClaim?.id`:
  - call `setPendingPhoneFolder(null)` first
  - then `void handleSelectFolder(pendingPhoneFolder.folder)`
- A pending folder for another claim is left alone.

- [ ] **Step 1: Write the tests.** Use the existing `getAction` test hook pattern.
  - `it('runs handleSelectFolder once for a pending folder of the open claim')`
  - `it('ignores a pending folder for a different claim')`
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement the effect and remove the Fees tab mount.**
- [ ] **Step 4: Run it, then `npx vitest run src/components/documents`.** Expected: PASS.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(phone): New claim's picked folder imports on landing"`

---

## Part C: Dashboard stage

### Task 5: `claimStage`

**Files:**
- Create: `src/lib/claims/stage.ts`
- Test: `src/lib/claims/__tests__/stage.test.ts`

**Interfaces:**
- Consumes: `claimProgress`, `isClaimCompleted` from `./progress`.
- Produces:
  - `type Owner = 'you' | 'garage' | 'insurer' | 'held' | 'done'`
  - `type Urgency = 'ok' | 'late' | 'overdue'`
  - `interface ClaimStage { label: string; owner: Owner; since: string; days: number; urgency: Urgency }`
  - `const LIMITS: Record<'you' | 'garage' | 'insurer', [late: number, overdue: number]>`, with the values from Global Constraints
  - `claimStage(claim: ClaimData, now: Date): ClaimStage`

**Mapping:**

| Condition | owner | label |
|---|---|---|
| `heldNote` set (checked first) | `held` | `On hold: <note>` |
| completed or `next === null` | `done` | `Closed` |
| next step `estimate` | `garage` | Estimate awaited |
| next step `bill` | `garage` | Final bill awaited |
| next step `surveyPrinted` | `you` | Survey report due |
| next step `billChecked`, `reinspection`, `billCheckPrinted` | `you` | Bill check due |
| next step `photoSheet`, `feeBill`, `portalReady`, `couriered`, `portal` | `you` | Send to insurer |
| next step `spotFindings`, `spotPhotos`, `spotPrinted` | `you` | Spot report due |
| next step `inspection`, `valPhotos`, `valPrinted` | `you` | Valuation report due |
| next step `fee` | `insurer` | Fee unpaid |

- `since`: `progress.since ?? claim.createdAt`
- `days`: whole days from `since` to `now`
- `urgency`: from `LIMITS[owner]`. `held` and `done` are always `ok`.

- [ ] **Step 1: Write the tests** (`now = new Date('2026-11-21T12:00:00Z')`):
  - `it('blank final claim created 10 days ago → garage, Estimate awaited, late')`. Expect `owner === 'garage'`, `days === 10`, `urgency === 'late'`.
  - `it('estimate in, report unprinted 8 days → you, Survey report due, overdue')`
  - `it('dispatched, fee unpaid 61 days → insurer, Fee unpaid, overdue')`
  - `it('heldNote wins and is never red')` and `it('completed → done, Closed, ok')`
  - `it('spot blank → you, Spot report due')` and `it('valuation blank → you, Valuation report due')`
- [ ] **Step 2: Run** `npx vitest run src/lib/claims/__tests__/stage.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Use a `Record<string, [Owner, string]>` from step id to owner and label. No other logic.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(claims): one stage per claim with owner and age"`

### Task 6: Claims list carries the stage

**Files:**
- Modify: `src/hooks/useClaimsLoader.ts` (add `next: claimStage(c, new Date())`; drop `progress`)
- Modify: `src/stores/slices/claimSlice.ts:27` (the `claimsList` item gets `next: ClaimStage`; remove `progress`)
- Modify: `src/components/dashboard/ClaimRowProgress.tsx`. Rename the component to `ClaimRowStage({ claim })`, which renders:
  - line 1: `label` in `--color-neutral-900`
  - line 2: owner icon and word (lucide `User` you, `Wrench` garage, `Building2` insurer, `Pause` held), muted
  - right side: `"{days} d"` in a colour set by urgency (`late` → `--color-status-warning`, `overdue` → `--color-status-danger`, `ok` → inherit)
  - Keep the `sinceLabel` export: the sidebar uses it.
- Test: `src/components/dashboard/__tests__/ClaimRowProgress.test.tsx` (rewrite for `ClaimRowStage`)

- [ ] **Step 1: Rewrite the tests:**
  - `it('shows label, owner word and days')`
  - `it('overdue days use the danger colour')`. Check that the style `color` contains `--color-status-danger`.
  - `it('held shows the note and no colour')`
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The date input and Portal checkbox leave this cell; Task 7 moves them to the menu.
- [ ] **Step 4: Run it and `npx tsc --noEmit`.** Fix only the type errors that come from the removed `progress` field.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(dashboard): row shows stage, owner and days"`

### Task 7: Extract and rebuild the claims table

**Files:**
- Create: `src/components/dashboard/ClaimsTable.tsx`. Move the "Recent claims" block from `Dashboard.tsx:330-560` into it.
- Create: `src/components/dashboard/ClaimRowMenu.tsx`. A native `<details>` menu with these items:
  - Couriered on (`<input type="date">`, `withCourieredAt`)
  - Uploaded to portal (`withPortalUploaded`)
  - Fee received / Mark unpaid (existing `toggleFeePaid`)
  - Mark complete / Mark incomplete (existing completion handler)
  - Archive / Restore (existing handlers)
- Modify: `src/components/layout/Dashboard.tsx`:
  - Delete the hero banner (lines 196-235) and the 4 stat cards (242-266). Move New claim and Open saved into the table header row next to search.
  - Leave the Fees overview section unchanged.
- Test: `src/components/dashboard/__tests__/ClaimsTable.test.tsx`

**Behaviour:**
- **Grid columns:** `[150px_minmax(0,1fr)_220px_64px_32px]`
  - vehicle (monospace, 15px)
  - insured · insurer · report number (full, `title` on overflow)
  - stage cell
  - days
  - menu
- **Groups:** headed On you, Waiting on garage, Waiting on insurer, On hold, Closed, in that order. Within a group, sort by `days` descending.
- **Chips above the table:** On you n · Garage n · Insurer fee n · ₹outstanding · Overdue n. A chip click filters to that group; clicking again clears the filter.
- **Search and the Active/Archived toggle** keep working.
- **Select checkbox:** only on rows whose `next.label === 'Send to insurer'`, feeding the existing `CourierBatchBar`.
- **Clicks:** a row click opens the claim. Clicks inside the menu `stopPropagation`.

- [ ] **Step 1: Write the tests:**
  - `it('groups rows by owner in fixed order, oldest first')`
  - `it('Overdue chip shows only overdue rows')`
  - `it('checkbox only on Send to insurer rows')`
  - `it('menu click does not open the claim')`
  - `it('long report number is not truncated away: full text in title')`
- [ ] **Step 2: Run** `npx vitest run src/components/dashboard`. Expected: FAIL.
- [ ] **Step 3: Implement.** `ClaimsTable` takes the `displayClaims`, `viewAsSurveyor` and `openClaim` props that `Dashboard` already computes.
- [ ] **Step 4: Run `npx vitest run src/components` and `npx tsc --noEmit`.** Expected: PASS. `Dashboard.tsx` should drop well under 800 lines.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(dashboard): claims grouped by who holds them"`

---

## Not in this plan (decided)

- **The Drive folder id kept in three places** (`gDriveFolderId`, the Drive index and the localStorage cache). Its reconcile code stays until Part B has run in real use.
- **Scan `chase` asks as the start time for the garage stage.** Add it if "Estimate awaited" ages look wrong.
- **The 8 onboarding components:** not audited.
- **Effect on SurveyOS Scan:** none. Reads only `vehicle`, folder name and `claimId`, as Scan writes them. Removing the `docs` step doesn't touch `documentVerification`, which Scan's notes still fill.
