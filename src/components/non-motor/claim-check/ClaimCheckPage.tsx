'use client';

import { useEffect, useState } from 'react';
import type { NonMotorClaim } from '@/types/non-motor';
import type { ClaimCheckRun } from '@/lib/non-motor/claim-check/types';
import { latestClaimCheck, saveClaimCheck } from '@/lib/non-motor/claim-check/repo';
import { FirstRunNotice } from './FirstRunNotice';
import { SiteNotes } from './SiteNotes';
import { GuidedSteps } from './GuidedSteps';
import { ReviewPanel } from './ReviewPanel';

const BTN = 'min-h-[44px] rounded-xl border border-border px-4 text-xs font-medium hover:bg-muted';

export function ClaimCheckPage({ uid, claim, setClaim }: {
  uid: string; claim: NonMotorClaim; setClaim: (c: NonMotorClaim) => void;
}) {
  const [run, setRun] = useState<ClaimCheckRun | null>(null);
  const [again, setAgain] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let live = true;
    latestClaimCheck(uid, claim.id)
      .then((r) => { if (live && r) setRun((cur) => cur ?? r); })
      .catch(() => { if (live) setMessage('Could not load your last check'); });
    return () => { live = false; };
  }, [uid, claim.id]);

  // The newest run is the current one; each call saves one run document and never merges.
  function keep(r: ClaimCheckRun) {
    setRun(r);
    setAgain(false);
    setMessage('');
    saveClaimCheck(uid, claim.id, r).catch(() => setMessage('Could not save this check — your changes are only on this screen'));
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 pb-8">
      <FirstRunNotice onAccept={() => undefined} />
      <h2 className="text-base font-semibold">Claim Check</h2>
      <p role="status" className="text-xs font-medium text-[var(--color-status-danger)]">{message}</p>
      <section aria-labelledby="cc-notes" className="space-y-2">
        <h3 id="cc-notes" className="text-sm font-semibold">Your site notes</h3>
        <SiteNotes notes={claim.siteNotes} onChange={(siteNotes) => setClaim({ ...claim, siteNotes })} />
      </section>
      {run && !again ? (
        <>
          <button type="button" className={BTN} onClick={() => setAgain(true)}>Run again</button>
          <ReviewPanel claim={claim} run={run} onClaim={setClaim} onRun={keep} />
        </>
      ) : (
        <GuidedSteps claim={claim} onRun={keep} />
      )}
    </div>
  );
}
