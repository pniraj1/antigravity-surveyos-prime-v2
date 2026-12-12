import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { useProfileStore } from '@/stores/profile-store';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import { reportHtml } from '../print-report';
import { feeBillHtml } from '../print-fee-bill';

// The print shell's `* { margin:0; padding:0 }` is unlayered, so it beats every Tailwind spacing class.
// Each one used on a printed Marine page needs its own rule in globals.css.
describe('printed spacing', () => {
  const claim = newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme', insurerName: 'NIA', ourRef: 'R-1', now: 1 });
  const profile = useProfileStore.getState().profile;
  const css = readFileSync('src/app/globals.css', 'utf8');

  it.each([['report', reportHtml(claim, profile)], ['fee bill', feeBillHtml(claim, profile)]])('%s keeps its margins and padding', (_name, html) => {
    expect(html).toContain('<article class="nm-report');
    const used = new Set(Array.from(html.matchAll(/class="([^"]*)"/g)).flatMap((m) => m[1].split(' '))
      .filter((c) => /^[mp][trblxy]?-[\d.]+$/.test(c)));
    const missing = [...used].filter((c) => !css.includes(`.nm-report .${c.replace('.', '\\.')}`));
    expect(missing).toEqual([]);
  });
});
