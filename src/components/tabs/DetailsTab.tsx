'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { AssignmentForm } from '@/components/claim/AssignmentForm';
import { PolicyDetailsForm } from '@/components/claim/PolicyForm';
import { VehicleDetailsForm } from '@/components/claim/VehicleForm';
import { DriverDetailsForm } from '@/components/claim/DriverForm';
import { PermitForm } from '@/components/claim/PermitForm';
import { AccidentDetailsForm } from '@/components/claim/AccidentForm';
import { AtAccidentForm } from '@/components/claim/AtAccidentForm';
import { SurveyForm } from '@/components/claim/SurveyForm';
import { DocumentChecklist } from '@/components/claim/DocumentChecklist';
import { WalkroundNotes } from '@/components/claim/WalkroundNotes';
import { useAIExtraction } from '@/hooks/useAIExtraction';
import { AIReviewDialog } from '@/components/dialogs/AIReviewDialog';
import { needsReview } from '@/lib/ai/needs-review';
import { DocumentReviewSheet } from '@/components/documents/DocumentReviewSheet';
import { UsePhoneFiles } from '@/components/documents/UsePhoneFiles';
import { ingestDocument } from '@/lib/documents/ingest';
import { storeFiles } from '@/components/evidence/DocumentEvidenceViewer';
import type { DocType } from '@/types/documents';
import { useClaimStore } from '@/stores/claim-store';
import type { VehicleType } from '@/types';
import { Sparkles, Loader2, Hash, Wand2, PanelRightOpen, PanelRightClose, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { assignReportNo } from '@/lib/numbering/assign-report-no';
import { SpotTab } from '@/components/tabs/SpotTab';
import { InlineEvidencePanel } from '@/components/evidence/InlineEvidencePanel';
import { EvidencePanelSlot } from '@/components/evidence/EvidencePanelSlot';
import { useEvidencePanel } from '@/hooks/useEvidencePanel';
import { getUnfilledFields } from '@/lib/claims/unfilled-fields';

const VEHICLE_TYPES: { id: VehicleType; label: string }[] = [
  { id: 'private', label: 'Private' },
  { id: 'comm-goods', label: 'Comm. Goods' },
  { id: 'comm-passenger', label: 'Comm. Passenger' },
];

/** "Scan RC" etc. in a section header: pick a file, AI fills that section. */
function ScanButton({ label, busy, onFile }: { label: string; busy: boolean; onFile: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <label className="inline-flex items-center gap-1.5 shrink-0 px-2.5 py-1.5 rounded-md border border-primary/30 text-xs font-medium text-primary cursor-pointer hover:bg-primary/5 has-[:disabled]:opacity-50 has-[:disabled]:cursor-wait">
      {busy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
      Scan {label}
      <input type="file" className="sr-only" accept="image/*,application/pdf" disabled={busy} onChange={onFile} />
    </label>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const STORAGE_KEY_PANEL = 'surveyos-details-evidence-panel';

export function DetailsTab() {
  const currentClaim = useClaimStore(s => s.currentClaim);
  const updateClaim = useClaimStore(s => s.updateClaim);
  const updateSpotDetails = useClaimStore(s => s.updateSpotDetails);
  const { isProcessing, progress, reviewData, triggerExtraction, confirmApply, cancelReview } = useAIExtraction();

  // Evidence panel open/closed + width (px) — persisted in localStorage
  const panel = useEvidencePanel(STORAGE_KEY_PANEL, 380);
  const { panelOpen, togglePanel, containerRef } = panel;
  const [reviewSheet, setReviewSheet] = useState<{ key: string; label: string; file: File } | null>(null);

  const [takingNumber, setTakingNumber] = useState(false);
  const takingNumberRef = useRef(false);
  const formAreaRef = useRef<HTMLDivElement>(null);
  const [unfilledCount, setUnfilledCount] = useState<number | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshUnfilledCount = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = setTimeout(() => {
      if (formAreaRef.current) {
        const fields = getUnfilledFields(formAreaRef.current);
        setUnfilledCount(fields.length);
      }
    }, 150);
  }, []);

  const handleContainerInput = useCallback(() => {
    refreshUnfilledCount();
  }, [refreshUnfilledCount]);

  useEffect(() => {
    refreshUnfilledCount();
    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
    };
  }, [currentClaim, refreshUnfilledCount]);

  const jumpToNextUnfilled = useCallback(() => {
    const unfilled = getUnfilledFields(formAreaRef.current);
    setUnfilledCount(unfilled.length);

    if (unfilled.length === 0) {
      toast.success('All fields in Claim Details are filled!', { id: 'unfilled-jump' });
      return;
    }

    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    let targetIndex = 0;
    const currentIndex = activeEl ? unfilled.indexOf(activeEl as any) : -1;

    if (currentIndex !== -1) {
      targetIndex = (currentIndex + 1) % unfilled.length;
    } else if (activeEl && formAreaRef.current?.contains(activeEl)) {
      const found = unfilled.findIndex(
        el => Boolean(activeEl.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
      );
      targetIndex = found !== -1 ? found : 0;
    } else {
      targetIndex = 0;
    }

    const target = unfilled[targetIndex];
    if (!target) return;

    target.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    target.focus?.({ preventScroll: true });
    if ('select' in target && typeof (target as HTMLInputElement).select === 'function') {
      (target as HTMLInputElement).select();
    }

    const highlightClasses = ['ring-2', 'ring-primary', 'ring-offset-2', 'transition-all'];
    target.classList.add(...highlightClasses);
    setTimeout(() => {
      target.classList.remove(...highlightClasses);
    }, 1600);

    // Resolve field label
    let label = '';
    if (target.id) {
      try {
        const escapedId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(target.id) : target.id;
        const labelEl =
          formAreaRef.current?.querySelector(`label[for="${escapedId}"]`) ||
          document.querySelector(`label[for="${escapedId}"]`);
        if (labelEl) {
          label = labelEl.textContent?.trim() || '';
        }
      } catch {
        // Fallback gracefully if selector fails
      }
    }
    if (!label) {
      const parentLabel = target.closest('label');
      if (parentLabel) {
        label = parentLabel.textContent?.trim() || '';
      }
    }
    if (!label) {
      label = target.getAttribute('aria-label') || '';
    }
    if (!label && 'placeholder' in target && (target as HTMLInputElement).placeholder) {
      label = (target as HTMLInputElement).placeholder.trim();
    }
    if (label) {
      label = label.replace(/\s+/g, ' ').slice(0, 40);
    }

    const message = `${label ? `Field: ${label}` : 'Unfilled field'} (${targetIndex + 1} of ${unfilled.length})`;
    toast.info(message, { id: 'unfilled-jump', duration: 1800 });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'j' || e.key === 'J' || e.code === 'KeyJ')) {
        e.preventDefault();
        jumpToNextUnfilled();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [jumpToNextUnfilled]);

  if (!currentClaim) return null;

  const docSlots = [
    { id: 'rc', label: 'RC Copy' },
    { id: 'dl', label: 'Driving Licence' },
    { id: 'policy', label: 'Policy Schedule' }
  ];

  const runIngest = async (key: string, file: File) => {
    try {
      await ingestDocument({
        claimId: currentClaim.id,
        docType: key as DocType,
        file,
        slotKey: key,
        triggerExtraction,
      });
    } catch (err) {
      console.error('[DetailsTab] Document ingestion failed, falling back to direct extraction:', err);
      try {
        await triggerExtraction(key, file);
      } catch (extractErr) {
        console.error('[DetailsTab] Fallback extraction failed:', extractErr);
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, key: string) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (await needsReview([file])) {
      const label = docSlots.find(s => s.id === key)?.label ?? key.toUpperCase();
      setReviewSheet({ key, label, file });
      return;
    }
    await runIngest(key, file);
  };

  const scan = (id: string) => (
    <ScanButton
      label={docSlots.find(s => s.id === id)?.label ?? id}
      busy={isProcessing}
      onFile={(e) => handleFileChange(e, id)}
    />
  );
  const phoneRc = (
    <UsePhoneFiles
      types={['rc', 'rcBack']}
      className="h-8 px-2.5 text-xs"
      disabled={isProcessing}
      onPick={(file) => {
        storeFiles(currentClaim.id, 'rc', [file]);
        void triggerExtraction('rc', file);
      }}
    />
  );

  const phoneDl = (
    <UsePhoneFiles
      types={['dl', 'dlBack']}
      className="h-8 px-2.5 text-xs"
      disabled={isProcessing}
      onPick={(file) => {
        storeFiles(currentClaim.id, 'dl', [file]);
        void triggerExtraction('dl', file);
      }}
    />
  );

  const phonePolicy = (
    <UsePhoneFiles
      types={['policy']}
      className="h-8 px-2.5 text-xs"
      disabled={isProcessing}
      onPick={(file) => {
        storeFiles(currentClaim.id, 'policy', [file]);
        void triggerExtraction('policy', file);
      }}
    />
  );

  const isValuation = currentClaim.surveyType === 'valuation';

  const surveyLabel =currentClaim.surveyType === 'spot' ? 'Spot Survey' :
                      currentClaim.surveyType === 'final' ? 'Final Survey' :
                      currentClaim.surveyType === 'valuation' ? 'Valuation / Break-in' : 'Survey';

  return (
    <div ref={containerRef} style={{ display: 'flex', height: '100%', gap: 0, overflow: 'hidden', position: 'relative' }}>

      {/* ── LEFT: Form area ─────────────────────────────────────────────────── */}
      <div
        ref={formAreaRef}
        onInput={handleContainerInput}
        style={{ flex: 1, minWidth: 0, overflowY: 'auto' }}
        className="@container px-4 pt-4 pb-10 md:px-8 md:pt-6"
      >
        <div className="w-full max-w-[1400px] mx-auto space-y-6">

          {/* Header row */}
          <div className="flex justify-between items-start gap-4">
            <div>
              <h2 className="text-2xl font-medium tracking-tight">Claim Details</h2>
              <p className="text-muted-foreground text-sm">
                One section per document, dates on the right. Changes save automatically offline.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={jumpToNextUnfilled}
                className="gap-2 shadow-sm shrink-0"
                aria-keyshortcuts="Alt+J"
                title={`Jump to next unfilled field (Alt+J) — ${unfilledCount ?? 0} remaining`}
              >
                {unfilledCount === 0 ? (
                  <>
                    <CheckCircle2 size={16} className="text-emerald-500" />
                    <span>All Filled</span>
                  </>
                ) : (
                  <>
                    <AlertCircle size={16} className="text-amber-500" />
                    <span>Unfilled</span>
                    {typeof unfilledCount === 'number' && unfilledCount > 0 && (
                      <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                        {unfilledCount}
                      </span>
                    )}
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={togglePanel}
                className="gap-2 shadow-sm shrink-0"
                title={panelOpen ? 'Hide Evidence Viewer' : 'Show Evidence Viewer'}
              >
                {panelOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
                Evidence
              </Button>
            </div>
          </div>

          {/* Report Number */}
          <div
            className="flex flex-wrap items-center gap-4 px-5 py-4 rounded-2xl bg-[var(--color-neutral-50)] border border-primary/20"
          >
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 bg-primary/15">
              <Hash size={16} className="text-primary" />
            </div>
            <div className="flex-1 min-w-48">
              <div className="text-[10px] font-medium uppercase tracking-[0.2em] mb-1 text-primary/70">
                {surveyLabel} Report No.
              </div>
              <input
                value={currentClaim.reportNo || ''}
                onChange={e => {
                  updateClaim({ reportNo: e.target.value });
                  if (currentClaim.surveyType === 'spot') {
                    updateSpotDetails({ reportNo: e.target.value });
                  }
                }}
                placeholder="Auto-assigned on creation — edit if needed"
                className="w-full bg-transparent text-lg font-medium tracking-wide focus:outline-none placeholder:font-normal placeholder:text-sm text-foreground caret-primary"
              />
            </div>
            <button
              type="button"
              disabled={takingNumber}
              onClick={async () => {
                if (takingNumberRef.current) return;
                if (currentClaim.reportNo && !confirm('Overwrite existing report number?')) return;
                takingNumberRef.current = true;
                setTakingNumber(true);
                const claimId = currentClaim.id;
                let next: string | null;
                try {
                  next = await assignReportNo(currentClaim.surveyType);
                } finally {
                  takingNumberRef.current = false;
                  setTakingNumber(false);
                }
                if (!next) return;
                if (useClaimStore.getState().currentClaimId !== claimId) {
                  toast.error(`Number ${next} was not applied — the claim changed. Assign again on the right claim.`);
                  return;
                }
                updateClaim({ reportNo: next });
                if (currentClaim.surveyType === 'spot') {
                  const today = new Date().toISOString().split('T')[0];
                  updateSpotDetails({
                    reportNo: next,
                    ...(!currentClaim.spotDetails?.reportDate && { reportDate: today }),
                    ...(!currentClaim.spotDetails?.allotmentDate && { allotmentDate: today }),
                  });
                }
                toast.success(`Allocated: ${next}`);
              }}
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all hover:scale-110 bg-primary/20 text-primary"
              title="Auto-allocate next sequential number"
            >
              <Wand2 size={15} />
            </button>
            <div
              className="text-[10px] font-medium px-3 py-1 rounded-full flex-shrink-0 bg-primary/15 text-primary border border-primary/30"
            >
              {currentClaim.reportNo ? 'Assigned' : 'Pending'}
            </div>

            {/* Chosen in New Claim, but a wrong pick must be undoable: it
                decides which sections (permit, load) show. Switching only
                hides or shows fields; stored values are kept. */}
            <div className="flex items-center gap-2 flex-shrink-0 @2xl:border-l @2xl:pl-4 border-primary/20">
              <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-primary/70">Vehicle</span>
              <div role="radiogroup" aria-label="Vehicle type" className="inline-flex rounded-lg border border-input overflow-hidden bg-background">
                {VEHICLE_TYPES.map(t => {
                  const active = currentClaim.vehicleType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        if (active) return;
                        updateClaim({ vehicleType: t.id });
                        toast.success(`Vehicle type: ${t.label}`);
                      }}
                      className={`px-2.5 py-1.5 text-xs font-medium border-r border-input last:border-r-0 transition-colors ${active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {isProcessing && (
            <div className="sticky top-0 z-10 p-3 rounded-xl bg-primary text-primary-foreground shadow-lg flex items-center gap-3 animate-in zoom-in-95">
              <Loader2 className="animate-spin text-white" size={16} />
              <span className="text-sm font-medium">{progress || 'Processing document...'}</span>
            </div>
          )}

          {/* Option B: one section per source document, in the order the
              papers come off the file. Data paths are unchanged. */}
          <div className="space-y-6">
            <AssignmentForm />
            <PolicyDetailsForm scan={scan('policy')} usePhone={phonePolicy} />
            <VehicleDetailsForm scan={scan('rc')} usePhone={phoneRc} />
            {!isValuation && <DriverDetailsForm scan={scan('dl')} usePhone={phoneDl} />}
            <PermitForm />
            {!isValuation && <AccidentDetailsForm />}
            {!isValuation && <AtAccidentForm />}
            <SurveyForm />
            {!isValuation && <DocumentChecklist />}
            <WalkroundNotes />
          </div>

          {currentClaim.surveyType === 'spot' && <SpotTab />}
        </div>
      </div>

      <EvidencePanelSlot panel={panel}>
        <InlineEvidencePanel claimId={currentClaim.id} />
      </EvidencePanelSlot>

      {reviewSheet && (
        <DocumentReviewSheet
          open
          slotLabel={reviewSheet.label}
          files={[reviewSheet.file]}
          onCancel={() => setReviewSheet(null)}
          onConfirm={async (_all, forAI) => {
            const { key, file } = reviewSheet;
            const targetFile = forAI[0] ?? file;
            await runIngest(key, targetFile);
            setReviewSheet(null);

          }}
        />
      )}

      <AIReviewDialog
        isOpen={!!reviewData}
        onClose={cancelReview}
        onConfirm={confirmApply}
        title={reviewData?.key || ''}
        data={reviewData?.data}
      />

    </div>
  );
}
