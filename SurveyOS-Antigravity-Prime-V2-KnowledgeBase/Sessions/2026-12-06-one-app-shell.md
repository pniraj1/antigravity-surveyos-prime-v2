# 2026-12-06 — One app shell (Claude Code)

Goal: one shell for every department. Motor-only people see no change beyond the labels; department pages open inside the same sidebar and frame instead of a separate strip.

- **Spec:** `docs/superpowers/specs/2026-12-06-one-app-shell-design.md` · **Plan:** `docs/superpowers/plans/2026-12-06-one-app-shell.md` · **Commits:** `e6450cc04` labels and Firm group, `16a3e9fc8` DepartmentPicker, `72d159334` sidebar on department pages, `59dcad652` drawer closes on department nav and New claim says why it can't start, `b94fa5485` new department claim dialog renders above the page, `36149c264` department pages inside the shell, `f19178d57` New claim asks before leaving unsaved work, `f8190794e` All departments on the Claims screen and land on last place. Earlier today, separately: `16cbcd97f` clicking an invoice opens its claim's fee bill.

## Built
- Sidebar labels: "Claims" (was Dashboard), "Fee bill" (was Survey Fees Bill), group "FIRM". IDs unchanged.
- `DepartmentPicker` (`src/components/layout/DepartmentPicker.tsx`) replaces the old `DepartmentSwitch` strip (deleted). It is navigation, not a menu: `aria-expanded` button, in-place `<a>` list, `aria-current="page"`, Esc closes and returns focus. Places helper `src/lib/navigation/places.ts`.
- Sidebar `current` prop; department mode in `src/components/layout/DepartmentNav.tsx` (Firm and Settings links to `/?tab=`; This claim: Report and Fee bill; New claim dialog portalled to body; confirmLeave on leaving a dirty claim).
- `/w/{dept}` pages render inside the shell; ClaimEditor view comes from `?view=fee`; dirty flag published to ui-store `nonMotorDirty` (not persisted).
- "All departments": persisted ui-store key `lastPlace` (default `all`). Claims screen shows "Other departments" (`src/components/dashboard/OtherDepartmentsList.tsx`); landing hook `src/hooks/useLandOnLastPlace.ts`.

## Checks
- `npx tsc --noEmit`: clean.
- `npx vitest run`: 459 files passed, 1 skipped; 4,118 tests passing.
- Not browser-tested. Not deployed. Not pushed.

## Left
- Owner try-out in the browser: picker open/Esc, department pages inside the shell, leave-unsaved prompt on a dirty non-motor claim, Claims "Other departments" list, landing on the last place, motor-only view unchanged.
- Prime <-> Scan impact: none.
