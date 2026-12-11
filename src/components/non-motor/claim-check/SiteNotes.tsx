'use client';

import { useId } from 'react';
import type { SiteNotes as Notes } from '@/types/non-motor';
import { cellInput } from '../report/ui';

const EMPTY: Notes = { seen: '', told: '', done: '' };

const BOXES: { key: keyof Notes; label: string; hint: string }[] = [
  { key: 'seen', label: 'Seen by me', hint: 'What you saw yourself.' },
  { key: 'told', label: 'Told to me', hint: "What the insured's people told you." },
  { key: 'done', label: 'Done by me', hint: 'What you did and advised.' },
];

export function SiteNotes({ notes, onChange }: { notes: Notes | undefined; onChange: (n: Notes) => void }) {
  const current = notes ?? EMPTY;
  const id = useId();
  return (
    <div className="space-y-4">
      <p className="text-xs font-medium text-[var(--color-neutral-900)]">
        Only what is in &apos;Seen by me&apos; may be written as &apos;we observed&apos;.
      </p>
      {BOXES.map(({ key, label, hint }) => (
        <div key={key} className="space-y-1">
          <label htmlFor={`${id}-${key}`} className="text-xs font-medium text-[var(--color-neutral-600)]">
            {label}
          </label>
          <textarea
            id={`${id}-${key}`}
            name={key}
            rows={4}
            aria-describedby={`${id}-${key}-hint`}
            className={cellInput}
            value={current[key]}
            onChange={(e) => onChange({ ...current, [key]: e.target.value })}
          />
          <p id={`${id}-${key}-hint`} className="text-xs text-[var(--color-neutral-600)]">{hint}</p>
        </div>
      ))}
    </div>
  );
}
