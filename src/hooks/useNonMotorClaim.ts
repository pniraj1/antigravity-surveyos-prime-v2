import { useCallback, useEffect, useRef, useState } from 'react';
import { getNonMotorClaim, saveNonMotorClaim } from '@/lib/non-motor/repo';
import type { NonMotorClaim } from '@/types/non-motor';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
const DEBOUNCE_MS = 1000;

export function useNonMotorClaim(uid: string | undefined, id: string) {
  const [claim, setLocal] = useState<NonMotorClaim | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [error, setError] = useState<unknown>(null);
  const latest = useRef<NonMotorClaim | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    setLoading(true);
    getNonMotorClaim(uid, id).then(
      (c) => { if (!cancelled) { latest.current = c; setLocal(c); setLoading(false); } },
      (e: unknown) => { if (!cancelled) { setError(e); setSaveState('error'); setLoading(false); } },
    );
    return () => { cancelled = true; };
  }, [uid, id]);

  const flush = useCallback(async () => {
    timer.current = null;
    const snapshot = latest.current;
    if (!uid || !snapshot) return;
    setSaveState('saving');
    try {
      const saved = await saveNonMotorClaim(uid, snapshot);
      // Keep local edits; only adopt the fresh updatedAt.
      if (latest.current) latest.current = { ...latest.current, updatedAt: saved.updatedAt };
      setLocal((cur) => (cur ? { ...cur, updatedAt: saved.updatedAt } : cur));
      setError(null);
      if (!timer.current) setSaveState('saved');
    } catch (e: unknown) {
      setError(e);
      setSaveState('error');
    }
  }, [uid]);

  const setClaim = useCallback((next: NonMotorClaim) => {
    latest.current = next;
    setLocal(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, DEBOUNCE_MS);
  }, [flush]);

  const retry = useCallback(() => { void flush(); }, [flush]);

  // Leaving the page must not drop an edit still waiting on the debounce.
  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
      void flush();
    }
  }, [flush]);

  return { claim, loading, setClaim, saveState, error, retry };
}
