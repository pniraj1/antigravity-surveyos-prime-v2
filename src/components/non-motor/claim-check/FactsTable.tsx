'use client';

import { useId } from 'react';
import type { Fact } from '@/lib/non-motor/claim-check/types';
import { td, th } from '../report/ui';

export function FactsTable({ facts }: { facts: Fact[] }) {
  const id = useId();
  if (facts.length === 0) return <p className="text-xs">No facts in this check.</p>;
  return (
    // Keyboard-focusable scroll region so a narrow screen can still reach every column.
    <div role="region" tabIndex={0} aria-labelledby={id} className="overflow-x-auto">
      <table className="w-full border-collapse">
        <caption id={id} className="pb-1 text-left text-sm font-semibold">Facts found in the documents</caption>
        <thead>
          <tr>
            <th scope="col" className={th}>No.</th>
            <th scope="col" className={th}>What</th>
            <th scope="col" className={th}>Value</th>
            <th scope="col" className={th}>File and page</th>
          </tr>
        </thead>
        <tbody>
          {facts.map((f) => (
            <tr key={f.id}>
              <th scope="row" className={`${td} text-left font-medium`}>{f.id}</th>
              <td className={`${td} break-words`}>{f.what}</td>
              <td className={`${td} break-words`}>{f.value}</td>
              <td className={`${td} break-words`}>{f.source}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
