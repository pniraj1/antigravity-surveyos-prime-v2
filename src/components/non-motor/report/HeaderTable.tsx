import { Plus, Trash2 } from 'lucide-react';
import type { HeaderField } from '@/types/non-motor';
import { IconButton, TextButton, cellInput, removeAt, replaceAt, td } from './ui';

interface Props {
  fields: HeaderField[];
  edit: boolean;
  onChange: (fields: HeaderField[]) => void;
}

export function HeaderTable({ fields, edit, onChange }: Props) {
  const rows = edit ? fields : fields.filter((f) => f.value.trim() !== '' || f.locked);
  return (
    <div className="my-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse">
          <tbody>
            {rows.map((f) => {
              const i = fields.indexOf(f);
              return (
                <tr key={f.key}>
                  <th
                    scope="row"
                    className={`${td} w-2/5 text-left font-semibold ${f.locked ? 'bg-[var(--color-neutral-100)]' : 'bg-[var(--color-neutral-50)]'}`}
                  >
                    {edit && !f.locked ? (
                      <input
                        aria-label="Field name"
                        className={cellInput}
                        value={f.label}
                        onChange={(e) => onChange(replaceAt(fields, i, { ...f, label: e.target.value }))}
                      />
                    ) : (
                      f.label
                    )}
                  </th>
                  <td className={td}>
                    {edit ? (
                      <div className="flex items-start gap-1">
                        <input
                          aria-label={f.label || 'Field value'}
                          className={cellInput}
                          value={f.value}
                          onChange={(e) => onChange(replaceAt(fields, i, { ...f, value: e.target.value }))}
                        />
                        {!f.locked && (
                          <IconButton label={`Remove ${f.label || 'field'}`} onClick={() => onChange(removeAt(fields, i))}>
                            <Trash2 size={14} />
                          </IconButton>
                        )}
                      </div>
                    ) : (
                      <span className="whitespace-pre-wrap">{f.value || '—'}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {edit && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <TextButton
            onClick={() => onChange([...fields, { key: `custom-${crypto.randomUUID()}`, label: '', value: '', locked: false }])}
          >
            <Plus size={14} />Add field
          </TextButton>
          <span className="text-xs text-[var(--color-neutral-600)]">Shaded rows are fixed in this report format.</span>
        </div>
      )}
    </div>
  );
}
