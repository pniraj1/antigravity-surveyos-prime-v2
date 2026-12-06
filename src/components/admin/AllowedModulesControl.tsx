'use client';

import { ALL_MODULES, type AppModule } from '@/lib/rights/rights';

export const MODULE_LABELS: Record<AppModule, string> = {
  motor: 'Motor',
  engineering: 'Engineering',
  fire: 'Fire',
  marine: 'Marine',
  misc: 'Misc',
  invoicing: 'Invoicing',
};

interface AllowedModulesControlProps {
  value: AppModule[] | undefined;
  onChange: (modules: AppModule[] | null) => void;
  disabled?: boolean;
}

export function AllowedModulesControl({ value, onChange, disabled }: AllowedModulesControlProps) {
  const current = value ?? ALL_MODULES;

  const toggle = (m: AppModule) => {
    const next = current.includes(m) ? current.filter(x => x !== m) : [...current, m];
    // keep canonical order
    onChange(ALL_MODULES.filter(x => next.includes(x)));
  };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {ALL_MODULES.map(m => (
        <label key={m} className="inline-flex items-center gap-1 text-xs text-foreground">
          <input
            type="checkbox"
            checked={current.includes(m)}
            disabled={disabled}
            onChange={() => toggle(m)}
          />
          {MODULE_LABELS[m]}
        </label>
      ))}
      <button
        type="button"
        disabled={disabled || value === undefined}
        onClick={(e) => {
          e.stopPropagation();
          onChange(null);
        }}
        className="text-xs font-medium text-primary hover:underline disabled:opacity-40"
      >
        Reset to all
      </button>
    </div>
  );
}
