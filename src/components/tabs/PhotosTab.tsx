'use client';

import { useMemo, useState, useCallback } from 'react';
import { useClaimStore } from '@/stores/claim-store';
import { listFilesInFolder, findClaimFolderId } from '@/lib/drive';
import { findNewDrivePhotos } from '@/lib/photos/drive-photo-diff';
import { downloadDrivePhotos } from '@/lib/photos/download-drive-photos';
import { partitionPhotos } from '@/lib/photos/document-annexure';
import { rotateImage90 } from '@/lib/photos/rotate-image';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import {
  Trash2, Image as ImageIcon, Settings, Loader2,
  UploadCloud, Camera, Eye, EyeOff, LayoutGrid, Sliders, CloudDownload,
  RotateCw,
} from 'lucide-react';
import type { PhotoLayout, PhotoSheetOptions, PageOrientation } from '@/types/assessment';
import { DEFAULT_PHOTO_SHEET_OPTIONS } from '@/components/pdf/PhotoSheetDocument';
import { DocumentAnnexureSection } from '@/components/tabs/photos/DocumentAnnexureSection';
import { usePhotoUpload } from '@/hooks/usePhotoUpload';
import { PhonePhotosDialog } from '@/components/photos/PhonePhotosDialog';
import { PhoneVideosCard } from '@/components/photos/PhoneVideosCard';
import type { PhotoTag } from '@/types/documents';
import dynamic from 'next/dynamic';

// ── Single dynamic boundary per pdf component ────────────────────────────────
// Both PDFDownloadLink/PDFViewer + PhotoSheetDocument must be in the SAME
// static import chunk.  We dynamically load only the outer wrapper here.

const PhotoSheetDownloadButton = dynamic(
  () => import('@/components/pdf/PhotoSheetDownloadButton').then(m => m.PhotoSheetDownloadButton),
  {
    ssr: false,
    loading: () => (
      <button disabled className="flex items-center gap-2 px-5 py-2.5 rounded-md text-sm font-semibold bg-muted text-muted-foreground cursor-not-allowed shadow-sm">
        <Loader2 size={16} className="animate-spin" /> Loading…
      </button>
    ),
  },
);

const PhotoSheetPreview = dynamic(
  () => import('@/components/pdf/PhotoSheetPreview').then(m => m.PhotoSheetPreview),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[72vh] rounded-lg bg-muted/40 flex items-center justify-center gap-3 text-muted-foreground text-sm">
        <Loader2 size={20} className="animate-spin" />
        Loading PDF viewer…
      </div>
    ),
  },
);

// ── Helpers ──────────────────────────────────────────────────────────────────

const LAYOUT_OPTIONS: { value: PhotoLayout; label: string }[] = [
  { value: 4, label: '4 Photos  –  2 × 2'             },
  { value: 6, label: '6 Photos  –  3 × 2 (recommended)' },
  { value: 8, label: '8 Photos  –  2 × 4'             },
  { value: 9, label: '9 Photos  –  3 × 3'             },
];

export interface PhotoOrientationButtonProps {
  item: { w?: number; h?: number; dataUrl: string };
  index: number;
  isRotating: boolean;
  disabled?: boolean;
  onRotate: (index: number, dataUrl: string) => void | Promise<void>;
}

export function PhotoOrientationButton({
  item,
  index,
  isRotating,
  disabled,
  onRotate,
}: PhotoOrientationButtonProps) {
  if (item.w == null || item.h == null) return null;
  const isPortrait = item.h > item.w;

  return (
    <button
      type="button"
      onClick={() => void onRotate(index, item.dataUrl)}
      disabled={isRotating || disabled}
      title={`${isPortrait ? 'Portrait' : 'Landscape'} (click to rotate 90°)`}
      aria-label={`Rotate photo 90° (currently ${isPortrait ? 'portrait' : 'landscape'})`}
      className={`absolute top-2 left-2 px-1.5 py-0.5 rounded text-[9px] font-medium backdrop-blur-sm flex items-center gap-1 transition-all cursor-pointer hover:shadow-sm ${
        isPortrait
          ? 'bg-status-success-tint text-status-success hover:bg-status-success/20'
          : 'bg-status-warning-tint text-status-warning hover:bg-status-warning/20'
      } ${isRotating ? 'opacity-80' : ''}`}
    >
      <span>{isPortrait ? '▯' : '▭'}</span>
      {isRotating ? (
        <Loader2 size={10} className="animate-spin" data-testid="rotate-spinner" />
      ) : (
        <RotateCw size={10} data-testid="rotate-icon" />
      )}
    </button>
  );
}

export async function rotatePhoto(
  index: number,
  dataUrl: string,
  replacePhotoImage: (index: number, dataUrl: string, w: number, h: number) => void,
  setRotatingIndex?: (idx: number | null) => void,
) {
  setRotatingIndex?.(index);
  try {
    const rotated = await rotateImage90(dataUrl);
    replacePhotoImage(index, rotated.dataUrl, rotated.w, rotated.h);
    return rotated;
  } catch (error) {
    toast.error('Could not rotate this photo.');
    throw error;
  } finally {
    setRotatingIndex?.(null);
  }
}

// ─────────────────────────────────────────────────────────────────────────────

export function PhotosTab() {
  const {
    currentClaim,
    addPhoto,
    setPhotoTag,
    deletePhoto,
    updatePhotoName,
    updatePhotoLayout,
    replacePhotoImage,
  } = useClaimStore();

  const [showPreview,  setShowPreview]  = useState(false);
  const [options, setOptions] = useState<PhotoSheetOptions>({ ...DEFAULT_PHOTO_SHEET_OPTIONS });
  const [restoringDrive, setRestoringDrive] = useState(false);
  const [rotatingIndex, setRotatingIndex] = useState<number | null>(null);
  const { uploadPhotos, isProcessing } = usePhotoUpload();

  const handleRotate = useCallback(
    async (index: number, dataUrl: string) => {
      try {
        await rotatePhoto(index, dataUrl, replacePhotoImage, setRotatingIndex);
      } catch {
        // toast error already handled in rotatePhoto
      }
    },
    [replacePhotoImage],
  );

  if (!currentClaim) return null;

  // The photo array is shared with the Document Annexure (claim.photos,
  // discriminated by PhotoItem.kind) — this gallery must only ever show
  // damage photos. `index` below is always the position in the FULL array;
  // never pass the filtered map position to deletePhoto / updatePhotoName.
  const damagePhotos = partitionPhotos(currentClaim.photos).damage;

  // ── Upload handler ────────────────────────────────────────────────────────
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) void uploadPhotos(files);
    event.target.value = '';
  };

  // ── Options helpers ───────────────────────────────────────────────────────
  const setOpt = <K extends keyof PhotoSheetOptions>(key: K, value: PhotoSheetOptions[K]) =>
    setOptions(prev => ({ ...prev, [key]: value }));

  const resetOptions = () => setOptions({ ...DEFAULT_PHOTO_SHEET_OPTIONS });

  const handleRestoreFromDrive = async () => {
    setRestoringDrive(true);
    try {
      const folderId = currentClaim.gDriveFolderId ?? await findClaimFolderId(currentClaim.id);
      if (!folderId) {
        toast.info('No Google Drive folder found for this claim.');
        return;
      }
      const files = await listFilesInFolder(folderId);
      const imageFiles = findNewDrivePhotos(
        currentClaim.photos,
        files.filter(f => f.mimeType.startsWith('image/')),
      );
      if (imageFiles.length === 0) {
        toast.info('No new photos found in Google Drive for this claim.');
        return;
      }
      const claimId = currentClaim.id;
      const { added, failed } = await downloadDrivePhotos(
        imageFiles,
        addPhoto,
        () => useClaimStore.getState().currentClaim?.id === claimId,
      );
      if (added > 0) toast.success(`Downloaded ${added} photo${added === 1 ? '' : 's'} from Google Drive.`);
      if (failed.length > 0) toast.error(`${failed.length} photo(s) couldn't be downloaded from Drive.`);
    } catch {
      toast.error('Failed to download photos from Drive. Check your connection.');
    } finally {
      setRestoringDrive(false);
    }
  };

  const hasPhotos = damagePhotos.length > 0;
  const canRestoreFromDrive = !hasPhotos;

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* ── Toolbar ── */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-medium tracking-tight">Photo Engine</h2>
          <p className="text-muted-foreground text-sm mt-1">
            Upload damage photos. The PDF auto-selects portrait or landscape A4 based on photo orientation.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Drive Download Trigger */}
          <button
            type="button"
            onClick={handleRestoreFromDrive}
            disabled={restoringDrive}
            className="flex items-center gap-2 px-4 py-2.5 rounded-md font-semibold text-sm transition-all shadow-sm border border-border bg-background hover:bg-muted text-foreground hover:border-primary/50 disabled:opacity-60"
            title="Check Google Drive for photos added from another device"
          >
            {restoringDrive ? <Loader2 size={16} className="animate-spin text-primary" /> : <CloudDownload size={16} className="text-primary" />}
            {restoringDrive ? 'Downloading…' : 'Sync from Drive'}
          </button>

          {hasPhotos && (
            <>
              {/* Preview toggle */}
              <button
                onClick={() => setShowPreview(v => !v)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-md font-semibold text-sm transition-all shadow-sm border ${
                  showPreview
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background border-border hover:border-primary hover:text-primary'
                }`}
              >
                {showPreview ? <EyeOff size={16} /> : <Eye size={16} />}
                {showPreview ? 'Hide Preview' : 'Preview PDF'}
              </button>

              {/* Download */}
              <PhotoSheetDownloadButton claim={currentClaim} options={options} />
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">

        {/* ── Settings panel ── */}
        <div className="lg:col-span-1 space-y-4">

          {/* Layout */}
          <Card className="border-border shadow-sm">
            <CardHeader className="bg-card/50 pb-3 border-b border-border">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <LayoutGrid size={15} className="text-primary" />
                Layout
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Photos per page</Label>
                <select
                  value={currentClaim.photoLayout}
                  onChange={(e) => updatePhotoLayout(parseInt(e.target.value) as PhotoLayout)}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:ring-1 focus:ring-primary"
                >
                  {LAYOUT_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>

              {/* Orientation Option */}
              <div className="space-y-1.5 mt-4">
                <div className="flex justify-between items-center">
                  <Label className="text-xs text-muted-foreground">Page Orientation</Label>
                </div>
                <select
                  value={options.pageOrientation}
                  onChange={(e) => setOpt('pageOrientation', e.target.value as PageOrientation)}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:ring-1 focus:ring-primary"
                >
                  <option value="portrait">Portrait A4</option>
                  <option value="landscape">Landscape A4</option>
                </select>
              </div>

              {/* Report No on sheet — RI photo sheets carry the RI ref instead */}
              <div className="space-y-1.5 mt-4">
                <div className="flex justify-between items-center">
                  <Label className="text-xs text-muted-foreground">Report No on sheet</Label>
                  {currentClaim.reinspection?.refNo && (
                    <button
                      type="button"
                      onClick={() => setOpt('reportNo', currentClaim.reinspection.refNo)}
                      className="text-[11px] px-2 py-0.5 rounded-full border border-primary/40 text-primary hover:bg-primary/10"
                    >
                      Use RI Ref
                    </button>
                  )}
                </div>
                <Input
                  value={options.reportNo ?? currentClaim.reportNo ?? ''}
                  onChange={e => setOpt('reportNo', e.target.value || undefined)}
                  placeholder="Final survey report no."
                  className="h-9 text-sm"
                />
              </div>
            </CardContent>
          </Card>

          {/* PDF options */}
          <Card className="border-border shadow-sm">
            <CardHeader className="bg-card/50 pb-3 border-b border-border">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Sliders size={15} className="text-primary" />
                PDF Options
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">

              {/* Page padding */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <Label className="text-xs text-muted-foreground">Page margin</Label>
                  <span className="text-xs font-mono text-muted-foreground">{options.pagePadding} pt</span>
                </div>
                <input
                  type="range" min={15} max={45} step={1}
                  value={options.pagePadding}
                  onChange={e => setOpt('pagePadding', parseInt(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              {/* Cell gap */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <Label className="text-xs text-muted-foreground">Gap between photos</Label>
                  <span className="text-xs font-mono text-muted-foreground">{options.cellGap} pt</span>
                </div>
                <input
                  type="range" min={4} max={20} step={1}
                  value={options.cellGap}
                  onChange={e => setOpt('cellGap', parseInt(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              {/* Border toggle */}
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Cell border</Label>
                <button
                  onClick={() => setOpt('showBorder', !options.showBorder)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    options.showBorder ? 'bg-primary' : 'bg-muted-foreground/30'
                  }`}
                >
                  <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                    options.showBorder ? 'translate-x-4' : 'translate-x-0.5'
                  }`} />
                </button>
              </div>

              {/* Border colour (visible when border on) */}
              {options.showBorder && (
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground">Border colour</Label>
                  <input
                    type="color"
                    value={options.borderColor}
                    onChange={e => setOpt('borderColor', e.target.value)}
                    className="h-7 w-12 rounded border border-border cursor-pointer p-0.5"
                  />
                </div>
              )}

              {/* Reset */}
              <button
                onClick={resetOptions}
                className="w-full text-xs text-muted-foreground hover:text-foreground py-1.5 rounded border border-dashed border-border hover:border-foreground transition-colors"
              >
                Reset to defaults
              </button>
            </CardContent>
          </Card>

          {/* Storage info */}
          <div className="text-xs text-muted-foreground bg-muted p-3 rounded-md space-y-1">
            <p><strong>{damagePhotos.length}</strong> photo(s) loaded</p>
            <p>Stored as compressed JPEG in browser memory (IndexedDB).</p>
          </div>
        </div>

        {/* ── Main panel ── */}
        <div className="lg:col-span-3 space-y-6">

          {/* PDF Preview */}
          {showPreview && hasPhotos && (
            <Card className="border-border shadow-sm overflow-hidden">
              <CardHeader className="bg-card/50 pb-3 border-b border-border flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Eye size={15} className="text-primary" />
                  Live PDF Preview
                </CardTitle>
                <span className="text-xs text-muted-foreground">
                  Changes to layout or options update the preview instantly
                </span>
              </CardHeader>
              <CardContent className="p-0">
                <PhotoSheetPreview claim={currentClaim} options={options} />
              </CardContent>
            </Card>
          )}

          {/* Restore / Download from Drive banner — prominent when this device has no local photos */}
          {canRestoreFromDrive && (
            <Card className="border-primary/30 shadow-sm bg-primary/5">
              <CardContent className="p-6 flex flex-col items-center justify-center text-center gap-3">
                <CloudDownload size={36} className="text-primary opacity-80" />
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Photos in Google Drive</h3>
                  <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                    {currentClaim.isActive
                      ? 'This claim has photos stored in Google Drive from another device or session. Download them to view and generate photo sheets on this laptop.'
                      : 'Photos were removed from this device when the claim was archived to free up space. They are still saved in your Google Drive.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRestoreFromDrive}
                  disabled={restoringDrive}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-sm font-medium transition-all shadow-sm ${
                    restoringDrive
                      ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-70'
                      : 'bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer'
                  }`}
                >
                  {restoringDrive
                    ? <><Loader2 size={15} className="animate-spin" /> Downloading to this Laptop…</>
                    : <><CloudDownload size={15} /> Download to this Laptop</>}
                </button>
              </CardContent>
            </Card>
          )}

          {/* Upload dropzone */}
          <Card className="border-border shadow-sm border-dashed bg-muted/10">
            <CardContent className="p-8 flex flex-col items-center justify-center min-h-[180px]">
              <UploadCloud size={44} className="text-muted-foreground mb-4 opacity-50" />
              <h3 className="text-base font-medium mb-1">Upload Photos</h3>
              <p className="text-sm text-muted-foreground mb-5 text-center max-w-sm">
                Select collision photos. Compressed locally to save memory.
                Portrait and landscape photos are handled automatically.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Label
                  htmlFor="photo-camera"
                  className={`md:hidden cursor-pointer inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground ${isProcessing ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  <Camera size={16} /> Camera
                </Label>
                <Label
                  htmlFor="photo-upload"
                  className={`cursor-pointer inline-flex min-h-[44px] md:min-h-0 md:h-10 items-center justify-center rounded-md bg-primary px-8 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 ${isProcessing ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  {isProcessing ? 'Compressing…' : 'Gallery / Browse'}
                </Label>
                <PhonePhotosDialog onAdd={(files, meta) => void uploadPhotos(files, meta)} disabled={isProcessing} />
              </div>
              <input
                id="photo-upload"
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={handleFileUpload}
                disabled={isProcessing}
              />
              <input
                id="photo-camera"
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleFileUpload}
                disabled={isProcessing}
              />
            </CardContent>
          </Card>

          {/* Gallery grid */}
          {hasPhotos && (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {damagePhotos.map(({ item, index }, idx) => {
                const isPortrait = item.h != null && item.w != null && item.h > item.w;
                return (
                  <div key={index} className="group relative rounded-lg border border-border bg-card overflow-hidden shadow-sm hover:shadow-md transition-all">
                    <div className="aspect-[4/3] bg-muted relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.dataUrl}
                        alt={item.name}
                        className="absolute inset-0 w-full h-full object-contain bg-muted"
                      />
                      {/* Delete */}
                      <button
                        onClick={() => deletePhoto(index)}
                        className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm text-destructive hover:bg-destructive hover:text-white p-1.5 rounded-md [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 transition-all"
                      >
                        <Trash2 size={13} />
                      </button>
                      {/* Index badge — counts displayed damage photos 1..N, not the store index */}
                      <div className="absolute bottom-2 left-2 bg-background/80 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] font-mono text-muted-foreground shadow-sm flex items-center gap-1">
                        <ImageIcon size={9} /> {idx + 1}
                      </div>
                      {/* Orientation button */}
                      {item.w != null && item.h != null && (
                        <PhotoOrientationButton
                          item={item}
                          index={index}
                          isRotating={rotatingIndex === index}
                          disabled={rotatingIndex !== null}
                          onRotate={handleRotate}
                        />
                      )}
                    </div>
                    <div className="p-2 border-t border-border">
                      <Input
                        value={item.name}
                        onChange={(e) => updatePhotoName(index, e.target.value)}
                        placeholder="Caption…"
                        className="h-7 text-xs border-transparent hover:border-input focus:bg-background px-2"
                      />
                      {/* ponytail: tag is a label on the photo; the folder entry keeps its original type. Link them when the photos move out of the record. */}
                      <select
                        value={item.tag ?? ''}
                        onChange={(e) => setPhotoTag(index, (e.target.value || undefined) as PhotoTag | undefined)}
                        className="mt-1 w-full text-[10px] rounded border border-border bg-background px-1 py-0.5"
                        title="Which portal slot this shot is for"
                      >
                        <option value="">Damage</option>
                        <option value="front">Front</option>
                        <option value="rear">Rear</option>
                        <option value="left">Left side</option>
                        <option value="right">Right side</option>
                        <option value="chassis">Chassis number</option>
                        <option value="odometer">Odometer</option>
                        <option value="spot">Spot</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <PhoneVideosCard />
        </div>
      </div>

      <DocumentAnnexureSection />
    </div>
  );
}
