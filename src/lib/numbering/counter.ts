// Shared per-firm report-number counter at users/{firmUid}/counters/{series}.
// Runtime imports only from firebase/firestore and ./next-number so `npx tsx` can run it.

import {
  deleteField,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  type Firestore,
  type Transaction,
} from 'firebase/firestore';
import { nextNumber, type CounterDoc, type Series } from './next-number';

const counterRef = (db: Firestore, firmUid: string, series: Series) =>
  doc(db, 'users', firmUid, 'counters', series);

/** Takes the next number atomically. Throws on no connection / permission denied (callers catch). */
export function takeNextNumber(
  db: Firestore,
  firmUid: string,
  series: Series,
  seed: string,
  year: number = new Date().getFullYear(),
  onTaken?: (tx: Transaction, value: string) => void | Promise<void>, // same transaction; runs before the counter write, so it may read (and throw to abort)
): Promise<string> {
  const ref = counterRef(db, firmUid, series);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const value = nextNumber(snap.data() as CounterDoc | undefined, seed, series, year);
    await onTaken?.(tx, value);
    tx.set(ref, { last: value, lastAt: serverTimestamp(), next: deleteField() }, { merge: true });
    return value;
  });
}

/** Sets the number the next take will return. */
export async function setNextNumber(db: Firestore, firmUid: string, series: Series, next: string): Promise<void> {
  await setDoc(counterRef(db, firmUid, series), { next }, { merge: true });
}

/** What the next take would return, without taking it. */
export async function peekNextNumber(db: Firestore, firmUid: string, series: Series, seed: string): Promise<string> {
  const snap = await getDoc(counterRef(db, firmUid, series));
  return nextNumber(snap.data() as CounterDoc | undefined, seed, series, new Date().getFullYear());
}

/** The raw counter doc (last / next / lastAt), or undefined when none exists yet. */
export async function readCounter(db: Firestore, firmUid: string, series: Series): Promise<CounterDoc | undefined> {
  const snap = await getDoc(counterRef(db, firmUid, series));
  return snap.data() as CounterDoc | undefined;
}
