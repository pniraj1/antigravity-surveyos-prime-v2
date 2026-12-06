'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/auth-store';
import { useClaimInvoices } from '@/hooks/useClaimInvoices';
import { assignErrorMessage, assignInvoice } from '@/lib/invoices/assign-invoice';
import { cancelInvoice, getRememberedBillTo, rememberBillTo, setInvoiceDate } from '@/lib/invoices/repo';
import { gstinLooksValid, guessNewFyNumber, invoicePrompt, todayIST } from '@/lib/invoices/invoice-rules';
import { formatRupees } from '@/lib/non-motor/money-chain';
import { readCounter, setNextNumber } from '@/lib/numbering/counter';
import { incrementReportNo } from '@/lib/numbering/next-number';
import type { BillTo, InvoiceAmounts, InvoiceDoc } from '@/types/invoice';

interface Props {
  claimId: string;
  claimKind: 'motor' | 'nonMotor';
  claimLabel: string;
  insurer: string;
  billTo: BillTo;
  onBillTo: (b: BillTo) => void;
  amounts: InvoiceAmounts;
}

type Form = { title: string; value: string } | null;

const FIELD = 'w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground';
const BTN = 'rounded-lg px-4 text-sm font-medium text-white';

export function InvoicePanel({ claimId, claimKind, claimLabel, insurer, billTo, onBillTo, amounts }: Props) {
  const firmUid = useAuthStore(s => s.activeWorkspaceUid);
  const email = useAuthStore(s => s.user?.email) ?? '';
  const { invoices, live, error } = useClaimInvoices(claimId);
  const [form, setForm] = useState<Form>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const billToRef = useRef(billTo);
  billToRef.current = billTo;

  // Fill the office from the last Invoice To used for this insurer.
  useEffect(() => {
    if (!firmUid || billToRef.current.office) return;
    let alive = true;
    getRememberedBillTo(db, firmUid, insurer)
      .then(b => { if (alive && b && !billToRef.current.office) onBillTo(b); })
      .catch(() => toast.error('Could not load the saved Invoice To'));
    return () => { alive = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firmUid, insurer]);

  const issue = async () => {
    const inv = await assignInvoice(
      { claimId, claimKind, claimLabel, insurer, billTo, ...amounts },
      () => setForm({ title: 'Next invoice number?', value: '' }),
    );
    if (!inv || !firmUid) return;
    try { await rememberBillTo(db, firmUid, insurer, billTo); }
    catch { toast.error('Invoice assigned, but the Invoice To could not be saved for next time'); }
  };

  const offline = () => {
    if (typeof navigator === 'undefined' || navigator.onLine !== false) return false;
    toast.error(assignErrorMessage(null));
    return true;
  };

  const run = async (fn: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true);
    try { await fn(); } finally { busyRef.current = false; setBusy(false); }
  };

  const start = () => run(async () => {
    if (offline()) return;
    if (!firmUid) { toast.error('Sign in to assign the number'); return; }
    if (live && !window.confirm(`This claim already has ${live.number}. Assign another?`)) return;
    let counter;
    try { counter = await readCounter(db, firmUid, 'invoice'); }
    catch (e) { toast.error(assignErrorMessage(e)); return; }
    const ask = invoicePrompt(counter, todayIST());
    if (ask === 'first') setForm({ title: 'First invoice number?', value: '' });
    else if (ask === 'new-fy') setForm({ title: 'New financial year — first invoice number?', value: counter?.last ? guessNewFyNumber(counter.last) : '' });
    else await issue();
  });

  const confirmForm = () => run(async () => {
    if (offline()) return;
    const value = form?.value.trim();
    if (!firmUid || !value) return;
    try { await setNextNumber(db, firmUid, 'invoice', value); }
    catch (e) { toast.error(assignErrorMessage(e)); return; }
    setForm(null);
    await issue();
  });

  const changeDate = async (inv: InvoiceDoc, date: string) => {
    if (!firmUid || !date) return;
    try { await setInvoiceDate(db, firmUid, inv, date, email); }
    catch { toast.error('Could not change the invoice date'); }
  };

  const cancel = async (inv: InvoiceDoc) => {
    const reason = window.prompt('Reason for cancelling (optional)');
    if (reason === null || !firmUid) return;
    try { await cancelInvoice(db, firmUid, inv, email, reason.trim() || undefined); }
    catch { toast.error('Could not cancel the invoice'); }
  };

  const after = form?.value.trim() ? incrementReportNo(form.value.trim()) : null;
  const set = (k: keyof BillTo) => (e: { target: { value: string } }) => onBillTo({ ...billTo, [k]: e.target.value });

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Invoice To</p>
        <input aria-label="Office" placeholder="Office" value={billTo.office} onChange={set('office')} className={FIELD} style={{ minHeight: 44 }} />
        <textarea aria-label="Address" placeholder="Address" value={billTo.address} onChange={set('address')} rows={2} className={`${FIELD} py-2`} />
        <input aria-label="GSTIN" placeholder="GSTIN" value={billTo.gstin} onChange={set('gstin')} className={FIELD} style={{ minHeight: 44 }} />
        {billTo.gstin.trim() && !gstinLooksValid(billTo.gstin) && (
          <p className="text-[10px] text-muted-foreground">This GSTIN doesn&apos;t look right</p>
        )}
      </div>

      {form ? (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">{form.title}</p>
          <input aria-label="Invoice number" value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} className={FIELD} style={{ minHeight: 44 }} />
          {form.value.trim() && (
            <p className="text-[10px] text-muted-foreground">{after ? `After that: ${after}` : 'No running number found in this'}</p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={confirmForm} disabled={busy || !form.value.trim()} className={BTN} style={{ minHeight: 44, background: 'var(--color-primary)', opacity: busy || !form.value.trim() ? 0.5 : 1 }}>Confirm</button>
            <button type="button" onClick={() => setForm(null)} disabled={busy} className="rounded-lg border border-border px-4 text-sm text-foreground" style={{ minHeight: 44 }}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={start} disabled={busy} className={`${BTN} flex items-center gap-2`} style={{ minHeight: 44, background: 'var(--color-primary)', opacity: busy ? 0.5 : 1 }}>
          {busy && <Loader2 size={14} className="animate-spin" />}
          {busy ? 'Getting number…' : 'Assign invoice number'}
        </button>
      )}

      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">This claim&apos;s invoices</p>
        {error && <p className="text-xs text-muted-foreground">Invoices could not be loaded</p>}
        {invoices.map(inv => (
          <div key={inv.id} className="flex flex-wrap items-center gap-3 text-sm" style={inv.status === 'cancelled' ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>
            <span className="font-medium">{inv.number}</span>
            <input type="date" aria-label={`Date of ${inv.number}`} value={inv.date} onChange={e => changeDate(inv, e.target.value)} disabled={inv.status === 'cancelled'} className="rounded border border-border bg-card px-2 text-sm" />
            <span>₹{formatRupees(inv.total)}</span>
            <span className="text-xs text-muted-foreground">{inv.status}</span>
            {inv.status === 'issued' && (
              <button type="button" onClick={() => cancel(inv)} className="rounded-lg border border-border px-3 text-xs text-foreground" style={{ minHeight: 32 }}>Cancel</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
