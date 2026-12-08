'use client';

/**
 * ReportPreviewPanel
 *
 * A self-contained live preview panel that renders any HTML report string
 * inside a zoomed iframe. Drop it at the bottom of any tab to give a
 * "live report preview" experience without the floating widget.
 *
 * Props:
 *   html       – The full HTML body string (NOT a complete document).
 *   onPrint    – Called when the user clicks "Print / Export".
 *   title      – Panel heading shown in the dark header bar.
 *   printLabel – Label on the print button (default "Print / Export").
 */

import { useEffect, useMemo, useState, useRef } from 'react';
import DOMPurify from 'dompurify';
import { Printer, FileText, Download } from 'lucide-react';
import { downloadAsWord } from '@/lib/reports/word-export';

interface ReportPreviewPanelProps {
  html: string;
  onPrint: () => void;
  title?: string;
  printLabel?: string;
  /**
   * When set, shows a Word export button that saves the very same `html`
   * shown in the preview and sent to the printer — one source, two outputs.
   */
  wordFilename?: string;
  /** Running-footer text for the Word export — matches the printed footer. */
  footerLeft?: string;
  /** Lets the caller ask something first; it must call `run` to export. */
  beforeExport?: (run: () => void) => void;
}

/** Wraps an HTML body fragment into a complete A4-ish preview document. */
function wrapInDocument(body: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Barlow', Arial, sans-serif;
      font-size: 7.8pt;
      background: #e8eaed;
      color: #000;
    }
    .page {
      width: 210mm;
      min-height: 297mm;
      padding: 10mm 12mm;
      background: #fff;
      margin: 8mm auto;
      box-shadow: 0 2px 12px rgba(0,0,0,0.18);
    }
    @media print {
      @page { size: A4 portrait; margin: 10mm 12mm; }
      body { background: none; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .page { margin: 0 !important; box-shadow: none !important; width: 100% !important; padding: 0 !important; }
    }
  </style>
</head>
<body>
  <div class="page">${body}</div>
</body>
</html>`;
}

export function ReportPreviewPanel({
  html,
  onPrint,
  title = 'Live Report Preview',
  printLabel = 'Print / Export',
  wordFilename,
  footerLeft = '',
  beforeExport,
}: ReportPreviewPanelProps) {
  // As tall as the screen (minus the 44 px header and 14 px grip), opening at the zoom
  // where one whole A4 page (1123 px + 60 px margins) fits; later pages scroll inside.
  const [height, setHeight] = useState(() =>
    typeof window === 'undefined' ? 520 : Math.max(520, window.innerHeight - 60));
  const [boxWidth, setBoxWidth] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setBoxWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const zoom = Math.max(0.3, Math.min(height / 1183, boxWidth ? (boxWidth - 20) / 794 : 1));
  const htmlRef = useRef(html);
  htmlRef.current = html;
  const srcDoc = useMemo(() => {
    if (!html) return '';
    // Sanitize the body fragment before wrapping — prevents XSS from
    // user-supplied claim/profile data interpolated into report HTML.
    const clean = typeof window !== 'undefined'
      ? DOMPurify.sanitize(html, { ADD_TAGS: ['style'], ADD_ATTR: ['style'] })
      : html;
    return wrapInDocument(clean);
  }, [html]);

  const handleMouseDown = (e: React.MouseEvent) => {
    const startY = e.clientY;
    const startHeight = height;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientY - startY;
      const newHeight = Math.max(300, startHeight + delta);
      setHeight(newHeight);
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  return (
    <div
      ref={containerRef}
      className="rounded-2xl overflow-hidden bg-card border border-border"
    >
      {/* ── Panel header ── */}
      <div
        className="flex items-center justify-between px-6 py-3"
        style={{ background: 'var(--color-neutral-900)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}
      >
        <div className="flex items-center gap-2">
          <FileText size={13} className="text-primary" />
          <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-primary">
            {title}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {wordFilename && (
            <button
              onClick={() => {
                // The caller's gate dialog can change the claim, and so `html`, before this runs.
                const run = () => downloadAsWord(htmlRef.current, wordFilename, footerLeft);
                if (beforeExport) beforeExport(run);
                else run();
              }}
              disabled={!html}
              title="Download this exact report as an editable Word file"
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[10px] font-medium uppercase tracking-wide transition-all hover:opacity-80 active:scale-95 disabled:opacity-40 border border-white/25 text-white"
            >
              <Download size={11} />
              Word
            </button>
          )}
          <button
            onClick={onPrint}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[10px] font-medium uppercase tracking-wide transition-all hover:opacity-80 active:scale-95 bg-primary text-primary-foreground"
          >
            <Printer size={11} />
            {printLabel}
          </button>
        </div>
      </div>

      {/* ── Preview iframe ── */}
      <div
        style={{
          background: 'var(--color-neutral-200)',
          height,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {html ? (
          <iframe
            key={html.slice(0, 80)} /* re-mount only when content changes significantly */
            srcDoc={srcDoc}
            title={title}
            style={{
              border: 'none',
              display: 'block',
              zoom,
              width: boxWidth ? `${Math.floor(boxWidth / zoom)}px` : '210mm',
              height: `${Math.floor(height / zoom)}px`,
            }}
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <p className="text-[11px] font-medium animate-pulse text-muted-foreground">
              Generating preview…
            </p>
          </div>
        )}
      </div>

      {/* ── Resize handle ── */}
      <div
        onMouseDown={handleMouseDown}
        style={{
          height: 14,
          cursor: 'ns-resize',
          background: 'var(--color-neutral-900)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          userSelect: 'none',
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--color-primary)', opacity: 0.5 }}
          />
        ))}
      </div>
    </div>
  );
}
