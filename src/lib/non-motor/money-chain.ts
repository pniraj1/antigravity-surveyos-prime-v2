import type { LineItem, ChainStep, TotalOverrides } from '../../types/non-motor';

export function toNumber(raw: unknown): number {
  // "Rs." carries a dot, so drop it first; then keep only digits, '.' and '-'.
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw ?? '').replace(/^\s*rs\.?/i, '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

export function lineAmount(qty: number, rate: number, override: number | null): number {
  return override ?? qty * rate;
}

export const formatRupees = (n: number): string => (Math.round(n) || 0).toLocaleString('en-IN');

// *Calc is what the program would say for that figure; the plain name is what is used (typed, else calc).
export interface ChainRow { stepId: string; label: string; reason: string; amount: number; calc: number; running: number }
export interface ChainResult {
  claimedLinesTotal: number; claimedLinesCalc: number;
  claimedTotal: number; // claimedLinesTotal plus the loading steps up to the gross point
  assessedLinesTotal: number; assessedLinesCalc: number;
  rows: ChainRow[];
  grossAssessed: number; grossCalc: number;
  net: number; netCalc: number; negative: boolean;
}

function stepAmount(step: ChainStep, running: number, sumInsured: number): number {
  switch (step.kind) {
    case 'add-pct': return (running * step.pct) / 100;
    case 'deduct-pct': return -(running * step.pct) / 100;
    case 'deduct-amount': return -step.amount;
    case 'excess': {
      if (step.flat != null) return -step.flat;
      const base = step.of === 'sumInsured' ? sumInsured : step.of === 'base' ? (step.base ?? 0) : running;
      return -Math.max(step.min ?? 0, ((step.pct ?? 0) * base) / 100);
    }
  }
}

export function computeChain(
  lines: LineItem[], steps: ChainStep[], grossAfterStepId: string | null,
  ctx: { sumInsured: number; totals: TotalOverrides | undefined },
): ChainResult {
  const sum = (f: (l: LineItem) => number) => lines.reduce((t, l) => t + f(l), 0);
  const claimedLinesCalc = sum((l) => lineAmount(l.claimedQty, l.claimedRate, l.claimedAmount));
  const assessedLinesCalc = sum((l) => lineAmount(l.assessedQty, l.assessedRate, l.assessedAmount));
  const claimedLinesTotal = ctx.totals?.claimed ?? claimedLinesCalc;
  const assessedLinesTotal = ctx.totals?.assessed ?? assessedLinesCalc;

  const markerIdx = grossAfterStepId == null ? -1 : steps.findIndex((s) => s.id === grossAfterStepId);
  let running = assessedLinesTotal;
  let claimedTotal = claimedLinesTotal;
  let grossAssessed = assessedLinesTotal;
  let grossCalc = assessedLinesTotal;
  const rows: ChainRow[] = [];

  steps.forEach((step, i) => {
    const calc = stepAmount(step, running, ctx.sumInsured);
    const sign = step.kind === 'add-pct' ? 1 : -1;
    const amount = step.override != null ? sign * Math.abs(step.override) : calc;
    running += amount;
    rows.push({ stepId: step.id, label: step.label, reason: step.reason, amount, calc, running });
    // claimed column compounds only add-pct steps up to the marker (BOV loading), by design
    if (i <= markerIdx && step.kind === 'add-pct') claimedTotal += (claimedTotal * step.pct) / 100;
    if (i === markerIdx) {
      // a typed gross restarts the running total; with no gross step it is ignored
      grossCalc = running;
      running = ctx.totals?.gross ?? running;
      grossAssessed = running;
    }
  });

  const net = ctx.totals?.net ?? running;
  return {
    claimedLinesTotal, claimedLinesCalc, claimedTotal, assessedLinesTotal, assessedLinesCalc,
    rows, grossAssessed, grossCalc, net, netCalc: running, negative: net < 0,
  };
}
