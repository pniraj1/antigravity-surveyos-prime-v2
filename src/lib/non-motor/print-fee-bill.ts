import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FeeBillPage } from '@/components/non-motor/FeeBillPage';
import { escapeHtml } from '@/lib/reports/report-utils';
import { buildPrintShell, footerFromProfile } from '@/lib/reports/print-shell';
import { printHtmlWindow } from '@/lib/non-motor/print-report';
import type { NonMotorClaim } from '@/types/non-motor';
import type { SurveyorProfile } from '@/types/vehicle';
import type { InvoiceDoc } from '@/types/invoice';

/** The printed bill is the edit page's FeeBillPage in print mode (rule R12). */
export function feeBillHtml(claim: NonMotorClaim, profile: SurveyorProfile, invoice?: InvoiceDoc | null, headExtra = ''): string {
  const body = renderToStaticMarkup(createElement(FeeBillPage, { claim, profile, mode: 'print', invoice }));
  const html = buildPrintShell(body, {
    title: `Professional Fee Bill - ${escapeHtml(claim.fee.overrides?.insured || claim.insuredName)}`,
    footerLeft: footerFromProfile(profile),
  });
  return headExtra ? html.replace('</head>', () => `${headExtra}\n</head>`) : html;
}

export function printFeeBill(claim: NonMotorClaim, profile: SurveyorProfile, invoice?: InvoiceDoc | null): void {
  printHtmlWindow((headExtra) => feeBillHtml(claim, profile, invoice, headExtra));
}
