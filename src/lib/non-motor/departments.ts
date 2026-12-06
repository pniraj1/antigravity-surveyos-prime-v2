import { Cog, Flame, Ship, ShieldCheck, type LucideIcon } from 'lucide-react';
import type { Department } from '@/types/non-motor';
import type { AppModule } from '@/lib/rights/rights';

interface DepartmentInfo {
  label: string;
  icon: LucideIcon;
  available: boolean;
}

export const DEPARTMENTS: Record<Department, DepartmentInfo> = {
  engineering: { label: 'Engineering', icon: Cog, available: false },
  fire: { label: 'Fire', icon: Flame, available: false },
  marine: { label: 'Marine', icon: Ship, available: true },
  misc: { label: 'Misc', icon: ShieldCheck, available: false },
};

const ORDER: Department[] = ['engineering', 'fire', 'marine', 'misc'];

export function isDepartment(x: unknown): x is Department {
  return typeof x === 'string' && (ORDER as string[]).includes(x);
}

export function availableDepartments(enabled: Department[] | undefined, modules?: AppModule[]): Department[] {
  if (!enabled) return [];
  return ORDER.filter((d) => enabled.includes(d) && DEPARTMENTS[d].available && (!modules || modules.includes(d)));
}
