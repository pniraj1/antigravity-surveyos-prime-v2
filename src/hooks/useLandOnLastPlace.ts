'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUIStore } from '@/stores/ui-store';
import { useProfileStore } from '@/stores/profile-store';
import { useRights } from '@/hooks/useRights';
import { placesFor, placeHref } from '@/lib/navigation/places';

let landed = false; // once per page load
export const resetLandingForTests = () => { landed = false; };

/** Open on the department the surveyor last worked in, unless the URL already says where to go. */
export function useLandOnLastPlace() {
  const router = useRouter();
  const lastPlace = useUIStore((s) => s.lastPlace);
  const enabled = useProfileStore((s) => s.profile.enabledDepartments);
  const { modules } = useRights();
  const places = placesFor(modules, enabled);

  useEffect(() => {
    const go = () => {
      if (landed) return;
      const q = new URLSearchParams(window.location.search);
      if (q.has('claim') || q.has('tab')) { landed = true; return; }
      if (places.length < 2 || lastPlace === 'all' || lastPlace === 'motor' || !places.includes(lastPlace)) return;
      landed = true;
      router.replace(placeHref(lastPlace));
    };
    if (useUIStore.persist.hasHydrated()) return void go();
    return useUIStore.persist.onFinishHydration(go);
  }, [lastPlace, places.length, router]); // eslint-disable-line react-hooks/exhaustive-deps -- places derives from modules/enabled via length
}
