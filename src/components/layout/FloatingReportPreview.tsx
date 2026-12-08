'use client';

import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import DOMPurify from 'dompurify';
import { useClaimStore } from '@/stores/claim-store';
import { useProfileStore } from '@/stores/profile-store';
import { useUIStore } from '@/stores/ui-store';
import { buildStandardFinalSurveyHTML } from '@/lib/reports/standard-report-builder';
import { buildUIICFinalHTML, buildUIICBillCheckHTML } from '@/lib/reports/uiic-final-builder';
import { buildSpotFeeBillHTML, motorInvoiceAmounts } from '@/lib/reports/spot-fee-bill-builder';
import { buildValuationReportHTML } from '@/lib/reports/valuation-report-builder';
import { calculateAssessmentSummary, getCompulsoryExcess } from '@/lib/calculations';
import { getVehicleAgeMonths } from '@/lib/calculations/depreciation';
import { SpotPrintReport } from '@/components/print/SpotPrintReport';
import { useReactToPrint } from 'react-to-print';
import { recordPrinted } from '@/lib/claims/printed';
import type { PrintedKind } from '@/types/claim';
import { usePrintGate } from '@/hooks/usePrintGate';
import { useClaimInvoices } from '@/hooks/useClaimInvoices';
import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/auth-store';
import { refreshInvoiceOnPrint } from '@/lib/invoices/repo';
import { FileText, Printer, X, GripHorizontal } from 'lucide-react';

type ReportFormat = 'standard' | 'uiic' | 'std-bill' | 'uiic-bill' | 'spot' | 'fee-bill' | 'valuation';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Which printed-log entry a floating-preview format records. Spot is recorded by its own print handler. */
export function printKindFor(format: ReportFormat): PrintedKind | null {
  switch (format) {
    case 'standard': case 'uiic': return 'surveyReport';
    case 'std-bill': case 'uiic-bill': return 'billCheckReport';
    case 'fee-bill': return 'feeBill';
    case 'valuation': return 'valuationReport';
    default: return null;
  }
}

// Opens as tall as the screen and as wide as one whole A4 page at that height
// (48 px header, 20 px for the scrollbar; A4 is 794 × 1123 px).
function defaultSize() {
  if (typeof window === 'undefined') return { width: 460, height: 580 };
  const height = Math.max(400, window.innerHeight - 32);
  return { width: Math.round(((height - 48) / 1123) * 794) + 20, height };
}

function safePos() {
  if (typeof window === 'undefined') return { x: 200, y: 100 };
  return { x: Math.max(0, window.innerWidth - defaultSize().width - 20), y: 16 };
}

function sanitizeReport(html: string): string {
  if (!html || typeof window === 'undefined') return html;
  return DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true,
    FORCE_BODY: false,
    ADD_TAGS: ['style', 'link'],
    ADD_ATTR: ['style', 'media', 'type'],
  });
}

// ─── Component ────────────────────────────────────────────────────────────────

export function FloatingReportPreview({ defaultOpen = false }: { defaultOpen?: boolean } = {}) {
  const currentClaim = useClaimStore(s => s.currentClaim);
  const profile = useProfileStore(s => s.profile);
  const { activeTab } = useUIStore();
  const { live } = useClaimInvoices(currentClaim?.id ?? null);

  const [open, setOpen] = useState(defaultOpen);
  const [format, setFormat] = useState<ReportFormat>('standard');
  const [html, setHtml] = useState('');
  const [pos, setPos] = useState(safePos);
  const [size, setSize] = useState(defaultSize);

  const dragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const resizing = useRef(false);
  const resizeStart = useRef({ x: 0, y: 0, w: 460, h: 580, px: 0, py: 0 });
  const spotPrintRef = useRef<HTMLDivElement>(null);
  const { gate, gateDialog } = usePrintGate();

  // Sanitize report HTML to prevent XSS via user-supplied claim field content.
  // WHOLE_DOCUMENT preserves <html>/<head>/<body> structure needed for iframe srcDoc.
  const sanitizedHtml = useMemo(() => sanitizeReport(html), [html]);

  // ── Auto-detect format on tab / claim change ────────────────────────────────
  useEffect(() => {
    if (!currentClaim) return;
    
    if (activeTab === 'fees') {
      setFormat('fee-bill');
      return;
    }
    
    if (currentClaim.surveyType === 'spot') {
      setFormat('spot');
    } else if (currentClaim.surveyType === 'valuation') {
      if (format !== 'valuation' && format !== 'fee-bill') setFormat('valuation');
    } else {
      if (activeTab === 'bill-check') {
        const isUIIC = currentClaim.policy?.insurerName?.toLowerCase().includes('united');
        setFormat(isUIIC ? 'uiic-bill' : 'std-bill');
      } else if (activeTab === 'reinspection') {
        // UIIC format directly represents Reinspection well
        if (format !== 'standard' && format !== 'uiic') setFormat('uiic');
      } else {
        if (format === 'std-bill' || format === 'uiic-bill' || format === 'fee-bill' || format === 'valuation') {
          setFormat('standard');
        }
      }
    }
  }, [currentClaim?.id, currentClaim?.surveyType, currentClaim?.policy?.insurerName, activeTab]);

  // ── Debounced HTML generation ────────────────────────────────────────────────
  useEffect(() => {
    if (!currentClaim || format === 'spot') {
      setHtml('');
      return;
    }
    const timer = setTimeout(() => {
      try {
        let out = '';
        if (format === 'uiic') {
          out = buildUIICFinalHTML(currentClaim, profile);
        } else if (format === 'std-bill') {
          out = buildStandardFinalSurveyHTML(currentClaim, profile, 'bill-check');
        } else if (format === 'uiic-bill') {
          out = buildUIICBillCheckHTML(currentClaim, profile);
        } else if (format === 'fee-bill') {
          out = buildSpotFeeBillHTML(currentClaim, profile, live);
        } else if (format === 'valuation') {
          out = buildValuationReportHTML(currentClaim, profile);
        } else {
          out = buildStandardFinalSurveyHTML(currentClaim, profile);
        }
        setHtml(out);
      } catch {
        setHtml('');
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [currentClaim, profile, format, live]);

  // ── Dragging ─────────────────────────────────────────────────────────────────
  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      dragging.current = true;
      dragOffset.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    },
    [pos]
  );

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    setPos(prev => ({
      x: Math.max(0, Math.min(window.innerWidth - size.width, e.clientX - dragOffset.current.x)),
      y: Math.max(0, Math.min(window.innerHeight - 48, e.clientY - dragOffset.current.y)),
    }));
  }, [size.width]);

  const onPointerUp = useCallback(() => {
    dragging.current = false;
  }, []);

  // ── Resizing ──────────────────────────────────────────────────────────────────
  // Top-left grip: dragging left/up expands width/height and moves pos accordingly
  const onResizePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    resizing.current = true;
    resizeStart.current = { x: e.clientX, y: e.clientY, w: size.width, h: size.height, px: pos.x, py: pos.y };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  }, [size, pos]);

  const onResizePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizing.current) return;
    const { x: sx, y: sy, w: sw, h: sh, px, py } = resizeStart.current;
    const dx = e.clientX - sx;
    const dy = e.clientY - sy;

    // Right and bottom edges stay fixed; top-left corner moves
    const rightEdge = px + sw;
    const bottomEdge = py + sh;

    // Clamp new top-left pos: can't go below 0, can't make panel smaller than min
    const newPosX = Math.max(0, Math.min(rightEdge - 320, px + dx));
    const newPosY = Math.max(0, Math.min(bottomEdge - 300, py + dy));

    setPos({ x: newPosX, y: newPosY });
    setSize({ width: rightEdge - newPosX, height: bottomEdge - newPosY });
  }, []);

  const onResizePointerUp = useCallback(() => {
    resizing.current = false;
  }, []);

  // ── Print ─────────────────────────────────────────────────────────────────────
  const handleSpotPrint = useReactToPrint({
    contentRef: spotPrintRef,
    documentTitle: `Spot-Report-${currentClaim?.vehicle?.registrationNumber ?? 'Draft'}`,
    onAfterPrint: () => {
      const open = useClaimStore.getState().currentClaim;
      if (open) recordPrinted(open.id, 'spotReport');
    },
  });

  const handleHtmlPrint = useCallback(() => {
    if (!sanitizedHtml) return;
    const run = () => {
      // The gate dialog edits the claim, and `html` is debounced 400ms behind it,
      // so gated formats are rebuilt from the store here instead of reusing it.
      const latest = useClaimStore.getState().currentClaim;
      const fresh = !latest ? null
        : format === 'uiic' ? buildUIICFinalHTML(latest, profile)
        : format === 'std-bill' ? buildStandardFinalSurveyHTML(latest, profile, 'bill-check')
        : format === 'uiic-bill' ? buildUIICBillCheckHTML(latest, profile)
        : format === 'standard' ? buildStandardFinalSurveyHTML(latest, profile)
        : null;
      const win = window.open('', '_blank');
      if (!win) return;
      const printedKind = printKindFor(format);
      if (latest && printedKind) recordPrinted(latest.id, printedKind);
      win.document.write(fresh === null ? sanitizedHtml : sanitizeReport(fresh));
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 300);
      const { activeWorkspaceUid: firmUid, user } = useAuthStore.getState();
      if (format === 'fee-bill' && latest && live && firmUid) {
        // ponytail: offline writes queue and sync later, so the print never waits on the refresh.
        refreshInvoiceOnPrint(db, firmUid, live, motorInvoiceAmounts(latest), latest.feeBill?.billTo ?? { office: '', address: '', gstin: '' }, user?.email ?? '')
          .catch(() => toast.error('Invoice record not updated — printed anyway'));
      }
    };
    const kind = format === 'uiic' ? 'uiic-final'
      : format === 'uiic-bill' ? 'uiic-bill-check'
      : format === 'std-bill' ? 'bill-check'
      : format === 'standard' ? 'final'
      : null;
    if (kind) gate(kind, run);
    else run();
  }, [sanitizedHtml, format, gate, profile, live]);

  const handlePrint = format === 'spot' ? handleSpotPrint : handleHtmlPrint;

  // Zoom scales with panel width so content gets bigger as popup grows
  const zoom = Math.max(0.3, (size.width - 20) / 794);

  // ── Guard ─────────────────────────────────────────────────────────────────────
  if (!currentClaim || activeTab === 'reports') return null;

  // ── FAB ───────────────────────────────────────────────────────────────────────
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-24 md:bottom-6 right-6 z-50 hidden md:flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-medium uppercase tracking-wider transition-all hover:scale-105 active:scale-95"
        style={{
          background: 'var(--color-neutral-900)',
          color: 'var(--color-primary)',
          boxShadow: '0 8px 32px color-mix(in srgb, var(--color-neutral-900) 45%, transparent)',
        }}
      >
        <FileText size={13} />
        Live Preview
      </button>
    );
  }

  // ── Panel ─────────────────────────────────────────────────────────────────────
  return (
    <>
    {gateDialog}
    <div
      className="fixed z-50 flex flex-col rounded-2xl overflow-hidden"
      style={{
        left: pos.x,
        top: pos.y,
        width: size.width,
        height: size.height,
        background: 'var(--color-neutral-50)',
        border: '1px solid var(--color-neutral-200)',
        boxShadow: '0 20px 60px color-mix(in srgb, var(--color-neutral-900) 35%, transparent)',
        userSelect: 'none',
      }}
    >
      {/* ── Header / drag handle ── */}
      <div
        className="flex items-center gap-2 px-3 flex-shrink-0 cursor-grab active:cursor-grabbing"
        style={{ background: 'var(--color-neutral-900)', height: 48 }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <GripHorizontal size={12} style={{ color: 'var(--color-neutral-400)', flexShrink: 0 }} />
        <FileText size={12} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
        <span
          className="text-[10px] font-medium uppercase tracking-widest flex-1 truncate"
          style={{ color: 'var(--color-primary)' }}
        >
          Live Report Preview
        </span>

        {/* Format tabs */}
        <div
          className="flex items-center gap-0.5 rounded-lg p-0.5 flex-shrink-0 bg-white/[0.08]"
        >
          {(currentClaim?.surveyType === 'spot'
              ? (['spot', 'fee-bill'] as const)
              : currentClaim?.surveyType === 'valuation'
              ? (['valuation', 'fee-bill'] as const)
              : (['standard', 'uiic', 'std-bill', 'uiic-bill', 'fee-bill'] as const)).map(f => (
            <button
              key={f}
              onPointerDown={e => e.stopPropagation()}
              onClick={() => setFormat(f)}
              className="px-2 py-1 rounded-md text-[9px] font-medium uppercase tracking-wide transition-all"
              style={{
                background: format === f ? 'var(--color-primary)' : 'transparent',
                color: format === f ? 'var(--color-neutral-900)' : 'var(--color-neutral-400)',
              }}
            >
              {f === 'standard' ? 'Std' :
               f === 'uiic' ? 'UIIC' :
               f === 'std-bill' ? 'Std Bill' :
               f === 'uiic-bill' ? 'UIIC Bill' :
               f === 'fee-bill' ? 'Fees' :
               f === 'valuation' ? 'Valuation' : 'Spot'}
            </button>
          ))}
        </div>

        {/* Print */}
        <button
          onPointerDown={e => e.stopPropagation()}
          onClick={handlePrint}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-medium uppercase tracking-wide transition-all hover:opacity-80 flex-shrink-0"
          style={{ background: 'var(--color-primary)', color: 'var(--color-neutral-900)' }}
        >
          <Printer size={10} />
          Print
        </button>

        {/* Close */}
        <button
          onPointerDown={e => e.stopPropagation()}
          onClick={() => setOpen(false)}
          className="p-1 rounded transition-colors hover:bg-white/10 flex-shrink-0"
          style={{ color: 'var(--color-neutral-400)' }}
        >
          <X size={12} />
        </button>
      </div>

      {/* ── Preview area ── */}
      <div
        className="flex-1 overflow-auto"
        style={{ background: 'var(--color-neutral-100)', position: 'relative' }}
      >
        {format === 'spot' ? (
          <div style={{ padding: 8, zoom }}>
            <SpotPrintReport ref={spotPrintRef} claim={currentClaim} profile={profile} />
          </div>
        ) : sanitizedHtml ? (
          <iframe
            key={format}
            srcDoc={sanitizedHtml}
            title="Report Preview"
            style={{
              border: 'none',
              display: 'block',
              zoom,
              width: '210mm',
              height: `${Math.ceil(size.height / zoom) + 400}px`,
            }}
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <span className="text-[11px] font-medium text-muted-foreground">
              Generating preview…
            </span>
          </div>
        )}
      </div>

      {/* ── Resize grip (top-left corner) ── */}
      <div
        onPointerDown={onResizePointerDown}
        onPointerMove={onResizePointerMove}
        onPointerUp={onResizePointerUp}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 22,
          height: 22,
          cursor: 'nwse-resize',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'flex-start',
          padding: 4,
          zIndex: 10,
        }}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M1 9L9 1M1 5L5 1M1 1" stroke="var(--color-primary)" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      </div>
    </div>
    </>
  );
}
