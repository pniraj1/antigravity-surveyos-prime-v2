'use client';

import { useEffect, useRef, useState } from 'react';
import { Hash, Loader2, ReceiptText } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/auth-store';
import { useRights } from '@/hooks/useRights';
import { useClaimInvoices } from '@/hooks/useClaimInvoices';
import { assignErrorMessage, assignInvoice } from '@/lib/invoices/assign-invoice';
import { cancelInvoice, getRememberedBillTo, rememberBillTo, setInvoiceDate } from '@/lib/invoices/repo';
import { gstinLooksValid, guessNewFyNumber, invoicePrompt, todayIST } from '@/lib/invoices/invoice-rules';
import { formatRupees } from '@/lib/non-motor/money-chain';
import { readCounter, setNextNumber } from '@/lib/numbering/counter';
import { incrementReportNo } from '@/lib/numbering/next-number';
import type { BillTo, InvoiceAmounts, InvoiceDoc } from '@/types/invoice';

export interface InvoiceAssignProps {
  claimId: string;
  claimKind: 'motor' | 'nonMotor';
  claimLabel: string;
  insurer: string;
  billTo: BillTo;
  onBillTo: (b: BillTo) => void;
  amounts: InvoiceAmounts;
}

type Form = { title: string; value: string } | null;

const FIELD = 'w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30';
const BTN = 'rounded-lg px-4 text-sm font-medium text-white';
const GHOST = 'cursor-pointer rounded-lg border border-border bg-card px-4 text-sm text-foreground transition-colors duration-200 hover:bg-[var(--color-neutral-50)] disabled:cursor-not-allowed disabled:opacity-50';
const LBL = 'flex flex-col gap-1 text-xs font-medium text-[var(--color-neutral-600)]';
const LEGEND = 'text-xs font-semibold uppercase tracking-wide text-[var(--color-neutral-600)]';

export function useInvoiceAssign({ claimId, claimKind, claimLabel, insurer, billTo, onBillTo, amounts }: InvoiceAssignProps) {
  const firmUid = useAuthStore(s => s.activeWorkspaceUid);
  const email = useAuthStore(s => s.user?.email) ?? '';
  const { invoices, live, error } = useClaimInvoices(claimId);
  const rights = useRights();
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
  return { invoices, live, error, rights, form, setForm, busy, start, confirmForm, changeDate, cancel, after };
}

export type InvoiceAssign = ReturnType<typeof useInvoiceAssign>;

/** Number form / "Assign invoice number" button / "can't assign" text. */
export function AssignControl({ a }: { a: InvoiceAssign }) {
  const { form, setForm, busy, start, confirmForm, after, rights } = a;
  return form ? (
    <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
      <p className="text-sm font-semibold text-foreground">{form.title}</p>
      <input aria-label="Invoice number" placeholder="e.g. DIS/26-27/001" value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} className={`${FIELD} font-mono`} style={{ minHeight: 44 }} autoFocus />
      {form.value.trim() && (
        <p className="text-xs text-[var(--color-neutral-600)]">{after ? `After that: ${after}` : 'No running number found in this'}</p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={confirmForm} disabled={busy || !form.value.trim()} className={`${BTN} cursor-pointer transition-opacity duration-200 disabled:cursor-not-allowed`} style={{ minHeight: 44, background: 'var(--color-primary)', opacity: busy || !form.value.trim() ? 0.5 : 1 }}>Confirm</button>
        <button type="button" onClick={() => setForm(null)} disabled={busy} className={GHOST} style={{ minHeight: 44 }}>Cancel</button>
      </div>
    </div>
  ) : !rights.canAssignInvoice ? (
    <p className="text-sm text-[var(--color-neutral-600)]">You can&apos;t assign invoice numbers. Ask the firm owner.</p>
  ) : (
    <button type="button" onClick={start} disabled={busy} className={`${BTN} flex cursor-pointer items-center gap-2 transition-opacity duration-200 disabled:cursor-not-allowed`} style={{ minHeight: 44, background: 'var(--color-primary)', opacity: busy ? 0.5 : 1 }}>
      {busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Hash size={14} aria-hidden />}
      {busy ? 'Getting number…' : 'Assign invoice number'}
    </button>
  );
}

/** "This claim's invoices" list. */
export function InvoiceList({ a }: { a: InvoiceAssign }) {
  const { invoices, error, rights, changeDate, cancel } = a;
  return (
    <div className="space-y-2">
        <p className={LEGEND}>This claim&apos;s invoices</p>
        {error && <p className="text-xs text-[var(--color-status-danger)]">Invoices could not be loaded</p>}
        {!error && invoices.length === 0 && <p className="text-xs text-[var(--color-neutral-600)]">None yet. The bill prints as DRAFT until a number is assigned.</p>}
        {invoices.length > 0 && (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {invoices.map(inv => {
              const cancelled = inv.status === 'cancelled';
              return (
                <li key={inv.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm">
                  <span className={`font-mono font-medium ${cancelled ? 'text-[var(--color-neutral-600)] line-through' : 'text-foreground'}`}>{inv.number}</span>
                  <input type="date" aria-label={`Date of ${inv.number}`} value={inv.date} onChange={e => changeDate(inv, e.target.value)} disabled={cancelled}
                    className="rounded-lg border border-border bg-card px-2 text-sm disabled:opacity-60" style={{ minHeight: 36 }} />
                  <span className={`ml-auto tabular-nums ${cancelled ? 'text-[var(--color-neutral-600)] line-through' : 'font-medium'}`}>₹{formatRupees(inv.total)}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${cancelled ? 'bg-[var(--color-neutral-100)] text-[var(--color-neutral-600)]' : 'bg-[var(--color-status-success)]/10 text-[var(--color-status-success)]'}`}>
                    {cancelled ? 'Cancelled' : 'Issued'}
                  </span>
                  {!cancelled && rights.canCancelInvoice && (
                    <button type="button" onClick={() => cancel(inv)} className={`${GHOST} text-xs`} style={{ minHeight: 36 }}>Cancel</button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
    </div>
  );
}

export function InvoicePanel(props: InvoiceAssignProps) {
  const { billTo, onBillTo } = props;
  const a = useInvoiceAssign(props);
  const { live, rights } = a;
  const set = (k: keyof BillTo) => (e: { target: { value: string } }) => onBillTo({ ...billTo, [k]: e.target.value });
  const gstinBad = !!billTo.gstin.trim() && !gstinLooksValid(billTo.gstin);

  // Without invoicing only the Invoice To stays: it says whom you bill, not how you number.
  const invoicing = rights.modules.includes('invoicing');

  return (
    <section aria-label="Invoice" className="overflow-hidden rounded-2xl border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3" style={{ background: 'var(--color-neutral-50)' }}>
        <div className="flex items-center gap-2">
          <ReceiptText size={16} className="text-primary" aria-hidden />
          <h2 className="text-sm font-semibold text-foreground">{invoicing ? 'Invoice' : 'Invoice To'}</h2>
        </div>
        {invoicing && <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${live ? 'bg-primary/10 text-primary' : 'bg-[var(--color-neutral-100)] text-[var(--color-neutral-600)]'}`}>
          {live ? live.number : 'No number yet'}
        </span>}
      </header>

      <div className="space-y-5 p-5">
        <fieldset className="space-y-3">
          <legend className={LEGEND}>Invoice To</legend>
          <div className="grid gap-3 md:grid-cols-2">
            <label className={LBL}>Office
              <input aria-label="Office" placeholder="e.g. IFFCO Tokio, Vadodara" value={billTo.office} onChange={set('office')} className={FIELD} style={{ minHeight: 44 }} />
            </label>
            <label className={LBL}>GSTIN
              <input aria-label="GSTIN" placeholder="15 characters" value={billTo.gstin} onChange={set('gstin')} aria-invalid={gstinBad}
                className={`${FIELD} font-mono uppercase tracking-wide ${gstinBad ? 'border-[var(--color-status-warning)]' : ''}`} style={{ minHeight: 44 }} />
              {gstinBad && <span className="text-xs text-[var(--color-status-warning)]">This GSTIN doesn&apos;t look right</span>}
            </label>
            <label className={`${LBL} md:col-span-2`}>Address
              <textarea aria-label="Address" placeholder="Office address" value={billTo.address} onChange={set('address')} rows={2} className={`${FIELD} py-2`} />
            </label>
          </div>
        </fieldset>

        {invoicing && <AssignControl a={a} />}

        {invoicing && <InvoiceList a={a} />}
      </div>
    </section>
  );
}
