'use client';

import { useEffect, useState } from 'react';
import { Hash } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/auth-store';
import { useProfileStore } from '@/stores/profile-store';
import { peekNextNumber, setNextNumber } from '@/lib/numbering/counter';
import { incrementReportNo, restartNumber, seedFor, type Series } from '@/lib/numbering/next-number';
import { usesInvoiceSeries } from '@/lib/rights/rights';

const ROWS: { series: Series; label: string }[] = [
  { series: 'report-spot', label: 'Next spot report no.' },
  { series: 'report-final', label: 'Next final report no.' },
];

function SeriesRow({ series, label }: { series: Series; label: string }) {
  const firmUid = useAuthStore(s => s.activeWorkspaceUid);
  const [current, setCurrent] = useState('');
  const [typed, setTyped] = useState('');
  const [readFailed, setReadFailed] = useState(false);

  useEffect(() => {
    setCurrent(''); setTyped(''); setReadFailed(false);
    if (!firmUid) return;
    let alive = true;
    const seed = seedFor(useProfileStore.getState().profile, series, new Date().getFullYear());
    peekNextNumber(db, firmUid, series, seed)
      .then(v => { if (alive) { setCurrent(v); setTyped(v); } })
      .catch(() => { if (alive) setReadFailed(true); });
    return () => { alive = false; };
  }, [firmUid, series]);

  const save = async () => {
    if (!firmUid) { toast.error('Sign in to save'); return; }
    try {
      await setNextNumber(db, firmUid, series, typed.trim());
      setCurrent(typed.trim());
      toast.success('Saved');
    } catch (e) {
      const denied = (e as { code?: string })?.code === 'permission-denied';
      toast.error(denied ? 'Not allowed to change the series — check your subscription or team access' : 'Needs a connection to save');
    }
  };

  const value = typed.trim();
  const backwards = !!current && !!value && value.localeCompare(current, undefined, { numeric: true }) < 0;
  const after = value ? incrementReportNo(value) : null;

  return (
    <div className="space-y-1">
      <label className="text-xs text-muted-foreground">{label}</label>
      <div className="flex items-center gap-2">
        <input
          aria-label={label} value={typed} onChange={e => setTyped(e.target.value)}
          className="flex-1 rounded-lg border border-border bg-card px-3 text-sm text-foreground" style={{ minHeight: 44 }}
        />
        <button
          type="button" aria-label={`Save ${label}`} onClick={save} disabled={!value}
          className="rounded-lg px-4 text-sm font-medium text-white" style={{ minHeight: 44, background: 'var(--color-primary)', opacity: value ? 1 : 0.5 }}
        >Save</button>
      </div>
      {readFailed && <p className="text-[10px] text-muted-foreground">Couldn&apos;t read the current number. You can still type one and save.</p>}
      {value && <p className="text-[10px] text-muted-foreground">{after ? `After that: ${after}` : `No running number found in this — reports after it restart at ${restartNumber(series, new Date().getFullYear())}`}</p>}
      {backwards && <p className="text-[10px] text-muted-foreground">Numbers after this may repeat old ones.</p>}
    </div>
  );
}

export function NumberSeriesSection() {
  const isTeamMember = useAuthStore(s => s.isTeamMember);
  const profile = useProfileStore(s => s.profile);
  const updateProfile = useProfileStore(s => s.updateProfile);
  const separate = usesInvoiceSeries(profile);
  const invoicingAllowed = !profile.allowedModules || profile.allowedModules.includes('invoicing');

  return (
    <div id="invoice-numbers" className="scroll-mt-6 rounded-2xl overflow-hidden bg-card border border-border">
      <div className="px-6 py-4 flex items-center gap-2 border-b border-border" style={{ background: 'var(--color-neutral-100)' }}>
        <Hash size={14} className="text-primary" />
        <span className="text-sm font-medium text-foreground">Report & invoice numbers</span>
      </div>
      <div className="p-5 space-y-4">
        {ROWS.map(r => <SeriesRow key={r.series} {...r} />)}
        <p className="text-[10px] text-muted-foreground">Numbers continue from here for everyone in the firm.</p>
        {!isTeamMember && (
          <fieldset className="pt-4 border-t border-border space-y-2">
            <legend className="text-xs font-medium text-foreground">Invoice number on fee bills</legend>
            <label
              className="w-full flex items-start gap-2.5 rounded-lg border border-border p-3 cursor-pointer"
              style={{ minHeight: 44 }}
            >
              <input
                type="radio"
                name="invoice-series"
                checked={!separate}
                onChange={() => updateProfile({ useInvoiceSeries: false })}
                className="mt-1"
              />
              <div>
                <div className="text-sm font-medium text-foreground">Same as the report number</div>
                <p className="text-xs text-muted-foreground">Your fee bill shows the report number. Nothing extra to do.</p>
              </div>
            </label>
            <label
              className={`w-full flex items-start gap-2.5 rounded-lg border border-border p-3 ${invoicingAllowed ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'}`}
              style={{ minHeight: 44 }}
            >
              <input
                type="radio"
                name="invoice-series"
                checked={separate}
                disabled={!invoicingAllowed}
                onChange={() => { if (invoicingAllowed) updateProfile({ useInvoiceSeries: true }); }}
                className="mt-1"
              />
              <div>
                <div className="text-sm font-medium text-foreground">
                  Separate invoice series
                  {!invoicingAllowed && <span className="ml-2 text-[10px] text-muted-foreground">Not in your plan</span>}
                </div>
                <p className="text-xs text-muted-foreground">One running number for the whole firm, e.g. ABC/26-27/001. You assign it on each fee bill.</p>
              </div>
            </label>
          </fieldset>
        )}
      </div>
    </div>
  );
}
