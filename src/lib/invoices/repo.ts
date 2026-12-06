// Invoice records at users/{firmUid}/invoices/{autoId}.
// Runtime imports only from firebase/firestore and relative paths so `npx tsx` can run it.

import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { takeNextNumber } from '../numbering/counter';
import type { BillTo, InvoiceAmounts, InvoiceDoc, InvoiceDraft } from '../../types/invoice';

const col = (db: Firestore, firmUid: string) => collection(db, 'users', firmUid, 'invoices');
export const invoiceNumberKey = (number: string): string => number.replace(/\//g, '_');
const nowISO = () => new Date().toISOString();
const asInvoice = (d: { id: string; data(): unknown }): InvoiceDoc => ({ ...(d.data() as Omit<InvoiceDoc, 'id'>), id: d.id });

/** Takes the next invoice number and creates the record in the same transaction. */
export async function issueInvoice(db: Firestore, firmUid: string, draft: InvoiceDraft): Promise<InvoiceDoc> {
  const ref = doc(col(db, firmUid));
  let created!: InvoiceDoc;
  await takeNextNumber(db, firmUid, 'invoice', '', undefined, async (tx, number) => {
    // A marker per number: the one guarantee a number is never used twice (even after the counter is reset).
    const numberKey = invoiceNumberKey(number);
    const markerRef = doc(db, 'users', firmUid, 'invoiceNumbers', numberKey);
    if ((await tx.get(markerRef)).exists()) {
      throw Object.assign(new Error(`Invoice number ${number} is already used`), { code: 'duplicate-number', number });
    }
    created = {
      ...draft,
      id: ref.id,
      number,
      numberKey,
      status: 'issued',
      history: [{ by: draft.issuedBy, at: nowISO(), what: 'issued' }],
    };
    const { id: _id, ...data } = created;
    tx.set(markerRef, { number, invoiceId: ref.id });
    tx.set(ref, data);
  });
  return created;
}

export async function cancelInvoice(db: Firestore, firmUid: string, inv: InvoiceDoc, by: string, reason?: string): Promise<void> {
  await updateDoc(doc(col(db, firmUid), inv.id), {
    status: 'cancelled',
    ...(reason ? { cancelReason: reason } : {}),
    history: arrayUnion({ by, at: nowISO(), what: 'cancelled' }),
  });
}

export async function setInvoiceDate(db: Firestore, firmUid: string, inv: InvoiceDoc, date: string, by: string): Promise<void> {
  await updateDoc(doc(col(db, firmUid), inv.id), {
    date,
    history: arrayUnion({ by, at: nowISO(), what: `date ${inv.date} → ${date}` }),
  });
}

/** What differs between the record and what is about to print; null when nothing. */
export function snapshotChanges(inv: InvoiceDoc, amounts: InvoiceAmounts, billTo: BillTo): string | null {
  const parts: string[] = [];
  for (const k of ['taxable', 'cgst', 'sgst', 'igst', 'total'] as const) {
    if (inv[k] !== amounts[k]) parts.push(`${k} ${inv[k]} → ${amounts[k]}`);
  }
  if (inv.billTo.office !== billTo.office || inv.billTo.address !== billTo.address || inv.billTo.gstin !== billTo.gstin) {
    parts.push('billTo');
  }
  return parts.length ? parts.join('; ') : null;
}

export async function refreshInvoiceOnPrint(
  db: Firestore, firmUid: string, inv: InvoiceDoc, amounts: InvoiceAmounts, billTo: BillTo, by: string,
): Promise<void> {
  const what = snapshotChanges(inv, amounts, billTo);
  if (!what) return;
  await updateDoc(doc(col(db, firmUid), inv.id), {
    ...amounts,
    billTo,
    history: arrayUnion({ by, at: nowISO(), what: `refreshed on print: ${what}` }),
  });
}

export function latestLive(list: InvoiceDoc[]): InvoiceDoc | null {
  const live = list.filter((i) => i.status === 'issued');
  if (!live.length) return null;
  return live.reduce((a, b) => (b.number.localeCompare(a.number, undefined, { numeric: true }) > 0 ? b : a));
}

function sortDesc(list: InvoiceDoc[]): InvoiceDoc[] {
  return [...list].sort((a, b) => b.number.localeCompare(a.number, undefined, { numeric: true }));
}

export function watchClaimInvoices(
  db: Firestore, firmUid: string, claimId: string, cb: (list: InvoiceDoc[]) => void, onError: (e: unknown) => void,
): () => void {
  return onSnapshot(query(col(db, firmUid), where('claimId', '==', claimId)),
    (s) => cb(sortDesc(s.docs.map(asInvoice))), onError);
}

export function watchInvoicesInRange(
  db: Firestore, firmUid: string, from: string, to: string, cb: (list: InvoiceDoc[]) => void, onError: (e: unknown) => void,
): () => void {
  return onSnapshot(query(col(db, firmUid), where('date', '>=', from), where('date', '<=', to)),
    (s) => cb(sortDesc(s.docs.map(asInvoice))), onError);
}

const billToRef = (db: Firestore, firmUid: string) => doc(db, 'users', firmUid, 'settings', 'billTo');
const billToKey = (insurer: string) => insurer.trim().toLowerCase();

export async function getRememberedBillTo(db: Firestore, firmUid: string, insurer: string): Promise<BillTo | null> {
  if (!billToKey(insurer)) return null;
  const snap = await getDoc(billToRef(db, firmUid));
  return ((snap.data() ?? {}) as Record<string, BillTo>)[billToKey(insurer)] ?? null;
}

export async function rememberBillTo(db: Firestore, firmUid: string, insurer: string, billTo: BillTo): Promise<void> {
  if (!billToKey(insurer)) return; // Firestore rejects an empty map key
  await setDoc(billToRef(db, firmUid), { [billToKey(insurer)]: billTo }, { merge: true });
}
