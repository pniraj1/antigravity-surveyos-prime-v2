// Pure invoice numbering / GST rules of thumb. Relative/type-only imports so `npx tsx` can run it.

import type { CounterDoc } from '../numbering/next-number';

export function todayIST(now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

/** First day (1 April) of the Indian financial year containing a YYYY-MM-DD date. */
export function fyStart(date: string): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  return `${m >= 4 ? y : y - 1}-04-01`;
}

export function invoicePrompt(counter: CounterDoc | undefined, today: string): 'first' | 'new-fy' | null {
  if (counter?.next) return null;
  if (!counter?.last) return 'first';
  if (!counter.lastAt) return null;
  return todayIST(counter.lastAt.toDate()) < fyStart(today) ? 'new-fy' : null;
}

const bump = (s: string) => String((parseInt(s, 10) + 1) % 10 ** s.length).padStart(s.length, '0');

/** Year token (26-27 / 2026-27) moves up a year; the running number restarts at 1, same width. */
export function guessNewFyNumber(last: string): string {
  const year = /(?<!\d)(\d{2}|\d{4})-(\d{2})(?!\d)/.exec(last);
  const yStart = year?.index ?? -1;
  const yEnd = year ? yStart + year[0].length : -1;
  const target = [...last.matchAll(/\d+/g)]
    .filter(m => !(m.index! >= yStart && m.index! < yEnd))
    .pop();
  let out = last;
  // edit the later span first so earlier indexes stay valid
  if (target && year && target.index! > yStart) out = reset(out, target);
  if (year) out = out.slice(0, yStart) + `${bump(year[1])}-${bump(year[2])}` + out.slice(yEnd);
  if (target && !(year && target.index! > yStart)) out = reset(out, target);
  return out;
}

function reset(s: string, m: RegExpMatchArray): string {
  return s.slice(0, m.index!) + '1'.padStart(m[0].length, '0') + s.slice(m.index! + m[0].length);
}

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const gstinLooksValid = (gstin: string): boolean => GSTIN.test(gstin.trim().toUpperCase());

export function suggestGstMode(firmGstin: string, billToGstin: string): 'igst' | 'cgst-sgst' | null {
  if (!gstinLooksValid(firmGstin) || !gstinLooksValid(billToGstin)) return null;
  return firmGstin.trim().slice(0, 2) === billToGstin.trim().slice(0, 2) ? 'cgst-sgst' : 'igst';
}
