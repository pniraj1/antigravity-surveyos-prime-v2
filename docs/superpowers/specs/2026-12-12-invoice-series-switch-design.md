# Separate invoice series: a firm switch, off by default — design

Date: 2026-12-12 · Status: approved by owner in chat

## Why
Some surveyors use the report number as the invoice number. Some firms need one running invoice series.
Since 2026-12-06 every account gets the series (Assign panel, Invoices page, "Invoice No. DRAFT"), which confuses the first group.

## Decisions (owner)
- One setting in Profile, **off by default for everyone**.
- Set by the firm owner; applies to every surveyor under the firm.

## Approaches
1. **Profile flag read by the existing rights gate (chosen).** `profile.useInvoiceSeries`; staff already pull the owner's profile, so it reaches them with no new plumbing. No rules change.
2. Reuse the admin `allowedModules` ceiling. Rejected: the owner cannot write it (protected key).
3. Copy the flag onto `team_members` docs. Rejected: second copy to keep in step, for nothing.

## Behaviour
| | Off (default) | On |
|---|---|---|
| Invoices page, Assign button, invoice list | hidden | as today |
| Motor fee bill, no invoice issued | one row "Report / Invoice No." | "Report No." + "Invoice No. DRAFT" |
| Non-motor fee bill, no invoice issued | "Bill / Invoice No" = Bill Ref, "Date" = report date, no DRAFT | as today |
| A bill that already has an issued invoice | prints it as today | as today |
| Motor "Invoice To" (office, address, GSTIN) | stays editable | as today |

- "On" also needs the admin ceiling to include `invoicing` (missing ceiling = included).
- Profile: two choices inside the "Next number" card (renamed "Report & invoice numbers"), owner only, plus a header pill that jumps to it.
- Team rights screen hides the invoice switches and the Invoicing box while the series is off. Saved rights are not changed.

## Calls made (correct if wrong)
- "Invoice To" stays when off: it says whom you bill, not how you number.
- With the series off, an already-issued invoice cannot be cancelled until the series is switched back on.
- Staff see a change at their next app load.

## Not doing
No Firestore rules change, no data migration, no change to report numbering. Prime ↔ Scan impact: none.
