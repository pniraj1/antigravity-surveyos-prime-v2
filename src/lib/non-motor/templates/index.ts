import type { ChainStep, Department, HeaderField, NonMotorClaim, ReportSection } from '@/types/non-motor';
import { DEFAULT_FEE_INPUT } from '../fee-bill';
import { MARINE_TEMPLATE } from './marine';

export interface DepartmentTemplate {
  header: HeaderField[];
  sections: ReportSection[];
  chain: ChainStep[];
  grossAfterStepId: string | null;
  checklist: string[];
}

// Plan 1 ships Marine only; other departments are added in later plans.
const TEMPLATES: Partial<Record<Department, DepartmentTemplate>> = {
  marine: MARINE_TEMPLATE,
};

export function templateFor(dept: Department): DepartmentTemplate {
  const template = TEMPLATES[dept];
  if (!template) throw new Error(`No report template for department: ${dept}`);
  return template;
}

export function newClaimFromTemplate(
  dept: Department,
  init: { id: string; ownerId: string; insuredName: string; insurerName: string; ourRef: string; now: number },
): NonMotorClaim {
  const template = templateFor(dept);
  return {
    id: init.id,
    department: dept,
    ownerId: init.ownerId,
    createdAt: init.now,
    updatedAt: init.now,
    ending: 'open',
    insuredName: init.insuredName,
    insurerName: init.insurerName,
    ourRef: init.ourRef,
    reportDate: '',
    header: template.header.map((f) =>
      f.key === 'insured' ? { ...f, value: init.insuredName }
      : f.key === 'insurers' ? { ...f, value: init.insurerName }
      : { ...f }),
    sections: structuredClone(template.sections),
    lineItems: [],
    gstNote: '',
    chain: structuredClone(template.chain),
    grossAfterStepId: template.grossAfterStepId,
    sumInsured: 0,
    fee: structuredClone(DEFAULT_FEE_INPUT),
  };
}
