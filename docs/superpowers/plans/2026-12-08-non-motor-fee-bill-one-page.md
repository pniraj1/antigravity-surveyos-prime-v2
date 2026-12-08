# Non-motor fee bill as one page + charges, deductions, note (owner items 2 + 3, 2026-12-08)

Owner approved 2026-12-08. Non-motor only (motor Fees tab unchanged). No "advance received / balance payable".
Saved charges remember name AND amount. Prime ↔ Scan impact: none.

Goal: on the non-motor fee bill view (`ClaimEditor` with `?view=fee`) the "Invoice" card and the
"Bill details" card above the A4 page go away; everything is typed on the page itself.

## Task 1 — data + maths

- `src/types/non-motor.ts`: `export interface FeeExtraLine { label: string; amount: number }`;
  `FeeBillInput` gains optional `extras?: FeeExtraLine[]`, `deductions?: FeeExtraLine[]`, `note?: string`
  (optional, so saved claims keep loading).
- `src/types/vehicle.ts` `SurveyorProfile`: `savedFeeCharges?: { label: string; amount: number }[]`.
- `src/lib/non-motor/fee-bill.ts` `buildFeeBill`:
  - extras append to `lines` after Misc (rounded; skip rows with empty label AND zero amount).
  - new `FeeBill.deductionLines: FeeLine[]` (positive amounts, label as typed; same skip rule).
  - `subTotal` = charges − deductions (this is the taxable value; GST is on it). `total` = subTotal + tax.
  - `nonMotorInvoiceAmounts` unchanged (taxable = subTotal).
- Tests in `src/lib/non-motor/__tests__/fee-bill.test.ts`: an extra adds to sub total and tax; a deduction
  lowers sub total before GST; blank rows are ignored.

## Task 2 — page + invoice controls

- `src/components/invoices/InvoicePanel.tsx`: move its state/effects/handlers into an exported hook
  `useInvoiceAssign(props)` (same props as InvoicePanel) and export two small pieces built on it:
  `AssignControl` (number form / "Assign invoice number" button / "can't assign" text) and `InvoiceList`
  (the existing "This claim's invoices" list). `InvoicePanel` renders exactly as today using them
  (motor Fees tab unchanged; `InvoicePanel.test.tsx` must still pass untouched).
- `src/components/non-motor/FeeBillPage.tsx` (stays pure: props only; print mode = what prints):
  - Delete the "Bill details" section.
  - New optional props: `onBillTo?: (b: BillTo) => void`, `assignSlot?: ReactNode`,
    `onSaveCharge?: (c: FeeExtraLine) => void`.
  - Invoice To box, edit mode: inputs Office, Address (textarea, 2 rows), GSTIN (warning text from
    `gstinLooksValid` like InvoicePanel). Print mode unchanged.
  - Insured box, edit mode: "Contact person" input. Print unchanged.
  - Invoice No cell: edit mode with no invoice and an `assignSlot` → render the slot; else number / DRAFT.
  - Particulars table, edit mode: every standard row shows, even at 0, with its quantity/rate typed in the
    row: Professional fees (amount cell = "Fee override" NumInput, placeholder = computed fee; marine row
    text shows "N visits × ₹rate"), Local conveyance ([visits] visits × ₹[rate]), Outstation travel
    ([km] km @ ₹[rate]), Daily allowance ([days] days @ ₹[rate]), Photographs ([nos] @ ₹[rate]),
    Misc. charges ([amount]). Keep the existing aria-labels ("Visits", "Fee override", "GST type", …).
    Then extra rows (label input with `<datalist>` of `profile.savedFeeCharges`, amount NumInput, remove
    IconButton) and a "+ Add charge" TextButton. Choosing a saved label on an empty-amount row fills its
    amount. On blur of a filled extra row call `onSaveCharge({label, amount})`.
    Then deduction rows ("Less:" + label input, amount, remove) and "+ Add deduction", then Sub total,
    a "GST type" select row, tax lines, Total.
  - Print mode: extras print as normal lines; deductions print as "Less: <label>" with "− amount" between
    the charges and Sub total. Unchanged when there are none.
  - Note: edit mode textarea "Note" under the amount in words; print mode prints "Note: …" only when
    `note.trim()`.
- `src/components/non-motor/ClaimEditor.tsx`: the fee view renders a small inner component (only once the
  claim is loaded) that calls `useInvoiceAssign`, passes `assignSlot={<AssignControl …/>}` (only when
  `rights.modules` includes `invoicing`), `onBillTo` (existing GST-suggestion logic), `onSaveCharge`
  (upsert by label, case-insensitive, into `profile.savedFeeCharges` via `useProfileStore.updateProfile`),
  and renders `<InvoiceList …/>` under the page. `InvoicePanel` is no longer used here.
- Tests: update `ClaimEditor.test.tsx` mocks to the new exports (keep the GST-suggestion tests);
  `FeeBillPage.test.tsx`: existing tests pass (Bill-details inputs now live in the table under the same
  aria-labels), plus: add charge changes total; deduction lowers taxable; note prints only when filled;
  print mode still has no inputs/buttons; Invoice To inputs call `onBillTo`.

Done = `npx tsc --noEmit` clean, `npx vitest run` green, one commit per task on `main`.
