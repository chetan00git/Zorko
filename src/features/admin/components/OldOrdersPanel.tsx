import { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { AdminConfirmDialog } from '@/features/admin/components/AdminConfirmDialog';
import { AdminErrorBanner } from '@/features/admin/components/AdminFeedback';
import { AdminStatusBadge } from '@/features/admin/components/AdminStatusBadge';
import {
  buildOldOrdersBackupCsv,
  deleteEligibleOldOrders,
  fetchEligibleOldOrders,
  type OldOrderArchiveItem,
} from '@/features/admin/services/adminOperationsService';
import {
  formatCurrency,
  formatIstDateTime,
  getIstDateKey,
  getIstMonthsAgoDateKey,
  resolveOldOrdersCutoffIso,
  shiftIstDateKey,
} from '@/utils';

export interface OldOrdersPanelProps {
  onOrdersDeleted: () => void;
  onClose: () => void;
}

/**
 * Admin-only archival panel inside Orders allowing safe CSV backup export and
 * confirmed deletion of eligible completed/cancelled orders older than a chosen date.
 */
export function OldOrdersPanel({ onOrdersDeleted, onClose }: OldOrdersPanelProps) {
  const [todayIstKey] = useState(() => getIstDateKey());
  const [cutoffDate, setCutoffDate] = useState(() => getIstMonthsAgoDateKey(3));
  const [appliedCutoffIso, setAppliedCutoffIso] = useState<string | null>(null);
  const [appliedCutoffLabel, setAppliedCutoffLabel] = useState<string | null>(null);

  const [eligibleOrders, setEligibleOrders] = useState<OldOrderArchiveItem[]>([]);
  const [skippedActiveCount, setSkippedActiveCount] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const presets = useMemo(
    () => [
      { label: 'Today', dateKey: todayIstKey },
      { label: 'Yesterday', dateKey: shiftIstDateKey(todayIstKey, -1) },
      { label: '1 Week Ago', dateKey: shiftIstDateKey(todayIstKey, -7) },
      { label: '1 Month Ago', dateKey: getIstMonthsAgoDateKey(1) },
      { label: '3 Months Ago', dateKey: getIstMonthsAgoDateKey(3) },
    ],
    [todayIstKey],
  );

  const handleSearch = async () => {
    setError(null);
    setFeedback(null);

    if (!cutoffDate || !/^\d{4}-\d{2}-\d{2}$/.test(cutoffDate)) {
      setError('Select a valid cutoff date.');
      return;
    }

    if (cutoffDate > todayIstKey) {
      setError('Cutoff date cannot be in the future.');
      return;
    }

    const cutoffIso = resolveOldOrdersCutoffIso(cutoffDate, todayIstKey);
    setLoading(true);
    try {
      const result = await fetchEligibleOldOrders(cutoffIso);
      setEligibleOrders(result.orders);
      setSkippedActiveCount(result.skippedActiveCount);
      setSelectedIds(result.orders.map((order) => order.id));
      setAppliedCutoffIso(cutoffIso);
      setAppliedCutoffLabel(cutoffDate);
      setHasSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load old orders.');
    } finally {
      setLoading(false);
    }
  };

  const selectedOrders = useMemo(() => {
    const idSet = new Set(selectedIds);
    return eligibleOrders.filter((order) => idSet.has(order.id));
  }, [eligibleOrders, selectedIds]);

  const allSelected =
    eligibleOrders.length > 0 && selectedIds.length === eligibleOrders.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(eligibleOrders.map((order) => order.id));
    }
  };

  const toggleOrder = (orderId: string) => {
    setSelectedIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId],
    );
  };

  const handleExportCsv = () => {
    if (selectedOrders.length === 0) return;

    const csv = buildOldOrdersBackupCsv(selectedOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `house-of-flavours-old-orders-before-${appliedCutoffLabel ?? cutoffDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setFeedback(
      `Exported CSV backup for ${selectedOrders.length} selected order${selectedOrders.length === 1 ? '' : 's'}.`,
    );
  };

  const handleConfirmDelete = async () => {
    if (!appliedCutoffIso || selectedIds.length === 0) return;

    setDeleting(true);
    setError(null);
    setFeedback(null);

    try {
      const deletedCount = await deleteEligibleOldOrders(appliedCutoffIso, selectedIds);
      const deletedSet = new Set(selectedIds);
      setEligibleOrders((prev) => prev.filter((order) => !deletedSet.has(order.id)));
      setSelectedIds([]);
      setConfirmOpen(false);
      setFeedback(
        `Deleted ${deletedCount} eligible old order${deletedCount === 1 ? '' : 's'} (and their related items & status history).`,
      );
      onOrdersDeleted();
    } catch (err) {
      setConfirmOpen(false);
      setError(err instanceof Error ? err.message : 'Failed to delete selected old orders.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section
      aria-labelledby="old-orders-heading"
      className="space-y-4 rounded-[var(--radius-card)] border border-brand-gold/45 bg-white p-5 shadow-2xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Archive className="size-5 text-brand-orange" aria-hidden="true" />
            <h2 id="old-orders-heading" className="text-lg font-bold text-brand-dark">
              Manage Old Orders
            </h2>
          </div>
          <p className="mt-1 text-xs text-ink-muted sm:text-sm">
            Pick any day, 1 week, 1 month, or 3 months to preview, export a CSV backup, and
            permanently delete eligible completed or cancelled orders. Active orders are always
            protected.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Manage Old Orders"
          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-[var(--color-border-strong)] text-ink-muted hover:text-brand-dark"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {/* Cutoff Controls */}
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label
            htmlFor="old-orders-cutoff"
            className="block text-xs font-semibold text-brand-dark"
          >
            Orders Up To Date (IST — Any Day, Week, or Month)
          </label>
          <input
            id="old-orders-cutoff"
            type="date"
            max={todayIstKey}
            value={cutoffDate}
            onChange={(e) => setCutoffDate(e.target.value)}
            className="mt-1 min-h-10 rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 px-3 py-2 text-sm text-brand-dark focus:border-brand-gold focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setCutoffDate(preset.dateKey)}
              className={`min-h-10 cursor-pointer rounded-full border px-3 text-xs font-semibold transition-colors ${
                cutoffDate === preset.dateKey
                  ? 'border-brand-dark bg-brand-dark text-brand-gold'
                  : 'border-[var(--color-border-strong)] bg-white text-brand-dark hover:border-brand-gold'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          isLoading={loading}
          leftIcon={<Search className="size-4" />}
          onClick={() => void handleSearch()}
        >
          Find Eligible Orders
        </Button>
      </div>

      {error && <AdminErrorBanner message={error} />}

      {feedback && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 sm:text-sm"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {hasSearched && (
        <div className="space-y-4">
          {skippedActiveCount > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                <strong>{skippedActiveCount}</strong> active/unfinished order
                {skippedActiveCount === 1 ? '' : 's'} on or before{' '}
                <strong>{appliedCutoffLabel}</strong> {skippedActiveCount === 1 ? 'is' : 'are'}{' '}
                automatically protected and excluded from selection or deletion.
              </span>
            </div>
          )}

          {eligibleOrders.length === 0 ? (
            <p className="rounded-xl border border-[var(--color-border-subtle)] bg-surface-light/60 px-4 py-6 text-center text-sm text-ink-muted">
              No completed or cancelled orders found on or before{' '}
              <strong>{appliedCutoffLabel}</strong>.
            </p>
          ) : (
            <>
              {/* Selection & Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-light/70 px-4 py-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-brand-dark sm:text-sm">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="size-4 accent-[var(--hof-orange)]"
                  />
                  <span>
                    Select All ({selectedIds.length} of {eligibleOrders.length} selected)
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={selectedOrders.length === 0 || deleting}
                    leftIcon={<Download className="size-4" />}
                    onClick={handleExportCsv}
                  >
                    Export Backup (CSV)
                  </Button>

                  <Button
                    type="button"
                    variant="dark"
                    size="sm"
                    disabled={selectedIds.length === 0 || deleting}
                    isLoading={deleting}
                    leftIcon={<Trash2 className="size-4" />}
                    onClick={() => setConfirmOpen(true)}
                    className="bg-red-600 text-white hover:bg-red-700"
                  >
                    Delete Selected Orders ({selectedIds.length})
                  </Button>
                </div>
              </div>

              {/* Eligible Orders List */}
              <div className="max-h-96 divide-y divide-[var(--color-border-subtle)] overflow-y-auto rounded-xl border border-[var(--color-border-subtle)]">
                {eligibleOrders.map((order) => {
                  const checked = selectedIds.includes(order.id);
                  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
                  return (
                    <label
                      key={order.id}
                      className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs transition-colors sm:text-sm ${
                        checked ? 'bg-brand-gold-soft/35' : 'bg-white hover:bg-surface-light/50'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOrder(order.id)}
                          aria-label={`Select order ${order.orderNumber}`}
                          className="mt-1 size-4 shrink-0 accent-[var(--hof-orange)]"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-brand-dark sm:text-sm">
                              {order.orderNumber}
                            </span>
                            <AdminStatusBadge value={order.status} />
                            <AdminStatusBadge value={order.paymentStatus} />
                          </div>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {order.customerName}
                            {order.customerPhone ? ` (${order.customerPhone})` : ''} &middot;{' '}
                            {formatIstDateTime(order.createdAt)}
                          </p>
                          <p className="mt-0.5 text-xs text-brand-dark/80">
                            {order.items
                              .map((i) => `${i.quantity} × ${i.itemNameSnapshot}`)
                              .join(', ')}
                          </p>
                        </div>
                      </div>

                      <div className="text-right tabular-nums">
                        <span className="block font-bold text-brand-dark">
                          {formatCurrency(order.totalAmount)}
                        </span>
                        <span className="block text-[11px] text-ink-muted">{totalQty} items</span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      <AdminConfirmDialog
        open={confirmOpen}
        title="Confirm Old Orders Deletion"
        description={`Are you sure you want to permanently delete ${selectedIds.length} eligible old order${selectedIds.length === 1 ? '' : 's'} (on or before ${appliedCutoffLabel ?? cutoffDate})? Related order items and status history records will also be permanently deleted. Active or unfinished orders are excluded. Make sure you exported a CSV backup if needed.`}
        confirmLabel={`Delete ${selectedIds.length} Order${selectedIds.length === 1 ? '' : 's'}`}
        isLoading={deleting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </section>
  );
}
