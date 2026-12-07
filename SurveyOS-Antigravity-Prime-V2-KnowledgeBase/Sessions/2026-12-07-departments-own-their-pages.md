# 2026-12-07 — Departments own their pages (Claude Code)

Goal: the department pages carry their own Claims and Invoices, the Invoices list follows the department picker's place, and a Motor-less firm sees no motor parts on `/`.

- **Spec:** `docs/superpowers/specs/2026-12-07-departments-own-their-pages-design.md` · **Plan:** `docs/superpowers/plans/2026-12-07-departments-own-their-pages.md` · **Commits:** `514fb2697` invoices follow the place, `25e034e8f` department pages own Claims and Invoices, `db5e9e7db` hide motor-only parts without the Motor module.

## Built
- Invoices follow the picker's place: All = every invoice, Motor = motor invoices, a department = that department's invoices (by its claim ids from `listNonMotorClaims`). On `/` the place is motor when lastPlace is Motor, else all. Heading "Invoices" / "Motor invoices" / "{Dept} invoices". Totals and the Excel register use the filtered rows. A failed department claims load shows "Could not load {Dept} claims." with Retry.
- Department sidebar group labelled with the department name: Claims → `/w/{dept}/`, Invoices → `/w/{dept}/?tab=invoices` (Workspace renders `InvoicesTab place={dept}`). Payment Reconciliation is not on department pages. Current item has `aria-current`. Profile and Settings still go to `/?tab=<id>`. Not-allowed page says "Back to Claims".
- Without the Motor module: `/` hides motor stat cards, motor table, archived toggle and motor New claim; the other-departments list shows under the heading "Claims". Sidebar hides motor New claim, Open claim, the claim badge, the claim/output groups and Payment Reconciliation.

## Checks
- Docs only in this entry. Build and test results are as recorded in the commits, not repeated here.
- Not browser-tested. Not deployed. Not pushed.

## Left
- Owner try-out in the browser: Invoices follow the picker (All / Motor / a department), the department sidebar group with Claims and Invoices, the Back to Claims page, and `/` without the Motor module.
- Parked (cosmetic / test-only): Claims not highlighted when tab=invoices without the invoicing module; empty state "No departments are turned on" untested.
- Prime <-> Scan impact: none.
