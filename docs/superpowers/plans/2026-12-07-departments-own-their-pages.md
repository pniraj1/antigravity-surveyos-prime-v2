# Departments Own Their Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Inside a department, Claims and Invoices stay in that department; the picker's place decides what Invoices lists; surveyors without Motor see no motor-only parts.

**Architecture:** `InvoicesTab` takes a `place` and filters rows (department mode filters by that department's claim ids from `listNonMotorClaims`). Department pages render it at `/w/{dept}/?tab=invoices`; `DepartmentNav` points Claims/Invoices at department URLs and highlights the current one. `Dashboard` and `Sidebar` hide motor-only parts when `modules` lacks `motor`.

**Tech Stack:** Next.js 16 static export, React, Zustand, Tailwind 4, Vitest (react-dom/client + act; no @testing-library/react).

**Spec:** `docs/superpowers/specs/2026-12-07-departments-own-their-pages-design.md`

## Global Constraints

- AppTab IDs, `useRouteSync` (runs only on `/`), BroadcastChannel `surveyos_claims_sync`, persisted keys in `surveyos-ui-storage` are contracts: do not rename or remove.
- A motor-only surveyor (`modules` with `motor`, no department) sees no change.
- No Firestore rules or invoice document change.
- Light theme only; greys `--color-neutral-50/100/200/400/600/900`.
- No silent failures: a failed load shows a message with Retry.
- Leaving a dirty non-motor claim still goes through `confirmLeave()` from `@/lib/navigation/places`.
- Work on `main`; never `git add` `.ua/`, `extension/node_modules/`, or `.superpowers/`.
- Run tests with `npx vitest run <path>`; whole suite `npx vitest run`; types `npx tsc --noEmit`.

## Review Focus

1. Department invoices while the department's claims are still loading or fail → loading text, then "Could not load {Dept} claims." with Retry; never an empty "no invoices" that is really a failure.
2. `/?tab=invoices` bookmark with `lastPlace` = a department (left there by older builds) → treated as All (same rule as the picker), not filtered to that department.
3. No-motor surveyor with exactly one department on `/` → Claims screen shows that department's list, no motor New claim anywhere.
4. Dirty non-motor claim, press department Invoices → confirm asked; Cancel keeps the claim.
5. Excel register downloaded in a department → only that department's rows.

---

### Task 1: Invoices list follows the place

**Files:**
- Modify: `src/components/tabs/InvoicesTab.tsx`
- Modify: `src/components/layout/Dashboard.tsx:491` (pass the place)
- Test: `src/components/tabs/__tests__/InvoicesTab.test.tsx`

**Interfaces:**
- Produces: `InvoicesTab({ place = 'all' }: { place?: Place })` where `Place` is from `@/lib/navigation/places`.

- [ ] **Step 1: Write the failing tests** in `InvoicesTab.test.tsx` (extend the `@/lib/non-motor/repo` mock with `listNonMotorClaims: (...a) => m.listNm(...a)`). Fixture: invoices `M1` (motor, claim `mc1`), `N1` (nonMotor, claim `nm-marine`), `N2` (nonMotor, claim `nm-fire`).
  - `place all lists every invoice`: rows M1, N1, N2; heading "Invoices".
  - `place motor lists motor invoices only`: rows M1 only; heading "Motor invoices".
  - `place marine lists that department's invoices`: `listNm` resolves `[{ id: 'nm-marine' }]`; rows N1 only; heading "Marine invoices"; `listNm` called with `(firmUid, 'marine')`.
  - `department claims failing shows a retry`: `listNm` rejects → text "Could not load Marine claims."; pressing Retry calls `listNm` again.
  - `department claims loading shows no rows yet`: `listNm` pending → no invoice rows rendered, text "Loading".
  - `register uses filtered rows`: place marine, press Download → `m.download` called with rows `[N1]`.
- [ ] **Step 2: Run** `npx vitest run src/components/tabs/__tests__/InvoicesTab.test.tsx` — new tests FAIL.
- [ ] **Step 3: Implement.** Add the `place` prop. For a department place, load claim ids with `listNonMotorClaims(firmUid, place)` (re-run on Retry; ignore stale responses). Filter before month/status filters: `all` → all; `motor` → `claimKind === 'motor'`; department → `claimKind === 'nonMotor' && ids.has(claimId)`. Heading from `placeLabel` (`'all'` → "Invoices", else `${placeLabel(place)} invoices`). In `Dashboard.tsx` pass `place={lastPlace === 'motor' ? 'motor' : 'all'}` (`lastPlace` from `useUIStore`).
- [ ] **Step 4: Run** the test file and `npx tsc --noEmit` — PASS.
- [ ] **Step 5: Commit** `feat(invoices): list follows the picker's place`.

### Task 2: Department pages own Claims and Invoices

**Files:**
- Modify: `src/components/layout/DepartmentNav.tsx`
- Modify: `src/components/layout/sidebar.tsx` (department items: drop `payment-reconciliation`)
- Modify: `src/components/non-motor/Workspace.tsx`
- Test: `src/components/layout/__tests__/sidebar-department.test.tsx`, `src/components/non-motor/__tests__/Workspace.test.tsx`

**Interfaces:**
- Consumes: `InvoicesTab({ place })` from Task 1.
- URLs: department list `/w/{dept}/`; department invoices `/w/{dept}/?tab=invoices`.

- [ ] **Step 1: Write the failing tests.**
  - sidebar-department: `Claims goes to the department list` → push `/w/marine/`; `Invoices goes to department invoices` → push `/w/marine/?tab=invoices`; `no Payment Reconciliation on department pages`; `group is labelled with the department` → text "MARINE", no "FIRM"; `Claims is current on the list` (no params) → its button has `aria-current="page"`; `Invoices is current with tab=invoices`; `dirty claim asks before Invoices` → confirm false keeps push uncalled; `Profile still goes to /?tab=profile`.
  - Workspace: `tab=invoices renders the department invoices` (mock `@/components/tabs/InvoicesTab` to print its `place`) → shows "marine"; `not allowed page links Back to Claims` → link text "Back to Claims", href `/`.
- [ ] **Step 2: Run** both files — new tests FAIL.
- [ ] **Step 3: Implement.** In `DepartmentNav.go`: `dashboard` → `/w/${dept}/`, `invoices` → `/w/${dept}/?tab=invoices`, others `/?tab=${id}` as now; only `dashboard`'s motor `closeClaim()` call goes away (it no longer leaves the department). Group title `DEPARTMENTS[dept].label.toUpperCase()`. `aria-current="page"` + the active class: `dashboard` when no `claim` and no `tab`, `invoices` when `tab=invoices`. In `sidebar.tsx` `deptItems` drop `payment-reconciliation`. In `Workspace` body: `tab === 'invoices'` (and no claim) renders `<InvoicesTab place={dept} />` (import with `next/dynamic`, `ssr: false`, as Dashboard does); "Back to Motor" → "Back to Claims".
- [ ] **Step 4: Run** both files, `npx tsc --noEmit` — PASS.
- [ ] **Step 5: Commit** `feat(shell): department pages own Claims and Invoices`.

### Task 3: No motor-only parts without the Motor module

**Files:**
- Modify: `src/components/layout/Dashboard.tsx` (`DashboardContent`)
- Modify: `src/components/layout/sidebar.tsx` (motor branch)
- Test: `src/components/layout/__tests__/dashboard-other-departments.test.tsx`, `src/components/layout/__tests__/sidebar-navigation.test.tsx`

**Interfaces:**
- Condition everywhere: `const hasMotor = rights.modules.includes('motor')`.

- [ ] **Step 1: Write the failing tests** (make the `useRights` mock's `modules` settable).
  - dashboard: `no motor: no motor table, stats or New claim` (modules `['marine','fire']`) → no `#claims-table`, no "New claim" button, no "Recent claims"; heading "Claims"; `other-list` shown. `motor user unchanged` (modules `['motor','marine']`) → claims table and "Other departments" present as today.
  - sidebar-navigation: `no motor: no motor steps or quick actions` (modules `['marine','fire']`) → no "New claim", no "Documents", no "Report Center", no "Payment Reconciliation"; "Claims" and "Profile" present. `motor user sees the motor steps` unchanged.
- [ ] **Step 2: Run** both files — new tests FAIL.
- [ ] **Step 3: Implement.** `DashboardContent`: when `!hasMotor`, render a heading "Claims" and `OtherDepartmentsList` (with `workspaceUid`, `otherDepartments`) in place of stat cards, the claims table block and the "Other departments" section; keep the dialogs. If `otherDepartments` is empty show "No departments are turned on for you. Ask the firm owner." Sidebar motor branch: when `!hasMotor`, skip the quick-actions block, the active-claim badge, the `claim` and `output` groups, and `payment-reconciliation`.
- [ ] **Step 4: Run** both files, then `npx vitest run` and `npx tsc --noEmit` — all PASS.
- [ ] **Step 5: Commit** `feat(shell): hide motor-only parts without the Motor module`.

### Task 4: Vault and guardrails

**Files:**
- Modify: `SurveyOS-Antigravity-Prime-V2-KnowledgeBase/Changelog.md`, `Tasks.md`, `Architecture/UI_Refactor_Guardrails.md` (section on the shell: department URLs `/w/{dept}/?tab=invoices`, place-filtered Invoices)
- Create: `SurveyOS-Antigravity-Prime-V2-KnowledgeBase/Sessions/2026-12-07-departments-own-their-pages.md`

- [ ] **Step 1:** Write the entries: what changed, NOT DEPLOYED, NOT PUSHED, not browser-tested, Scan impact none.
- [ ] **Step 2: Commit** `docs(vault): departments own their pages`.
