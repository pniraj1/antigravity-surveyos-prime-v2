import type { LineItem, ChainStep } from '../../types/non-motor';

export function toNumber(raw: unknown): number {
  // "Rs." carries a dot, so drop it first; then keep only digits, '.' and '-'.
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw ?? '').replace(/^\s*rs\.?/i, '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

export function lineAmount(qty: number, rate: number, override: number | null): number {
  return override ?? qty * rate;
}

export const formatRupees = (n: number): string => (Math.round(n) || 0).toLocaleString('en-IN');

export interface ChainRow { stepId: string; label: string; reason: string; amount: number; running: number }
export interface ChainResult {
  claimedTotal: number; assessedLinesTotal: number;
  rows: ChainRow[]; grossAssessed: number; net: number; negative: boolean;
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
  ctx: { sumInsured: number },
): ChainResult {
  const sum = (f: (l: LineItem) => number) => lines.reduce((t, l) => t + f(l), 0);
  const claimedLines = sum((l) => lineAmount(l.claimedQty, l.claimedRate, l.claimedAmount));
  const assessedLinesTotal = sum((l) => lineAmount(l.assessedQty, l.assessedRate, l.assessedAmount));

  const markerIdx = grossAfterStepId == null ? -1 : steps.findIndex((s) => s.id === grossAfterStepId);
  let running = assessedLinesTotal;
  let claimedTotal = claimedLines;
  let grossAssessed = assessedLinesTotal;
  const rows: ChainRow[] = [];

  steps.forEach((step, i) => {
    const amount = stepAmount(step, running, ctx.sumInsured);
    running += amount;
    rows.push({ stepId: step.id, label: step.label, reason: step.reason, amount, running });
    // claimed column compounds only add-pct steps up to the marker (BOV loading), by design
    if (i <= markerIdx && step.kind === 'add-pct') claimedTotal += (claimedTotal * step.pct) / 100;
    if (i === markerIdx) grossAssessed = running;
  });

  return { claimedTotal, assessedLinesTotal, rows, grossAssessed, net: running, negative: running < 0 };
}
