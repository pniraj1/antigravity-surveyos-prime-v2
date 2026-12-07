'use client';

import { useRef, useState, useId, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { Car, ChevronDown, LayoutGrid, type LucideIcon } from 'lucide-react';
import { useProfileStore } from '@/stores/profile-store';
import { useRights } from '@/hooks/useRights';
import { useUIStore } from '@/stores/ui-store';
import { DEPARTMENTS } from '@/lib/non-motor/departments';
import { placesFor, placeHref, placeLabel, type Place } from '@/lib/navigation/places';
import { cn } from '@/lib/utils';

function placeIcon(p: Place): LucideIcon {
  if (p === 'motor') return Car;
  if (p === 'all') return LayoutGrid;
  return DEPARTMENTS[p].icon;
}

interface DepartmentPickerProps {
  current: Place;
  /** Return false to cancel leaving (e.g. unsaved changes). */
  onBeforeLeave?: () => boolean;
}

/** Navigation disclosure: a button that reveals links to each place. Renders nothing with fewer than 2 places,
 *  unless the person is somewhere outside their places (e.g. on / without motor), so they can get back. */
export function DepartmentPicker({ current, onBeforeLeave }: DepartmentPickerProps) {
  const enabled = useProfileStore((s) => s.profile.enabledDepartments);
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const lastPlace = useUIStore((s) => s.lastPlace);
  const setLastPlace = useUIStore((s) => s.setLastPlace);
  const { modules } = useRights();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  const places = placesFor(modules, enabled, { withAll: true });
  if (places.length === 0 || (places.length < 2 && places.includes(current))) return null;
  // On / the sidebar passes 'motor'. Unless Motor was chosen, / is the All departments screen
  // (also after a Firm link from a department, where lastPlace is still that department).
  // Without the Motor module, / can never be Motor, whatever lastPlace says.
  const shown: Place = current === 'motor' && (lastPlace !== 'motor' || !modules.includes('motor')) ? 'all' : current;

  const CurrentIcon = placeIcon(shown);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !open) return;
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div className="px-3 py-3 border-b border-[var(--color-neutral-100)]" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`Department: ${placeLabel(shown)}`}
        title={collapsed ? placeLabel(shown) : undefined}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex items-center gap-2 w-full min-h-9 rounded-md px-2.5 text-sm transition-colors',
          'text-[var(--color-neutral-900)] hover:bg-[var(--color-neutral-50)]',
          collapsed && 'justify-center px-0',
        )}
      >
        <CurrentIcon size={15} className="text-primary shrink-0" />
        {!collapsed && (
          <>
            <span className="flex-1 truncate text-left font-medium">{placeLabel(shown)}</span>
            <ChevronDown size={14} className={cn('shrink-0 text-[var(--color-neutral-400)]', open && 'rotate-180')} />
          </>
        )}
      </button>
      <ul id={listId} hidden={!open} className="mt-1 flex flex-col gap-0.5">
        {places.map((p) => {
          const active = p === shown;
          const Icon = placeIcon(p);
          return (
            <li key={p}>
              <Link
                href={placeHref(p)}
                aria-current={active ? 'page' : undefined}
                title={collapsed ? placeLabel(p) : undefined}
                aria-label={collapsed ? placeLabel(p) : undefined}
                onClick={(e) => {
                  if (onBeforeLeave && !onBeforeLeave()) {
                    e.preventDefault();
                    return;
                  }
                  setLastPlace(p);
                  setOpen(false);
                  useUIStore.getState().setSidebarMobileOpen(false);
                }}
                className={cn(
                  'flex items-center gap-2 min-h-9 rounded-md px-2.5 text-sm transition-colors',
                  collapsed && 'justify-center px-0',
                  active
                    ? 'bg-[var(--color-neutral-100)] text-[var(--color-neutral-900)] font-medium'
                    : 'text-[var(--color-neutral-600)] hover:bg-[var(--color-neutral-50)] hover:text-[var(--color-neutral-900)]',
                )}
              >
                <Icon size={15} className={cn('shrink-0', active && 'text-primary')} />
                {!collapsed && <span className="truncate">{placeLabel(p)}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
