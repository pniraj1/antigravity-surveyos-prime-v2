'use client';

import { useState } from 'react';
import { useClaimStore } from '@/stores/claim-store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/** What was said in the phone walk-round (`siteNotes`). The surveyor can read, edit or clear it. Never printed. */
export function WalkroundNotes() {
  const siteNotes = useClaimStore((s) => s.currentClaim?.siteNotes ?? '');
  const updateClaim = useClaimStore((s) => s.updateClaim);
  // Stays open while being edited, even if emptied by hand.
  const [editing, setEditing] = useState(false);

  if (!siteNotes && !editing) return null;

  const clear = () => {
    if (!confirm('Clear the walk-round notes? This cannot be undone.')) return;
    updateClaim({ siteNotes: '' });
    setEditing(false);
  };

  return (
    <Card>
      <CardHeader className="pb-3 flex flex-row items-center justify-between gap-3">
        <CardTitle className="text-lg">
          <label htmlFor="c-walkround-notes">Walk-round notes (what was said · not printed)</label>
        </CardTitle>
        <button type="button" onClick={clear} className="min-h-[36px] px-2 text-xs text-muted-foreground underline">
          Clear
        </button>
      </CardHeader>
      <CardContent>
        <textarea
          id="c-walkround-notes"
          value={siteNotes}
          onChange={(e) => updateClaim({ siteNotes: e.target.value })}
          onFocus={() => setEditing(true)}
          onBlur={() => setEditing(false)}
          rows={6}
          className="w-full rounded-md border border-border bg-background p-3 text-sm leading-relaxed"
        />
      </CardContent>
    </Card>
  );
}
