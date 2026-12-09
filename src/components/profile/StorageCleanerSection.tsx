'use client';

import { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { HardDrive, Trash2, RefreshCw, CheckCircle2, AlertCircle, ImageDown } from 'lucide-react';
import {
  getStorageUsageSummary,
  getStorageSizes,
  clearDriveQueue,
  clearRecoveredClaims,
  type StorageSummary,
  type StorageSizes,
} from '@/lib/storage/indexeddb';
import { shrinkOldPhotos, findOldDatabases, deleteDatabase } from '@/lib/storage/cleanup';

const toMB = (bytes: number) => (bytes / (1024 * 1024)).toLocaleString('en-IN', { maximumFractionDigits: bytes < 10 * 1024 * 1024 ? 1 : 0 });
const errMsg = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

export function StorageCleanerSection() {
  const [summary, setSummary] = useState<StorageSummary | null>(null);
  const [sizes, setSizes] = useState<StorageSizes | null>(null);
  const [browser, setBrowser] = useState<{ usage: number; quota: number } | null>(null);
  const [oldDbs, setOldDbs] = useState<string[]>([]);
  const [shrinkStatus, setShrinkStatus] = useState<string | null>(null);
  const [removingOld, setRemovingOld] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getStorageUsageSummary();
      setSummary(data);
      setSizes(await getStorageSizes());
      setOldDbs(await findOldDatabases());
      const est = await navigator.storage?.estimate?.();
      setBrowser(est?.usage != null && est.quota ? { usage: est.usage, quota: est.quota } : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read storage data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleCleanUp = async () => {
    setCleaning(true);
    try {
      const mb = summary ? (summary.driveQueueBytes / (1024 * 1024)).toFixed(2) : '0.00';
      await clearDriveQueue();
      await clearRecoveredClaims();
      toast.success(`Cleaned up ${mb} MB of cached queue items and recovery snapshots.`);
      await fetchSummary();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to clean storage';
      toast.error(msg);
    } finally {
      setCleaning(false);
    }
  };

  const handleShrink = async () => {
    setShrinkStatus('Starting…');
    try {
      const r = await shrinkOldPhotos((done, total) => setShrinkStatus(`Shrinking ${done} of ${total}…`));
      const skipped = r.skippedOpen ? ' The open claim was skipped — close it and run again to shrink its photos too.' : '';
      toast.success(r.shrunk ? `Shrunk ${r.shrunk} photos, freed about ${toMB(r.savedBytes)} MB.${skipped}` : `No old photos to shrink.${skipped}`);
    } catch (err) {
      toast.error(`Could not shrink photos: ${errMsg(err, 'unknown error')}`);
    } finally {
      setShrinkStatus(null);
      await fetchSummary();
    }
  };

  const handleRemoveOld = async () => {
    const ok = window.confirm(
      `Remove ${oldDbs.length} old ${oldDbs.length === 1 ? 'database' : 'databases'} from this browser?\n\n` +
        'Any claims in them that were never uploaded to the cloud will be lost from this browser. Your current claims are not touched.',
    );
    if (!ok) return;
    setRemovingOld(true);
    try {
      for (const name of oldDbs) await deleteDatabase(name);
      toast.success('Old data removed.');
    } catch (err) {
      toast.error(`Could not remove old data: ${errMsg(err, 'unknown error')}`);
    } finally {
      setRemovingOld(false);
      await fetchSummary();
    }
  };

  const queueMB = summary ? toMB(summary.driveQueueBytes) : '0';
  const hasCleanableItems = summary ? summary.driveQueueCount > 0 || summary.recoveredClaimsCount > 0 : false;

  return (
    <div className="rounded-2xl overflow-hidden bg-card border border-border">
      {/* Header */}
      <div className="px-6 py-4 flex items-center justify-between border-b border-border" style={{ background: 'var(--color-neutral-100)' }}>
        <div className="flex items-center gap-2">
          <HardDrive size={14} className="text-primary" />
          <span className="text-sm font-medium text-foreground">Browser Storage &amp; Memory</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: 'var(--color-neutral-100)', color: 'var(--color-neutral-600)', border: '1px solid var(--color-neutral-200)' }}>
            IndexedDB
          </span>
        </div>
        <button
          onClick={fetchSummary}
          disabled={loading}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
          title="Refresh storage statistics"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="p-5 space-y-4">
        {/* Error message if reading storage fails */}
        {error && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-status-danger-tint border border-status-danger/15">
            <AlertCircle size={14} className="text-status-danger flex-shrink-0" />
            <span className="text-xs font-medium text-status-danger">{error}</span>
          </div>
        )}

        {browser && (
          <div className="text-xs text-muted-foreground">
            This browser: <strong className="text-foreground">{toMB(browser.usage)} MB used</strong> of {toMB(browser.quota)} MB
          </div>
        )}

        {/* 3 Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Saved Claims */}
          <div className="rounded-xl p-3 border border-border" style={{ background: 'var(--color-neutral-50)' }}>
            <div className="text-[9px] font-medium uppercase tracking-[0.18em] mb-1 text-muted-foreground">
              Saved Claims
            </div>
            <div className="text-sm font-medium text-foreground">
              {summary !== null ? `${summary.claimsCount} claims${sizes ? ` (${toMB(sizes.claimsBytes)} MB)` : ''}` : '—'}
            </div>
            <div className="text-[10px] text-muted-foreground mt-0.5">
              {sizes && sizes.pngPhotoBytes > 0 ? `${toMB(sizes.pngPhotoBytes)} MB of this is old large photos` : 'Active reports in database'}
            </div>
          </div>

          {/* Pending Drive Queue */}
          <div className="rounded-xl p-3 border border-border" style={{ background: 'var(--color-neutral-50)' }}>
            <div className="text-[9px] font-medium uppercase tracking-[0.18em] mb-1 text-muted-foreground">
              Pending Drive Queue
            </div>
            <div className="text-sm font-medium text-foreground">
              {summary !== null ? `${summary.driveQueueCount} files (${queueMB} MB)` : '—'}
            </div>
            <div className="text-[10px] text-muted-foreground mt-0.5">
              Queued upload files
            </div>
          </div>

          {/* Recovery Snapshots */}
          <div className="rounded-xl p-3 border border-border" style={{ background: 'var(--color-neutral-50)' }}>
            <div className="text-[9px] font-medium uppercase tracking-[0.18em] mb-1 text-muted-foreground">
              Recovery Snapshots
            </div>
            <div className="text-sm font-medium text-foreground">
              {summary !== null ? `${summary.recoveredClaimsCount} snapshots${sizes ? ` (${toMB(sizes.recoveredBytes)} MB)` : ''}` : '—'}
            </div>
            <div className="text-[10px] text-muted-foreground mt-0.5">
              Superseded backup clones
            </div>
          </div>
        </div>

        {/* Reassuring copy box */}
        <div className="flex items-start gap-3 p-3.5 rounded-xl border border-border" style={{ background: 'var(--color-neutral-50)' }}>
          <CheckCircle2 size={15} className="text-status-success flex-shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Safe cleanup:</strong> This action clears stuck background upload queues and superseded recovery snapshots to prevent browser storage quota errors. Your active saved claims and reports are <strong className="text-foreground">never deleted</strong>.
          </p>
        </div>

        {/* Action Row */}
        <div className="flex items-center justify-between pt-1">
          <div className="text-xs text-muted-foreground">
            {hasCleanableItems
              ? `${summary?.driveQueueCount ?? 0} queued files and ${summary?.recoveredClaimsCount ?? 0} snapshots can be safely cleared.`
              : 'IndexedDB cache is clean.'}
          </div>
          <button
            onClick={handleCleanUp}
            disabled={cleaning || loading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all shadow-sm disabled:opacity-50"
            style={{
              background: 'var(--color-status-danger-tint, #fee2e2)',
              color: 'var(--color-status-danger, #ef4444)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              cursor: cleaning || loading ? 'not-allowed' : 'pointer',
            }}
          >
            {cleaning ? (
              <RefreshCw size={13} className="animate-spin" />
            ) : (
              <Trash2 size={13} />
            )}
            <span>{cleaning ? 'Cleaning…' : 'Clean Up Storage'}</span>
          </button>
        </div>

        {/* Shrink old photos */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
          <div className="text-xs text-muted-foreground">
            Photos added before 29 Oct 2026 were saved large. Shrinking re-saves them smaller here; the photo on Drive is not touched.
          </div>
          <button
            onClick={handleShrink}
            disabled={shrinkStatus !== null || loading}
            className="flex flex-shrink-0 items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all shadow-sm disabled:opacity-50"
            style={{ background: 'var(--color-neutral-50)', color: 'var(--color-neutral-900)', border: '1px solid var(--color-neutral-200)' }}
          >
            {shrinkStatus ? <RefreshCw size={13} className="animate-spin" /> : <ImageDown size={13} />}
            <span>{shrinkStatus ?? 'Shrink old photos'}</span>
          </button>
        </div>

        {/* Old databases from other sign-ins */}
        {oldDbs.length > 0 && (
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
            <div className="text-xs text-muted-foreground">
              {oldDbs.length} old {oldDbs.length === 1 ? 'database' : 'databases'} from earlier versions or other sign-ins.
            </div>
            <button
              onClick={handleRemoveOld}
              disabled={removingOld || loading}
              className="flex flex-shrink-0 items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all shadow-sm disabled:opacity-50"
              style={{
                background: 'var(--color-status-danger-tint, #fee2e2)',
                color: 'var(--color-status-danger, #ef4444)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
              }}
            >
              {removingOld ? <RefreshCw size={13} className="animate-spin" /> : <Trash2 size={13} />}
              <span>{removingOld ? 'Removing…' : 'Remove old data from other sign-ins'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
