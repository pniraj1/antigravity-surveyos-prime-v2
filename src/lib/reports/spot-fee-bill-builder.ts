/**
 * spot-fee-bill-builder.ts
 *
 * Generates the Surveyor Fee Bill / Invoice as a self-contained HTML string,
 * opened via window.open() → window.print() for pixel-perfect PDF output.
 *
 * Ported from the reference "Spot survey temp.html" → buildFeeBillHTML() +
 * getSurveyorHeader(). That desktop file is NEVER modified — it is the
 * gold-standard reference.
 *
 * Works for BOTH Spot surveys and Final surveys.
 */

import type { ClaimData } from '@/types/claim';
import type { SurveyorProfile } from '@/types/vehicle';
import type { InvoiceAmounts, InvoiceDoc } from '@/types/invoice';

import { escapeHtml, formatDateDMY, formatSurveyDateTime, fa, numberToWords, getSurveyorHeader, getSigBlock } from './report-utils';
import { buildPrintShell, footerFromProfile, openPrintWindow } from './print-shell';
import { saveReportToClaimFolder, spotFeeBillFileName } from './auto-file-report';
import { usesInvoiceSeries } from '@/lib/rights/rights';
import { promptForPrintedPdf } from '@/lib/documents/print-followup';

/** Every figure of the motor fee bill, computed once for the printed bill and the invoice. */
function motorFeeFigures(fb: any) {
  const profFee   = parseFloat(String(fb.professionalFee  || 0)) || 0;
  const riFee     = parseFloat(String(fb.riFee             || 0)) || 0;
  const legacyTravel = parseFloat(String(fb.travelExpenses || 0)) || 0;
  const distanceKm = parseFloat(String(fb.distanceKm       || 0)) || 0;
  const ratePerKm  = parseFloat(String(fb.ratePerKm        || 0)) || 0;
  const tollChg    = parseFloat(String(fb.tollCharges      || 0)) || 0;
  const tollNote   = fb.tollNote || '';
  const travellingChg = distanceKm * ratePerKm;
  const hasNewTravel = distanceKm > 0 || ratePerKm > 0 || tollChg > 0;
  const travel    = hasNewTravel ? travellingChg + tollChg : legacyTravel;
  const photosCnt = parseFloat(String(fb.photosCount       || 0)) || 0;
  const photoRate = parseFloat(String(fb.photoRate         || 0)) || 0;
  const photos    = photosCnt * photoRate;
  const postal    = parseFloat(String(fb.postalCharges     || 0)) || 0;
  const haltage   = parseFloat(String(fb.haltageCharges   || 0)) || 0;
  const travelNote = fb.travelNote || '';

  const subTotal  = profFee + riFee + travel + photos + postal + haltage;
  const includeGST = !!fb.includeGST;
  const gstAmt    = includeGST ? subTotal * 0.18 : 0;
  const grand     = subTotal + gstAmt;
  return {
    profFee, riFee, distanceKm, ratePerKm, tollChg, tollNote, travellingChg, hasNewTravel,
    legacyTravel, travel, photosCnt, photoRate, includeGST, photos, postal, haltage, travelNote, subTotal, gstAmt, grand,
  };
}

export function motorFeeTotals(claim: ClaimData): { subTotal: number; gst: number; total: number } {
  const f = motorFeeFigures(claim.feeBill || {});
  return { subTotal: f.subTotal, gst: f.gstAmt, total: f.grand };
}

/** Motor GST is a single 18% figure; the invoice record stores it as two halves that add up to it. */
export function motorInvoiceAmounts(claim: ClaimData): InvoiceAmounts {
  const { subTotal, gst, total } = motorFeeTotals(claim);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const g = r2(gst);
  const cgst = r2(g / 2);
  return { taxable: r2(subTotal), cgst, sgst: r2(g - cgst), igst: 0, total: r2(total) };
}

// ─── Main Fee Bill HTML Builder ───────────────────────────────────────────────

export function buildSpotFeeBillHTML(
  claim: ClaimData,
  profile: SurveyorProfile,
  invoice?: InvoiceDoc | null,
): string {
  const fb       = claim.feeBill  || ({} as any);
  const vehicle  = claim.vehicle  || ({} as any);
  const policy   = claim.policy   || ({} as any);
  const accident = claim.accident || ({} as any);
  const spot     = claim.spotDetails || ({} as any);
  const val      = claim.valuationDetails || ({} as any);

  // ── Charge calculations ──────────────────────────────────────────────────
  const {
    profFee, riFee, distanceKm, ratePerKm, tollChg, tollNote, travellingChg, hasNewTravel,
    legacyTravel, travel, photosCnt, photoRate, includeGST, photos, postal, haltage, travelNote, subTotal, gstAmt, grand,
  } = motorFeeFigures(fb);

  // ── Date fields ──────────────────────────────────────────────────────────
  // For spot surveys, use spot-specific dates; fall back to accident/report dates
  const billDate    = invoice ? invoice.date.slice(0, 10).split('-').reverse().join('/') : formatDateDMY(fb.billDate || claim.reportDate);
  const doaDisplay  = formatDateDMY(accident.dateAndTime || spot.surveyDatetime || '');
  const surveyDate  = accident.dateOfSurvey
    ? formatSurveyDateTime(accident.dateOfSurvey, accident.timeOfSurvey)
    : formatDateDMY(spot.surveyDatetime || val.inspectionDate || '');
  const surveyPlace = accident.placeOfSurvey || spot.repairWorkshop || val.inspectionPlace || '—';
  // claim.reportNo is what the Details field shows; spot.reportNo is an older copy.
  const reportNo    = claim.reportNo || spot.reportNo || '—';

  const billTo = fb.billTo;
  const billToHTML = [
    billTo?.office && escapeHtml(billTo.office),
    billTo?.address && escapeHtml(billTo.address),
    billTo?.gstin && `GSTIN: ${escapeHtml(billTo.gstin)}`,
  ].filter(Boolean).map((l) => `<div style="font-weight:400;">${l}</div>`).join('');

  // ── Charge rows — only show non-zero items ────────────────────────────────
  const travelRows: [string, number][] = hasNewTravel
    ? [
        [`Travelling Charges (${distanceKm} km × ₹${ratePerKm})${travelNote ? ' — ' + travelNote : ''}`, travellingChg],
        [`Toll Charges${tollNote ? ' — ' + tollNote : ''}`, tollChg],
      ]
    : [[`Travel / Conveyance Expenses${travelNote ? ' — ' + travelNote : ''}`, legacyTravel]];

  const chargeRows: [string, number][] = [
    [`Professional Survey Fee — ${vehicle.registrationNumber || 'Vehicle'}`, profFee],
    [`RI / Re-inspection Fee`, riFee],
    ...travelRows,
    [`Photography Charges (${photosCnt} photos × ₹${photoRate})`, photos],
    [`Postal / Courier Charges`, postal],
    [`Haltage &amp; Incidental Charges`, haltage],
  ].filter(([, amount]) => (amount as number) > 0) as [string, number][];

  const chargeRowsHTML = chargeRows
    .map(([label, amount], i) => `
      <tr style="background:${i % 2 === 0 ? '#fff' : '#f8f5f0'}">
        <td style="padding:6px 9px;">${label}</td>
        <td style="padding:6px 9px;text-align:right;">${fa(amount)}</td>
      </tr>`)
    .join('');

  const gstRowHTML = includeGST
    ? `<tr>
        <td style="padding:6px 9px;">GST @ 18% (SAC 998549)</td>
        <td style="padding:6px 9px;text-align:right;">${fa(gstAmt)}</td>
      </tr>`
    : '';

  // ── Bank / payment details from profile ──────────────────────────────────
  const bankName = profile?.bankName  || '—';
  const bankAc   = profile?.bankAccount || '—';
  const bankIfsc = profile?.bankIFSC   || '—';
  const gstNo    = profile?.gstNumber  || '';
  const pan      = profile?.panNumber  || '—';

  // ── Optional notes ──────────────────────────────────────────────────────
  const advanceReceiptNote = fb.advanceReceipt
    ? `<div style="font-size:9pt;margin-top:8px;padding:6px 10px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:4px;">
         <strong>Advance Receipt:</strong> ${fb.advanceReceipt}
       </div>`
    : '';
  const cashReceivedNote = fb.cashReceived
    ? `<div style="font-size:9pt;margin-top:6px;padding:6px 10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:4px;">
         <strong>Cash Received from Insured:</strong> ${fb.cashReceived}
       </div>`
    : '';

  // Off the invoice series, the report number doubles as the invoice number.
  const numbered = !!invoice || usesInvoiceSeries(profile ?? {});

  // ── Table style shorthands ────────────────────────────────────────────────
  const td    = 'padding:4px 7px;border:0.4pt solid #bbb;font-size:9pt;';
  const tdKey = `${td}color:#555;width:30%;`;

  return `${getSurveyorHeader(profile, '8px')}

<div style="text-align:center;font-weight:700;font-size:12pt;margin-bottom:10px;text-decoration:underline;letter-spacing:0.05em;">
  SURVEYOR FEE BILL / INVOICE
</div>

<!-- Meta table: To, Bill Date, Report No, Policy, Claim, Insured, Vehicle, Dates -->
<table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
  <tr>
    <td style="${tdKey}">To</td>
    <td style="${td}font-weight:600;" colspan="3">${policy.insurerName || '—'}${billToHTML}</td>
    <td style="${tdKey}text-align:right;">Bill Date</td>
    <td style="${td}font-weight:600;text-align:right;">${billDate}</td>
  </tr>
  <tr>
    <td style="${tdKey}">${numbered ? 'Report No.' : 'Report / Invoice No.'}</td>
    <td style="${td}" colspan="5">${reportNo}</td>
  </tr>${numbered ? `
  <tr>
    <td style="${tdKey}">Invoice No.</td>
    <td style="${td}font-weight:600;" colspan="5">${invoice ? escapeHtml(invoice.number) : 'DRAFT'}</td>
  </tr>` : ''}
  <tr>
    <td style="${tdKey}">Policy No.</td>
    <td style="${td}font-family:monospace;" colspan="2">${policy.policyNumber || '—'}</td>
    <td style="${tdKey}">Claim No.</td>
    <td style="${td}font-family:monospace;" colspan="2">${policy.claimNumber || '—'}</td>
  </tr>
  <tr>
    <td style="${tdKey}">Insured</td>
    <td style="${td}font-weight:600;" colspan="5">${policy.insuredName || '—'}</td>
  </tr>
  <tr>
    <td style="${tdKey}">Vehicle</td>
    <td style="${td}" colspan="5"><b>${vehicle.registrationNumber || '—'}</b>${vehicle.make ? ' — ' + vehicle.make + ' ' + (vehicle.model || '') : ''}</td>
  </tr>
  <tr>
    <td style="${tdKey}">Date of Accident</td>
    <td style="${td}" colspan="2">${doaDisplay}</td>
    <td style="${tdKey}">Date of Survey</td>
    <td style="${td}" colspan="2">${surveyDate}</td>
  </tr>
  <tr>
    <td style="${tdKey}">Place of Survey</td>
    <td style="${td}" colspan="5">${surveyPlace}</td>
  </tr>
</table>

<!-- Charges table -->
<table style="width:100%;border-collapse:collapse;font-size:9pt;margin-bottom:12px;">
  <thead>
    <tr style="background:#0d1b2a;color:#fff;">
      <th style="padding:6px 9px;text-align:left;">Particulars</th>
      <th style="padding:6px 9px;text-align:right;">Amount</th>
    </tr>
  </thead>
  <tbody>
    ${chargeRowsHTML}
    <tr style="background:#f0fdf8;">
      <td style="padding:6px 9px;font-weight:600;">Sub-Total</td>
      <td style="padding:6px 9px;text-align:right;font-weight:600;">${fa(subTotal)}</td>
    </tr>
    ${gstRowHTML}
    <tr style="background:#0d1b2a;color:#fff;">
      <td style="padding:8px 9px;font-weight:700;">TOTAL PAYABLE</td>
      <td style="padding:8px 9px;text-align:right;font-weight:700;">${fa(grand)}</td>
    </tr>
  </tbody>
</table>

<div style="font-style:italic;font-size:9pt;margin-bottom:10px;">
  RUPEES ${numberToWords(grand)} ONLY
</div>

${advanceReceiptNote}
${cashReceivedNote}

<!-- Payment / bank details -->
<div style="font-size:9pt;margin-top:10px;padding:8px 10px;background:#f5f7fa;border-radius:4px;line-height:1.9;">
  <strong>Payment Details:</strong><br/>
  Bank: ${bankName} &nbsp;|&nbsp; A/c: ${bankAc} &nbsp;|&nbsp; IFSC: ${bankIfsc}<br/>
  ${gstNo ? 'GST No.: ' + gstNo + ' &nbsp;|&nbsp; ' : ''}PAN: ${pan}
</div>

${getSigBlock(profile, '20px')}`;
}

// ─── Wrap in a full printable A4 HTML document ────────────────────────────────

export function buildSpotFeeBillDocument(
  claim: ClaimData,
  profile: SurveyorProfile,
  invoice?: InvoiceDoc | null,
): string {
  return buildPrintShell(buildSpotFeeBillHTML(claim, profile, invoice), {
    title: `Surveyor Fee Bill — ${claim.vehicle?.registrationNumber || 'Claim'}`,
    footerLeft: footerFromProfile(profile),
    fontSize: '9.5pt',
  });
}

// ─── Trigger the print window ─────────────────────────────────────────────────

export function triggerSpotFeeBillPrint(
  claim: ClaimData,
  profile: SurveyorProfile,
  invoice?: InvoiceDoc | null,
): void {
  const html = buildSpotFeeBillDocument(claim, profile, invoice);
  const fileName = spotFeeBillFileName(claim, 'html');
  void saveReportToClaimFolder(claim, fileName, new Blob([html], { type: 'text/html' }), 'feeBill');
  openPrintWindow(html);
  void promptForPrintedPdf('feeBill', fileName.replace(/\.html$/, '.pdf'));
}
