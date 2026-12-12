# 2026-12-12 — Invoice series switch (Claude Code + Antigravity)

## Problem
Every account got the separate invoice series on 2026-12-06. Surveyors who use the report number as the invoice number saw "Invoice No. DRAFT", an Assign panel and an Invoices page.

## Done
- Owner decisions: one Profile setting, off by default, firm-wide.
- Rule: `usesInvoiceSeries` / `effectiveRights({ invoiceSeries })` in `src/lib/rights/rights.ts`; both bill builders read the profile.
- Profile choice, MemberRights and header pill written by Antigravity (agy), reviewed here.
- Commits `a3c0ba49e`..`c9b610c27` on main.

## Left
- Owner browser check, then deploy hosting. No rules change.
- After deploy, a firm using the series must turn it on once. Staff pick it up at their next app load.
- With the series off, an issued invoice cannot be cancelled until it is switched on again.
