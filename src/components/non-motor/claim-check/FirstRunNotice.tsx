'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';

const KEY = 'claimCheckNoticeAccepted';

// Private mode / blocked storage must never break the page: treat it as "not accepted yet".
function wasAccepted(): boolean {
  try {
    return localStorage.getItem(KEY) === 'true';
  } catch {
    return false;
  }
}
const noopSubscribe = () => () => {};
function openModal(d: HTMLDialogElement | null) {
  if (!d || d.open) return;
  if (typeof d.showModal === 'function') d.showModal();
  else d.setAttribute('open', '');
}
function remember() {
  try {
    localStorage.setItem(KEY, 'true');
  } catch {
    // ponytail: not stored, so the notice shows again next visit; harmless.
  }
}

export function FirstRunNotice({ onAccept }: { onAccept: () => void }) {
  // Server snapshot says "accepted" so nothing renders there (no localStorage on the server).
  const stored = useSyncExternalStore(noopSubscribe, wasAccepted, () => true);
  const [accepted, setAccepted] = useState(false);
  const show = !stored && !accepted;
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => { if (show) openModal(ref.current); }, [show]);

  if (!show) return null;

  function accept() {
    remember();
    setAccepted(true);
    onAccept();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="claim-check-notice-title"
      // Esc must not count as accepting, and must not silently close it either.
      onCancel={(e) => e.preventDefault()}
      // A repeated Esc is not cancelable in Chrome and closes the dialog; keep it up until accepted.
      onClose={(e) => openModal(e.currentTarget)}
      className="m-auto w-full max-w-md space-y-4 rounded-xl bg-white p-6 text-[var(--color-neutral-900)] shadow-lg backdrop:bg-black/50"
    >
      <h1 id="claim-check-notice-title" className="text-base font-medium">Before you use Claim Check</h1>
      <div className="space-y-2 text-sm">
        <p>Your claim documents go from your own computer to NotebookLM in your own Google account.</p>
        <p>SurveyOS does not receive them.</p>
        <p>Remember, you are responsible for what you upload.</p>
      </div>
      <div className="flex justify-end">
        <Button type="button" autoFocus onClick={accept}>I understand</Button>
      </div>
    </dialog>
  );
}
