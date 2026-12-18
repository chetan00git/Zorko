import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { Check, Copy, Image as ImageIcon, RefreshCw, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui';
import { AdminConfirmDialog } from '@/features/admin/components/AdminConfirmDialog';
import {
  AdminEmptyState,
  AdminErrorBanner,
  AdminLoadingState,
} from '@/features/admin/components/AdminFeedback';
import {
  deleteMenuImage,
  listMenuImages,
  uploadMenuImage,
} from '@/features/admin/services/adminStorageService';
import { useDocumentTitle } from '@/hooks';
import type { AdminStorageImage } from '@/types';

/**
 * Supabase Storage (`menu-images`) manager allowing authorized admins/managers
 * to upload, preview, copy public URLs, and delete menu photos.
 */
export function AdminImagesPage() {
  useDocumentTitle('Image Management');

  const [images, setImages] = useState<AdminStorageImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminStorageImage | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchImages = useCallback(async () => {
    try {
      const files = await listMenuImages('dishes');
      setImages(files);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to list menu images.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadImages = useCallback(() => {
    setLoading(true);
    setError(null);
    return fetchImages();
  }, [fetchImages]);

  useEffect(() => {
    let cancelled = false;
    listMenuImages('dishes')
      .then((files) => {
        if (cancelled) return;
        setImages(files);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to list menu images.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadMenuImage(file, 'dishes');
      setImages((prev) => [uploaded, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleCopyUrl = async (img: AdminStorageImage) => {
    try {
      await navigator.clipboard.writeText(img.publicUrl);
      setCopiedPath(img.path);
      window.setTimeout(() => setCopiedPath(null), 2000);
    } catch {
      setError('Could not copy URL to clipboard.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteMenuImage(deleteTarget.path);
      setImages((prev) => prev.filter((img) => img.path !== deleteTarget.path));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete image.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-brand-dark sm:text-4xl">
            Image Management
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Upload and manage food photos in the <code className="font-mono">menu-images</code>{' '}
            Storage bucket (max 5 MB: JPEG, PNG, WebP, AVIF).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="size-4" />}
            onClick={() => void loadImages()}
          >
            Refresh
          </Button>

          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full bg-brand-gold px-4 py-1.5 text-sm font-semibold text-brand-dark shadow-sm transition-colors hover:bg-brand-gold-hover">
            <Upload className="size-4" aria-hidden="true" />
            <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              disabled={uploading}
              onChange={(e) => void handleFileUpload(e)}
              className="visually-hidden"
            />
          </label>
        </div>
      </div>

      {error && <AdminErrorBanner message={error} onRetry={() => void loadImages()} />}

      {loading ? (
        <AdminLoadingState label="Loading Storage images..." />
      ) : images.length === 0 ? (
        <AdminEmptyState
          icon={<ImageIcon className="size-6" />}
          title="No uploaded images yet"
          description="Upload dish photography to use across categories and menu items."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {images.map((img) => {
            const isCopied = copiedPath === img.path;
            return (
              <article
                key={img.path}
                className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white shadow-2xs"
              >
                <div className="aspect-[4/3] bg-surface-light">
                  <img
                    src={img.publicUrl}
                    alt={img.name}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="truncate text-xs font-bold text-brand-dark">{img.name}</p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    {img.sizeBytes ? `${Math.round(img.sizeBytes / 1024)} KB` : 'Image'}
                  </p>

                  <div className="mt-auto flex items-center gap-2 pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      fullWidth
                      leftIcon={isCopied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                      onClick={() => void handleCopyUrl(img)}
                    >
                      {isCopied ? 'Copied URL' : 'Copy URL'}
                    </Button>
                    <button
                      type="button"
                      aria-label={`Delete ${img.name}`}
                      onClick={() => setDeleteTarget(img)}
                      className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-red-200 text-red-600 transition-colors hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Storage Image"
        description={`Delete "${deleteTarget?.name ?? ''}" from Supabase Storage? Any dish referencing this URL will lose its photo until updated.`}
        confirmLabel="Delete Image"
        isLoading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
