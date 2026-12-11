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
  // The run belongs to one claim; a run held for another claim is never shown or saved.
  const scope = `${uid}/${claim.id}`;
  const [held, setHeld] = useState<{ scope: string; run: ClaimCheckRun } | null>(null);
  const run = held?.scope === scope ? held.run : null;
  // Screen state is tagged with its claim too, so it resets by itself when the claim changes.
  const [againFor, setAgainFor] = useState('');
  const [note, setNote] = useState({ scope: '', text: '' });
  const again = againFor === scope;
  const message = note.scope === scope ? note.text : '';
  const setMessage = (text: string) => setNote({ scope, text });

  useEffect(() => {
    let live = true;
    latestClaimCheck(uid, claim.id)
      .then((r) => { if (live && r) setHeld((cur) => (cur?.scope === scope ? cur : { scope, run: r })); })
      .catch(() => { if (live) setNote({ scope, text: 'Could not load your last check' }); });
    return () => { live = false; };
  }, [uid, claim.id, scope]);

  // The newest run is the current one; each call saves one run document and never merges.
  function keep(r: ClaimCheckRun) {
    setHeld({ scope, run: r });
    setAgainFor('');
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
          <button type="button" className={BTN} onClick={() => setAgainFor(scope)}>Run again</button>
          <ReviewPanel claim={claim} run={run} onClaim={setClaim} onRun={keep} />
        </>
      ) : (
        <>
          {run && <button type="button" className={BTN} onClick={() => setAgainFor('')}>Back to last check</button>}
          <GuidedSteps claim={claim} onRun={keep} />
        </>
      )}
    </div>
  );
}
