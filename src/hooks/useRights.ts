import { useMemo } from 'react';
import { useAuthStore } from '@/stores/auth-store';
import { useProfileStore } from '@/stores/profile-store';
import { effectiveRights, type Rights } from '@/lib/rights/rights';

export function useRights(): Rights {
  const isTeamMember = useAuthStore((s) => s.isTeamMember);
  const member = useAuthStore((s) => s.teamAffiliation);
  const ceiling = useProfileStore((s) => s.profile.allowedModules);
  return useMemo(() => effectiveRights({ isTeamMember, ceiling, member }), [isTeamMember, ceiling, member]);
}
