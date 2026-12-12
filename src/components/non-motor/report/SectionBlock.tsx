import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Trash2 } from 'lucide-react';
import { cleanHtml } from '@/lib/non-motor/rich-text';
import type { ReportSection } from '@/types/non-motor';
import { IconButton, cellInput } from './ui';

interface Props {
  section: ReportSection;
  number: number;
  edit: boolean;
  onChange: (s: ReportSection) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  children?: ReactNode;
}

export function SectionBlock({ section, number, edit, onChange, onMove, onRemove, children }: Props) {
  if (!edit) {
    return (
      <section className={`my-4${section.newPage ? ' break-before-page' : ''}`}>
        <h2 className="text-sm font-bold uppercase">{number}. {section.title}</h2>
        {section.body && (section.format === 'html'
          ? <div className="nm-rich mt-1 text-sm" dangerouslySetInnerHTML={{ __html: cleanHtml(section.body) }} />
          : <p className="mt-1 whitespace-pre-wrap text-sm">{section.body}</p>)}
        {children}
      </section>
    );
  }
  const custom = section.key.startsWith('custom-');
  return (
    <section className={`my-4 ${section.included ? '' : 'opacity-60'}`}>
      <div className="flex items-center gap-1">
        <span className="w-6 shrink-0 text-sm font-bold">{number}.</span>
        <input
          aria-label="Section title"
          className={`${cellInput} font-bold uppercase`}
          value={section.title}
          onChange={(e) => onChange({ ...section, title: e.target.value })}
        />
        <IconButton label={`Move ${section.title} up`} onClick={() => onMove(-1)}><ArrowUp size={14} /></IconButton>
        <IconButton label={`Move ${section.title} down`} onClick={() => onMove(1)}><ArrowDown size={14} /></IconButton>
        <IconButton
          label={section.included ? `Exclude ${section.title}` : `Include ${section.title}`}
          onClick={() => onChange({ ...section, included: !section.included })}
        >
          {section.included ? <Eye size={14} /> : <EyeOff size={14} />}
        </IconButton>
        {custom && <IconButton label={`Delete ${section.title}`} onClick={onRemove}><Trash2 size={14} /></IconButton>}
      </div>
      <label className="flex min-h-9 w-fit items-center gap-2 text-xs">
        <input type="checkbox" checked={section.newPage ?? false}
          onChange={(e) => onChange({ ...section, newPage: e.target.checked })} />
        Start new page before this section
      </label>
      {!section.included && <p className="mt-1 text-xs text-[var(--color-neutral-600)]">Excluded: not printed.</p>}
      <textarea
        aria-label={`${section.title} text`}
        rows={3}
        className={`${cellInput} mt-1`}
        value={section.body}
        onChange={(e) => onChange({ ...section, body: e.target.value })}
      />
      {children}
    </section>
  );
}
