# One App Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One sidebar shell for motor (`/`) and every non-motor department (`/w/{dept}`), with a department picker, a Firm group, and an All departments view.

**Architecture:** `Sidebar` gains a `current: Place` prop. On `/` it behaves as today (motor). On `/w/{dept}` it is mounted by `Workspace` and switches its claim group to the department claim's Report/Fee bill, and sends Firm/Settings items to `/?tab=<id>`. A new `DepartmentPicker` (disclosure + list of links) replaces `DepartmentSwitch`. Phase 3 adds a persisted `lastPlace` and a non-motor section on the Claims screen.

**Tech Stack:** Next.js 16 (static export), React, Zustand (persist), Tailwind 4, lucide-react, Vitest with react-dom/client + act (no @testing-library/react).

**Spec:** `docs/superpowers/specs/2026-12-06-one-app-shell-design.md`

## Global Constraints

- `AppTab` IDs, `useRouteSync`, `BroadcastChannel('surveyos_claims_sync')` and existing persisted keys in `surveyos-ui-storage` must not change. Only labels change.
- URLs stay `/`, `/?tab=<id>`, `/?claim=<id>&tab=<id>`, `/w/{dept}/`, `/w/{dept}/?claim=<id>[&view=fee]`.
- A motor-only person (only `motor` reachable) sees no picker and no layout change; only the labels "Claims" and "Fee bill" differ.
- Labels: `dashboard` → "Claims"; group `main` → "Firm"; `fees` → "Fee bill".
- Department picker is navigation, not a menu: a `<button aria-expanded>` that shows an in-place list of `<a>` links; `aria-current="page"` on the current one; Esc closes and returns focus to the button; no `role="menu"`, no focusgroup, no popover.
- Leaving a non-motor claim with unsaved changes through the sidebar or picker asks `Changes are not saved yet. Leave anyway?` first.
- Light theme only; greys `--color-neutral-50/100/200/400/600/900`.
- No silent failures: every failed load shows a message with Retry.
- Rights decide visibility: `useRights().modules`, `invoicing`, `seesEarnings` (Piece 3 rules unchanged).
- Do not deploy. Work on `main`. Never commit `.ua/` or `extension/node_modules`.

## Review Focus

- Motor claim open, then switch to Marine and back: the motor claim is still open on Motor and never shows on Marine.
- Staff without `motor` in modules: picker lists only their departments; no Motor link anywhere in the department sidebar.
- `/w/marine/?claim=x&view=fee` for someone without `seesEarnings`: report shows, no Fee bill step.
- Dirty non-motor claim, then a sidebar Firm link: the confirm appears; Cancel keeps the person on the claim.
- A department whose claim list fails on the All departments view: the other rows still show, plus "Could not load Fire claims. Retry".

---

### Task 1: Labels and the Firm group

**Files:**
- Modify: `src/components/layout/sidebar.tsx` (NAV_ITEMS labels, GROUP_LABELS)
- Modify: `src/lib/onboarding/tab-help.ts` only if it shows the old label to users
- Test: `src/components/layout/__tests__/sidebar-navigation.test.tsx`

**Interfaces:** Produces: nothing new; label strings "Claims", "Fee bill", group label "FIRM" (same uppercase style as the other group labels).

- [ ] Step 1: Add tests to `sidebar-navigation.test.tsx`: `it('labels the dashboard item Claims and the fees item Fee bill')` (render the Sidebar the way the file already does with a claim open; expect button text "Claims" and "Fee bill", and no "Survey Fees Bill"); `it('shows a FIRM group label above Claims')`.
- [ ] Step 2: Run `npx vitest run src/components/layout/__tests__/sidebar-navigation.test.tsx` — expect the new tests to FAIL.
- [ ] Step 3: Change the labels and `GROUP_LABELS.main = 'FIRM'`. Update other tests that asserted the old labels (`grep -rn "Survey Fees Bill\|'Dashboard'" src`). Don't touch IDs.
- [ ] Step 4: Run `npx vitest run src/components/layout src/lib/onboarding` — PASS.
- [ ] Step 5: Commit `feat(shell): Claims and Fee bill labels, Firm group`.

### Task 2: Places and the department picker

**Files:**
- Create: `src/lib/navigation/places.ts`
- Create: `src/components/layout/DepartmentPicker.tsx`
- Modify: `src/components/layout/sidebar.tsx` (render `<DepartmentPicker current={current} />` where `<DepartmentSwitch current="motor" />` is today)
- Delete: `src/components/non-motor/DepartmentSwitch.tsx` and its test once nothing imports it (Workspace still does until Task 4 — delete in Task 4)
- Test: `src/lib/navigation/__tests__/places.test.ts`, `src/components/layout/__tests__/DepartmentPicker.test.tsx`

**Interfaces:**
- Produces: `export type Place = 'all' | 'motor' | Department;`
- `export function placesFor(modules: AppModule[], enabled: Department[] | undefined, opts?: { withAll?: boolean }): Place[]` — `'motor'` first if in modules, then `availableDepartments(enabled, modules)` in their existing order; `'all'` first only when `opts.withAll` and the result (without all) has 2+ entries.
- `export function placeHref(p: Place): string` — `'motor'` and `'all'` → `/`, department → `/w/{dept}/`.
- `export function placeLabel(p: Place): string` — `'all'` → "All departments", `'motor'` → "Motor", department → `DEPARTMENTS[d].label`.
- `DepartmentPicker({ current, onBeforeLeave }: { current: Place; onBeforeLeave?: () => boolean })` — renders nothing when `placesFor(...)` has fewer than 2 entries. `onBeforeLeave` returning false cancels a link click (`e.preventDefault()`).

- [ ] Step 1: `places.test.ts`: `placesFor(['motor','marine','invoicing'], ['marine'])` → `['motor','marine']`; `placesFor(['marine'], ['marine','fire'])` → `['marine']`; `placesFor(['motor'], [])` → `['motor']`; `placesFor(['motor','marine'], ['marine'], { withAll: true })` → `['all','motor','marine']`; `placesFor(['motor'], [], { withAll: true })` → `['motor']`; `placeHref('fire')` → `/w/fire/`.
- [ ] Step 2: `DepartmentPicker.test.tsx` (mock `useRights`, set `useProfileStore` enabledDepartments, mock `next/link` to a plain `<a href>`): hidden for motor-only; button shows current label and `aria-expanded="false"`; click → `aria-expanded="true"` and links Motor (`href="/"`) and Marine (`href="/w/marine/"`) with `aria-current="page"` on the current one; Escape closes and focuses the button; `onBeforeLeave` returning false prevents navigation (event `defaultPrevented`); no element has `role="menu"`.
- [ ] Step 3: Run both test files — FAIL.
- [ ] Step 4: Implement. Collapsed sidebar (`useUIStore` `sidebarCollapsed`): show only the current place's icon as the button. Motor icon `Car`, All icon `LayoutGrid`, departments `DEPARTMENTS[d].icon`.
- [ ] Step 5: Run the two files plus `src/components/layout` — PASS.
- [ ] Step 6: Commit `feat(shell): department picker replaces the department strip`.

### Task 3: Sidebar knows its department

**Files:**
- Modify: `src/components/layout/sidebar.tsx`
- Modify: `src/stores/ui-store.ts` (non-persisted flag)
- Test: `src/components/layout/__tests__/sidebar-department.test.tsx`

**Interfaces:**
- Consumes: `Place`, `DepartmentPicker` (Task 2).
- Produces: `Sidebar({ current = 'motor' }: { current?: 'motor' | Department })`; `MobileMenuButton` unchanged.
- UI store: `nonMotorDirty: boolean; setNonMotorDirty: (v: boolean) => void` — NOT added to `partialize`.
- Exported helper in `sidebar.tsx` or `src/lib/navigation/places.ts`: `export function confirmLeave(): boolean` — returns true when `!nonMotorDirty` or `window.confirm('Changes are not saved yet. Leave anyway?')`.

Behaviour when `current !== 'motor'`:
- No motor active-claim badge; no motor `claim` or `output` groups.
- Firm and Settings items are links: `dashboard` → `/`, others → `/?tab=<id>` (`router.push`), each guarded by `confirmLeave()`. Same visibility rules as today (rights, adminOnly, hide fees).
- A "This claim" group appears only when the URL has `?claim=`: "Report" and (only with `seesEarnings`) "Fee bill". Active one follows `?view` (`fee` → Fee bill, otherwise Report). Clicking calls `router.replace(`/w/${current}/?claim=${id}&view=${v}`)` with no confirm.
- "New claim" opens `NewNonMotorClaimDialog` for `current` and routes to `/w/{dept}/?claim=<new id>` on create.
- `DepartmentPicker` gets `onBeforeLeave={confirmLeave}`.

- [ ] Step 1: Tests (mock `next/navigation` `useRouter`/`useSearchParams`/`usePathname`, `useRights`): `current="marine"` hides "Documents" and the motor claim badge even when a motor claim is loaded in `useClaimStore`; clicking Invoices pushes `/?tab=invoices`; with `nonMotorDirty` true and `confirm` → false, Invoices does not push; with `?claim=c1` shows Report and Fee bill and clicking Fee bill replaces to `/w/marine/?claim=c1&view=fee`; without `seesEarnings` no Fee bill item; `current` omitted renders the motor groups as before (an existing motor item like "Documents" present).
- [ ] Step 2: Run — FAIL.
- [ ] Step 3: Implement. Keep the motor branch's code path unchanged; add the department branch beside it.
- [ ] Step 4: Run `npx vitest run src/components/layout src/stores` — PASS.
- [ ] Step 5: Commit `feat(shell): sidebar works on department pages`.

### Task 4: Department pages use the shell

**Files:**
- Modify: `src/components/non-motor/Workspace.tsx` (frame: `<div className="flex h-dvh overflow-hidden"><Sidebar current={dept} /><MobileMenuButton /><main className="flex-1 overflow-y-auto bg-background">…</main></div>` around every state, including loading and the not-allowed message)
- Modify: `src/components/non-motor/ClaimEditor.tsx` (view from URL; remove the Report/Fee bill toggle; publish dirty)
- Delete: `src/components/non-motor/DepartmentSwitch.tsx` and `__tests__/DepartmentSwitch.test.tsx`
- Test: `src/components/non-motor/__tests__/ClaimEditor.test.tsx`, `src/components/non-motor/__tests__/Workspace*.test.tsx` (existing)

**Interfaces:** Consumes: `Sidebar({ current })`, `setNonMotorDirty` (Task 3).

- [ ] Step 1: Tests: ClaimEditor shows the fee bill for `?view=fee` and the report otherwise (existing tests from `16cbcd97f` stay); `?view=fee` without `seesEarnings` shows the report and Print prints the report; changing the mocked search params from report to fee re-renders the fee bill (view is derived from the URL, not state); `isDirty` true → `useUIStore.getState().nonMotorDirty === true`, and false again on unmount; the old "View" button group is gone. Workspace: the list page renders the Sidebar (mock it to a `<nav data-testid="sidebar">` and assert `current` prop is the dept).
- [ ] Step 2: Run — FAIL.
- [ ] Step 3: Implement. Existing ClaimEditor tests that clicked the "Fee bill" button now set `view=fee` in the mocked params instead.
- [ ] Step 4: Run `npx vitest run src/components/non-motor src/components/layout` — PASS.
- [ ] Step 5: Commit `feat(shell): department pages inside the app shell`.

### Task 5: All departments and landing

**Files:**
- Modify: `src/stores/ui-store.ts` (persisted `lastPlace`)
- Modify: `src/components/layout/DepartmentPicker.tsx` (`withAll`, sets `lastPlace` on choose)
- Create: `src/components/dashboard/OtherDepartmentsList.tsx`
- Modify: `src/components/layout/Dashboard.tsx` (render the list on the Claims screen; landing redirect)
- Test: `src/components/dashboard/__tests__/OtherDepartmentsList.test.tsx`, `src/components/layout/__tests__/landing-place.test.tsx`

**Interfaces:**
- UI store: `lastPlace: Place` (default `'all'`), `setLastPlace(p: Place)`; add `lastPlace` to `partialize` (new key, others untouched).
- `OtherDepartmentsList({ uid, departments }: { uid: string; departments: Department[] })` — loads `listNonMotorClaims(uid, d)` for each department in parallel; rows: department tag (`DEPARTMENTS[d].label`), insured name (or "Untitled"), insurer, our ref, updated date `en-IN`; all rows merged newest `updatedAt` first; each row a link to `/w/{d}/?claim=<id>`; a department whose load fails shows `Could not load {label} claims.` with a Retry button that reloads only that department; nothing rendered when `departments` is empty.
- Rule: Picker uses `withAll: true` on `/` and on department pages. On `/`: `lastPlace` `'all'` shows the motor table plus `OtherDepartmentsList` under heading "Other departments"; `'motor'` shows the motor table only. Choosing a place sets `lastPlace`.
- Landing: in `Dashboard`, after the persisted store has hydrated (`useUIStore.persist.hasHydrated()` / `onFinishHydration`), when `activeTab === 'dashboard'`, no `?claim`, no `?tab` in the URL, 2+ places, and `lastPlace` is a department → `router.replace(placeHref(lastPlace))`. Only once per page load.

- [ ] Step 1: `OtherDepartmentsList` tests: merges two departments newest first; failed department shows its message and Retry reloads only it while other rows stay; row link href `/w/fire/?claim=f1`; empty departments renders nothing.
- [ ] Step 2: Landing tests: `lastPlace='fire'` with motor+fire → `replace('/w/fire/')`; with `?tab=invoices` in URL → no redirect; motor-only → no redirect; `lastPlace='all'` → no redirect.
- [ ] Step 3: Picker test: choosing Marine sets `lastPlace` to `'marine'`; "All departments" shown first when 2+ places.
- [ ] Step 4: Run — FAIL.
- [ ] Step 5: Implement.
- [ ] Step 6: Run `npx vitest run src/components/dashboard src/components/layout src/stores` — PASS.
- [ ] Step 7: Commit `feat(shell): All departments on the Claims screen, land on last place`.

### Task 6: Whole-suite check and notes

**Files:**
- Modify: vault `SurveyOS-Antigravity-Prime-V2-KnowledgeBase/Changelog.md`, `Tasks.md`, new `Sessions/2026-12-06-one-app-shell.md`; `Architecture/UI_Refactor_Guardrails.md` (add: Sidebar `current` prop, `lastPlace` persisted key, `nonMotorDirty` flag)

- [ ] Step 1: Run `npx tsc --noEmit` and `npx vitest run` — all pass.
- [ ] Step 2: Write the vault notes: built on main, NOT deployed, not browser-tested; Prime↔Scan impact none.
- [ ] Step 3: Commit `docs(vault): one app shell`.
