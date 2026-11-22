import { useCallback, useEffect, useRef, useState } from 'react';
import { getNonMotorClaim, saveNonMotorClaim } from '@/lib/non-motor/repo';
import type { NonMotorClaim } from '@/types/non-motor';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
const DEBOUNCE_MS = 1000;

export function useNonMotorClaim(uid: string | undefined, id: string) {
  const [claim, setLocal] = useState<NonMotorClaim | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [loadTry, setLoadTry] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [error, setError] = useState<unknown>(null);
  const latest = useRef<NonMotorClaim | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveSeq = useRef(0);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    getNonMotorClaim(uid, id).then(
      (c) => { if (!cancelled) { latest.current = c; setLocal(c); setLoading(false); } },
      (e: unknown) => { if (!cancelled) { setLoadError(e); setLoading(false); } },
    );
    return () => { cancelled = true; };
  }, [uid, id, loadTry]);

  const flush = useCallback(async () => {
    timer.current = null;
    const snapshot = latest.current;
    if (!uid || !snapshot) return;
    const seq = ++saveSeq.current;
    setSaveState('saving');
    try {
      const saved = await saveNonMotorClaim(uid, snapshot);
      // Keep local edits; only adopt the fresh updatedAt.
      if (latest.current) latest.current = { ...latest.current, updatedAt: saved.updatedAt };
      setLocal((cur) => (cur ? { ...cur, updatedAt: saved.updatedAt } : cur));
      if (seq === saveSeq.current) { setError(null); setSaveState('saved'); }
    } catch (e: unknown) {
      if (seq === saveSeq.current) { setError(e); setSaveState('error'); }
    }
  }, [uid]);

  const setClaim = useCallback((next: NonMotorClaim) => {
    latest.current = next;
    setLocal(next);
    setSaveState('saving'); // unsaved until the debounced save resolves
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, DEBOUNCE_MS);
  }, [flush]);

  const retry = useCallback(() => { void flush(); }, [flush]);
  const reload = useCallback(() => setLoadTry((n) => n + 1), []);

  // Leaving the page or closing the tab must not drop an edit still waiting on the debounce.
  useEffect(() => {
    const flushPending = () => {
      if (!timer.current) return;
      clearTimeout(timer.current);
      void flush();
    };
    window.addEventListener('beforeunload', flushPending);
    return () => {
      window.removeEventListener('beforeunload', flushPending);
      flushPending();
    };
  }, [flush]);

  return { claim, loading, loadError, reload, setClaim, saveState, error, retry };
}
