'use client';

import { useId, useState } from 'react';
import type { Doubt } from '@/lib/non-motor/claim-check/types';
import { cellInput } from '../report/ui';

function DoubtItem({ doubt, onChange }: { doubt: Doubt; onChange: (d: Doubt) => void }) {
  const id = useId();
  const [note, setNote] = useState(doubt.note);
  return (
    <li className="space-y-2 rounded-xl border border-border p-3">
      <div className="flex items-start gap-2">
        <input id={`${id}-t`} type="checkbox" checked={doubt.done} className="mt-0.5 h-5 w-5 shrink-0"
          onChange={(e) => onChange({ ...doubt, note, done: e.target.checked })} />
        <label htmlFor={`${id}-t`} className="text-sm">
          <span className="font-medium">Doubt {doubt.n}:</span> {doubt.text}
          {doubt.factIds.length > 0 && <span className="text-xs"> (facts {doubt.factIds.join(', ')})</span>}
        </label>
      </div>
      <label htmlFor={`${id}-n`} className="block text-xs font-medium">Your note on doubt {doubt.n}</label>
      <textarea id={`${id}-n`} rows={2} className={cellInput} value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => { if (note !== doubt.note) onChange({ ...doubt, note }); }} />
    </li>
  );
}

export function DoubtsList({ doubts, onChange }: { doubts: Doubt[]; onChange: (i: number, d: Doubt) => void }) {
  if (doubts.length === 0) return <p className="text-xs">No doubts raised.</p>;
  return (
    <ul className="list-none space-y-3 p-0">
      {doubts.map((d, i) => <DoubtItem key={i} doubt={d} onChange={(x) => onChange(i, x)} />)}
    </ul>
  );
}
