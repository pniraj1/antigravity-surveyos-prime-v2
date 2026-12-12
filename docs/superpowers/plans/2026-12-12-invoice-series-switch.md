# Invoice Series Switch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** A firm-owner setting "separate invoice series", off by default; off means the report number is the invoice number.

**Architecture:** `profile.useInvoiceSeries` + one optional argument on `effectiveRights`, so the existing `modules.includes('invoicing')` gates (sidebar, Dashboard, Workspace, ClaimEditor, InvoicePanel) follow. Printed bills read the profile they already receive.

**Tech Stack:** Next.js 16, TypeScript, Zustand, Vitest (jsdom, `createRoot` + `act`, no Testing Library).

**Spec:** `docs/superpowers/specs/2026-12-12-invoice-series-switch-design.md`

## Global Constraints
- Surgical: every changed line traces to the spec. No refactors, no new dependencies, no rules change.
- Off unless `useInvoiceSeries === true`.
- Keep `₹ — × −` characters intact (UTF-8); check the diff.
- Copy exactly: "Report / Invoice No.", "Bill / Invoice No", "Date".
- Work on `main`. No push, no deploy, no dev server, no browser tools.

## Review Focus
- Claim with an already-issued invoice while the series is off → the bill still prints number and date (not the off layout).
- Saving staff rights while the series is off must not strip `invoicing` from the member's saved `modules`.
- Staff member on a firm with the series on but no member `invoicing` → unchanged from today.
- Admin ceiling without `invoicing` but flag true → off layout, no DRAFT.
- Turning the switch on again must be possible: the Profile choice must not be gated on `useRights().modules`.

---

### Task 1: The rule, the gates and the printed bills

**Files:**
- Modify: `src/types/vehicle.ts` (next to `allowedModules`, ~line 274): `useInvoiceSeries?: boolean;` with comment "Firm owner's choice: separate invoice numbers. Absent = off, the report number is the invoice number."
- Modify: `src/lib/rights/rights.ts`, `src/hooks/useRights.ts`
- Modify: `src/lib/reports/spot-fee-bill-builder.ts:173-180`
- Modify: `src/components/non-motor/FeeBillPage.tsx:47-56,114-116`
- Modify: `src/components/invoices/InvoicePanel.tsx:180-224`
- Modify: `src/components/layout/Dashboard.tsx:489-503`
- Test: `src/lib/rights/__tests__/rights.test.ts`, `src/lib/reports/__tests__/spot-fee-bill-invoice.test.ts`, `src/components/non-motor/__tests__/FeeBillPage.test.tsx`, `src/components/invoices/__tests__/InvoicePanel.test.tsx`

**Interfaces — Produces:**
- `usesInvoiceSeries(p: { useInvoiceSeries?: boolean; allowedModules?: AppModule[] }): boolean` — true only when the flag is `true` and `allowedModules` is absent or includes `'invoicing'`.
- `effectiveRights` gains `invoiceSeries?: boolean`; only an explicit `false` drops `'invoicing'` from `modules` (so `canAssignInvoice`/`canCancelInvoice` become false). Omitted = today's behaviour.
- `useRights` passes `invoiceSeries: profile.useInvoiceSeries === true`.

- [ ] **Step 1: Failing tests**

`rights.test.ts`:
```ts
it('invoiceSeries false drops invoicing and its rights; omitted keeps it', () => {
  const off = effectiveRights({ isTeamMember: false, invoiceSeries: false });
  expect(off.modules).not.toContain('invoicing');
  expect(off.canAssignInvoice).toBe(false);
  expect(off.canCancelInvoice).toBe(false);
  expect(effectiveRights({ isTeamMember: false }).modules).toContain('invoicing');
});
it('usesInvoiceSeries: off unless the flag is on and the plan has invoicing', () => {
  expect(usesInvoiceSeries({})).toBe(false);
  expect(usesInvoiceSeries({ useInvoiceSeries: true })).toBe(true);
  expect(usesInvoiceSeries({ useInvoiceSeries: true, allowedModules: ['motor'] })).toBe(false);
});
```

`spot-fee-bill-invoice.test.ts`: the existing "no invoice -> DRAFT row" test now uses `{ ...profile, useInvoiceSeries: true }`. Add:
```ts
it('series off -> one Report / Invoice No. row, no DRAFT', () => {
  const html = buildSpotFeeBillHTML(claim, profile);
  expect(html).toContain('Report / Invoice No.');
  expect(html).toContain('R-1');
  expect(html).not.toContain('DRAFT');
  expect(html).not.toMatch(/>Invoice No\.</);
});
it('series off but invoice issued -> still prints it', () => {
  const html = buildSpotFeeBillHTML(claim, profile, inv);
  expect(html).toContain('DIS/26-27/900');
  expect(html).not.toContain('Report / Invoice No.');
});
```

`FeeBillPage.test.tsx`: the two existing tests (assign slot in the Invoice No cell ~line 167; "prints DRAFT without an invoice" ~line 197) get a profile with `useInvoiceSeries: true`. Add a print-mode test with the series off and `invoice = null`: contains `Bill / Invoice No`, the claim's `ourRef`, the report date as DD/MM/YYYY (or as `formatDateDMY` prints it); does not contain `DRAFT`, `Date of Issue` or `Bill Ref`.

`InvoicePanel.test.tsx`: with `rightsMock.value.modules` lacking `'invoicing'`, the panel still renders inputs `Office`, `GSTIN`, `Address`, and renders no "Assign invoice number" button and no "This claim's invoices" text. Replace any older assertion that the panel renders nothing.

- [ ] **Step 2: Run them, expect FAIL** — `npx vitest run src/lib/rights src/lib/reports/__tests__/spot-fee-bill-invoice.test.ts src/components/non-motor/__tests__/FeeBillPage.test.tsx src/components/invoices`

- [ ] **Step 3: Implement**
  - `spot-fee-bill-builder.ts`: `const numbered = !!invoice || usesInvoiceSeries(profile ?? {});` when `numbered`, the two rows as today; else a single row labelled `Report / Invoice No.` with `reportNo`.
  - `FeeBillPage.tsx`: same `numbered`. When not numbered: first two meta pairs are `['Bill / Invoice No', claim.ourRef || '—']`, `['Date', claim.reportDate ? formatDateDMY(claim.reportDate) : '—']`, and the `Bill Ref` pair is removed; the list still has pairs reading left/right, so keep the count even (put the `Basis`/`Gross assessed loss` pair last; the existing border classes use the index, a 7-item list is fine). No DRAFT badge.
  - `InvoicePanel.tsx`: replace the `return null` with: when invoicing is missing, the header reads "Invoice To" and shows no number badge, `AssignControl` or `InvoiceList`; the Invoice To fieldset stays. Do not duplicate the fieldset.
  - `Dashboard.tsx`: in the `invoices` branch, when `noInvoicing` and `(profile.allowedModules?.includes('invoicing') ?? true)` and `!profile.useInvoiceSeries`, the message is `Separate invoice numbers are switched off. Turn them on in Profile.`

- [ ] **Step 4: Run tests, expect PASS**, then `npx vitest run` (all) and `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat(invoices): invoice series is off unless the firm turns it on`

---

### Task 2: The choice in Profile (delegated to Antigravity)

**Files:**
- Modify: `src/components/profile/NumberSeriesSection.tsx`
- Modify: `src/components/profile/MemberRights.tsx`
- Modify: `src/components/tabs/ProfileTab.tsx` (header pills ~line 336-359 only)
- Test: `src/components/profile/__tests__/NumberSeriesSection.test.tsx`, `src/components/profile/__tests__/MemberRights.test.tsx`

**Interfaces — Consumes:** `profile.useInvoiceSeries`, `updateProfile({ useInvoiceSeries })`, `usesInvoiceSeries` from Task 1.

**What:**
- Card title becomes `Report & invoice numbers`; card root gets `id="invoice-numbers"` and `scroll-mt-6`. The "Next spot/final report no." rows stay.
- Below them, only when not a team member (`useAuthStore(s => s.isTeamMember)`), a radio group labelled `Invoice number on fee bills`, two options, each a full-width label of min height 44:
  - `Same as the report number` — help: `Your fee bill shows the report number. Nothing extra to do.` (checked when the flag is not `true`)
  - `Separate invoice series` — help: `One running number for the whole firm, e.g. ABC/26-27/001. You assign it on each fee bill.`
- If `allowedModules` exists and lacks `'invoicing'`: the second option is disabled with `Not in your plan`, and the first is checked. Read `allowedModules` from the profile, never from `useRights`.
- Choosing writes `updateProfile({ useInvoiceSeries: true | false })`.
- `ProfileTab.tsx`: one more pill `Invoice numbers` → `href="#invoice-numbers"`, shown only when not a team member; icon `Hash`.
- `MemberRights.tsx`: when `!usesInvoiceSeries(profile)`, do not render the two invoice switches or the `invoicing` checkbox. Do not change what is passed to `effectiveRights` or what gets saved.

- [ ] **Step 1: Tests** — NumberSeriesSection: default checks "Same as the report number"; clicking "Separate invoice series" sets the flag `true`; team member sees no radio group; ceiling `['motor']` disables the second option. MemberRights: existing tests set `useInvoiceSeries: true`; new test with it off shows neither "Assign invoice numbers" nor "Invoicing", and unticking another module still saves a `modules` list that contains `'invoicing'`.
- [ ] **Step 2: Implement**
- [ ] **Step 3: `npx vitest run src/components/profile` PASS; `npx tsc --noEmit` clean**
- [ ] **Step 4: Commit** `feat(profile): choose report number or a separate invoice series`
