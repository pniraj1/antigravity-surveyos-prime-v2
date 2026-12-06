'use client';

import Link from 'next/link';
import { Car } from 'lucide-react';
import { useProfileStore } from '@/stores/profile-store';
import { useRights } from '@/hooks/useRights';
import { useUIStore } from '@/stores/ui-store';
import { availableDepartments, DEPARTMENTS } from '@/lib/non-motor/departments';
import { cn } from '@/lib/utils';
import type { Department } from '@/types/non-motor';

/** Motor + each enabled department. Renders nothing for motor-only surveyors. */
export function DepartmentSwitch({ current }: { current: 'motor' | Department }) {
  const enabled = useProfileStore((s) => s.profile.enabledDepartments);
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const { modules } = useRights();
  const depts = availableDepartments(enabled, modules);
  if (depts.length === 0) return null;

  const items = [
    ...(modules.includes('motor') ? [{ id: 'motor' as const, href: '/', label: 'Motor', Icon: Car }] : []),
    ...depts.map((d) => ({ id: d, href: `/w/${d}/`, label: DEPARTMENTS[d].label, Icon: DEPARTMENTS[d].icon })),
  ];

  return (
    <nav
      aria-label="Department"
      className={cn('flex gap-1 px-3 py-3 border-b border-[var(--color-neutral-100)]', collapsed && 'flex-col items-center')}
    >
      {items.map(({ id, href, label, Icon }) => {
        const active = id === current;
        return (
          <Link
            key={id}
            href={href}
            title={label}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs transition-colors min-h-9',
              collapsed ? 'w-9 px-0' : 'flex-1',
              active
                ? 'bg-[var(--color-neutral-100)] text-[var(--color-neutral-900)] font-medium'
                : 'text-[var(--color-neutral-600)] hover:bg-[var(--color-neutral-50)] hover:text-[var(--color-neutral-900)]',
            )}
          >
            <Icon size={15} className={active ? 'text-primary' : ''} />
            {!collapsed && <span className="truncate">{label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
