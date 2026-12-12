/**
 * Word download of the Marine report and fee bill: the print-mode page, reshaped for Word, which
 * reads neither the app's CSS nor flex, grid or `white-space: pre-wrap`.
 */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ReportPage } from '@/components/non-motor/report/ReportPage';
import { FeeBillPage } from '@/components/non-motor/FeeBillPage';
import { DEPARTMENTS } from '@/lib/non-motor/departments';
import { footerFromProfile } from '@/lib/reports/print-shell';
import { downloadAsWord } from '@/lib/reports/word-export';
import type { NonMotorClaim } from '@/types/non-motor';
import type { SurveyorProfile } from '@/types/vehicle';
import type { InvoiceDoc } from '@/types/invoice';

const WORD_CSS = `
  body { font-size: 10.5pt; }
  h1, h2 { font-family: 'Barlow', Helvetica, Arial, sans-serif; color: #000; }
  h1 { font-size: 12pt; margin: 6pt 0; }
  h2 { font-size: 10.5pt; margin-top: 8pt; margin-bottom: 3pt; page-break-after: avoid; }
  th, td { border: 0.5pt solid #a3a3a3; padding: 2pt 5pt; vertical-align: top; text-align: left; }
  .nm-rich table { width: 100%; }
  ul, ol { margin-left: 18pt; }
`;

/** The print page's classes that change how it looks, as inline styles. Later entries win. */
const CLASS_CSS: Record<string, string> = {
  'w-full': 'width: 100%',
  'w-2/5': 'width: 40%',
  'text-left': 'text-align: left',
  'text-center': 'text-align: center',
  'text-right': 'text-align: right',
  'text-[10px]': 'font-size: 7.5pt',
  'text-xs': 'font-size: 9pt',
  'text-sm': 'font-size: 10.5pt',
  'text-base': 'font-size: 12pt',
  'font-semibold': 'font-weight: 700',
  'font-bold': 'font-weight: 700',
  italic: 'font-style: italic',
  uppercase: 'text-transform: uppercase',
  'whitespace-nowrap': 'white-space: nowrap',
  'text-[var(--color-neutral-600)]': 'color: #555555',
  'bg-[var(--color-neutral-50)]': 'background: #f9fafb',
  'bg-[var(--color-neutral-100)]': 'background: #f3f4f6',
  border: 'border: 0.5pt solid #a3a3a3',
  'border-y-2': 'border-top: 1.5pt solid #000000; border-bottom: 1.5pt solid #000000',
};

const NO_BOX = 'border: none; padding: 0';

const addStyle = (el: Element, css: string, wins = true) => {
  const own = el.getAttribute('style')?.replace(/[;\s]+$/, '');
  el.setAttribute('style', (wins ? [own, css] : [css, own]).filter(Boolean).join('; '));
};

/** A table from rows of cells; each cell takes over the nodes of the element(s) given for it. */
function table(doc: Document, rows: Element[][], cellCss: string): HTMLTableElement {
  const t = doc.createElement('table');
  t.setAttribute('style', 'width: 100%');
  for (const cells of rows) {
    const tr = t.insertRow();
    for (const source of cells) {
      const td = tr.insertCell();
      td.append(source);
      if (cellCss) td.setAttribute('style', cellCss);
    }
    // an odd last pair runs to the edge
    if (cells.length < rows[0].length) tr.cells[cells.length - 1].colSpan = rows[0].length - cells.length + 1;
  }
  return t;
}

const pairs = <T,>(items: T[]) => items.flatMap((_, i) => (i % 2 ? [] : [items.slice(i, i + 2)]));

/** Typed line breaks and hand spacing, which Word would collapse. */
function keepTypedSpacing(doc: Document, el: Element) {
  const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const text of texts) {
    const lines = text.data
      .replace(/\t/g, '    ')
      .split(/\r?\n/)
      .map((line) => line.replace(/^ +| {2,}/g, (run) => ' '.repeat(run.length)));
    text.replaceWith(...lines.flatMap((line, i) => (i ? [doc.createElement('br'), line] : [line])));
  }
}

export function toWordBody(markup: string): string {
  const doc = document.implementation.createHTMLDocument(''); // detached: nothing loads or runs
  doc.body.innerHTML = markup;
  const all = (selector: string) => Array.from(doc.body.querySelectorAll<HTMLElement>(selector));

  // the editor's empty line after a closing list or table, as in print
  all('.nm-rich > p:last-child:empty').forEach((p) => p.remove());
  all('.nm-rich p:empty').forEach((p) => { p.textContent = ' '; });
  all('.whitespace-pre-wrap, .whitespace-pre-line, .nm-rich p').forEach((el) => keepTypedSpacing(doc, el));

  // Label / value lists (bill details, payment details): two pairs to a row.
  for (const dl of all('dl')) {
    const boxed = dl.classList.contains('border');
    const rows = pairs(Array.from(dl.children)).map((row) => row.flatMap((item) => Array.from(item.children)));
    const t = table(doc, rows, boxed ? '' : NO_BOX);
    t.querySelectorAll('dt, dd').forEach((part) => {
      part.parentElement!.className = part.className;
      part.replaceWith(...part.childNodes);
    });
    dl.replaceWith(t);
  }
  // Side-by-side cards
  for (const grid of all('div.grid')) {
    const cards = Array.from(grid.children);
    cards.forEach((card) => card.classList.remove('border'));
    grid.replaceWith(table(doc, pairs(cards), 'width: 50%'));
  }
  // Flex rows with an item at each end (letterhead licence line, date / our ref)
  for (const row of all('.justify-between, [style*="justify-content:space-between"]')) {
    const t = table(doc, [Array.from(row.children)], NO_BOX);
    // the licence line's own font size has to reach the cells
    const look = (row.getAttribute('style') ?? '').replace(/(display|justify-content|margin-top):[^;]*;?/g, '').replace(/;\s*$/, '');
    if (look) t.querySelectorAll('td').forEach((td) => addStyle(td, look, false));
    addStyle(t.rows[0].cells[t.rows[0].cells.length - 1], 'text-align: right');
    row.replaceWith(t);
  }
  // Signature block: kept to the right, with room to sign when there is no signature picture
  for (const sig of all('[style*="justify-content:flex-end;align-items:flex-end"]')) {
    sig.querySelectorAll('[style*="min-height:60px"]').forEach((space) => {
      if (!space.querySelector('img')) space.innerHTML = '<br><br><br>';
    });
    const t = table(doc, [Array.from(sig.children)], NO_BOX);
    t.setAttribute('align', 'right');
    t.setAttribute('style', 'width: 45%; margin-top: 14px');
    sig.replaceWith(t);
  }
  // spans a flex gap kept apart
  all('.flex > * + *').forEach((el) => el.before(' '));

  for (const el of all('[class]')) {
    const css = Object.keys(CLASS_CSS).filter((c) => el.classList.contains(c)).map((c) => CLASS_CSS[c]).join('; ');
    if (!css) continue;
    // Word styles cells, not rows
    for (const target of el.tagName === 'TR' ? Array.from(el.children) : [el]) addStyle(target, css, false);
  }
  // the letterhead's logo table is layout, not a grid
  doc.body.querySelector('article')?.firstElementChild?.querySelectorAll('td').forEach((td) => addStyle(td, 'border: none'));
  // Word ignores max-height on pictures
  for (const img of all('img')) {
    const height = /max-height:\s*(\d+)px/.exec(img.getAttribute('style') ?? '')?.[1];
    if (height) img.setAttribute('height', height);
  }
  // buildWordDocument turns this empty div into Word's page break
  all('.break-before-page').forEach((el) => el.insertAdjacentHTML('beforebegin', '<div style="page-break-before:always;"></div>'));

  return doc.body.innerHTML;
}

function download(page: ReactElement, filename: string, profile: SurveyorProfile) {
  downloadAsWord(toWordBody(renderToStaticMarkup(page)), filename.replace(/\s*[\\/:*?"<>|]+\s*/g, ' - '), footerFromProfile(profile), WORD_CSS);
}

export function downloadReportWord(claim: NonMotorClaim, profile: SurveyorProfile): void {
  download(createElement(ReportPage, { claim, profile, mode: 'print' }), `${claim.insuredName || 'Claim'}-${DEPARTMENTS[claim.department].label}-Survey-Report`, profile);
}

export function downloadFeeBillWord(claim: NonMotorClaim, profile: SurveyorProfile, invoice?: InvoiceDoc | null): void {
  download(createElement(FeeBillPage, { claim, profile, mode: 'print', invoice }), `${claim.insuredName || 'Claim'}-Fee-Bill`, profile);
}
