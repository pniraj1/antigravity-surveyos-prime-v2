'use client';

import React from 'react';
import type { ClaimData, SurveyorProfile } from '@/types';
import { formatDateDMY } from '@/lib/calculations';
import { formatSurveyDateTime } from '@/lib/reports/report-utils';
import { getHtmlScale } from '@/lib/reports/report-style-utils';
import { footerFromProfile, escapeCssString } from '@/lib/reports/print-shell';

interface SpotPrintReportProps {
  claim: ClaimData;
  profile: SurveyorProfile;
}

export const SpotPrintReport = React.forwardRef<HTMLDivElement, SpotPrintReportProps>(({ claim, profile }, ref) => {
  const { spotDetails, spotDamageRows, vehicle, policy, accident, driver } = claim;
  const fs = getHtmlScale(claim.reportSettings?.fontScale);

  // Helpers for logic in the template
  const isComm = claim.vehicleType !== 'private';

  /**
   * Section letters are counted as the report renders, never hardcoded.
   * Two sections are conditional, so a fixed letter is wrong for at least one
   * vehicle type: private and passenger claims used to jump D to F, and the
   * commercial section repeated D. Anything that renders a heading must call
   * this, in document order.
   */
  let sectionIndex = 0;
  const sec = () => `${String.fromCharCode(65 + sectionIndex++)}.`;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Expiry warnings are shown in the UI (DriverForm) — NOT auto-injected into the printed report.
  // The surveyor manually decides the MDL status via the Verification Status field.
  // Kept for potential future use:
  // const ntExpired = driver.validityNonTransport && new Date(driver.validityNonTransport) < today;
  // const tExpired = driver.validityTransport && new Date(driver.validityTransport) < today;

  const gvwVal = parseFloat(String(spotDetails.gvw || vehicle.grossWeight || vehicle.registeredLoadWeight).replace(/[^0-9.]/g, '')) || 0;
  const ulwVal = parseFloat(String(spotDetails.ulw || vehicle.unladenWeight).replace(/[^0-9.]/g, '')) || 0;
  const capVal = parseFloat(String(spotDetails.loadCapacity)) || (gvwVal > ulwVal && ulwVal > 0 ? gvwVal - ulwVal : 0);
  const actualLoad = parseFloat(String((spotDetails.actualLoad && Number(spotDetails.actualLoad) > 0 ? spotDetails.actualLoad : null) ?? (vehicle as any)?.goodsWeightAtAccident ?? spotDetails.actualLoad ?? '0').replace(/[^0-9.]/g, '')) || 0;
  // Overload is shown ONLY when the surveyor explicitly opts in (flagOverload).
  // It is never auto-flagged red just because actualLoad > capacity.
  const overload = !!spotDetails.flagOverload && actualLoad > 0 && capVal > 0 && actualLoad > capVal;

  const formatDateTimeDMY = (dt: string) => {
    if (!dt) return '—';
    try {
      const d = new Date(dt);
      return `${d.getDate().toString().padStart(2, '0')}.${(d.getMonth() + 1).toString().padStart(2, '0')}.${d.getFullYear()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    } catch (e) { return dt; }
  };

  // Running footer text, escaped for use inside a CSS content: "..." string.
  const footerLeft = escapeCssString(footerFromProfile(profile));

  const styles = {
    ts: `width:100%; border-collapse:collapse; font-size:${fs.cellFont}; margin-bottom:4px;`,
    td: `padding:${fs.cellPaddingV} ${fs.cellPaddingH}; border:0.4pt solid #bbb; vertical-align:top;`,
    th: `background:#0d1b2a; color:#fff; padding:${fs.cellPaddingV} ${fs.cellPaddingH}; font-size:${fs.labelFont}; text-align:left;`,
    headerTitle: `text-align:center; font-weight:700; font-size:${fs.headingFont}; margin-bottom:1px; text-decoration:underline;`,
    sectionBanner: `font-weight:700; font-size:${fs.labelFont}; background:#0d1b2a; color:#fff; padding:${fs.cellPaddingV} ${fs.cellPaddingH}; margin-bottom:2px;`,
    valueBold: "font-weight:700;",
    valueMonospace: "font-family:monospace;",
    dangerText: "color:#c00; font-weight:700;"
  };

  return (
    <div ref={ref} className="spot-report-print-container">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Barlow:wght@400;600;700&display=swap');
        
        @page {
          /* Bottom margin houses the running footer (see print-shell.ts). */
          margin: 8mm 10mm 16mm 10mm;
          size: A4 portrait;

          @bottom-left {
            content: "${footerLeft}";
            font-family: 'Barlow', Arial, sans-serif;
            font-size: 7.5pt;
            font-weight: 600;
            color: #000;
          }
          @bottom-right {
            content: "Page " counter(page);
            font-family: 'Barlow', Arial, sans-serif;
            font-size: 7.5pt;
            color: #444;
          }
        }
        
        .spot-report-print-container {
          font-family: 'Barlow', Arial, sans-serif;
          font-size: ${fs.bodyFont};
          line-height: ${fs.lineHeight};
          color: #000;
          margin: 0;
          padding: 0;
          width: 100%;
          background: #fff;
        }

        .spot-report-print-container table {
          border-collapse: collapse;
          width: 100%;
        }

        .spot-report-print-container td,
        .spot-report-print-container th {
          padding: ${fs.cellPaddingV} ${fs.cellPaddingH};
        }

        @media print {
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          tr {
            page-break-inside: avoid;
          }
          .spot-report-print-container {
             width: 100%;
          }
        }
      `}</style>

      {/* SURVEYOR HEADER */}
      <div style={{ borderBottom: '1.2pt solid #000', paddingBottom: '5px', marginBottom: '6px' }}>
        {/* Logo left of the name; the empty right cell keeps the name centred (same as getSurveyorHeader). */}
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {profile.logoDataUrl && (
            <div style={{ width: '18%' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={profile.logoDataUrl} alt="" style={{ maxHeight: 48, maxWidth: 110, objectFit: 'contain' }} />
            </div>
          )}
          <div style={{ textAlign: 'center', flex: 1 }}>
            <div style={{ fontSize: '13pt', fontWeight: 700 }}>{profile.name || 'SURVEYOR NAME'}</div>
            <div style={{ fontSize: '7pt' }}>{profile.qualifications || 'QUALIFICATIONS'}</div>
            <div style={{ fontSize: '7.5pt', fontWeight: 700 }}>INSURANCE SURVEYOR, LOSS ASSESSOR & VALUER</div>
          </div>
          {profile.logoDataUrl && <div style={{ width: '18%' }} />}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: fs.labelFont }}>
          <div>
            Lic. No.: <b>{profile.licenceNumber}</b> &nbsp;|&nbsp; 
            Expiry: <b>{profile.licenceExpiry}</b> &nbsp;|&nbsp; 
            IIISLA: <b>{profile.iiislaNumber}</b> &nbsp;|&nbsp; 
            E-mail: {profile.email} &nbsp;|&nbsp; 
            Cell: {profile.mobile}
          </div>
          <div style={{ textAlign: 'right', fontWeight: 700 }}>
            {profile.categories}<br />
            <span style={{ fontWeight: 400 }}>{profile.address}</span>
          </div>
        </div>
      </div>

      <div style={{ textAlign: 'center', fontWeight: 700, fontSize: fs.headingFont, marginBottom: '1px', textDecoration: 'underline' }}>
        PRIVATE AND CONFIDENTIAL
      </div>
      <div style={{ textAlign: 'center', fontWeight: 700, fontSize: fs.headingFont, marginBottom: '3px', textDecoration: 'underline' }}>
        SPOT SURVEY REPORT
      </div>

      {/* REPORT METADATA */}
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: fs.cellFont, marginBottom: '4px' }}>
        <tbody>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont, width: '18%' }}>Spot Report No.</td>
            <td style={{ ...parseInline(styles.td), fontWeight: 700, width: '32%' }}>{claim.reportNo || spotDetails.reportNo}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Date of Report</td>
            <td style={{ ...parseInline(styles.td), fontWeight: 700 }}>{formatDateDMY(spotDetails.reportDate)}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Date of Allotment</td>
            <td style={{ ...parseInline(styles.td) }}>{formatDateDMY(spotDetails.allotmentDate)}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Date & Time of Survey</td>
            <td style={{ ...parseInline(styles.td) }}>{formatDateTimeDMY(spotDetails.surveyDatetime || (accident.dateOfSurvey ? `${accident.dateOfSurvey}T${accident.timeOfSurvey || '00:00'}` : ''))}</td>
          </tr>
        </tbody>
      </table>

      {/* A. VEHICLE PARTICULARS */}
      <div style={{ fontWeight: 700, fontSize: fs.labelFont, background: '#0d1b2a', color: '#fff', padding: `${fs.cellPaddingV} ${fs.cellPaddingH}`, marginBottom: '2px' }}>
        {sec()} VEHICLE PARTICULARS
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: fs.cellFont, marginBottom: '4px' }}>
        <tbody>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', width: '18%', fontSize: fs.labelFont }}>Policy No.</td>
            <td style={{ ...parseInline(styles.td), fontFamily: 'monospace', width: '32%' }}>{policy.policyNumber}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Claim No.</td>
            <td style={{ ...parseInline(styles.td), fontFamily: 'monospace' }}>{policy.claimNumber}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Policy Type</td>
            <td style={{ ...parseInline(styles.td) }}>{policy.policyType || '—'}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>IDV (₹)</td>
            <td style={{ ...parseInline(styles.td) }}>{policy.idv || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Policy Period</td>
            <td style={{ ...parseInline(styles.td) }}>{formatDateDMY(policy.periodFrom) || '—'} to {formatDateDMY(policy.periodTo) || '—'}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Policy Issuing Office</td>
            <td style={{ ...parseInline(styles.td) }}>{policy.policyIssuingOffice || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Appointing Office</td>
            <td style={{ ...parseInline(styles.td) }} colSpan={3}>{policy.appointingOffice || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Reg. No.</td>
            <td style={{ ...parseInline(styles.td), fontWeight: 700 }}>{vehicle.registrationNumber}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Make / Model / Year</td>
            <td style={{ ...parseInline(styles.td) }}><b>{vehicle.make}</b> / {vehicle.model} / {vehicle.yearOfManufacture}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Chassis No.</td>
            <td style={{ ...parseInline(styles.td), fontFamily: 'monospace' }}>{vehicle.chassisNumber}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Engine No.</td>
            <td style={{ ...parseInline(styles.td), fontFamily: 'monospace' }}>{vehicle.engineNumber}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Date of Reg.</td>
            <td style={{ ...parseInline(styles.td) }}>{formatDateDMY(vehicle.dateOfRegistration) || '—'}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Class of Vehicle</td>
            <td style={{ ...parseInline(styles.td) }}>{vehicle.classOfVehicle || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Body Type</td>
            <td style={{ ...parseInline(styles.td) }}>{vehicle.bodyType || '—'}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Colour</td>
            <td style={{ ...parseInline(styles.td) }}>{vehicle.colour || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Fuel</td>
            <td style={{ ...parseInline(styles.td) }}>{vehicle.fuel || '—'}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>CC</td>
            <td style={{ ...parseInline(styles.td) }}>{vehicle.cubicCapacity || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>GVW</td>
            <td style={{ ...parseInline(styles.td) }}>{vehicle.registeredLoadWeight || (gvwVal ? `${gvwVal} kg` : '—')}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Seating Capacity</td>
            <td style={{ ...parseInline(styles.td) }}>{vehicle.seatingCapacity || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Odometer (KM)</td>
            <td style={{ ...parseInline(styles.td) }}>{vehicle.odometer || '—'}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Pre-Accident Condition</td>
            <td style={{ ...parseInline(styles.td) }}>{vehicle.preAccidentCondition || '—'}</td>
          </tr>
          {isComm && (
            <tr>
              <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Fitness Cert. No.</td>
              <td style={{ ...parseInline(styles.td), fontFamily: 'monospace' }}>{vehicle.fitnessNo || '—'}</td>
              <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Route / Area</td>
              <td style={{ ...parseInline(styles.td) }}>{vehicle.route || '—'}</td>
            </tr>
          )}
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Insured</td>
            <td style={{ ...parseInline(styles.td), fontWeight: 600 }}>{policy.insuredName}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Insurer</td>
            <td style={{ ...parseInline(styles.td) }}>{policy.insurerName}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Insured Mobile</td>
            <td style={{ ...parseInline(styles.td) }}>{policy.insuredMobile || '—'}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>HPA / Finance With</td>
            <td style={{ ...parseInline(styles.td) }}>{policy.hpaWith || vehicle.hypothecation || vehicle.rcEndorsement || 'NIL'}</td>
          </tr>
          {policy.insuredAddress && (
            <tr>
              <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Insured Address</td>
              <td style={{ ...parseInline(styles.td) }} colSpan={3}>{policy.insuredAddress}</td>
            </tr>
          )}
        </tbody>
      </table>

      {/* B. DRIVER'S PARTICULARS */}
      <div style={{ fontWeight: 700, fontSize: fs.labelFont, background: '#0d1b2a', color: '#fff', padding: `${fs.cellPaddingV} ${fs.cellPaddingH}`, marginBottom: '2px' }}>
        {sec()} DRIVER'S PARTICULARS & DL VERIFICATION
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: fs.cellFont, marginBottom: '4px' }}>
        <tbody>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', width: '18%', fontSize: fs.labelFont }}>Driver Name</td>
            <td style={{ ...parseInline(styles.td), fontWeight: 600, width: '32%' }}>
              {driver.name || '—'}{driver.parentName ? ` ${driver.relationType || 'S/o'} ${driver.parentName}` : ''}
            </td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>MDL No.</td>
            <td style={{ ...parseInline(styles.td), fontFamily: 'monospace' }}>{driver.licenceNumber || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Date of Birth</td>
            <td style={{ ...parseInline(styles.td) }}>{formatDateDMY(driver.dateOfBirth) || '—'}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Issuing Authority</td>
            <td style={{ ...parseInline(styles.td) }}>{driver.issuingAuthority || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Licence Classes / Issue Date</td>
            <td style={{ ...parseInline(styles.td) }} colSpan={3}>{driver.vehicleClasses || '—'} &nbsp;|&nbsp; Issued: {formatDateDMY(driver.dateOfIssue) || '—'}</td>
          </tr>
          {/* Mirrors the Word export's row (word-builder.ts) so all three spot
              formats — PDF, print and Word — show the same driver fields. */}
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Badge No.</td>
            <td style={{ ...parseInline(styles.td), fontFamily: 'monospace' }}>{driver.badgeNumber || '—'}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Authorised to Drive</td>
            <td style={{ ...parseInline(styles.td) }}>{driver.authorisedToDrive || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Hazardous Goods Endorsement</td>
            <td style={{ ...parseInline(styles.td) }} colSpan={3}>
              {driver.hazardousEndorsement === 'yes'
                ? `Yes${driver.hazardousEndorsementNote ? ' — ' + driver.hazardousEndorsementNote : ''}`
                : driver.hazardousEndorsement === 'no' ? 'No' : '—'}
            </td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Non-Transport Valid</td>
            <td style={{ ...parseInline(styles.td) }}>
              {formatDateDMY(driver.validityNonTransport) || '—'}
            </td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Transport Valid</td>
            <td style={{ ...parseInline(styles.td) }}>
              {formatDateDMY(driver.validityTransport) || '—'}
            </td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>MDL Status</td>
            <td style={{ ...parseInline(styles.td) }} colSpan={3}>
              <b>{driver.verificationStatus === 'verified' ? 'ORIGINAL MDL VERIFIED' : driver.verificationStatus === 'photocopy' ? 'PHOTOCOPY VERIFIED' : 'NOT AVAILABLE'}</b>
              {driver.invalidRemarks ? ` — ${driver.invalidRemarks}` : ''}
            </td>
          </tr>
        </tbody>
      </table>

      {/* C. ACCIDENT DETAILS */}
      <div style={{ fontWeight: 700, fontSize: fs.labelFont, background: '#0d1b2a', color: '#fff', padding: `${fs.cellPaddingV} ${fs.cellPaddingH}`, marginBottom: '2px' }}>
        {sec()} ACCIDENT DETAILS
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: fs.cellFont, marginBottom: '4px' }}>
        <tbody>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', width: '18%', fontSize: fs.labelFont }}>Date & Time</td>
            <td style={{ ...parseInline(styles.td), width: '32%' }}>{formatDateTimeDMY(accident.dateAndTime)}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Date &amp; Time of Survey</td>
            <td style={{ ...parseInline(styles.td) }}>{formatSurveyDateTime(accident.dateOfSurvey, accident.timeOfSurvey) || formatDateTimeDMY(spotDetails.surveyDatetime)}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Place of Accident</td>
            <td style={{ ...parseInline(styles.td) }} colSpan={3}>{accident.placeOfAccident || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Place of Survey</td>
            <td style={{ ...parseInline(styles.td) }} colSpan={3}>{accident.placeOfSurvey || accident.workshopName || '—'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Police Station</td>
            <td style={{ ...parseInline(styles.td) }}>{accident.policeStation || '—'}</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>FIR No. & Date</td>
            <td style={{ ...parseInline(styles.td) }}>{accident.firNumber || '—'} / {formatDateDMY(accident.firDate)}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Third Party</td>
            <td style={{ ...parseInline(styles.td) }} colSpan={3}>{accident.thirdPartyDetails || 'NIL'}</td>
          </tr>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Police Reported</td>
            <td style={{ ...parseInline(styles.td) }}>
              {spotDetails.policeReported === 'yes' ? `Yes — ${accident.policeStation} | Diary: ${accident.firNumber}` : 'No'}
            </td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Panchanama</td>
            <td style={{ ...parseInline(styles.td) }}>{spotDetails.panchanama === 'yes' ? 'Yes' : 'No'}</td>
          </tr>
        </tbody>
      </table>

      {/* D. DOCUMENT VERIFICATION */}
      <div style={{ fontWeight: 700, fontSize: fs.labelFont, background: '#0d1b2a', color: '#fff', padding: `${fs.cellPaddingV} ${fs.cellPaddingH}`, marginBottom: '2px' }}>
        {sec()} DOCUMENT VERIFICATION
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: fs.cellFont, marginBottom: '4px' }}>
        <thead>
          <tr>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont, fontWeight: 700, width: '20%' }}>Document</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont, fontWeight: 700, width: '15%' }}>Status</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont, fontWeight: 700 }}>Remarks</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont, fontWeight: 700, width: '20%' }}>Document</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont, fontWeight: 700, width: '15%' }}>Status</td>
            <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont, fontWeight: 700 }}>Remarks</td>
          </tr>
        </thead>
        <tbody>
          {(() => {
            const dv = claim.documentVerification || {};
            const docs = [
              { id: 'rc', label: 'RC' },
              { id: 'dl', label: 'Driving Licence' },
              { id: 'permit', label: 'Permit' },
              { id: 'fitness', label: 'Fitness Cert' },
              { id: 'loadChallan', label: 'Load Challan' },
              { id: 'fir', label: 'FIR / Diary' },
              { id: 'fireReport', label: 'Fire Report' },
            ];
            const rows = [];
            for (let i = 0; i < docs.length; i += 2) {
              const a = docs[i];
              const b = docs[i + 1];
              const da = (dv as any)[a.id] || { status: '—', detail: '' };
              const db = b ? ((dv as any)[b.id] || { status: '—', detail: '' }) : null;
              rows.push(
                <tr key={a.id}>
                  <td style={{ ...parseInline(styles.td), fontSize: fs.labelFont }}>{a.label}</td>
                  <td style={{ ...parseInline(styles.td), fontWeight: 700 }}>{da.status || '—'}</td>
                  <td style={{ ...parseInline(styles.td), fontSize: fs.labelFont }}>{da.detail || '—'}</td>
                  {db ? (
                    <>
                      <td style={{ ...parseInline(styles.td), fontSize: fs.labelFont }}>{b!.label}</td>
                      <td style={{ ...parseInline(styles.td), fontWeight: 700 }}>{db.status || '—'}</td>
                      <td style={{ ...parseInline(styles.td), fontSize: fs.labelFont }}>{db.detail || '—'}</td>
                    </>
                  ) : (
                    <td style={parseInline(styles.td)} colSpan={3} />
                  )}
                </tr>
              );
            }
            return rows;
          })()}
        </tbody>
      </table>

      {/* E. COMMERCIAL VEHICLE DOCUMENTS */}
      {isComm && (
        <>
          <div style={{ fontWeight: 700, fontSize: fs.labelFont, background: '#0d1b2a', color: '#fff', padding: `${fs.cellPaddingV} ${fs.cellPaddingH}`, marginBottom: '2px' }}>
            {sec()} COMMERCIAL VEHICLE DOCUMENTS
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: fs.cellFont, marginBottom: '4px' }}>
            <tbody>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', width: '18%', fontSize: fs.labelFont }}>Permit No.</td>
                <td style={{ ...parseInline(styles.td), fontFamily: 'monospace', width: '32%' }}>{spotDetails.permitNo || '—'}</td>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Permit Type</td>
                <td style={{ ...parseInline(styles.td) }}>{spotDetails.permitType || '—'}</td>
              </tr>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Nature of Permit</td>
                <td style={{ ...parseInline(styles.td) }} colSpan={3}>{spotDetails.natureOfPermit || '—'}</td>
              </tr>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Area of Operation</td>
                <td style={{ ...parseInline(styles.td) }} colSpan={3}>{spotDetails.areaOfOperation || '—'}</td>
              </tr>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Permit Valid From</td>
                <td style={{ ...parseInline(styles.td) }}>{spotDetails.permitFrom || '—'}</td>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Permit Valid To</td>
                <td style={{ ...parseInline(styles.td) }}>{spotDetails.permitTo || '—'}</td>
              </tr>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Fitness No.</td>
                <td style={{ ...parseInline(styles.td), fontFamily: 'monospace' }}>{vehicle.fitnessNo || '—'}</td>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Fitness Valid To</td>
                <td style={{ ...parseInline(styles.td) }}>
                  {vehicle.fitnessValidUpto || '—'}
                </td>
              </tr>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Auth. No.</td>
                <td style={{ ...parseInline(styles.td), fontFamily: 'monospace' }}>{spotDetails.authNo || '—'}</td>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Auth Valid To</td>
                <td style={{ ...parseInline(styles.td) }}>{spotDetails.authValid || '—'}</td>
              </tr>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Fitness Type</td>
                <td style={{ ...parseInline(styles.td) }}>{vehicle.fitnessType || '—'}</td>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Tax Paid</td>
                <td style={{ ...parseInline(styles.td) }}>{(spotDetails.taxPaid ?? spotDetails.fitnessType) || '—'}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      {/* LOAD DETAILS */}
      {isComm && (
        <>
          <div style={{ fontWeight: 700, fontSize: fs.labelFont, background: '#0d1b2a', color: '#fff', padding: `${fs.cellPaddingV} ${fs.cellPaddingH}`, marginBottom: '2px' }}>
            {sec()} LOAD DETAILS
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: fs.cellFont, marginBottom: '4px' }}>
            <tbody>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', width: '25%', fontSize: fs.labelFont }}>GVW (kg)</td>
                <td style={{ ...parseInline(styles.td), width: '25%' }}>{gvwVal || '—'}</td>
                <td style={{ ...parseInline(styles.td), color: '#444', width: '25%', fontSize: fs.labelFont }}>ULW / Tare (kg)</td>
                <td style={{ ...parseInline(styles.td) }}>{ulwVal || '—'}</td>
              </tr>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Legal Load Capacity</td>
                <td style={{ ...parseInline(styles.td), fontWeight: 600 }}>{capVal ? `${capVal} kg` : '—'}</td>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Actual Load Carried</td>
                <td style={{ ...parseInline(styles.td), ...(overload ? { color: '#c00', fontWeight: '700' } : {}) }}>
                  {actualLoad ? `${actualLoad} kg` : '—'}{overload ? ` ⚠ Overloaded by ${Math.round(actualLoad - capVal)} kg` : ''}
                </td>
              </tr>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>CN / Challan No.</td>
                <td style={{ ...parseInline(styles.td), fontFamily: 'monospace' }}>{spotDetails.challanNo || '—'}</td>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Challan Date</td>
                <td style={{ ...parseInline(styles.td) }}>{spotDetails.challanDate || '—'}</td>
              </tr>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Goods / Passengers Carried</td>
                <td style={{ ...parseInline(styles.td) }} colSpan={3}>{spotDetails.loadDesc || vehicle.natureOfGoods || (vehicle as any)?.detailsOfGoodsCarried || '—'}</td>
              </tr>
              <tr>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Origin</td>
                <td style={{ ...parseInline(styles.td) }}>{spotDetails.loadOrigin || '—'}</td>
                <td style={{ ...parseInline(styles.td), color: '#444', fontSize: fs.labelFont }}>Destination</td>
                <td style={{ ...parseInline(styles.td) }}>{spotDetails.loadDest || '—'}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      {/* F. CAUSE OF ACCIDENT */}
      <div style={{ fontWeight: 700, fontSize: fs.labelFont, background: '#0d1b2a', color: '#fff', padding: `${fs.cellPaddingV} ${fs.cellPaddingH}`, marginBottom: '2px' }}>
        {sec()} CAUSE AND NATURE OF ACCIDENT
      </div>
      <div style={{ fontSize: fs.bodyFont, marginBottom: '4px', padding: '2px 4px', border: '0.4pt solid #bbb', lineHeight: 1.5 }}>
        {claim.accident.causeOfAccident || '—'}
      </div>

      {/* G. SPOT OBSERVATIONS / COMMENTS */}
      <div style={{ fontWeight: 700, fontSize: fs.labelFont, background: '#0d1b2a', color: '#fff', padding: `${fs.cellPaddingV} ${fs.cellPaddingH}`, marginBottom: '2px' }}>
        {sec()} SPOT OBSERVATIONS / COMMENTS / REMARKS
      </div>
      <div style={{ fontSize: fs.bodyFont, marginBottom: '4px', padding: '2px 4px', border: '0.4pt solid #bbb', lineHeight: 1.5, minHeight: '30px' }}>
        {spotDetails.comments || 'NIL'}
      </div>

      {/* H. DAMAGE PARTICULARS AT SPOT */}
      <div style={{ fontWeight: 700, fontSize: fs.labelFont, background: '#0d1b2a', color: '#fff', padding: `${fs.cellPaddingV} ${fs.cellPaddingH}`, marginBottom: '2px' }}>
        {sec()} DAMAGE PARTICULARS AT SPOT
      </div>
      <div style={{ fontSize: fs.labelFont, marginBottom: '3px', padding: '2px 4px' }}>
        Severity: <b>{spotDetails.damageSeverity?.toUpperCase()}</b> &nbsp;|&nbsp; 
        Airbags Deployed: <b>{spotDetails.airbags?.toUpperCase()}</b> &nbsp;|&nbsp; 
        Drivable: <b>{spotDetails.drivable}</b>
      </div>
      
      {spotDamageRows.length > 0 ? (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: fs.cellFont, marginBottom: '4px' }}>
          <thead>
            <tr>
              <th style={{ ...parseInline(styles.th), width: '20pt', textAlign: 'center' }}>Sr.</th>
              <th style={{ ...parseInline(styles.th) }}>Component</th>
              <th style={{ ...parseInline(styles.th) }}>Damage Description</th>
            </tr>
          </thead>
          <tbody>
            {spotDamageRows.map((r, i) => (
              <tr key={r.id}>
                <td style={{ ...parseInline(styles.td), textAlign: 'center' }}>{i + 1}</td>
                <td style={{ ...parseInline(styles.td), fontWeight: 600 }}>{r.component || '—'}</td>
                <td style={{ ...parseInline(styles.td) }}>{r.damage || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div style={{ fontSize: fs.labelFont, padding: '4px', border: '0.4pt solid #bbb', fontStyle: 'italic', color: '#666' }}>
          No specific damage items listed. Refer to observations above.
        </div>
      )}


      {spotDetails.repairWorkshop && (
        <div style={{ fontSize: fs.bodyFont, marginTop: '4px', padding: '3px 4px', border: '0.4pt solid #bbb', background: '#f9f9f6' }}>
          <b>Further Repairs:</b> {spotDetails.repairWorkshop}
        </div>
      )}

      <p style={{ fontSize: '6.5pt', lineHeight: 1.5, margin: '8px 0', textAlign: 'justify', color: '#333' }}>
        We have noted down maximum possible visible damages at accident spot. Any other unseen/hidden damages which are related to cause of accident if noticed may be considered on dismantled checkup. This report is issued without prejudice subject to policy terms and condition and the damages stated in this report are based on physical inspection of accidental I.V. on the spot of the accident.
      </p>

      {/* SIGNATURE BLOCK */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-end', marginTop: '14px', gap: '8px' }}>
        {profile.stampDataUrl && (
          <img src={profile.stampDataUrl} style={{ maxHeight: '110px', maxWidth: '140px', objectFit: 'contain' }} />
        )}
        <div style={{ textAlign: 'center' }}>
          {profile.signatureDataUrl && (
            <img src={profile.signatureDataUrl} style={{ maxHeight: '96px', maxWidth: '180px', objectFit: 'contain' }} />
          )}
          <div style={{ fontWeight: 700, fontSize: '7.5pt', marginTop: '2px' }}>{profile.name || 'SURVEYOR NAME'}</div>
          <div style={{ fontSize: '6.5pt', color: '#555' }}>Licenced Surveyor & Loss Assessor</div>
        </div>
      </div>

      <div style={{ fontSize: fs.labelFont, marginTop: '6px', paddingTop: '4px', borderTop: '0.4pt solid #ccc' }}>
        <b>ENCL:</b> {spotDetails.enclosures || '\u00A0'.repeat(100)}
      </div>
    </div>
  );
});

SpotPrintReport.displayName = 'SpotPrintReport';

/**
 * Helper to parse inline style strings into React style objects
 */
function parseInline(styleStr: string): React.CSSProperties {
  const obj: any = {};
  styleStr.split(';').forEach(pair => {
    const [key, value] = pair.split(':');
    if (key && value) {
      const camelKey = key.trim().replace(/-([a-z])/g, (g) => g[1].toUpperCase());
      obj[camelKey] = value.trim();
    }
  });
  return obj;
}
