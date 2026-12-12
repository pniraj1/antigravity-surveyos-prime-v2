import type { BillTo } from '@/types/invoice';
export type Department = 'engineering' | 'fire' | 'marine' | 'misc';
export type ClaimEnding = 'open' | 'settled' | 'nil' | 'withdrawn';

export interface HeaderField {
  key: string;
  label: string;
  value: string;
  locked: boolean;
}

export interface ReportSection {
  key: string;
  title: string;
  body: string;
  format?: 'html'; // body is HTML (always cleaned before showing); absent = plain text
  included: boolean;
  money: boolean;
  newPage?: boolean; // print only: start a new page before this section
  draft?: boolean; // added sections only: Claim Check may draft it
}

export interface LineItem {
  id: string;
  particulars: string;
  uom: string;
  claimedQty: number;
  claimedRate: number;
  claimedAmount: number | null; // amount overrides qty×rate
  assessedQty: number;
  assessedRate: number;
  assessedAmount: number | null;
  remarks: string;
}

/** Figures the surveyor typed over the program's sums. Absent/null = calculated. */
export interface TotalOverrides { claimed?: number | null; assessed?: number | null; gross?: number | null; net?: number | null }

export type ChainStep = (
  | { id: string; kind: 'add-pct'; label: string; pct: number; reason: string }
  | { id: string; kind: 'deduct-pct'; label: string; pct: number; reason: string }
  | { id: string; kind: 'deduct-amount'; label: string; amount: number; reason: string }
  | {
      id: string;
      kind: 'excess';
      label: string;
      reason: string;
      flat: number | null;
      pct: number | null;
      of: 'running' | 'sumInsured' | 'base';
      base: number | null;
      min: number | null;
    }
) & { override?: number | null }; // typed step amount; the kind decides the sign

export interface FeeExtraLine { label: string; amount: number }

export interface FeeBillInput {
  visits: number;
  conveyancePerVisit: number;
  travelKm: number;
  travelRatePerKm: number;
  daDays: number;
  daPerDay: number;
  photos: number;
  photoRate: number;
  misc: number;
  gst: 'igst' | 'cgst-sgst' | 'none';
  feeOverride: number | null;
  extras?: FeeExtraLine[];
  deductions?: FeeExtraLine[];
  note?: string;
  billDate?: string; // ISO; absent = report date
  /** Typed on the fee bill; changes the printed bill only, never the report. Absent = follow the report. */
  overrides?: Partial<Record<'claimNo' | 'policyNo' | 'dateOfLoss' | 'surveyDate' | 'insured', string>>;
}

export interface SiteNotes {
  seen: string;
  told: string;
  done: string;
}

export interface NonMotorClaim {
  id: string;
  department: Department;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
  ending: ClaimEnding;
  insuredName: string;
  insurerName: string;
  ourRef: string;
  reportDate: string;
  header: HeaderField[];
  sections: ReportSection[];
  lineItems: LineItem[];
  gstNote: string; // GST include/exclude reason (spec §6)
  chain: ChainStep[];
  grossAfterStepId: string | null; // null = right after line items
  sumInsured: number;
  totalOverrides?: TotalOverrides;
  labels?: Record<string, string>;
  fee: FeeBillInput;
  billTo?: BillTo;
  insuredContact?: string;
  siteNotes?: SiteNotes;
}
