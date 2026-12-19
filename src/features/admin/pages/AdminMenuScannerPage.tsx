import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { AdminConfirmDialog } from '@/features/admin/components/AdminConfirmDialog';
import {
  AdminErrorBanner,
  AdminLoadingState,
} from '@/features/admin/components/AdminFeedback';
import {
  MenuScannerPhotoQueue,
  type UploadedMenuPhoto,
} from '@/features/admin/components/MenuScannerPhotoQueue';
import { MenuScannerReviewTable } from '@/features/admin/components/MenuScannerReviewTable';
import {
  buildApprovedImportPayload,
  buildDraftItemsFromScan,
  createEmptyDraftRow,
  evaluateDraftRowState,
  importApprovedScannedMenu,
  scanMenuImageWithAi,
  validateScannerImageFile,
} from '@/features/admin/services/adminMenuScannerService';
import {
  fetchAdminCategories,
  fetchAdminMenuItems,
} from '@/features/admin/services/adminMenuService';
import { useDocumentTitle } from '@/hooks';
import type {
  AdminCategory,
  AdminMenuItem,
  ImportScannedMenuResult,
  RawScannedMenuDish,
  ScannedMenuDishDraft,
} from '@/types';

const MAX_PHOTOS_PER_SCAN = 10;

interface RawPageExtract {
  pageIndex: number;
  filename: string;
  rawText: string;
  pageWarnings: string[];
}

/**
 * Admin AI Menu Scanner powered by NVIDIA Nemotron 3.5 Parse.
 * Extracts structured categories, dishes, prices, and variants into an editable
 * staging table before explicit admin approval and transactional database import.
 */
export function AdminMenuScannerPage() {
  useDocumentTitle('AI Menu Scanner');

  const [existingCategories, setExistingCategories] = useState<AdminCategory[]>([]);
  const [existingMenuItems, setExistingMenuItems] = useState<AdminMenuItem[]>([]);
  const [loadingMenuContext, setLoadingMenuContext] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [photos, setPhotos] = useState<UploadedMenuPhoto[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<{ current: number; total: number } | null>(null);

  const [drafts, setDrafts] = useState<ScannedMenuDishDraft[]>([]);
  const [rawExtracts, setRawExtracts] = useState<RawPageExtract[]>([]);
  const [showRawText, setShowRawText] = useState(false);

  const [showConfirmImport, setShowConfirmImport] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportScannedMenuResult | null>(null);

  const previewUrlsRef = useRef<Set<string>>(new Set());

  const loadExistingCatalog = useCallback(async () => {
    setLoadingMenuContext(true);
    setError(null);
    try {
      const [cats, items] = await Promise.all([fetchAdminCategories(), fetchAdminMenuItems()]);
      setExistingCategories(cats);
      setExistingMenuItems(items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load existing categories and dishes.',
      );
    } finally {
      setLoadingMenuContext(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAdminCategories(), fetchAdminMenuItems()])
      .then(([cats, items]) => {
        if (cancelled) return;
        setExistingCategories(cats);
        setExistingMenuItems(items);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load existing categories and dishes.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingMenuContext(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const activeUrls = previewUrlsRef.current;
    return () => {
      for (const url of activeUrls) {
        URL.revokeObjectURL(url);
      }
      activeUrls.clear();
    };
  }, []);

  const handleAddFiles = (fileList: FileList | File[]) => {
    setError(null);
    setImportResult(null);
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const remainingSlots = MAX_PHOTOS_PER_SCAN - photos.length;
    if (remainingSlots <= 0) {
      setError(`You can queue up to ${MAX_PHOTOS_PER_SCAN} menu photos per scan batch.`);
      return;
    }

    const accepted: UploadedMenuPhoto[] = [];
    const errors: string[] = [];

    for (const file of incoming.slice(0, remainingSlots)) {
      const validationMsg = validateScannerImageFile(file);
      if (validationMsg) {
        errors.push(validationMsg);
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      accepted.push({
        id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl,
        status: 'pending',
        extractedCount: 0,
        errorMessage: null,
      });
    }

    if (incoming.length > remainingSlots) {
      errors.push(`Only the first ${remainingSlots} photo(s) were added (max ${MAX_PHOTOS_PER_SCAN}).`);
    }

    if (accepted.length > 0) {
      setPhotos((prev) => [...prev, ...accepted]);
    }
    if (errors.length > 0) {
      setError(errors.join(' '));
    }
  };

  const handleMovePhoto = (index: number, direction: 'up' | 'down') => {
    setPhotos((prev) => {
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleClearAllPhotos = () => {
    setPhotos((prev) => {
      for (const photo of prev) {
        URL.revokeObjectURL(photo.previewUrl);
        previewUrlsRef.current.delete(photo.previewUrl);
      }
      return [];
    });
    setRawExtracts([]);
  };

  const handleStartScan = async () => {
    if (photos.length === 0 || isScanning) return;

    setError(null);
    setImportResult(null);
    setIsScanning(true);
    setScanProgress({ current: 0, total: photos.length });
    setRawExtracts([]);

    const allExtractedItems: RawScannedMenuDish[] = [];
    const collectedExtracts: RawPageExtract[] = [];
    const scanErrors: string[] = [];

    // Reset all photo statuses to pending before scanning
    setPhotos((prev) =>
      prev.map((p) => ({
        ...p,
        status: 'pending',
        extractedCount: 0,
        errorMessage: null,
      })),
    );

    for (let i = 0; i < photos.length; i += 1) {
      const currentPhoto = photos[i];
      setScanProgress({ current: i + 1, total: photos.length });
      setPhotos((prev) =>
        prev.map((p) => (p.id === currentPhoto.id ? { ...p, status: 'scanning' } : p)),
      );

      try {
        const result = await scanMenuImageWithAi(currentPhoto.file, i);
        allExtractedItems.push(...result.items);
        collectedExtracts.push({
          pageIndex: i,
          filename: currentPhoto.file.name,
          rawText: result.rawText,
          pageWarnings: result.pageWarnings,
        });
        setPhotos((prev) =>
          prev.map((p) =>
            p.id === currentPhoto.id
              ? { ...p, status: 'done', extractedCount: result.items.length, errorMessage: null }
              : p,
          ),
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to scan menu image.';
        scanErrors.push(`Page ${i + 1} (${currentPhoto.file.name}): ${msg}`);
        setPhotos((prev) =>
          prev.map((p) =>
            p.id === currentPhoto.id ? { ...p, status: 'error', errorMessage: msg } : p,
          ),
        );
      }
    }

    setRawExtracts(collectedExtracts);
    if (allExtractedItems.length > 0) {
      setDrafts(buildDraftItemsFromScan(allExtractedItems, existingCategories, existingMenuItems));
    } else if (scanErrors.length === 0) {
      setDrafts([]);
      setError(
        'NVIDIA Nemotron finished scanning, but no dish rows could be parsed. Inspect the extracted raw text preview below or add rows manually.',
      );
    }

    if (scanErrors.length > 0) {
      setError(scanErrors.join(' | '));
    }

    setIsScanning(false);
    setScanProgress(null);
  };

  const handleUpdateDraft = (
    clientId: string,
    updater: (draft: ScannedMenuDishDraft) => ScannedMenuDishDraft,
  ) => {
    setDrafts((prev) => prev.map((d) => (d.clientId === clientId ? updater(d) : d)));
  };

  const handleRemoveDraft = (clientId: string) => {
    setDrafts((prev) => prev.filter((d) => d.clientId !== clientId));
  };

  const handleAddManualRow = () => {
    setDrafts((prev) => [...prev, createEmptyDraftRow()]);
  };

  const handleToggleSelectAll = (select: boolean) => {
    setDrafts((prev) => {
      if (!select) {
        return prev.map((d) => ({ ...d, selected: false }));
      }
      const batchCounts = new Map<string, number>();
      for (const item of prev) {
        const key = `${item.categoryName.trim().toLowerCase()}::${item.name.trim().toLowerCase()}`;
        if (item.categoryName.trim() && item.name.trim()) {
          batchCounts.set(key, (batchCounts.get(key) ?? 0) + 1);
        }
      }
      return prev.map((d) => {
        const state = evaluateDraftRowState(d, existingCategories, existingMenuItems, batchCounts);
        const canAutoSelect =
          state.blockingIssues.length === 0 && !state.duplicateExistingItem;
        return { ...d, selected: canAutoSelect };
      });
    });
  };

  const selectedDrafts = useMemo(() => drafts.filter((d) => d.selected), [drafts]);

  const confirmSummary = useMemo(() => {
    const batchCounts = new Map<string, number>();
    for (const d of selectedDrafts) {
      const key = `${d.categoryName.trim().toLowerCase()}::${d.name.trim().toLowerCase()}`;
      if (d.categoryName.trim() && d.name.trim()) {
        batchCounts.set(key, (batchCounts.get(key) ?? 0) + 1);
      }
    }

    const newCatNames = new Set<string>();
    let duplicateSkippedExpected = 0;

    for (const d of selectedDrafts) {
      const state = evaluateDraftRowState(d, existingCategories, existingMenuItems, batchCounts);
      if (state.duplicateExistingItem) {
        duplicateSkippedExpected += 1;
      }
      if (!state.matchedExistingCategory && d.categoryName.trim()) {
        newCatNames.add(d.categoryName.trim().toLowerCase());
      }
    }

    return {
      totalSelected: selectedDrafts.length,
      newCategoriesCount: newCatNames.size,
      duplicateSkippedExpected,
    };
  }, [selectedDrafts, existingCategories, existingMenuItems]);

  const handleConfirmImport = async () => {
    if (selectedDrafts.length === 0 || isImporting) return;

    setIsImporting(true);
    setError(null);
    try {
      const payload = buildApprovedImportPayload(selectedDrafts);
      const result = await importApprovedScannedMenu(payload);
      setImportResult(result);
      setShowConfirmImport(false);
      // Mark imported dishes as deselected and refresh live menu snapshot
      const importedNames = new Set(
        result.importedItems.map((i) => `${i.categoryName.toLowerCase()}::${i.name.toLowerCase()}`),
      );
      setDrafts((prev) =>
        prev.map((d) =>
          importedNames.has(`${d.categoryName.trim().toLowerCase()}::${d.name.trim().toLowerCase()}`)
            ? { ...d, selected: false }
            : d,
        ),
      );
      await loadExistingCatalog();
    } catch (err) {
      setShowConfirmImport(false);
      setError(err instanceof Error ? err.message : 'Menu import failed.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-gold/20 px-3 py-1 text-[11px] font-bold tracking-wider text-brand-orange uppercase">
            <Sparkles className="size-3.5" aria-hidden="true" />
            NVIDIA Nemotron 3.5 AI
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold text-brand-dark sm:text-4xl">
            AI Menu Scanner
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Upload photos of your printed restaurant menu, review extracted dishes and prices, and
            approve before importing to the live menu.
          </p>
        </div>

        <Link
          to="/admin/menu"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border-strong)] bg-white px-4 py-2 text-xs font-bold text-brand-dark transition-colors hover:border-brand-gold sm:text-sm"
        >
          <span>Open Menu &amp; Addons</span>
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {error && <AdminErrorBanner message={error} onRetry={() => void loadExistingCatalog()} />}

      {/* Import Result Banner */}
      {importResult && (
        <div
          role="status"
          className="space-y-3 rounded-[var(--radius-card)] border border-emerald-300 bg-emerald-50 p-5 text-emerald-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="size-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <h2 className="text-base font-bold">
                Menu Import Complete — {importResult.importedCount}{' '}
                {importResult.importedCount === 1 ? 'dish' : 'dishes'} added
              </h2>
            </div>

            <Link
              to="/admin/menu"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <span>Manage Imported Dishes</span>
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          <p className="text-xs leading-relaxed text-emerald-900 sm:text-sm">
            Created <strong>{importResult.createdCategoriesCount}</strong> new{' '}
            {importResult.createdCategoriesCount === 1 ? 'category' : 'categories'}, reused{' '}
            <strong>{importResult.reusedCategoriesCount}</strong> existing, and skipped{' '}
            <strong>{importResult.skippedDuplicatesCount}</strong> duplicate{' '}
            {importResult.skippedDuplicatesCount === 1 ? 'item' : 'items'} (existing manually
            created dishes were left untouched).
          </p>

          {importResult.skippedItems.length > 0 && (
            <p className="text-xs text-emerald-800">
              Skipped duplicates:{' '}
              {importResult.skippedItems
                .slice(0, 8)
                .map((item) => `${item.name} (${item.categoryName})`)
                .join(', ')}
              {importResult.skippedItems.length > 8
                ? ` and ${importResult.skippedItems.length - 8} more`
                : ''}
              .
            </p>
          )}
        </div>
      )}

      {loadingMenuContext ? (
        <AdminLoadingState label="Loading existing menu catalog for duplicate checks..." />
      ) : (
        <>
          <MenuScannerPhotoQueue
            photos={photos}
            isScanning={isScanning}
            scanProgress={scanProgress}
            onAddFiles={handleAddFiles}
            onMovePhoto={handleMovePhoto}
            onRemovePhoto={handleRemovePhoto}
            onClearAllPhotos={handleClearAllPhotos}
            onStartScan={() => {
              void handleStartScan();
            }}
          />

          {/* Raw Extracted Text Accordion (optional cross-reference for uncertain items) */}
          {rawExtracts.length > 0 && (
            <div className="rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-4 shadow-2xs">
              <button
                type="button"
                aria-expanded={showRawText}
                onClick={() => setShowRawText((prev) => !prev)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-bold text-brand-dark sm:text-sm"
              >
                <span className="inline-flex items-center gap-2">
                  <FileText className="size-4 text-brand-orange" aria-hidden="true" />
                  Raw Extracted OCR Text ({rawExtracts.length}{' '}
                  {rawExtracts.length === 1 ? 'page' : 'pages'})
                </span>
                {showRawText ? (
                  <ChevronUp className="size-4 text-ink-muted" aria-hidden="true" />
                ) : (
                  <ChevronDown className="size-4 text-ink-muted" aria-hidden="true" />
                )}
              </button>

              {showRawText && (
                <div className="mt-4 space-y-3 border-t border-[var(--color-border-subtle)] pt-3">
                  {rawExtracts.map((extract) => (
                    <div key={extract.pageIndex} className="space-y-1.5">
                      <p className="text-xs font-bold text-brand-dark">
                        Page {extract.pageIndex + 1}: {extract.filename}
                      </p>
                      {extract.pageWarnings.length > 0 && (
                        <p className="text-xs font-medium text-amber-800">
                          {extract.pageWarnings.join(' ')}
                        </p>
                      )}
                      <pre className="max-h-56 overflow-auto rounded-xl bg-surface-light p-3 font-mono text-xs whitespace-pre-wrap text-brand-dark">
                        {extract.rawText || '(No text extracted)'}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Review Table (shown once scanned or if admin clicks manual entry) */}
          {drafts.length > 0 ? (
            <MenuScannerReviewTable
              drafts={drafts}
              existingCategories={existingCategories}
              existingMenuItems={existingMenuItems}
              isImporting={isImporting}
              onUpdateDraft={handleUpdateDraft}
              onRemoveDraft={handleRemoveDraft}
              onAddManualRow={handleAddManualRow}
              onToggleSelectAll={handleToggleSelectAll}
              onApproveImport={() => setShowConfirmImport(true)}
            />
          ) : (
            photos.length === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white px-5 py-4 text-xs text-ink-muted">
                <span>
                  Prefer to enter a dish manually in the staging table without scanning first?
                </span>
                <Button type="button" variant="outline" size="sm" onClick={handleAddManualRow}>
                  Add Manual Staging Row
                </Button>
              </div>
            )
          )}
        </>
      )}

      <AdminConfirmDialog
        open={showConfirmImport}
        title="Approve & Import Scanned Menu"
        description={`Import ${confirmSummary.totalSelected} approved ${
          confirmSummary.totalSelected === 1 ? 'dish' : 'dishes'
        } into the live restaurant catalog (${confirmSummary.newCategoriesCount} new ${
          confirmSummary.newCategoriesCount === 1 ? 'category' : 'categories'
        }).${
          confirmSummary.duplicateSkippedExpected > 0
            ? ` ${confirmSummary.duplicateSkippedExpected} duplicate item(s) matching existing dishes will be automatically skipped.`
            : ''
        } Existing manually created categories and dishes will remain untouched.`}
        confirmLabel="Approve & Import Menu"
        isDanger={false}
        isLoading={isImporting}
        onConfirm={() => {
          void handleConfirmImport();
        }}
        onCancel={() => {
          if (!isImporting) setShowConfirmImport(false);
        }}
      />
    </div>
  );
}
