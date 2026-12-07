'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/auth-store';
import { watchInvoicesInRange } from '@/lib/invoices/repo';
import { fyStart, todayIST } from '@/lib/invoices/invoice-rules';
import { downloadInvoiceRegister, ddmmyyyy } from '@/lib/invoices/register-xlsx';
import { getFYLabel } from '@/lib/reports/irdai-summary-builder';
import { formatRupees } from '@/lib/non-motor/money-chain';
import { getNonMotorClaim, listNonMotorClaims } from '@/lib/non-motor/repo';
import { useRights } from '@/hooks/useRights';
import { placeLabel, type Place } from '@/lib/navigation/places';
import { openClaim } from '@/lib/claims/open-claim';
import type { InvoiceDoc } from '@/types/invoice';

const MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
const MONTH_NUMS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];
const SELECT = 'border border-border rounded-lg px-2 py-1.5 text-sm bg-white';
const AMOUNTS = ['taxable', 'cgst', 'sgst', 'igst', 'total'] as const;

export function InvoicesTab({ place = 'all' }: { place?: Place }) {
  const hasMotor = useRights().modules.includes('motor');
  const firmUid = useAuthStore((s) => s.activeWorkspaceUid);
  const router = useRouter();
  const currentFy = Number(fyStart(todayIST()).slice(0, 4));
  const [fy, setFy] = useState(currentFy);
  const [month, setMonth] = useState('all');
  const [status, setStatus] = useState('all');
  const [list, setList] = useState<InvoiceDoc[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const isDept = place !== 'all' && place !== 'motor';
  // Claim ids of the chosen department (non-motor invoices don't store the department).
  const [deptIds, setDeptIds] = useState<Set<string> | null>(null);
  const [claimsFailed, setClaimsFailed] = useState(false);
  const [claimsAttempt, setClaimsAttempt] = useState(0);

  useEffect(() => {
    setDeptIds(null); setClaimsFailed(false);
    if (!firmUid || !isDept) return;
    let alive = true;
    listNonMotorClaims(firmUid, place)
      .then((cs) => { if (alive) setDeptIds(new Set(cs.map((c) => c.id))); })
      .catch(() => { if (alive) setClaimsFailed(true); });
    return () => { alive = false; };
  }, [firmUid, place, isDept, claimsAttempt]);

  useEffect(() => {
    if (!firmUid) return;
    setList(null); setFailed(false);
    return watchInvoicesInRange(db, firmUid, `${fy}-04-01`, `${fy + 1}-03-31`, setList, () => setFailed(true));
  }, [firmUid, fy, attempt]);

  const rows = useMemo(() => (list ?? [])
    .filter((i) => place === 'all' ? hasMotor || i.claimKind !== 'motor' : (place === 'motor' ? i.claimKind === 'motor' : i.claimKind === 'nonMotor' && !!deptIds?.has(i.claimId)))
    .filter((i) => (month === 'all' || Number(i.date.slice(5, 7)) === Number(month)) && (status === 'all' || i.status === status))
    .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true })), [list, place, hasMotor, deptIds, month, status]);

  const totals = useMemo(() => AMOUNTS.reduce((t, k) => ({
    ...t, [k]: rows.filter((i) => i.status === 'issued').reduce((s, i) => s + i[k], 0),
  }), {} as Record<(typeof AMOUNTS)[number], number>), [rows]);

  const download = () => downloadInvoiceRegister(rows, getFYLabel(fy))
    .catch(() => toast.error('Could not create the Excel file'));

  // Open the invoice's claim on its fee bill. Non-motor invoices don't store the department, so look the claim up.
  const open = async (i: InvoiceDoc) => {
    if (i.claimKind === 'motor') return openClaim(i.claimId, 'fees');
    try {
      const c = firmUid ? await getNonMotorClaim(firmUid, i.claimId) : null;
      if (!c) { toast.error('This claim was not found.'); return; }
      router.push(`/w/${c.department}/?claim=${c.id}&view=fee`);
    } catch { toast.error('Could not open this claim.'); }
  };

  if (!firmUid) return <div className="p-6 text-sm text-muted-foreground">Sign in to see your invoices.</div>;
  if (failed) {
    return (
      <div className="p-6 text-sm">
        <p className="text-red-600">Invoices could not be loaded</p>
        <button data-testid="retry" className="mt-2 px-3 py-1.5 rounded-lg border border-border" onClick={() => setAttempt((a) => a + 1)}>Retry</button>
      </div>
    );
  }

  return (
    <div data-testid="invoices-tab" className="p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center gap-3 pb-4 border-b border-border">
        <h1 className="text-xl font-semibold tracking-tight text-foreground mr-auto">{place === 'all' ? 'Invoices' : `${placeLabel(place)} invoices`}</h1>
        <select data-testid="fy-select" className={SELECT} value={fy} onChange={(e) => setFy(Number(e.target.value))}>
          {[currentFy, currentFy - 1, currentFy - 2].map((y) => <option key={y} value={y}>FY {getFYLabel(y)}</option>)}
        </select>
        <select data-testid="month-select" className={SELECT} value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="all">All months</option>
          {MONTHS.map((m, i) => <option key={m} value={MONTH_NUMS[i]}>{m}</option>)}
        </select>
        <select data-testid="status-select" className={SELECT} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All</option>
          <option value="issued">Issued</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <button data-testid="download" className="px-3 py-1.5 rounded-lg bg-primary text-white text-sm" onClick={download} disabled={list === null || (isDept && deptIds === null)}>Download Excel</button>
      </div>
      {isDept && claimsFailed ? (
        <div className="text-sm">
          <p className="text-red-600">Could not load {placeLabel(place)} claims.</p>
          <button data-testid="retry-claims" className="mt-2 px-3 py-1.5 rounded-lg border border-border" onClick={() => setClaimsAttempt((a) => a + 1)}>Retry</button>
        </div>
      ) : list === null || (isDept && deptIds === null) ? <p className="text-sm text-muted-foreground">Loading invoices…</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                {['Number', 'Date', 'Insurer', 'Claim', 'Bill-to GSTIN'].map((h) => <th key={h} className="py-2 pr-3">{h}</th>)}
                {['Taxable', 'CGST', 'SGST', 'IGST', 'Total'].map((h) => <th key={h} className="py-2 pr-3 text-right">{h}</th>)}
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className={`border-b border-border ${i.status === 'cancelled' ? 'line-through text-muted-foreground' : ''}`}>
                  <td className="py-2 pr-3 font-medium">
                    <button type="button" data-testid={`open-${i.number}`} onClick={() => void open(i)} title={`Open ${i.claimLabel}`}
                      className="cursor-pointer text-primary underline-offset-2 hover:underline">{i.number}</button>
                  </td>
                  <td className="py-2 pr-3">{ddmmyyyy(i.date)}</td>
                  <td className="py-2 pr-3">{i.insurer}</td>
                  <td className="py-2 pr-3">
                    <button type="button" onClick={() => void open(i)} className="cursor-pointer text-left underline-offset-2 hover:underline">{i.claimLabel}</button>
                  </td>
                  <td className="py-2 pr-3">{i.billTo.gstin}</td>
                  {AMOUNTS.map((k) => <td key={k} className="py-2 pr-3 text-right">{formatRupees(i[k])}</td>)}
                  <td className="py-2">{i.status}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={11} className="py-6 text-center text-muted-foreground">No invoices</td></tr>}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td colSpan={5} className="py-2 pr-3">Total (issued)</td>
                {AMOUNTS.map((k) => <td key={k} data-testid={`total-${k}`} className="py-2 pr-3 text-right">{formatRupees(totals[k])}</td>)}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
