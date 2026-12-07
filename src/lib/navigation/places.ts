import { useUIStore } from '@/stores/ui-store';
import { availableDepartments, DEPARTMENTS } from '@/lib/non-motor/departments';
import type { AppModule } from '@/lib/rights/rights';
import type { Department } from '@/types/non-motor';

export type Place = 'all' | 'motor' | Department;

/** Places this surveyor can go: Motor, then enabled departments within their rights. */
export function placesFor(
  modules: AppModule[],
  enabled: Department[] | undefined,
  opts?: { withAll?: boolean },
): Place[] {
  const places: Place[] = [
    ...(modules.includes('motor') ? (['motor'] as const) : []),
    ...availableDepartments(enabled, modules),
  ];
  return opts?.withAll && places.length >= 2 ? ['all', ...places] : places;
}

/** Which invoices the Claims screen's Invoices tab lists: Motor's only when Motor was chosen and is in the plan. */
export function invoicesPlace(lastPlace: Place, modules: AppModule[]): 'motor' | 'all' {
  return lastPlace === 'motor' && modules.includes('motor') ? 'motor' : 'all';
}

export function placeHref(p: Place): string {
  return p === 'motor' || p === 'all' ? '/' : `/w/${p}/`;
}

export function placeLabel(p: Place): string {
  if (p === 'all') return 'All departments';
  if (p === 'motor') return 'Motor';
  return DEPARTMENTS[p].label;
}

/** False when a non-motor claim has unsaved edits and the surveyor chooses to stay. */
export function confirmLeave(): boolean {
  return !useUIStore.getState().nonMotorDirty || window.confirm('Changes are not saved yet. Leave anyway?');
}
