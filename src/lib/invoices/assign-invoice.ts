import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/auth-store';
import { issueInvoice } from './repo';
import { todayIST } from './invoice-rules';
import type { InvoiceDoc, InvoiceDraft } from '@/types/invoice';

/** One code -> message mapping for every step of assigning a number. */
export function assignErrorMessage(e: unknown): string {
  const { code, number } = (e ?? {}) as { code?: string; number?: string };
  if (code === 'duplicate-number') return `${number ?? 'That number'} is already used — enter a later invoice number`;
  if (code === 'permission-denied') return 'Not allowed to assign the invoice number — check your subscription or team access';
  return 'Needs a connection to assign the invoice number';
}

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
    toast.error(assignErrorMessage(e));
    if ((e as { code?: string })?.code === 'duplicate-number') onDuplicate?.();
    return null;
  }
}
