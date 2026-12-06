# Shared Number Counter (Piece 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Report numbers come from one counter per firm on the server, so two devices or two staff never get the same number.

**Architecture:** A counter doc per series under the firm's workspace (`users/{firmUid}/counters/{series}`). `takeNextNumber` reads it, works out the next number with the existing `incrementReportNo`, and writes it back in one Firestore transaction. The two callers (new claim, wand button) use it instead of the per-device profile counter. Pieces 2 (invoices) and 3 (rights) get their own plans and reuse `takeNextNumber`.

**Tech Stack:** Next.js 16, TypeScript, Firebase JS SDK (Firestore `runTransaction`), Zustand, Vitest, Firestore emulator via `firebase emulators:exec` + `npx tsx`.

**Spec:** `docs/superpowers/specs/2026-12-06-shared-numbers-and-invoices-design.md` (§5 Piece 1, §7)

## Global Constraints

- Few constraints: block only where a mistake is costly and silent; otherwise a confirm or a note that does not block (spec principle, D9).
- Series ids exactly: `report-spot`, `report-final` (`invoice` comes in Piece 2).
- Counter doc fields exactly: `last` (string), `lastAt` (server timestamp), `next` (optional string, set from Profile, used once then removed).
- `firmUid` = `useAuthStore.getState().activeWorkspaceUid` (team members already resolve to the owner's uid).
- No new Firestore rule: the existing `users/{userId}/{collectionId}/**` rule already lets owner + team write while the subscription is active.
- Reuse `incrementReportNo` from `src/stores/profile-store.ts`; do not write a new incrementer.
- No new dependencies.
- Prime ↔ Scan impact: none (Scan never sends a report number).
- Commit to `main`; no branches. Do not deploy.

## Review Focus

1. **No connection when creating a claim** → the claim is still created with a blank report number and a toast "Needs a connection to assign the number"; nothing is lost. (Task 3 test.)
2. **Existing user, first use** → their next number continues from their own last one (`lastFinalReportNo` / `lastSpotReportNo`), or from the old `finalSequence` / `spotSequence` scheme if that is all they have. (Task 1 tests.)
3. **Two people assign at the same moment** → two different numbers. (Task 2 emulator check.)
4. **A "Next number" set in Profile** → used exactly once, then the series continues from it. (Task 1 + Task 2.)
5. **Last number has nothing to increment** (e.g. `DRAFT`) → falls back to the default scheme instead of failing. (Task 1 test.)

---

### Task 1: Pure next-number logic

**Files:**
- Create: `src/lib/numbering/next-number.ts`
- Test: `src/lib/numbering/__tests__/next-number.test.ts`

**Interfaces:**
- Consumes: `incrementReportNo(last: string): string | null` from `src/stores/profile-store.ts`; `SurveyorProfile` from `src/types`.
- Produces:
  - `type Series = 'report-spot' | 'report-final'`
  - `interface CounterDoc { last?: string; next?: string }`
  - `seedFor(profile: Pick<SurveyorProfile, 'lastSpotReportNo' | 'lastFinalReportNo' | 'spotSequence' | 'finalSequence' | 'reportYear'>, series: Series, year: number): string` — the "last number used" to start a missing counter from.
  - `nextNumber(counter: CounterDoc | undefined, seed: string, series: Series, year: number): string`

- [ ] **Step 1: Write the failing tests**

```ts
describe('seedFor', () => {
  it('uses the last number the user saw', () => {
    expect(seedFor({ lastFinalReportNo: 'FIN/2026/045' }, 'report-final', 2026)).toBe('FIN/2026/045');
    expect(seedFor({ lastSpotReportNo: 'Spot/253' }, 'report-spot', 2026)).toBe('Spot/253');
  });
  it('falls back to the old sequence scheme', () => {
    expect(seedFor({ finalSequence: 12, reportYear: 2026 }, 'report-final', 2026)).toBe('FIN/2026/011');
  });
  it('starts a fresh default series', () => {
    expect(seedFor({}, 'report-spot', 2026)).toBe('SPO/2026/000');
    expect(seedFor({ spotSequence: 5, reportYear: 2025 }, 'report-spot', 2026)).toBe('SPO/2026/000'); // old year → reset, as today
  });
});
describe('nextNumber', () => {
  it('increments the counter', () => {
    expect(nextNumber({ last: 'FIN/2026/045' }, 'x', 'report-final', 2026)).toBe('FIN/2026/046');
    expect(nextNumber({ last: 'DIS/26-27/834' }, 'x', 'report-final', 2026)).toBe('DIS/26-27/835');
  });
  it('uses the seed when there is no counter', () => {
    expect(nextNumber(undefined, 'FIN/2026/045', 'report-final', 2026)).toBe('FIN/2026/046');
  });
  it('a Profile "next" wins and is used as-is', () => {
    expect(nextNumber({ last: 'FIN/2026/045', next: 'FIN/2026/100' }, 'x', 'report-final', 2026)).toBe('FIN/2026/100');
  });
  it('falls back to the default scheme when nothing can be incremented', () => {
    expect(nextNumber({ last: 'DRAFT' }, 'x', 'report-spot', 2026)).toBe('SPO/2026/001');
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/lib/numbering/__tests__/next-number.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `seedFor` and `nextNumber` in `src/lib/numbering/next-number.ts`**

Prefix per series: `report-spot` → `SPO`, `report-final` → `FIN`. Sequence width 3 (as in today's `getNextSpotNumber`). `seedFor`: last-number field first, then `{PREFIX}/{year}/{seq-1}` when `reportYear === year` and a sequence exists, else `{PREFIX}/{year}/000`. `nextNumber`: `next` if set; else `incrementReportNo(counter?.last ?? seed) ?? \`${PREFIX}/${year}/001\``.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run src/lib/numbering/__tests__/next-number.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/numbering
git commit -m "feat(numbering): pure next-number logic for shared series"
```

### Task 2: `takeNextNumber` transaction + emulator check

**Files:**
- Create: `src/lib/numbering/counter.ts`
- Create: `scripts/counter.check.ts`

**Interfaces:**
- Consumes: `Series`, `CounterDoc`, `nextNumber` from Task 1.
- Produces:
  - `takeNextNumber(db: Firestore, firmUid: string, series: Series, seed: string, year?: number): Promise<string>` — `year` defaults to the current year. Throws on no connection / permission denied (callers catch).
  - `setNextNumber(db: Firestore, firmUid: string, series: Series, next: string): Promise<void>` — writes `{ next }` with merge.
  - `peekNextNumber(db: Firestore, firmUid: string, series: Series, seed: string): Promise<string>` — reads only, for the Profile field.

`db` is passed in (not imported from `@/lib/firebase/config`) so the emulator script can call the same code. Do not import anything with the `@/` alias into `counter.ts` or `next-number.ts` except types — use relative imports, so `npx tsx` can run them.

- [ ] **Step 1: Write the emulator check `scripts/counter.check.ts`**

Same shape as `scripts/team-members-rules.check.mjs` (project `demo-rules`, `127.0.0.1:8080`, `mockUserToken`). Clients: `ownerDb` (uid `ownerA`), `staffDb` (uid `staffUid`, email `staff@x.com`), `strangerDb` (uid `otherUid`, email `other@x.com`). First seed `users/ownerA/profile/current` past the rules with the emulator's admin REST call: `PATCH http://127.0.0.1:8080/v1/projects/demo-rules/databases/(default)/documents/users/ownerA/profile/current`, header `Authorization: Bearer owner`, body `{"fields":{"subscriptionStatus":{"stringValue":"active"},"teamEmails":{"arrayValue":{"values":[{"stringValue":"staff@x.com"}]}}}}`. Then assert:

```ts
const [a, b] = await Promise.all([
  takeNextNumber(ownerDb, 'ownerA', 'report-final', 'FIN/2026/045', 2026),
  takeNextNumber(staffDb, 'ownerA', 'report-final', 'FIN/2026/045', 2026),
]);
assert.notEqual(a, b);
assert.deepEqual([a, b].sort(), ['FIN/2026/046', 'FIN/2026/047']);
await setNextNumber(ownerDb, 'ownerA', 'report-final', 'FIN/2026/100');
assert.equal(await takeNextNumber(staffDb, 'ownerA', 'report-final', 'x', 2026), 'FIN/2026/100');
assert.equal(await takeNextNumber(staffDb, 'ownerA', 'report-final', 'x', 2026), 'FIN/2026/101');
await assert.rejects(takeNextNumber(strangerDb, 'ownerA', 'report-final', 'x', 2026)); // not on the team
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx firebase emulators:exec --only firestore --project demo-rules "npx tsx scripts/counter.check.ts"`
Expected: FAIL, cannot find `../src/lib/numbering/counter`.

- [ ] **Step 3: Implement `takeNextNumber`, `setNextNumber`, `peekNextNumber` in `src/lib/numbering/counter.ts`**

`runTransaction`: `get` the counter doc → `value = nextNumber(snap.data(), seed, series, year)` → `set(ref, { last: value, lastAt: serverTimestamp(), next: deleteField() }, { merge: true })` → return `value`.

- [ ] **Step 4: Run to verify it passes**

Run: `npx firebase emulators:exec --only firestore --project demo-rules "npx tsx scripts/counter.check.ts"`
Expected: every assert passes, exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/lib/numbering/counter.ts scripts/counter.check.ts
git commit -m "feat(numbering): shared counter taken in one transaction"
```

### Task 3: Callers use the shared counter; old per-device counter removed

**Files:**
- Modify: `src/components/dialogs/NewClaimDialog.tsx:~292` (`handleCreate`)
- Modify: `src/components/tabs/DetailsTab.tsx:~343-385` (report number input `onBlur`, wand button)
- Modify: `src/stores/profile-store.ts:149-231` (delete `getNextSpotNumber`, `getNextFinalNumber`, `getNextReportNumber` and their entries in the store's type; keep `incrementReportNo`)
- Create: `src/lib/numbering/assign-report-no.ts`
- Test: `src/lib/numbering/__tests__/assign-report-no.test.ts`

**Interfaces:**
- Consumes: `takeNextNumber`, `seedFor`, `Series`.
- Produces: `assignReportNo(surveyType: 'spot' | 'final' | string): Promise<string | null>` — picks the series (`spot` → `report-spot`, everything else → `report-final`, matching today's `getNextReportNumber`), builds the seed from `useProfileStore.getState().profile`, calls `takeNextNumber(db, activeWorkspaceUid, …)`. On any error: `toast.error('Needs a connection to assign the number')` and returns `null`. Returns `null` without calling Firestore when `activeWorkspaceUid` is empty.

- [ ] **Step 1: Write the failing test** (mock `./counter` and `sonner`)

```ts
it('returns the shared number', async () => {
  vi.mocked(takeNextNumber).mockResolvedValue('FIN/2026/046');
  expect(await assignReportNo('final')).toBe('FIN/2026/046');
  expect(takeNextNumber).toHaveBeenCalledWith(expect.anything(), 'ownerA', 'report-final', 'FIN/2026/045', expect.any(Number));
});
it('offline → null and a toast, no throw', async () => {
  vi.mocked(takeNextNumber).mockRejectedValue(new Error('unavailable'));
  expect(await assignReportNo('spot')).toBeNull();
  expect(toast.error).toHaveBeenCalledWith('Needs a connection to assign the number');
});
```
(Set `useAuthStore` `activeWorkspaceUid: 'ownerA'` and profile `lastFinalReportNo: 'FIN/2026/045'` in `beforeEach`.)

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/lib/numbering/__tests__/assign-report-no.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `assignReportNo`**, then switch the callers

- `NewClaimDialog.handleCreate`: `const reportNo = (await assignReportNo(surveyType)) ?? '';` — the claim is always created.
- `DetailsTab` wand: `const next = await assignReportNo(currentClaim.surveyType); if (!next) return;` then the existing `updateClaim` / `updateSpotDetails` / `toast.success` lines.
- `DetailsTab` report number input: delete the `onBlur` that wrote `lastSpotReportNo` / `lastFinalReportNo` (typing on a claim no longer moves the series — spec §5 "Manual edit").
- Delete the three `getNext*` functions from `profile-store.ts`. `npx tsc --noEmit` must show no remaining callers.

- [ ] **Step 4: Run tests and types**

Run: `npx vitest run src/lib/numbering src/stores && npx tsc --noEmit`
Expected: PASS, no type errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/numbering src/components/dialogs/NewClaimDialog.tsx src/components/tabs/DetailsTab.tsx src/stores/profile-store.ts
git commit -m "feat(numbering): report numbers come from the firm's shared counter"
```

### Task 4: "Next number" fields in Profile

**Files:**
- Create: `src/components/profile/NumberSeriesSection.tsx`
- Modify: `src/components/tabs/ProfileTab.tsx:~489` (render `<NumberSeriesSection />` next to `<DepartmentsSection />`)
- Test: `src/components/profile/__tests__/NumberSeriesSection.test.tsx` (same render style as `DepartmentsSection.test.tsx`)

**Interfaces:**
- Consumes: `peekNextNumber`, `setNextNumber`, `seedFor`.
- Produces: nothing used by later tasks.

Two rows, "Next spot report no." and "Next final report no.", each a text input prefilled from `peekNextNumber` and a Save button calling `setNextNumber`. Copy under the rows: "Numbers continue from here for everyone in the firm." When the typed value sorts before the prefilled one (`typed.localeCompare(current, undefined, { numeric: true }) < 0`), show a note under that row: "Numbers after this may repeat old ones." — it never blocks Save. Under each input, a live preview of the number after it: "After that: FIN/2026/101" (`incrementReportNo(typed)`), so a format whose running number isn't last (`045/DIS/26-27` → `045/DIS/26-28`) is seen before anyone uses it; when `incrementReportNo` returns null: "No running number found in this." Neither blocks Save. Shown to the owner and to staff (rights come in Piece 3). Card style matches `DepartmentsSection` (lucide `Hash` icon, same header).

- [ ] **Step 1: Write the failing tests**

```ts
it('saves the typed next number', async () => {
  // type 'FIN/2026/100' in the final row, click Save
  expect(setNextNumber).toHaveBeenCalledWith(expect.anything(), 'ownerA', 'report-final', 'FIN/2026/100');
});
it('warns but still saves when going backwards', async () => {
  // prefilled 'FIN/2026/046', type 'FIN/2026/010'
  expect(container.textContent).toContain('Numbers after this may repeat old ones.');
  // click Save → setNextNumber still called
});
it('previews the number after the typed one', async () => {
  // type 'FIN/2026/100' → 'After that: FIN/2026/101'
  // type '045/DIS/26-27' → 'After that: 045/DIS/26-28'
  // type 'ABC' → 'No running number found in this.'
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/components/profile/__tests__/NumberSeriesSection.test.tsx`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `NumberSeriesSection` and mount it in `ProfileTab`**

- [ ] **Step 4: Run the full suite and types**

Run: `npm test && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit, and update the vault**

Per `AGENT_PROTOCOL.md`: add a line to the knowledge base `Changelog.md` and `Tasks.md`, and a session log. Then:

```bash
git add src/components/profile src/components/tabs/ProfileTab.tsx SurveyOS-Antigravity-Prime-V2-KnowledgeBase docs/superpowers/specs/2026-12-06-shared-numbers-and-invoices-design.md docs/superpowers/plans/2026-12-06-shared-number-counter.md
git commit -m "feat(numbering): set the next report number for the whole firm"
```

Report: Prime ↔ Scan impact none; not deployed.
