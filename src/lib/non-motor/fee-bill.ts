import type { FeeSchedule } from '@/lib/config/fee-schedule';
import { computeProfessionalFee } from '@/lib/calculations/professional-fee';
import type { InvoiceAmounts } from '@/types/invoice';
import type { Department, FeeBillInput } from '@/types/non-motor';

export interface NonMotorFeeSchedule extends FeeSchedule {
  minFee: number;
  marinePerVisit: number;
}

/** GIPSA non-motor survey-fee schedule. */
export const GIPSA_FALLBACK_SCHEDULE: NonMotorFeeSchedule = {
  version: 'GIPSA',
  updatedAt: null,
  updatedBy: 'fallback',
  slabs: [
    { label: 'Up to ₹50,000', upTo: 50000, base: 0, marginalFrom: 0, marginalRatePct: 15, maxFee: null },
    { label: '₹50,001 – ₹1,00,000', upTo: 100000, base: 7500, marginalFrom: 50000, marginalRatePct: 3, maxFee: null },
    { label: '₹1,00,001 – ₹10,00,000', upTo: 1000000, base: 9000, marginalFrom: 100000, marginalRatePct: 2.25, maxFee: null },
    { label: 'Above ₹10,00,000', upTo: null, base: 29250, marginalFrom: 1000000, marginalRatePct: 1.75, maxFee: null },
  ],
  minFee: 3000,
  marinePerVisit: 9000,
};

export function computeGipsaFee(basis: number, schedule: NonMotorFeeSchedule): number {
  if (basis <= 0) return 0;
  return Math.max(schedule.minFee, computeProfessionalFee(basis, 0, schedule));
}

export const DEFAULT_FEE_INPUT: FeeBillInput = {
  visits: 1,
  conveyancePerVisit: 1200,
  travelKm: 0,
  travelRatePerKm: 17,
  daDays: 0,
  daPerDay: 1200,
  photos: 0,
  photoRate: 10,
  misc: 300,
  gst: 'igst',
  feeOverride: null,
};

export interface FeeLine { label: string; amount: number }
export interface FeeBill { lines: FeeLine[]; deductionLines: FeeLine[]; subTotal: number; taxLines: FeeLine[]; total: number }

/** Typed rows, rounded; a row with no amount prints nothing (like the standard rows). */
const typedRows = (rows: FeeLine[] | undefined): FeeLine[] =>
  (rows ?? [])
    .map((r) => ({ label: r.label.trim(), amount: Math.round(r.amount) }))
    .filter((r) => r.amount !== 0);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function buildFeeBill(
  dept: Department,
  grossAssessed: number,
  input: FeeBillInput,
  schedule: NonMotorFeeSchedule,
): FeeBill {
  const professional =
    input.feeOverride ??
    (dept === 'marine' ? schedule.marinePerVisit * input.visits : computeGipsaFee(grossAssessed, schedule));

  const candidates: FeeLine[] = [
    { label: 'Professional fees', amount: professional },
    { label: `Local conveyance (${plural(input.visits, 'visit', 'visits')})`, amount: input.visits * input.conveyancePerVisit },
    { label: `Outstation travel (${input.travelKm} km @ ₹${input.travelRatePerKm})`, amount: input.travelKm * input.travelRatePerKm },
    { label: `Daily allowance (${plural(input.daDays, 'day', 'days')})`, amount: input.daDays * input.daPerDay },
    { label: `Photographs (${input.photos} nos. @ ₹${input.photoRate})`, amount: input.photos * input.photoRate },
    { label: 'Misc. charges', amount: input.misc },
  ];
  // The professional-fee line always prints (an override of 0 is a real choice); other zero lines are dropped.
  const lines = candidates
    .map((l) => ({ ...l, amount: Math.round(l.amount) }))
    .filter((l, i) => i === 0 || l.amount !== 0)
    .concat(typedRows(input.extras));
  const deductionLines = typedRows(input.deductions);

  // Deductions larger than the charges bring the bill to nil, never below.
  const subTotal = Math.max(0, lines.reduce((s, l) => s + l.amount, 0) - deductionLines.reduce((s, l) => s + l.amount, 0));
  const taxLines: FeeLine[] =
    input.gst === 'none' ? []
    : input.gst === 'igst'
      ? [{ label: 'IGST @ 18%', amount: Math.round(subTotal * 0.18) }]
      : [
          { label: 'CGST @ 9%', amount: Math.round(subTotal * 0.09) },
          { label: 'SGST @ 9%', amount: Math.round(subTotal * 0.09) },
        ];
  const total = subTotal + taxLines.reduce((s, l) => s + l.amount, 0);
  return { lines, deductionLines, subTotal, taxLines, total };
}

/** The tax figures exactly as printed on the bill (already rounded). */
export function nonMotorInvoiceAmounts(bill: FeeBill, gst: FeeBillInput['gst']): InvoiceAmounts {
  const tax = (prefix: string) => bill.taxLines.find((l) => l.label.startsWith(prefix))?.amount ?? 0;
  return gst === 'igst'
    ? { taxable: bill.subTotal, cgst: 0, sgst: 0, igst: tax('IGST'), total: bill.total }
    : { taxable: bill.subTotal, cgst: tax('CGST'), sgst: tax('SGST'), igst: 0, total: bill.total };
}
