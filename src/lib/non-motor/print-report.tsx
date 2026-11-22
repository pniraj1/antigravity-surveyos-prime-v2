import { renderToStaticMarkup } from 'react-dom/server';
import { ReportPage } from '@/components/non-motor/report/ReportPage';
import { escapeHtml } from '@/lib/reports/report-utils';
import { buildPrintShell, footerFromProfile } from '@/lib/reports/print-shell';
import type { NonMotorClaim } from '@/types/non-motor';
import type { SurveyorProfile } from '@/types/vehicle';

/** The printed report is the edit page's ReportPage in print mode (rule R12). */
export function reportHtml(claim: NonMotorClaim, profile: SurveyorProfile, headExtra = ''): string {
  const body = renderToStaticMarkup(<ReportPage claim={claim} profile={profile} mode="print" />);
  const html = buildPrintShell(body, {
    title: `Final Survey Report - ${escapeHtml(claim.insuredName)}`,
    footerLeft: footerFromProfile(profile),
  });
  return headExtra ? html.replace('</head>', () => `${headExtra}\n</head>`) : html;
}

/** The print window has no app CSS, so copy the app's stylesheets into it. */
function appStyles(): string {
  return Array.from(document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel="stylesheet"], style'))
    .map((el) => {
      if (el instanceof HTMLLinkElement) {
        const copy = el.cloneNode() as HTMLLinkElement;
        copy.setAttribute('href', el.href); // .href is absolute
        return copy.outerHTML;
      }
      return el.outerHTML;
    })
    .join('\n');
}

/** Resolves once every stylesheet link in `doc` has loaded or failed, or after `timeoutMs`. */
export function whenStylesLoaded(doc: Document, timeoutMs: number): Promise<void> {
  const pending = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).filter((l) => !l.sheet);
  if (pending.length === 0) return Promise.resolve();
  return new Promise((resolve) => {
    let left = pending.length;
    const timer = setTimeout(resolve, timeoutMs);
    const done = () => {
      if (--left === 0) { clearTimeout(timer); resolve(); }
    };
    for (const l of pending) {
      l.addEventListener('load', done, { once: true });
      l.addEventListener('error', done, { once: true });
    }
  });
}

/** Opens a print window for already-built shell HTML (shared by report and fee bill). */
export function printHtmlWindow(buildHtml: (headExtra: string) => string): void {
  const w = window.open('', '_blank');
  if (!w) {
    alert('Popup blocked — please allow popups for this site and try again.');
    return;
  }
  w.document.write(buildHtml(appStyles()));
  w.document.close();
  void whenStylesLoaded(w.document, 5000).then(() => {
    w.focus();
    w.print();
  });
}

export function printReport(claim: NonMotorClaim, profile: SurveyorProfile): void {
  printHtmlWindow((headExtra) => reportHtml(claim, profile, headExtra));
}
