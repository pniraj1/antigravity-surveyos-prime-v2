export interface RequiredDoc {
  id: string;
  label: string;
  warnIfMissing?: string;
}

export const REQUIRED_DOCS: readonly RequiredDoc[] = [
  {
    id: 'policy',
    label: 'Insurance policy',
    warnIfMissing: 'Excess and basis of valuation cannot be checked without the policy.',
  },
  { id: 'invoice', label: 'Invoice' },
  { id: 'packing-list', label: 'Packing list' },
  { id: 'transit-doc', label: 'Transit document (LR / AWB / BL)' },
  { id: 'customs', label: 'Customs (BOE) if import' },
  { id: 'claim-form', label: 'Claim form or bill' },
  { id: 'police-report', label: 'Police report if theft' },
  { id: 'carrier-notice', label: 'Carrier monetary notice' },
  { id: 'damage-cert', label: 'Damage certificate' },
  { id: 'technical-report', label: 'Technical or estimate report' },
  { id: 'photos', label: 'Photos' },
];

export function missingWarnings(have: ReadonlySet<string>): string[] {
  return REQUIRED_DOCS.flatMap((d) =>
    !have.has(d.id) && d.warnIfMissing ? [d.warnIfMissing] : [],
  );
}
