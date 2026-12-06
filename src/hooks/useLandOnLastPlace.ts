'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUIStore } from '@/stores/ui-store';
import { useProfileStore } from '@/stores/profile-store';
import { useRights } from '@/hooks/useRights';
import { placesFor, placeHref } from '@/lib/navigation/places';

let decided = false; // once per page load: later visits to / (Firm "Claims", "Back to Motor") never redirect
export const resetLandingForTests = () => { decided = false; };

/** True when the browser's first document load in this page load was bare "/". Client hops and
 *  useRouteSync's pushState never change the navigation entry, so this cannot be fooled by them. */
function bootedOnBareRoot(): boolean {
  const nav = performance.getEntriesByType?.('navigation')[0];
  if (!nav) return false; // ponytail: no entry (very old browser) = no landing, fails safe
  const url = new URL(nav.name);
  return url.pathname === '/' && url.search === '';
}

/**
 * Open on the department the surveyor last worked in. Decided once, at the first render where
 * auth has resolved (`ready`), before the motor shell mounts; `eligible` is false when "/" would
 * show something other than the claims screen (paywall, Drive gate, landing page).
 * Returns true while leaving, so the caller keeps its splash up instead of mounting Dashboard
 * (whose useRouteSync pushState would cancel the hop).
 */
export function useLandOnLastPlace(ready: boolean, eligible: boolean): boolean {
  const router = useRouter();
  const lastPlace = useUIStore((s) => s.lastPlace);
  const enabled = useProfileStore((s) => s.profile.enabledDepartments);
  const { modules } = useRights();
  const [leaving, setLeaving] = useState(false);

  let target: string | null = null;
  if (!decided && ready && eligible && useUIStore.persist.hasHydrated() && bootedOnBareRoot()) {
    const places = placesFor(modules, enabled);
    if (places.length >= 2 && lastPlace !== 'all' && lastPlace !== 'motor' && places.includes(lastPlace)) {
      target = placeHref(lastPlace);
    }
  }

  useEffect(() => {
    if (decided || !ready) return;
    decided = true; // not known in time = skip, never a late yank
    if (!target) return;
    setLeaving(true);
    router.replace(target);
  }, [ready, target, router]);

  return leaving || target !== null;
}
