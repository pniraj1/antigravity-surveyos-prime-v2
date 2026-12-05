'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Play } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useClaimStore } from '@/stores/claim-store';
import type { ClaimData } from '@/types';
import { applyNotes, isEmptyNotesPlan, type Change } from '@/lib/scan-import/notes';
import {
  SPOT_COMPONENTS, appendTranscript, applySpokenDamage, planRecording, secondsAt,
  type MergeChoice, type RecordingPlan, type Walkround,
} from '@/lib/scan-import/walkround';
import { cacheRecording, listenTo, type PhoneRecording } from '@/lib/scan-import/walkround-read';
import { download } from '@/lib/scan-import/drive-source';

interface Props {
  /** The claim the recordings belong to; Apply refuses if another claim is open. */
  claimId: string;
  recordings: PhoneRecording[];
  onClose: () => void;
}

type ReadState = { kind: 'waiting' } | { kind: 'reading' } | { kind: 'error'; text: string } | { kind: 'ready'; result: Walkround };
type Choices = { picks: Record<string, boolean>; merge: Record<number, MergeChoice>; pick: Record<number, string> };

const NO_CHOICES: Choices = { picks: {}, merge: {}, pick: {} };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const cachedResult = (claimId: string, r: PhoneRecording) => {
  const c = useClaimStore.getState().currentClaim;
  const hit = c?.id === claimId ? c.scanImport?.recordings?.[r.sha256] : undefined;
  // An applied one keeps no transcript (it moved to siteNotes); an unapplied empty one is a bad read: read it again.
  return hit && (hit.appliedAt || hit.result?.transcript) ? hit : undefined;
};
const hasWork = (p: RecordingPlan, w: Walkround) =>
  !isEmptyNotesPlan(p.notes) || p.damage.add.length + p.damage.merge.length + p.damage.pick.length + p.unmapped.length > 0 || !!w.transcript;
const show = (c: Change, v: string) =>
  c.key === 'valuationDetails.isInsurable' && (v === 'true' || v === 'false') ? (v === 'true' ? 'yes' : 'no') : v || '(empty)';
const seg = (on: boolean) =>
  `min-h-[36px] px-3 text-xs ${on ? 'bg-primary text-primary-foreground' : 'bg-background text-foreground'} disabled:opacity-40`;

/** Reviews what the surveyor said in each walk-round recording. Reads (once, cached) with Gemini; nothing is written until Apply. */
export function RecordingReviewDialog({ claimId, recordings, onClose }: Props) {
  // Applied recordings never come back; the transcript is saved once.
  const todo = useMemo(() => recordings.filter((r) => !cachedResult(claimId, r)?.appliedAt), [claimId, recordings]);
  const [reads, setReads] = useState<Record<string, ReadState>>(() => Object.fromEntries(todo.map((r) => {
    const hit = cachedResult(claimId, r);
    return [r.sha256, hit ? { kind: 'ready', result: hit.result } : { kind: 'waiting' }];
  })));
  const [choices, setChoices] = useState<Record<string, Choices>>({});
  const claim = useClaimStore((s) => s.currentClaim);
  const audioRef = useRef<HTMLAudioElement>(null);
  const urls = useRef(new Map<string, string>());
  const started = useRef(false);
  const closed = useRef(false);
  const told = useRef(false);

  const read = async (r: PhoneRecording) => {
    setReads((s) => ({ ...s, [r.sha256]: { kind: 'reading' } }));
    try {
      const result = await listenTo(r);
      const { currentClaim, updateClaim } = useClaimStore.getState();
      if (currentClaim?.id === claimId) updateClaim(cacheRecording(currentClaim, r, result, new Date().toISOString()));
      setReads((s) => ({ ...s, [r.sha256]: { kind: 'ready', result } }));
    } catch (e) {
      setReads((s) => ({ ...s, [r.sha256]: { kind: 'error', text: e instanceof Error ? e.message : String(e) } }));
    }
  };

  // One call at a time, in order; cached recordings make no call.
  // Refs, not a local flag: StrictMode re-runs this effect and must not start a second (paid) call.
  useEffect(() => {
    closed.current = false;
    if (!started.current) {
      started.current = true;
      void (async () => {
        for (const r of todo) {
          if (closed.current) return;
          if (!cachedResult(claimId, r)) await read(r);
        }
      })();
    }
    const made = urls.current;
    return () => { closed.current = true; made.forEach((u) => URL.revokeObjectURL(u)); made.clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const plans = useMemo(() => {
    const out: Record<string, RecordingPlan> = {};
    if (claim?.id !== claimId) return out;
    for (const r of todo) {
      const st = reads[r.sha256];
      if (st?.kind === 'ready') out[r.sha256] = planRecording(claim, st.result);
    }
    return out;
  }, [claim, claimId, todo, reads]);

  const busy = todo.some((r) => ['waiting', 'reading'].includes(reads[r.sha256]?.kind ?? ''));
  const anyError = todo.some((r) => reads[r.sha256]?.kind === 'error');
  const worth = todo.filter((r) => {
    const st = reads[r.sha256];
    return st?.kind === 'ready' && plans[r.sha256] && hasWork(plans[r.sha256], st.result);
  });
  const nothingNew = !busy && !anyError && worth.length === 0;

  useEffect(() => {
    if (!nothingNew || told.current) return;
    told.current = true;
    // Read, nothing to apply: mark it applied so the next From Phone does not say this again.
    const { currentClaim, updateClaim } = useClaimStore.getState();
    const si = currentClaim?.id === claimId ? currentClaim.scanImport : undefined;
    if (si?.recordings) {
      const at = new Date().toISOString();
      const recs = { ...si.recordings };
      for (const r of todo) if (recs[r.sha256]) recs[r.sha256] = { ...recs[r.sha256], appliedAt: at };
      updateClaim({ scanImport: { ...si, recordings: recs } });
    }
    toast.info('Walk-round: nothing new');
    onClose();
  }, [nothingNew, onClose, claimId, todo]);

  const set = (sha: string, f: (c: Choices) => Choices) => setChoices((s) => ({ ...s, [sha]: f(s[sha] ?? NO_CHOICES) }));

  const play = async (r: PhoneRecording, at: string) => {
    const t = secondsAt(at);
    const audio = audioRef.current;
    if (t === null || !audio) return;
    try {
      let url = urls.current.get(r.sha256);
      if (!url) {
        const blob = r.blob ?? (r.driveId ? await download(r.driveId) : null);
        if (!blob) return;
        url = URL.createObjectURL(blob);
        urls.current.set(r.sha256, url);
      }
      if (audio.src !== url) {
        audio.src = url;
        await new Promise((ok, fail) => {
          audio.addEventListener('loadedmetadata', ok, { once: true });
          audio.addEventListener('error', () => fail(new Error('the file would not open')), { once: true });
        });
      }
      audio.currentTime = t;
      await audio.play();
    } catch (e) {
      toast.error(`Could not play ${r.name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const apply = () => {
    const { currentClaim, updateClaim } = useClaimStore.getState();
    if (currentClaim?.id !== claimId) {
      toast.error('Another claim is open. The walk-round was not applied.');
      onClose();
      return;
    }
    // ponytail: two recordings filling the same field → the later one wins; rare (one walk-round per visit).
    let acc: ClaimData = currentClaim;
    let patch: Partial<ClaimData> = {};
    const appliedAt = new Date().toISOString();
    for (const r of worth) {
      const st = reads[r.sha256];
      const plan = plans[r.sha256];
      if (st?.kind !== 'ready') continue;
      const c = choices[r.sha256] ?? NO_CHOICES;
      const date = r.recordedAt.slice(0, 10) || appliedAt.slice(0, 10);
      const u: Partial<ClaimData> = {
        ...applyNotes(acc, plan.notes, c.picks),
        ...applySpokenDamage(acc, plan.damage, { merge: c.merge, pick: c.pick }),
        ...(st.result.transcript ? { siteNotes: appendTranscript(acc.siteNotes, r.number, date, st.result.transcript) } : {}),
      };
      acc = { ...acc, ...u };
      patch = { ...patch, ...u };
    }
    const si = acc.scanImport;
    const recs = { ...si?.recordings };
    // The transcript now lives in siteNotes: drop it from the cache to keep the claim doc small.
    for (const r of worth) if (recs[r.sha256]) recs[r.sha256] = { ...recs[r.sha256], appliedAt, result: { ...recs[r.sha256].result, transcript: '' } };
    updateClaim({ ...patch, scanImport: { at: si?.at ?? '', decided: si?.decided ?? {}, recordings: recs } });
    toast.success('Walk-round applied.');
    onClose();
  };

  if (nothingNew) return null;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>From recording</DialogTitle>
        </DialogHeader>
        <audio ref={audioRef} className="hidden" />

        {todo.map((r) => {
          const st = reads[r.sha256];
          const plan = plans[r.sha256];
          const canPlay = !!(r.blob || r.driveId);
          const heard = (words?: string, at?: string) => (
            <span className="inline-flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              {words && <span>“{words}”</span>}
              {canPlay && at !== undefined && secondsAt(at) !== null && (
                <button type="button" aria-label={`Play ${r.name} from ${at}`} onClick={() => void play(r, at)}
                  className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded border border-border">
                  <Play size={12} />
                </button>
              )}
            </span>
          );
          const ev = (key: string) => plan?.evidence[key];
          const c = choices[r.sha256] ?? NO_CHOICES;

          return (
            <div key={r.sha256} className="space-y-3">
              {todo.length > 1 && <h3 className="text-sm font-semibold">{r.name.replace(/\.m4a$/, '')}</h3>}

              {(st?.kind === 'waiting' || st?.kind === 'reading') && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 size={14} className="animate-spin" />
                  {st.kind === 'reading' ? `Listening to Walk-round ${r.number} (${mmss(r.seconds)})…` : `Walk-round ${r.number} waits its turn…`}
                </div>
              )}

              {st?.kind === 'error' && (
                <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
                  <div className="font-medium">Recording not read yet</div>
                  <div className="text-xs">{st.text}</div>
                  <button type="button" onClick={() => void read(r)} className="min-h-[36px] rounded-md border border-border bg-background px-3 text-xs">
                    Read now
                  </button>
                </div>
              )}

              {st?.kind === 'ready' && st.result.transcript && (
                <p className="text-xs text-muted-foreground">On Apply, what was said is added to Walk-round notes on Claim Details.</p>
              )}

              {plan && plan.notes.fill.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-sm font-medium">Will fill</h4>
                  {plan.notes.fill.map((ch) => (
                    <label key={ch.key} className="flex items-start gap-2 rounded-md border border-border p-2 text-sm">
                      <input type="checkbox" className="mt-1" checked={c.picks[ch.key] !== false}
                        onChange={(e) => set(r.sha256, (x) => ({ ...x, picks: { ...x.picks, [ch.key]: e.target.checked } }))} />
                      <span className="space-y-1">
                        <span className="block"><span className="font-medium">{ch.label}:</span> {show(ch, ch.phone)}</span>
                        {heard(ev(ch.key)?.evidence, ev(ch.key)?.at)}
                      </span>
                    </label>
                  ))}
                </section>
              )}

              {plan && plan.notes.differ.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-sm font-medium">Phone notes differ</h4>
                  {plan.notes.differ.map((ch) => (
                    <div key={ch.key} className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
                      <div className="font-medium">{ch.label}</div>
                      <div className="text-xs">Prime: “{show(ch, ch.prime)}” · Phone: “{show(ch, ch.phone)}”</div>
                      {heard(ev(ch.key)?.evidence, ev(ch.key)?.at)}
                      {!ch.writable && <div className="text-xs">The spoken value can&apos;t be used here. Edit it by hand if it is right.</div>}
                      <div className="inline-flex overflow-hidden rounded-md border border-border">
                        <button type="button" className={seg(c.picks[ch.key] !== true)}
                          onClick={() => set(r.sha256, (x) => ({ ...x, picks: { ...x.picks, [ch.key]: false } }))}>Keep Prime</button>
                        <button type="button" className={seg(c.picks[ch.key] === true)} disabled={!ch.writable}
                          onClick={() => set(r.sha256, (x) => ({ ...x, picks: { ...x.picks, [ch.key]: true } }))}>Use phone</button>
                      </div>
                    </div>
                  ))}
                </section>
              )}

              {plan && plan.damage.add.length + plan.damage.merge.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-sm font-medium">Damage rows</h4>
                  {plan.damage.add.map((d, i) => (
                    <div key={`a${i}`} className="space-y-1 rounded-md border border-border p-2 text-sm">
                      <div>New row: <span className="font-medium">{d.component}</span> — {d.damage}</div>
                      {heard(d.evidence, d.at)}
                    </div>
                  ))}
                  {plan.damage.merge.map((m, i) => {
                    const choice = c.merge[i] ?? 'merge';
                    const opt = (v: MergeChoice, label: string) => (
                      <button type="button" className={seg(choice === v)}
                        onClick={() => set(r.sha256, (x) => ({ ...x, merge: { ...x.merge, [i]: v } }))}>{label}</button>
                    );
                    return (
                      <div key={`m${i}`} className="space-y-2 rounded-md border border-border p-2 text-sm">
                        <div className="font-medium">{m.spoken.component}</div>
                        <div className="text-xs">{m.current}; {m.spoken.damage}</div>
                        {heard(m.spoken.evidence, m.spoken.at)}
                        <div className="inline-flex overflow-hidden rounded-md border border-border">
                          {opt('merge', 'Add to existing row')}{opt('new', 'New row')}{opt('skip', 'Skip')}
                        </div>
                      </div>
                    );
                  })}
                </section>
              )}

              {plan && plan.damage.pick.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-sm font-medium">Pick a section</h4>
                  {plan.damage.pick.map((d, i) => (
                    <div key={`p${i}`} className="space-y-2 rounded-md border border-border p-2 text-sm">
                      <div>{d.damage}</div>
                      {heard(d.evidence, d.at)}
                      <select className="min-h-[36px] w-full rounded-md border border-border bg-background px-2 text-sm"
                        aria-label={`Section for ${d.damage}`} value={c.pick[i] ?? ''}
                        onChange={(e) => set(r.sha256, (x) => ({ ...x, pick: { ...x.pick, [i]: e.target.value } }))}>
                        <option value="">Not added</option>
                        {[...d.candidates, ...SPOT_COMPONENTS.filter((s) => !d.candidates.includes(s))].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </section>
              )}

              {plan && plan.notes.rows.parts.length + plan.notes.rows.partConditions.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-sm font-medium">Parts</h4>
                  {plan.notes.rows.parts.map((p, i) => (
                    <div key={`n${i}`} className="rounded-md border border-border p-2 text-sm">{p.component}{p.condition ? ` — ${p.condition}` : ''}</div>
                  ))}
                  {plan.notes.rows.partConditions.map((p) => (
                    <div key={p.id} className="rounded-md border border-border p-2 text-sm">
                      {claim?.valuationDetails?.panelRows?.find((x) => x.id === p.id)?.component ?? 'part'} — {p.condition}
                    </div>
                  ))}
                </section>
              )}

              {plan && plan.unmapped.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-sm font-medium">Couldn&apos;t place</h4>
                  {plan.unmapped.map((u, i) => (
                    <div key={`u${i}`} className="flex items-start justify-between gap-2 rounded-md border border-border p-2 text-sm">
                      <span className="space-y-1">
                        <span className="block">{u.text}</span>
                        {heard(undefined, u.at)}
                      </span>
                      <button type="button" className="min-h-[32px] rounded-md border border-border px-2 text-xs"
                        onClick={() => navigator.clipboard?.writeText(u.text).then(() => toast.success('Copied'), () => toast.error('Could not copy'))}>
                        Copy
                      </button>
                    </div>
                  ))}
                </section>
              )}
            </div>
          );
        })}

        <DialogFooter className="gap-2">
          <button type="button" onClick={onClose} className="min-h-[44px] rounded-md border border-border px-4 text-sm">
            Cancel
          </button>
          <button type="button" onClick={apply} disabled={busy || worth.length === 0}
            className="min-h-[44px] rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
            Apply
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
