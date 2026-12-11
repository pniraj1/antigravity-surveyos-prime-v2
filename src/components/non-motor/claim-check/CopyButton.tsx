'use client';

import { useState } from 'react';
import { cellInput } from '../report/ui';

const FAILED = 'Could not copy — select the text below and copy it by hand';

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [message, setMessage] = useState('');

  // One path for every outcome: a missing navigator.clipboard (non-HTTPS, old browser) throws inside the try.
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Copied');
    } catch {
      setMessage(FAILED);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={copy}
          className="min-h-[44px] rounded-xl border border-border px-4 text-xs font-medium hover:bg-muted"
        >
          {label}
        </button>
        {/* Live region lives outside the button and stays empty until a copy. */}
        <span role="status" className="text-xs text-[var(--color-neutral-900)]">{message}</span>
      </div>
      <textarea
        readOnly
        aria-label={`${label} text`}
        rows={6}
        className={cellInput}
        value={text}
      />
    </div>
  );
}
