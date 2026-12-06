# One app shell for all departments — design

Date: 2026-12-06. Status: approved direction (option A), owner said "yes" to the draft.

## Why

Prime is a motor app with non-motor bolted on. Diligent (mostly non-motor) lands on a
bare `/w/{dept}` page with no sidebar, no Profile/Team, no Invoices. Firm-wide screens
(Dashboard, Invoices, Payments, Profile) are filed under Motor. The owner wants one
product where departments feel the same and firm-wide things live at firm level.

## Goals

- One sidebar shell on `/` (motor) and on `/w/{dept}` (non-motor).
- A department picker at the top of the sidebar replaces today's department strip.
- A "Firm" group (Claims, Invoices, Payments) that is the same in every department.
- Non-motor claims get their steps (Report, Fee bill) in the sidebar, like motor.
- An "All departments" claims list so the owner sees the whole firm.

## Non-goals

- No change to motor's claim screens, report printing, or PDFs.
- No Documents/Photos for non-motor (later work).
- No payment reconciliation for non-motor fees (Payments stays motor-only content).
- No colour/token/button clean-up (separate, screen by screen).
- No SurveyOS Scan change.

## Anti-goals (a failure even if it works)

- A motor-only surveyor sees anything different except renamed labels.
- Bookmarks, reload, or Back break (`?tab=`/`?claim=` and `/w/{dept}/?claim=` are contracts).
- Switching department loses unsaved work silently.

## Approaches considered

- **A. Department picker on top of today's sidebar (chosen).** Smallest change; motor-only
  users see no picker; "All departments" gives the firm-wide view.
- B. Icon rail of departments plus sidebar. Always one click, but costs width and a
  separate phone layout; solo motor users gain nothing.
- C. One claims list, department as a tag. Best firm view but the biggest dashboard change.
  Its benefit is folded into A as the "All departments" choice.

## Design

### Sidebar, top to bottom

1. **Department picker** — shown only when the person has more than one place to go
   (Motor module + available departments, per `useRights().modules` and
   `availableDepartments`). Choices: All departments (phase 3), Motor, then each available
   department. A button showing the current choice; pressing it opens an in-place list of
   links (`aria-expanded`, `aria-current="page"` on the current one, Esc closes and returns
   focus to the button). It is navigation, not a menu: no `role="menu"`, no focusgroup, no
   popover positioning (modern-web-guidance `menu`: "A short list of links users Tab through
   is navigation"). Collapsed sidebar: icon of the current department only.
2. Brand header, quick actions, active-claim badge — unchanged. On a department page,
   "New claim" opens that department's new-claim dialog.
3. **Firm** group: Claims (today's `dashboard`), Invoices, Payments. Same rights rules as
   today. On a department page these go to `/?tab=<id>`.
4. **Claim** group: motor keeps its steps; on a department page with a claim open it shows
   Report and Fee bill (Fee bill only with `seesEarnings`), replacing the two buttons in
   the non-motor editor's top bar. Print and save status stay in the editor.
5. Deliverables (motor only) and Settings (Profile and team, Cloud Vault, Recovered, Admin).
   On a department page Settings items go to `/?tab=<id>`.

### Labels (IDs never change)

- `dashboard` → "Claims"; group `main` → "Firm"; `fees` "Survey Fees Bill" → "Fee bill".
- The printed document title is unchanged.

### Department pages

`/w/{dept}` renders the same `Sidebar` with `current={dept}` and the same page frame
(sidebar + main, mobile menu button). URLs stay `/w/{dept}/` and `/w/{dept}/?claim=<id>`
(`&view=fee` already opens the fee bill). The non-motor editor's Report/Fee bill state
moves to the URL (`view=report|fee`) so the sidebar and editor agree.

### All departments (phase 3)

The picker gains "All departments" (first) when the person has 2+ places. On `/` with
All chosen, the Claims screen shows today's motor table unchanged plus an "Other
departments" list of non-motor claims (from `listNonMotorClaims` per available
department, opened via `/w/{dept}/?claim=`). Choosing Motor shows the motor table only.
(Plan-time call: the picker does the filtering, so no separate chips, and the motor
table stays untouched.)
A failed department load shows a message on the list and keeps the rest.

**Landing (my call):** a person with more than one department lands on the department
they last chose in the picker; first time, "All departments". Stored in the persisted UI
store as a new key (existing keys untouched). Motor-only users: unchanged.

### Build order (each deployed and checked before the next)

1. Labels + Firm group + department picker on `/` (motor screens untouched).
2. Department pages use the shell; Report/Fee bill steps in the sidebar.
3. All departments list + landing on last-used department.

## Constraints

- `AppTab` IDs, `useRouteSync`, `BroadcastChannel('surveyos_claims_sync')`, persisted keys
  in `surveyos-ui-storage` are contracts (vault `Architecture/UI_Refactor_Guardrails.md`).
- Light theme only; greys `--color-neutral-50/100/200/400/600/900`.
- No silent failures; leaving a dirty non-motor claim via the sidebar asks first, as the
  editor's Back link does today.
- Rights (Piece 3) decide what shows: modules, invoicing, seesEarnings.
- Deploy needs approval; `-in` project only.

## Builder-check answers (my calls unless noted)

1. **Moving between `/` and `/w/{dept}`** uses `next/link` / `router.push`. The app is a
   static export, but client-side navigation between exported pages works (today's
   department strip already does it). Zustand stores survive; `activeTab` is rebuilt from
   `?tab=` by `useRouteSync` on `/`.
2. **One frame, one `Sidebar`.** `Sidebar` takes `current: 'motor' | Department` (default
   `'motor'`). `/w/{dept}` renders the same frame (sidebar + main + mobile menu button).
   With `current !== 'motor'`: no motor active-claim badge, no motor Claim/Deliverables
   groups; the Claim group shows the department claim's Report and Fee bill when
   `?claim=` is set.
3. **A motor claim open, then switch department:** the motor claim stays loaded in the
   store (as today); it is hidden on department pages and shows again on Motor. Motor's
   conflict/extraction nudges apply only to motor tab changes.
4. **`view=report|fee`** is read from the URL by the editor (Print included) and changed
   with `router.replace` (no extra Back entries). No dirty guard for a view change (same
   claim, same editor). `view=fee` without `seesEarnings` shows the report.
5. **Unsaved non-motor work:** the editor publishes `isDirty` to a non-persisted UI-store
   flag; any sidebar or picker navigation away from the claim asks "Changes are not saved
   yet. Leave anyway?" first. The existing `beforeunload` guard covers reloads.
6. **Picker contents:** Motor only if `motor` is in `modules`; departments from
   `availableDepartments(enabled, modules)` (outside-plan departments are hidden, as in the
   strip today). Shown only with 2+ entries (phase 3 adds All departments).
7. **Landing (phase 3):** new persisted key `lastPlace` (`'all' | 'motor' | Department`,
   default `'all'`). On `/`, after the store hydrates, a person with 2+ places whose
   `lastPlace` is a department is sent there with `router.replace`; the existing loading
   state covers the hop. Motor-only users ignore it. Before phase 3, `/` stays the motor
   Claims screen.
8. **Other departments list:** department tag, insured, insurer, our ref, last updated;
   newest first; no paging (as the claims list today). The picker's choice is `lastPlace`,
   not a URL param, so `useRouteSync` is untouched.
   A department whose load fails shows "Could not load {Dept} claims. Retry" in the list.
9. **Phone:** the motor bottom bar is unchanged. Department pages get the same mobile menu
   button; the picker and Firm group live in the sidebar it opens. No bottom bar for
   non-motor yet.

## Left to the builder

Component split (e.g. a `DepartmentPicker` file), how the sidebar learns its `current`
department, test layout.
