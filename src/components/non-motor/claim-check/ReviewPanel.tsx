'use client';

import { useRef, useState } from 'react';
import type { NonMotorClaim } from '@/types/non-motor';
import type { ClaimCheckRun, Doubt, Suggestion } from '@/lib/non-motor/claim-check/types';
import { confirmSuggestion, insertDraft, needsConfirm } from '@/lib/non-motor/claim-check/apply';
import { isLockedSection } from '@/lib/non-motor/claim-check/locks';
import { FactsTable } from './FactsTable';
import { DoubtsList } from './DoubtsList';
import { DraftRow, LockedRow } from './DraftRow';

const BTN = 'min-h-[44px] rounded-xl border border-border px-4 text-xs font-medium hover:bg-muted';

function suggestionLines(s: Suggestion | null): string[] {
  return [
    `Origin: ${s?.origin ?? 'not clear'}`,
    `Loss: ${s?.loss ?? 'not clear'}`,
    `Outcome: ${s?.outcome ?? 'not clear'}`,
    `Evidence: ${s?.evidence || 'not clear'}`,
  ];
}

export function ReviewPanel({ claim, run, onClaim, onRun }: {
  claim: NonMotorClaim; run: ClaimCheckRun; onClaim: (c: NonMotorClaim) => void; onRun: (r: ClaimCheckRun) => void;
}) {
  const [message, setMessage] = useState('');
  const draftsHeading = useRef<HTMLHeadingElement>(null);
  const draftFor = (key: string) => run.drafts.find((d) => d.key === key);
  // Template order, not the order of the pasted answer.
  const rows = claim.sections.filter((s) => isLockedSection(s) || draftFor(s.key));

  function insert(key: string, title: string, text: string) {
    if (needsConfirm(claim, key) && !window.confirm(`${title} already has text. Replace it with this draft?`)) return;
    try {
      onClaim(insertDraft(claim, key, text));
      setMessage(`Inserted into ${title}`);
    } catch {
      setMessage(`Could not insert into ${title}`);
    }
  }

  function confirmType() {
    const s = run.suggestion;
    if (!s?.outcome) return;
    const next = confirmSuggestion(claim, s);
    if (next.ending !== claim.ending && claim.ending !== 'open'
      && !window.confirm(`This claim is already marked ${claim.ending}. Change it to ${next.ending}?`)) return;
    onClaim(next);
    setMessage(`Report type confirmed: ${next.ending}`);
  }

  const changeDoubt = (i: number, d: Doubt) => onRun({ ...run, doubts: run.doubts.map((x, j) => (j === i ? d : x)) });
  const drop = (key: string) => {
    draftsHeading.current?.focus(); // the dropped row unmounts; keep focus in the list
    dropDraft(key);
  };
  const dropDraft = (key: string) => onRun({ ...run, drafts: run.drafts.filter((d) => d.key !== key) });

  return (
    <div className="space-y-6">
      <p role="status" className="text-xs font-medium">{message}</p>

      <section aria-labelledby="cc-type" className="space-y-2">
        <h3 id="cc-type" className="text-sm font-semibold">Suggested report type</h3>
        <ul className="list-none p-0 text-sm">{suggestionLines(run.suggestion).map((l) => <li key={l}>{l}</li>)}</ul>
        <button type="button" className={BTN} disabled={!run.suggestion?.outcome} onClick={confirmType}>
          Confirm report type
        </button>
        <p className="text-xs">Nothing changes until you press the button.</p>
      </section>

      <section aria-labelledby="cc-doubts" className="space-y-2">
        <h3 id="cc-doubts" className="text-sm font-semibold">Doubts to check</h3>
        <DoubtsList doubts={run.doubts} onChange={changeDoubt} />
      </section>

      {run.questions.length > 0 && (
        <section aria-labelledby="cc-q" className="space-y-2">
          <h3 id="cc-q" className="text-sm font-semibold">Questions to ask the insured</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">{run.questions.map((q) => <li key={q}>{q}</li>)}</ul>
        </section>
      )}

      <FactsTable facts={run.facts} />

      <section aria-labelledby="cc-drafts" className="space-y-2">
        <h3 id="cc-drafts" ref={draftsHeading} tabIndex={-1} className="text-sm font-semibold">Drafts for your report</h3>
        <ul className="list-none space-y-3 p-0">
          {rows.map((s) => {
            const d = draftFor(s.key);
            return isLockedSection(s) || !d
              ? <LockedRow key={s.key} title={s.title} />
              : <DraftRow key={s.key} title={s.title} draft={d}
                  onInsert={(t) => insert(s.key, s.title, t)} onDrop={() => drop(s.key)} />;
          })}
        </ul>
      </section>
    </div>
  );
}
