import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { evaluateDraftRowState } from '@/features/admin/services/adminMenuScannerService';
import type { AdminCategory, AdminMenuItem, ScannedMenuDishDraft } from '@/types';
import { cn } from '@/utils';

type ReviewFilter = 'all' | 'needs-review' | 'duplicates' | 'selected';

export interface MenuScannerReviewTableProps {
  drafts: ScannedMenuDishDraft[];
  existingCategories: AdminCategory[];
  existingMenuItems: AdminMenuItem[];
  isImporting: boolean;
  onUpdateDraft: (
    clientId: string,
    updater: (draft: ScannedMenuDishDraft) => ScannedMenuDishDraft,
  ) => void;
  onRemoveDraft: (clientId: string) => void;
  onAddManualRow: () => void;
  onToggleSelectAll: (select: boolean) => void;
  onApproveImport: () => void;
}

/**
 * Editable admin review table for AI-extracted menu dishes, categories, prices,
 * variants, duplicate detection, and uncertain-text/missing-price warnings.
 */
export function MenuScannerReviewTable({
  drafts,
  existingCategories,
  existingMenuItems,
  isImporting,
  onUpdateDraft,
  onRemoveDraft,
  onAddManualRow,
  onToggleSelectAll,
  onApproveImport,
}: MenuScannerReviewTableProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all');

  const categorySuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const cat of existingCategories) names.add(cat.name);
    for (const d of drafts) {
      if (d.categoryName.trim()) names.add(d.categoryName.trim());
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [existingCategories, drafts]);

  const batchCountsByKey = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of drafts) {
      const key = `${d.categoryName.trim().toLowerCase()}::${d.name.trim().toLowerCase()}`;
      if (d.categoryName.trim() && d.name.trim()) {
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    return counts;
  }, [drafts]);

  const evaluatedRows = useMemo(
    () =>
      drafts.map((draft) => ({
        draft,
        evalState: evaluateDraftRowState(
          draft,
          existingCategories,
          existingMenuItems,
          batchCountsByKey,
        ),
      })),
    [drafts, existingCategories, existingMenuItems, batchCountsByKey],
  );

  const summary = useMemo(() => {
    let selectedCount = 0;
    let selectedBlockedCount = 0;
    let needsReviewCount = 0;
    let duplicateCount = 0;
    let readySelectedCount = 0;

    for (const { draft, evalState } of evaluatedRows) {
      const hasWarnings =
        evalState.blockingIssues.length > 0 || evalState.softWarnings.length > 0;
      if (hasWarnings) needsReviewCount += 1;
      if (evalState.duplicateExistingItem) duplicateCount += 1;
      if (draft.selected) {
        selectedCount += 1;
        if (evalState.blockingIssues.length > 0) {
          selectedBlockedCount += 1;
        } else if (!evalState.duplicateExistingItem) {
          readySelectedCount += 1;
        }
      }
    }

    return {
      total: drafts.length,
      selectedCount,
      selectedBlockedCount,
      needsReviewCount,
      duplicateCount,
      readySelectedCount,
    };
  }, [drafts.length, evaluatedRows]);

  const filteredRows = useMemo(() => {
    return evaluatedRows.filter(({ draft, evalState }) => {
      if (filter === 'needs-review') {
        return evalState.blockingIssues.length > 0 || evalState.softWarnings.length > 0;
      }
      if (filter === 'duplicates') {
        return Boolean(evalState.duplicateExistingItem);
      }
      if (filter === 'selected') {
        return draft.selected;
      }
      return true;
    });
  }, [evaluatedRows, filter]);

  return (
    <section
      aria-label="Review extracted menu items"
      className="space-y-4 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs"
    >
      <datalist id="hof-scanner-categories">
        {categorySuggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {/* Header & Summary */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-brand-dark">
            Step 2: Review &amp; Edit Scanned Menu ({drafts.length} items)
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Verify categories, dish names, variants, and prices before approving. Missing prices or
            uncertain OCR text are highlighted below and never auto-filled.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isImporting}
            leftIcon={<Plus className="size-4" />}
            onClick={onAddManualRow}
          >
            Add Row
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            isLoading={isImporting}
            disabled={
              isImporting || summary.selectedCount === 0 || summary.selectedBlockedCount > 0
            }
            leftIcon={<CheckCircle2 className="size-4" />}
            onClick={onApproveImport}
          >
            Approve &amp; Import Menu ({summary.selectedCount})
          </Button>
        </div>
      </div>

      {/* Warning Notice if selected rows have blocking validation errors */}
      {summary.selectedBlockedCount > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 sm:text-sm"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>
            <strong>{summary.selectedBlockedCount}</strong> selected{' '}
            {summary.selectedBlockedCount === 1 ? 'dish has' : 'dishes have'} missing or invalid
            category/price details. Fill in the missing fields or uncheck those rows before
            importing.
          </span>
        </div>
      )}

      {/* Filter Pills + Select All */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[var(--color-border-subtle)] py-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: `All (${summary.total})` },
              { id: 'needs-review', label: `Warnings (${summary.needsReviewCount})` },
              { id: 'duplicates', label: `Duplicates (${summary.duplicateCount})` },
              { id: 'selected', label: `Selected (${summary.selectedCount})` },
            ] as const
          ).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={cn(
                'cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors',
                filter === id
                  ? 'bg-brand-dark text-brand-gold'
                  : 'bg-surface-light text-brand-dark hover:bg-brand-gold/20',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            disabled={isImporting}
            onClick={() => onToggleSelectAll(true)}
            className="cursor-pointer font-semibold text-brand-orange hover:underline disabled:opacity-50"
          >
            Select Valid Rows
          </button>
          <span className="text-ink-muted">·</span>
          <button
            type="button"
            disabled={isImporting}
            onClick={() => onToggleSelectAll(false)}
            className="cursor-pointer font-semibold text-ink-muted hover:text-brand-dark disabled:opacity-50"
          >
            Unselect All
          </button>
        </div>
      </div>

      {/* Desktop Header Strip */}
      <div className="hidden grid-cols-12 gap-3 px-3 text-[11px] font-bold tracking-wide text-ink-muted uppercase lg:grid">
        <div className="col-span-1">Import</div>
        <div className="col-span-3">Category</div>
        <div className="col-span-3">Dish &amp; Description</div>
        <div className="col-span-4">Variants &amp; Prices (₹)</div>
        <div className="col-span-1 text-right">Remove</div>
      </div>

      {/* Responsive Editable Rows */}
      <div className="space-y-3">
        {filteredRows.length === 0 ? (
          <p className="rounded-xl bg-surface-light px-4 py-8 text-center text-sm text-ink-muted">
            No items match this filter.
          </p>
        ) : (
          filteredRows.map(({ draft, evalState }) => {
            const hasBlocking = draft.selected && evalState.blockingIssues.length > 0;
            const isDuplicate = Boolean(evalState.duplicateExistingItem);

            return (
              <div
                key={draft.clientId}
                className={cn(
                  'rounded-2xl border p-4 transition-colors',
                  hasBlocking
                    ? 'border-red-300 bg-red-50/40'
                    : isDuplicate
                      ? 'border-amber-200 bg-amber-50/30'
                      : draft.selected
                        ? 'border-[var(--color-border-strong)] bg-white'
                        : 'border-[var(--color-border-subtle)] bg-surface-light/40 opacity-80',
                )}
              >
                <div className="grid gap-4 lg:grid-cols-12 lg:items-start lg:gap-3">
                  {/* Selection Checkbox */}
                  <div className="flex items-center justify-between lg:col-span-1 lg:pt-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-brand-dark">
                      <input
                        type="checkbox"
                        checked={draft.selected}
                        disabled={isImporting}
                        aria-label={`Include ${draft.name || 'dish'} in import`}
                        onChange={(e) =>
                          onUpdateDraft(draft.clientId, (prev) => ({
                            ...prev,
                            selected: e.target.checked,
                          }))
                        }
                        className="size-4 accent-brand-orange"
                      />
                      <span className="lg:hidden">Include in Import</span>
                    </label>

                    <button
                      type="button"
                      disabled={isImporting}
                      aria-label={`Delete row ${draft.name || 'item'}`}
                      onClick={() => onRemoveDraft(draft.clientId)}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-red-50 hover:text-red-600 lg:hidden"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Category */}
                  <div className="space-y-1.5 lg:col-span-3">
                    <label className="block text-[11px] font-bold text-ink-muted uppercase lg:hidden">
                      Category
                    </label>
                    <input
                      type="text"
                      list="hof-scanner-categories"
                      value={draft.categoryName}
                      disabled={isImporting}
                      maxLength={80}
                      placeholder="e.g., Pizzas"
                      aria-label="Category name"
                      onChange={(e) =>
                        onUpdateDraft(draft.clientId, (prev) => ({
                          ...prev,
                          categoryName: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 py-2 text-sm font-medium text-brand-dark focus:border-brand-orange focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {draft.categoryName.trim() ? (
                        evalState.matchedExistingCategory ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                            Existing Category
                          </span>
                        ) : (
                          <span className="rounded-full bg-brand-gold/25 px-2 py-0.5 font-semibold text-brand-dark">
                            New Category
                          </span>
                        )
                      ) : (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">
                          Category Needed
                        </span>
                      )}
                      <span className="text-ink-muted">Page {draft.sourcePageIndex + 1}</span>
                    </div>
                  </div>

                  {/* Dish Name & Description */}
                  <div className="space-y-2 lg:col-span-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-ink-muted uppercase lg:hidden">
                        Dish Name
                      </label>
                      <input
                        type="text"
                        value={draft.name}
                        disabled={isImporting}
                        maxLength={120}
                        placeholder="Dish name"
                        aria-label="Dish name"
                        onChange={(e) =>
                          onUpdateDraft(draft.clientId, (prev) => ({
                            ...prev,
                            name: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 py-2 text-sm font-bold text-brand-dark focus:border-brand-orange focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-ink-muted uppercase lg:hidden">
                        Description (optional)
                      </label>
                      <input
                        type="text"
                        value={draft.description}
                        disabled={isImporting}
                        maxLength={500}
                        placeholder="Optional description (only if on menu)"
                        aria-label="Dish description"
                        onChange={(e) =>
                          onUpdateDraft(draft.clientId, (prev) => ({
                            ...prev,
                            description: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-[var(--color-border-subtle)] bg-surface-light/60 px-3 py-1.5 text-xs text-brand-dark focus:border-brand-orange focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-brand-dark">
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={draft.isVegetarian}
                          disabled={isImporting}
                          onChange={(e) =>
                            onUpdateDraft(draft.clientId, (prev) => ({
                              ...prev,
                              isVegetarian: e.target.checked,
                            }))
                          }
                          className="accent-emerald-600"
                        />
                        <span>Veg</span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={draft.isAvailable}
                          disabled={isImporting}
                          onChange={(e) =>
                            onUpdateDraft(draft.clientId, (prev) => ({
                              ...prev,
                              isAvailable: e.target.checked,
                            }))
                          }
                          className="accent-brand-orange"
                        />
                        <span>Available</span>
                      </label>
                    </div>
                  </div>

                  {/* Variants & Prices */}
                  <div className="space-y-2 lg:col-span-4">
                    <label className="block text-[11px] font-bold text-ink-muted uppercase lg:hidden">
                      Variants &amp; Prices (₹)
                    </label>
                    {draft.variants.map((variant) => {
                      const numPrice = Number(variant.priceInput.trim());
                      const priceInvalid =
                        !variant.priceInput.trim() || !Number.isFinite(numPrice) || numPrice <= 0;
                      return (
                        <div key={variant.clientId} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={variant.name}
                            disabled={isImporting}
                            maxLength={60}
                            placeholder="Size (e.g. Regular, Half)"
                            aria-label="Variant name"
                            onChange={(e) =>
                              onUpdateDraft(draft.clientId, (prev) => ({
                                ...prev,
                                variants: prev.variants.map((v) =>
                                  v.clientId === variant.clientId
                                    ? { ...v, name: e.target.value }
                                    : v,
                                ),
                              }))
                            }
                            className="min-w-0 flex-1 rounded-lg border border-[var(--color-border-strong)] bg-white px-2.5 py-1.5 text-xs font-medium text-brand-dark focus:border-brand-orange focus:outline-none"
                          />
                          <div className="relative w-28 shrink-0">
                            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs font-bold text-ink-muted">
                              ₹
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={variant.priceInput}
                              disabled={isImporting}
                              placeholder="Price"
                              aria-label="Variant price"
                              onChange={(e) =>
                                onUpdateDraft(draft.clientId, (prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((v) =>
                                    v.clientId === variant.clientId
                                      ? { ...v, priceInput: e.target.value, uncertain: false }
                                      : v,
                                  ),
                                }))
                              }
                              className={cn(
                                'w-full rounded-lg border py-1.5 pr-2 pl-6 text-xs font-bold focus:outline-none',
                                priceInvalid || variant.uncertain
                                  ? 'border-amber-400 bg-amber-50 text-red-700 focus:border-red-500'
                                  : 'border-[var(--color-border-strong)] bg-white text-brand-dark focus:border-brand-orange',
                              )}
                            />
                          </div>
                          {draft.variants.length > 1 && (
                            <button
                              type="button"
                              disabled={isImporting}
                              aria-label={`Remove variant ${variant.name}`}
                              onClick={() =>
                                onUpdateDraft(draft.clientId, (prev) => ({
                                  ...prev,
                                  variants: prev.variants.filter(
                                    (v) => v.clientId !== variant.clientId,
                                  ),
                                }))
                              }
                              className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })}

                    {draft.variants.length < 12 && (
                      <button
                        type="button"
                        disabled={isImporting}
                        onClick={() =>
                          onUpdateDraft(draft.clientId, (prev) => ({
                            ...prev,
                            variants: [
                              ...prev.variants,
                              {
                                clientId: `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                name: prev.variants.length === 1 ? 'Full' : 'Option',
                                priceInput: '',
                                uncertain: false,
                              },
                            ],
                          }))
                        }
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-orange hover:underline disabled:opacity-50"
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                        <span>Add Variant</span>
                      </button>
                    )}
                  </div>

                  {/* Desktop Delete Row */}
                  <div className="hidden justify-end lg:col-span-1 lg:flex lg:pt-1">
                    <button
                      type="button"
                      disabled={isImporting}
                      aria-label={`Delete row ${draft.name || 'item'}`}
                      onClick={() => onRemoveDraft(draft.clientId)}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Row Warnings / Duplicate Alerts */}
                {(evalState.blockingIssues.length > 0 || evalState.softWarnings.length > 0) && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--color-border-subtle)] pt-2.5 text-xs">
                    {evalState.blockingIssues.map((msg) => (
                      <span
                        key={msg}
                        className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 font-semibold text-red-700"
                      >
                        <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />
                        {msg}
                      </span>
                    ))}
                    {evalState.softWarnings.map((msg) => (
                      <span
                        key={msg}
                        className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900"
                      >
                        <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />
                        {msg}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
