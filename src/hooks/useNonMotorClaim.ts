import { useCallback, useEffect, useRef, useState } from 'react';
import { getNonMotorClaim, saveNonMotorClaim } from '@/lib/non-motor/repo';
import type { NonMotorClaim } from '@/types/non-motor';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
const DEBOUNCE_MS = 1000;
const SLOW_SAVE_MS = 10000;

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
  const dirty = useRef(false); // an edit is pending, saving, or failed to save
  const [slow, setSlow] = useState(false);
  const [online, setOnline] = useState(true);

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
      if (seq === saveSeq.current) { dirty.current = false; setError(null); setSaveState('saved'); }
    } catch (e: unknown) {
      if (seq === saveSeq.current) { setError(e); setSaveState('error'); }
    }
  }, [uid]);

  const setClaim = useCallback((next: NonMotorClaim) => {
    latest.current = next;
    setLocal(next);
    dirty.current = true;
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
    // Firestore setDoc never rejects offline, so warn whenever the edit is not confirmed saved.
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      flushPending();
      if (dirty.current) { e.preventDefault(); e.returnValue = ''; }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      flushPending();
    };
  }, [flush]);

  // Saving for more than 10 s, or offline while saving, means the edit is waiting on the connection.
  useEffect(() => {
    if (saveState !== 'saving') { setSlow(false); return; }
    const t = setTimeout(() => setSlow(true), SLOW_SAVE_MS);
    return () => clearTimeout(t);
  }, [saveState]);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine !== false);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => { window.removeEventListener('online', sync); window.removeEventListener('offline', sync); };
  }, []);

  const isDirty = saveState === 'saving' || saveState === 'error';
  const waitingForConnection = saveState === 'saving' && (!online || slow);
  return { claim, loading, loadError, reload, setClaim, saveState, error, retry, isDirty, waitingForConnection };
}
