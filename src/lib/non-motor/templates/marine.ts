import type { ChainStep, HeaderField, ReportSection } from '@/types/non-motor';
import type { DepartmentTemplate } from './index';

const locked = (key: string, label: string): HeaderField => ({ key, label, value: '', locked: true });
const optional = (key: string, label: string): HeaderField => ({ key, label, value: '', locked: false });
const section = (key: string, title: string, money = false, body = ''): ReportSection => ({
  key,
  title,
  body,
  included: true,
  money,
});

const CHAIN: ChainStep[] = [
  { id: 'bov', kind: 'add-pct', label: 'Add: 10% (basis of valuation)', pct: 10, reason: 'As per basis of valuation' },
  { id: 'salvage', kind: 'deduct-amount', label: 'Less: Salvage', amount: 0, reason: '' },
  {
    id: 'excess',
    kind: 'excess',
    label: 'Less: Excess',
    reason: '',
    flat: null,
    pct: null,
    of: 'running',
    base: null,
    min: null,
  },
];

export const MARINE_TEMPLATE: DepartmentTemplate = {
  header: [
    locked('claimNo', 'Claim No'),
    locked('instructions', 'Instructions'),
    locked('certificatePolicyNo', 'Certificate / Policy No'),
    locked('policyPeriod', 'Policy Period'),
    locked('insurers', 'Insurers'),
    locked('insured', 'Insured'),
    locked('consignor', 'Consignor'),
    locked('consignee', 'Consignee'),
    locked('modeOfTransitConveyance', 'Mode of Transit / Conveyance'),
    locked('packingDetails', 'Packing Details'),
    locked('sumInsured', 'Sum Insured'),
    locked('deductibles', 'Deductibles'),
    locked('basisOfValuation', 'Basis of Valuation'),
    locked('riskCovered', 'Risk Covered'),
    locked('invoiceParticulars', 'Invoice Particulars'),
    locked('incoterms', 'Incoterms'),
    locked('invoiceValue', 'Invoice Value'),
    locked('transportationDetails', 'Transportation Details'),
    locked('goodsConsigned', 'Goods Consigned'),
    locked('dateOfDispatch', 'Date of Dispatch'),
    locked('dateOfDelivery', 'Date of Delivery'),
    locked('dateOfLoss', 'Date of Loss'),
    locked('datePlaceOfSurvey', 'Date & Place of Survey'),
    optional('relevantSectionR4', 'Relevant Section (R4)'),
    optional('perSendingPerLocationLimit', 'Per Sending / Per Location Limit'),
    optional('voyage', 'Voyage'),
    optional('locationOfLoss', 'Location of Loss'),
  ],
  sections: [
    section('natureOfPacking', 'Nature of Packing'),
    section('packingConditionAtSurvey', 'Packing Condition at Survey'),
    section('adequacyOfPacking', 'Adequacy of Packing'),
    section('natureExtentOfDamage', 'Nature & Extent of Damage'),
    section('natureOfReceiptGivenToCarriers', 'Nature of Receipt Given to Carriers'),
    section('claimAgainstCarriers', 'Claim Against Carriers'),
    section('supposedCause', 'Supposed Cause'),
    section('scheduleCircumstancesOfLoss', 'Schedule & Circumstances of Loss'),
    section('courseOfActionObservationsVerifications', 'Course of Action / Observations & Verifications'),
    section('insuredsClaim', "Insured's Claim", true),
    section('salvage', 'Salvage', true),
    section('excess', 'Excess', true),
    section('assessmentOfLoss', 'Assessment of Loss', true),
    section('liabilityUnderPolicy', 'Liability Under Policy', true),
    section('resultsRecommendation', 'Results & Recommendation', false, 'This report is issued without prejudice.'),
    section('enclosures', 'Enclosures'),
  ],
  chain: CHAIN,
  grossAfterStepId: 'bov',
  checklist: [
    'Purchase invoice',
    'Transit documents (LR / BL / AWB / BOE / e-way bill / damage certificate)',
    'Consent letter',
    'Monetary claim / claim bill',
    'Technical / QC report',
  ],
};
