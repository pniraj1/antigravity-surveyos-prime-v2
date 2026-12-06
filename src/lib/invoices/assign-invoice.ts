import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/auth-store';
import { issueInvoice } from './repo';
import { todayIST } from './invoice-rules';
import type { InvoiceDoc, InvoiceDraft } from '@/types/invoice';

/** Takes the next invoice number and records the invoice. Null (with a toast) if it can't. */
export async function assignInvoice(
  draft: Omit<InvoiceDraft, 'issuedBy' | 'date'>,
  onDuplicate?: () => void,
): Promise<InvoiceDoc | null> {
  const { activeWorkspaceUid: firmUid, user } = useAuthStore.getState();
  if (!firmUid) {
    toast.error('Sign in to assign the number');
    return null;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    toast.error('Needs a connection to assign the invoice number');
    return null;
  }
  try {
    return await issueInvoice(db, firmUid, { ...draft, issuedBy: user?.email ?? '', date: todayIST() });
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === 'duplicate-number') {
      const used = /Invoice number (.+) is already used/.exec((e as Error).message)?.[1] ?? 'That number';
      toast.error(`${used} is already used — enter a later invoice number`);
      onDuplicate?.();
    } else {
      toast.error(
        code === 'permission-denied'
          ? 'Not allowed to assign the invoice number — check your subscription or team access'
          : 'Needs a connection to assign the invoice number',
      );
    }
    return null;
  }
}
