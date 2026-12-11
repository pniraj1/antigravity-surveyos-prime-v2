'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { DraftSection } from '@/lib/non-motor/claim-check/types';
import { cellInput } from '../report/ui';

const BTN = 'min-h-[44px] rounded-xl border border-border px-4 text-xs font-medium hover:bg-muted';

// Fact IDs are for the review screen only; they never go into the report.
const CITATION_RE = /\s*\[[^\]]*F\d+[^\]]*\]/g;
export const stripCitations = (t: string): string => t.replace(CITATION_RE, '').replace(/ {2,}/g, ' ').trim();

export const okText = (d: DraftSection): string =>
  stripCitations(d.sentences.filter((s) => s.status === 'ok').map((s) => s.text).join(' '));

/** Yours: the surveyor writes this section; no draft text, no Insert. */
export function LockedRow({ title }: { title: string }) {
  return (
    <li className="rounded-xl border border-border p-3">
      <h4 className="text-sm font-semibold">{title}</h4>
      <p className="text-xs">Yours — write this yourself</p>
    </li>
  );
}

export function DraftRow({ title, draft, onInsert, onDrop }: {
  title: string; draft: DraftSection; onInsert: (text: string) => void; onDrop: () => void;
}) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const base = okText(draft);
  const editBtn = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  // Closing the editor removes the clicked button; hand focus back to Edit.
  useEffect(() => {
    if (wasEditing.current && !editing) editBtn.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  return (
    <li className="space-y-2 rounded-xl border border-border p-3">
      <h4 className="text-sm font-semibold">{title}</h4>
      <ul className="list-none space-y-1 p-0 text-sm">
        {draft.sentences.map((s, i) => (
          <li key={i}>
            {s.status === 'ok' ? s.text : (
              <>
                <span className="line-through">{s.text}</span>{' '}
                <span className="text-xs font-medium text-amber-700">
                  {s.status === 'flagged' ? 'Check this, not inserted' : 'Withheld, not inserted'}: {s.reason ?? 'no reason given'}
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <div className="space-y-2">
          <label htmlFor={`${id}-e`} className="block text-xs font-medium">Edit the text for {title}</label>
          <textarea id={`${id}-e`} rows={5} className={cellInput} aria-describedby={`${id}-u`}
            value={text} onChange={(e) => setText(e.target.value)} />
          <p id={`${id}-u`} className="text-xs">Your edited text is not checked.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BTN} disabled={text.trim() === ''}
              onClick={() => { onInsert(text.trim()); setEditing(false); }}>Insert edited text</button>
            <button type="button" className={BTN} onClick={() => setEditing(false)}>Cancel edit</button>
          </div>
        </div>
      )}
      {!editing && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BTN} disabled={base === ''} aria-label={`Insert ${title}`}
            onClick={() => onInsert(base)}>Insert</button>
          <button type="button" ref={editBtn} className={BTN} aria-label={`Edit ${title}`}
            onClick={() => { setText(base); setEditing(true); }}>Edit</button>
          <button type="button" className={BTN} aria-label={`Drop ${title}`} onClick={onDrop}>Drop</button>
        </div>
      )}
    </li>
  );
}
