import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Loader2,
  ScanLine,
  Trash2,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/utils';

export type ScannedPhotoStatus = 'pending' | 'scanning' | 'done' | 'error';

export interface UploadedMenuPhoto {
  id: string;
  file: File;
  previewUrl: string;
  status: ScannedPhotoStatus;
  extractedCount: number;
  errorMessage: string | null;
}

export interface MenuScannerPhotoQueueProps {
  photos: UploadedMenuPhoto[];
  isScanning: boolean;
  scanProgress: { current: number; total: number } | null;
  onAddFiles: (files: FileList | File[]) => void;
  onMovePhoto: (index: number, direction: 'up' | 'down') => void;
  onRemovePhoto: (id: string) => void;
  onClearAllPhotos: () => void;
  onStartScan: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Multi-photo upload, reorder, removal, and NVIDIA Nemotron scan trigger panel.
 */
export function MenuScannerPhotoQueue({
  photos,
  isScanning,
  scanProgress,
  onAddFiles,
  onMovePhoto,
  onRemovePhoto,
  onClearAllPhotos,
  onStartScan,
}: MenuScannerPhotoQueueProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onAddFiles(event.target.files);
    }
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    if (!isScanning && event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      onAddFiles(event.dataTransfer.files);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isScanning && !dragActive) {
      setDragActive(true);
    }
  };

  return (
    <section
      aria-label="Upload menu photos"
      className="space-y-4 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-brand-dark">
            Step 1: Upload Menu Photos (JPG, PNG, WebP)
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Upload one or multiple clear photos of your printed menu, reorder pages if needed, then
            scan with NVIDIA Nemotron AI.
          </p>
        </div>

        {photos.length > 0 && (
          <button
            type="button"
            disabled={isScanning}
            onClick={onClearAllPhotos}
            className="cursor-pointer rounded-full border border-[var(--color-border-strong)] px-3 py-1 text-xs font-semibold text-ink-muted transition-colors hover:border-red-400 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear Photos ({photos.length})
          </button>
        )}
      </div>

      {/* Dropzone */}
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragActive(false)}
        className={cn(
          'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-7 text-center transition-colors',
          dragActive
            ? 'border-brand-orange bg-brand-gold/10'
            : 'border-[var(--color-border-strong)] bg-surface-light/60 hover:border-brand-gold',
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          disabled={isScanning}
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Choose printed menu photos"
        />
        <span
          className="flex size-11 items-center justify-center rounded-full bg-brand-gold/20 text-brand-orange"
          aria-hidden="true"
        >
          <Upload className="size-5" />
        </span>
        <p className="mt-3 text-sm font-bold text-brand-dark">
          Drag &amp; drop menu photos here, or browse files
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Supports JPG, PNG, and WebP up to 12 MB per photo (max 10 pages per scan).
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isScanning}
          leftIcon={<Upload className="size-4" />}
          onClick={() => fileInputRef.current?.click()}
          className="mt-4"
        >
          Select Menu Photos
        </Button>
      </div>

      {/* Uploaded Photo Cards */}
      {photos.length > 0 && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {photos.map((photo, index) => (
              <div
                key={photo.id}
                className={cn(
                  'flex flex-col overflow-hidden rounded-2xl border bg-surface-light/40 transition-colors',
                  photo.status === 'error'
                    ? 'border-red-300 bg-red-50/40'
                    : photo.status === 'done'
                      ? 'border-emerald-300 bg-emerald-50/20'
                      : 'border-[var(--color-border-subtle)]',
                )}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-brand-dark/5">
                  <img
                    src={photo.previewUrl}
                    alt={`Uploaded menu page ${index + 1}: ${photo.file.name}`}
                    className="size-full object-cover"
                  />
                  <span className="absolute top-2 left-2 rounded-full bg-brand-dark/85 px-2.5 py-0.5 text-[11px] font-bold text-brand-gold">
                    Page {index + 1}
                  </span>

                  <div className="absolute top-2 right-2 flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isScanning || index === 0}
                      aria-label={`Move page ${index + 1} up`}
                      onClick={() => onMovePhoto(index, 'up')}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full bg-white/95 text-brand-dark shadow-xs transition-colors hover:bg-brand-gold disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowUp className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={isScanning || index === photos.length - 1}
                      aria-label={`Move page ${index + 1} down`}
                      onClick={() => onMovePhoto(index, 'down')}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full bg-white/95 text-brand-dark shadow-xs transition-colors hover:bg-brand-gold disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowDown className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={isScanning}
                      aria-label={`Remove page ${index + 1}`}
                      onClick={() => onRemovePhoto(photo.id)}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full bg-white/95 text-red-600 shadow-xs transition-colors hover:bg-red-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                  <div>
                    <p className="truncate text-xs font-bold text-brand-dark" title={photo.file.name}>
                      {photo.file.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      {formatFileSize(photo.file.size)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                    {photo.status === 'pending' && (
                      <span className="text-ink-muted">Ready to scan</span>
                    )}
                    {photo.status === 'scanning' && (
                      <span className="inline-flex items-center gap-1 text-brand-orange">
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                        Scanning with NVIDIA AI...
                      </span>
                    )}
                    {photo.status === 'done' && (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        Scanned ({photo.extractedCount} items found)
                      </span>
                    )}
                    {photo.status === 'error' && (
                      <span className="inline-flex items-start gap-1 text-red-600">
                        <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                        <span>{photo.errorMessage ?? 'Scan failed'}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Scan Progress + CTA */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--color-border-subtle)] pt-4">
            <div className="min-w-0 flex-1">
              {isScanning && scanProgress ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-brand-dark">
                    Scanning menu page {scanProgress.current} of {scanProgress.total} with NVIDIA
                    Nemotron AI...
                  </p>
                  <div className="h-2 w-full max-w-md overflow-hidden rounded-full bg-surface-light">
                    <div
                      className="h-full rounded-full bg-brand-orange transition-all duration-300"
                      style={{
                        width: `${Math.round((scanProgress.current / Math.max(1, scanProgress.total)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-ink-muted">
                  Extracted items will open in an editable preview table — nothing is published to
                  the live menu until you review and approve.
                </p>
              )}
            </div>

            <Button
              type="button"
              variant="primary"
              size="md"
              isLoading={isScanning}
              disabled={photos.length === 0 || isScanning}
              leftIcon={<ScanLine className="size-4" />}
              onClick={onStartScan}
            >
              Scan Menu with AI
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
