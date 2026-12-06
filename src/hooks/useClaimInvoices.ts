import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/auth-store';
import { latestLive, watchClaimInvoices } from '@/lib/invoices/repo';
import type { InvoiceDoc } from '@/types/invoice';

export function useClaimInvoices(claimId: string | null): { invoices: InvoiceDoc[]; live: InvoiceDoc | null; error: boolean } {
  const firmUid = useAuthStore(s => s.activeWorkspaceUid);
  const [invoices, setInvoices] = useState<InvoiceDoc[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    setInvoices([]); setError(false);
    if (!firmUid || !claimId) return;
    return watchClaimInvoices(db, firmUid, claimId, setInvoices, () => setError(true));
  }, [firmUid, claimId]);

  return { invoices, live: latestLive(invoices), error };
}
