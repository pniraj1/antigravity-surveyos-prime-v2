import { Plus } from 'lucide-react';
import type { ClaimEnding, NonMotorClaim, ReportSection } from '@/types/non-motor';
import type { SurveyorProfile } from '@/types/vehicle';
import { formatDateDMY, getSigBlock, getSurveyorHeader } from '@/lib/reports/report-utils';
import { toNumber } from '@/lib/non-motor/money-chain';
import { HeaderTable } from './HeaderTable';
import { SectionBlock } from './SectionBlock';
import { LineItemsTable } from './LineItemsTable';
import { ChainTable } from './ChainTable';
import { Label, TextButton, cellInput, removeAt, replaceAt, swap } from './ui';

// Pure: props only. Task 9 renders this same component with mode="print" via renderToStaticMarkup.
export interface ReportPageProps {
  claim: NonMotorClaim;
  profile: SurveyorProfile;
  mode: 'edit' | 'print';
  onChange?: (claim: NonMotorClaim) => void;
}

const ENDINGS: { value: ClaimEnding; label: string }[] = [
  { value: 'open', label: 'Open (assessment of loss)' },
  { value: 'settled', label: 'Settled' },
  { value: 'nil', label: 'NIL claim' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

export function ReportPage({ claim, profile, mode, onChange }: ReportPageProps) {
  const edit = mode === 'edit';
  const update = (patch: Partial<NonMotorClaim>) => onChange?.({ ...claim, ...patch });
  const onLabels = (labels: Record<string, string>) => update({ labels });

  const hiddenByEnding = (s: ReportSection) => claim.ending === 'withdrawn' && s.money;
  const visible = claim.sections
    .map((s, index) => ({ s, index }))
    .filter(({ s }) => !hiddenByEnding(s) && (edit || s.included));

  const moveSection = (index: number, dir: -1 | 1) => {
    const pos = visible.findIndex((v) => v.index === index);
    const target = visible[pos + dir];
    if (target) update({ sections: swap(claim.sections, index, target.index) });
  };

  const assessment = (
    <>
      {(edit || claim.gstNote) && (
        <div className="mt-2">
          <p className="text-xs font-semibold">GST note</p>
          {edit ? (
            <textarea aria-label="GST note" rows={2} className={cellInput} value={claim.gstNote}
              placeholder="GST included or excluded, and why"
              onChange={(e) => update({ gstNote: e.target.value })} />
          ) : (
            <p className="whitespace-pre-wrap text-sm">{claim.gstNote}</p>
          )}
        </div>
      )}
      <LineItemsTable lines={claim.lineItems} totals={claim.totalOverrides} labels={claim.labels} edit={edit}
        onChange={(lineItems) => update({ lineItems })} onTotals={(totalOverrides) => update({ totalOverrides })}
        onLabels={onLabels} />
      <ChainTable
        lines={claim.lineItems}
        chain={claim.chain}
        grossAfterStepId={claim.grossAfterStepId}
        sumInsured={claim.sumInsured}
        totals={claim.totalOverrides}
        labels={claim.labels}
        edit={edit}
        onChange={update}
        onLabels={onLabels}
      />
    </>
  );

  return (
    <div className={edit ? 'bg-[var(--color-neutral-100)] p-0 md:p-6' : ''}>
      <article
        className={`nm-report mx-auto w-full bg-white text-[var(--color-neutral-900)] ${
          edit ? 'p-4 md:min-h-[297mm] md:max-w-[210mm] md:p-[15mm] md:shadow-lg' : ''
        }`}
      >
        <div dangerouslySetInnerHTML={{ __html: getSurveyorHeader(profile) }} />
        <h1 className="my-3 text-center text-base font-bold uppercase">
          <Label k="title" name="Report heading" fallback="Final Survey Report" labels={claim.labels} edit={edit}
            onChange={onLabels} className="text-center text-base font-bold uppercase" />
        </h1>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="font-semibold">Date:</span>
            {edit ? (
              <input aria-label="Report date" type="date" className={`${cellInput} w-auto`} value={claim.reportDate}
                onChange={(e) => update({ reportDate: e.target.value })} />
            ) : (
              <span>{formatDateDMY(claim.reportDate)}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold">Our Ref:</span>
            {edit ? (
              <input aria-label="Our ref" className={`${cellInput} w-auto`} value={claim.ourRef}
                onChange={(e) => update({ ourRef: e.target.value })} />
            ) : (
              <span>{claim.ourRef}</span>
            )}
          </div>
        </div>

        {edit && (
          <label className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            Outcome of this claim
            <select aria-label="Claim ending" className={`${cellInput} w-auto`} value={claim.ending}
              onChange={(e) => update({ ending: e.target.value as ClaimEnding })}>
              {ENDINGS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {claim.ending === 'withdrawn' && <span>Money sections are hidden for a withdrawn claim.</span>}
          </label>
        )}

        <HeaderTable
          fields={claim.header}
          edit={edit}
          onChange={(header) => {
            // Excess "of sum insured" reads claim.sumInsured, so keep it in step with the header.
            // Insured / insurer live in the header too; keep the claim fields (list, fee bill) in step.
            // Only a row the surveyor just changed writes through (older claims have empty rows).
            const changed = (key: string) => {
              const now = header.find((f) => f.key === key)?.value;
              return now !== undefined && now !== claim.header.find((f) => f.key === key)?.value ? now : undefined;
            };
            const si = changed('sumInsured');
            const insured = changed('insured');
            const insurer = changed('insurers');
            update({
              header,
              ...(si !== undefined && { sumInsured: toNumber(si) }),
              ...(insured !== undefined && { insuredName: insured }),
              ...(insurer !== undefined && { insurerName: insurer }),
            });
          }}
        />

        {visible.map(({ s, index }, n) => (
          <SectionBlock
            key={s.key}
            section={s}
            number={n + 1}
            edit={edit}
            canDraft={claim.department === 'marine' && profile.isAdmin === true}
            onChange={(next) => update({ sections: replaceAt(claim.sections, index, next) })}
            onMove={(dir) => moveSection(index, dir)}
            onRemove={() => update({ sections: removeAt(claim.sections, index) })}
          >
            {s.key === 'assessmentOfLoss' ? assessment : null}
          </SectionBlock>
        ))}

        {edit && (
          <TextButton
            onClick={() =>
              update({
                sections: [...claim.sections, { key: `custom-${crypto.randomUUID()}`, title: 'New section', body: '', included: true, money: false }],
              })
            }
          >
            <Plus size={14} />Add section
          </TextButton>
        )}

        <div className="nm-sig" dangerouslySetInnerHTML={{ __html: getSigBlock(profile) }} />
      </article>
    </div>
  );
}
