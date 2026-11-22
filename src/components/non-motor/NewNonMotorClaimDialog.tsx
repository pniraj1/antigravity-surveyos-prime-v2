'use client';

import { useState } from 'react';
import { createNonMotorClaim } from '@/lib/non-motor/repo';
import { Button } from '@/components/ui/button';
import type { Department, NonMotorClaim } from '@/types/non-motor';

// ponytail: suggestions only (free text allowed); insurers.ts exposes short forms, not full names
const INSURERS = [
  'The New India Assurance Co. Ltd.',
  'United India Insurance Co. Ltd.',
  'National Insurance Co. Ltd.',
  'The Oriental Insurance Co. Ltd.',
  'ICICI Lombard General Insurance Co. Ltd.',
  'Bajaj Allianz General Insurance Co. Ltd.',
  'HDFC ERGO General Insurance Co. Ltd.',
  'Tata AIG General Insurance Co. Ltd.',
  'IFFCO-Tokio General Insurance Co. Ltd.',
  'SBI General Insurance Co. Ltd.',
];

interface Props {
  uid: string;
  dept: Department;
  onCreated: (claim: NonMotorClaim) => void;
  onClose: () => void;
}

const field =
  'w-full h-10 rounded-lg border border-[var(--color-neutral-200)] bg-white px-3 text-sm focus:outline-none focus:border-[var(--color-neutral-900)]';
const label = 'text-xs font-medium text-[var(--color-neutral-600)]';

export function NewNonMotorClaimDialog({ uid, dept, onCreated, onClose }: Props) {
  const [insuredName, setInsuredName] = useState('');
  const [insurerName, setInsurerName] = useState('');
  const [ourRef, setOurRef] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!insuredName.trim()) {
      setError('Insured name is required');
      return;
    }
    setBusy(true);
    setError('');
    try {
      onCreated(
        await createNonMotorClaim(uid, dept, {
          insuredName: insuredName.trim(),
          insurerName: insurerName.trim(),
          ourRef: ourRef.trim(),
        }),
      );
    } catch {
      setError('Could not create the claim. Check your connection and try again.');
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label="New claim"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-lg"
      >
        <h2 className="text-base font-medium text-[var(--color-neutral-900)]">New claim</h2>
        <div className="space-y-1.5">
          <label htmlFor="nm-insured" className={label}>Insured name *</label>
          <input id="nm-insured" className={field} value={insuredName} onChange={(e) => setInsuredName(e.target.value)} autoFocus aria-invalid={!!error} />
          {error && <p role="alert" className="text-xs text-[var(--color-status-danger)]">{error}</p>}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="nm-insurer" className={label}>Insurer</label>
          <input id="nm-insurer" list="nm-insurers" className={field} value={insurerName} onChange={(e) => setInsurerName(e.target.value)} />
          <datalist id="nm-insurers">{INSURERS.map((n) => <option key={n} value={n} />)}</datalist>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="nm-ref" className={label}>Our ref (optional)</label>
          <input id="nm-ref" className={field} value={ourRef} onChange={(e) => setOurRef(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Creating...' : 'Create claim'}</Button>
        </div>
      </form>
    </div>
  );
}
