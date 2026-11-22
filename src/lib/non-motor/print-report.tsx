import { renderToStaticMarkup } from 'react-dom/server';
import { ReportPage } from '@/components/non-motor/report/ReportPage';
import { buildPrintShell, footerFromProfile, openPrintWindow } from '@/lib/reports/print-shell';
import type { NonMotorClaim } from '@/types/non-motor';
import type { SurveyorProfile } from '@/types/vehicle';

/** The printed report is the edit page's ReportPage in print mode (rule R12). */
export function reportHtml(claim: NonMotorClaim, profile: SurveyorProfile, headExtra = ''): string {
  const body = renderToStaticMarkup(<ReportPage claim={claim} profile={profile} mode="print" />);
  const html = buildPrintShell(body, {
    title: `Final Survey Report - ${claim.insuredName}`,
    footerLeft: footerFromProfile(profile),
  });
  return headExtra ? html.replace('</head>', `${headExtra}\n</head>`) : html;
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

export function printReport(claim: NonMotorClaim, profile: SurveyorProfile): void {
  openPrintWindow(reportHtml(claim, profile, appStyles()));
}
