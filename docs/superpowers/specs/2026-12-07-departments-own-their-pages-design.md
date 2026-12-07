# Departments own their pages — design

Date: 2026-12-07. Status: owner said "Yes, plan it" to the audit's proposed fix.
Follows `2026-12-06-one-app-shell-design.md` (deployed 2026-12-07).

## Why

The one app shell treats `/` (the motor screen plus "Other departments") as home for every Firm
link. Owner found that Invoices pressed inside Marine lands on the firm-wide list and the picker
flips to "All departments". The audit found the same mistake in Claims, Payment Reconciliation,
and in what a no-motor surveyor (Diligent's team) sees on "All departments".

## Goals

1. Inside a department, Claims and Invoices stay in that department (its list, its invoices).
2. The place in the picker decides what Invoices lists: All = every invoice, Motor = motor only,
   a department = that department only.
3. Payment Reconciliation (motor-only content) is not offered on department pages.
4. The current sidebar item is highlighted on department pages.
5. A surveyor without the Motor module never sees motor-only parts: motor table, motor stat
   cards, motor New claim / Open claim, motor claim steps, Payment Reconciliation,
   "Back to Motor".

## Non-goals

- No change to invoice documents or Firestore rules (no `department` field; see Approaches).
- Profile, Team, Cloud Vault, Recovered, Admin stay firm-wide and still go to `/?tab=<id>`.
- Smaller audit items stay out: "Surveyor" label for everyone, two different bells, search and
  stage grouping on department lists, phone bottom bar for departments.
- No SurveyOS Scan change.

## Anti-goals

- A motor-only surveyor sees any change.
- `/?tab=invoices` bookmarks, `/w/{dept}/?claim=` links, Back, or reload break.
- An invoice silently missing: if a department's claims can't load, its invoice list says so.

## Approaches

- **A. Filter by the department's claim ids (chosen).** In department mode the Invoices list loads
  that department's claims (`listNonMotorClaims`, already used by the department page) and keeps
  non-motor invoices whose `claimId` is among them. Works for old and new invoices, no data or rules
  change. Cost: one claims read when the list opens. An invoice whose claim was deleted shows only
  under All departments.
- B. Store `department` on each new invoice. Needs a backfill for existing invoices or they vanish
  from department lists; more moving parts for the same result.
- C. Leave Firm links firm-wide and just relabel them. Doesn't fix what the owner reported.

## Design

### Department pages (`/w/{dept}`)

- Sidebar group label becomes the department name (e.g. "MARINE") holding **Claims** and
  **Invoices**; Settings group unchanged.
- Claims → `/w/{dept}/`. Invoices → `/w/{dept}/?tab=invoices` (only with the `invoicing` module,
  same rules as today). Payment Reconciliation is not listed.
- Highlight: Claims when no `claim` and no `tab`; Invoices when `tab=invoices`; the "This claim"
  items as today. Moving with a dirty claim still asks first (`confirmLeave`).
- `Workspace` renders the Invoices list for `tab=invoices` inside the same frame.
- The "not allowed" page links "Back to Claims" (to `/`), not "Back to Motor".

### Invoices list

- Takes the place: `'all' | 'motor' | Department`. On `/` the place is `motor` when `lastPlace`
  is Motor, else `all` (same rule as the picker). Heading: "Invoices" for all,
  "Motor invoices", "{Dept} invoices".
- Filters, totals and the Excel register use the filtered rows.
- Department mode: while claims load, show the loading state; on failure show
  "Could not load {Dept} claims." with Retry.

### No Motor module, on `/`

- Claims screen: no motor stat cards, no motor table or archived toggle, no motor New claim; the
  "Other departments" list becomes the screen's list under the heading "Claims".
- Sidebar: no motor New claim / Open claim, no motor claim/output groups, no Payment
  Reconciliation.

## Constraints

Same as the shell spec: AppTab IDs, `useRouteSync` (only on `/`), BroadcastChannel, persisted keys
are contracts; light theme; no silent failures; deploy needs approval, `-in` only.
