import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, RefreshCw, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui';
import { AdminConfirmDialog } from '@/features/admin/components/AdminConfirmDialog';
import {
  AdminEmptyState,
  AdminErrorBanner,
  AdminLoadingState,
} from '@/features/admin/components/AdminFeedback';
import { AdminStatusBadge } from '@/features/admin/components/AdminStatusBadge';
import {
  deleteAdminReservation,
  fetchAdminReservations,
  updateAdminReservationStatus,
} from '@/features/admin/services/adminOperationsService';
import { useDocumentTitle } from '@/hooks';
import type { AdminReservation, ReservationStatus } from '@/types';

const RESERVATION_STATUSES: readonly ReservationStatus[] = [
  'pending',
  'confirmed',
  'seated',
  'completed',
  'cancelled',
];

/**
 * Table reservations management module.
 */
export function AdminReservationsPage() {
  useDocumentTitle('Reservations');

  const [reservations, setReservations] = useState<AdminReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminReservation | null>(null);

  const fetchReservations = useCallback(async () => {
    try {
      const rows = await fetchAdminReservations();
      setReservations(rows);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reservations.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadReservations = useCallback(() => {
    setLoading(true);
    setError(null);
    return fetchReservations();
  }, [fetchReservations]);

  useEffect(() => {
    let cancelled = false;
    fetchAdminReservations()
      .then((rows) => {
        if (cancelled) return;
        setReservations(rows);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load reservations.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(
    () =>
      reservations.filter((res) => {
        if (statusFilter !== 'all' && res.status !== statusFilter) return false;
        if (dateFilter && res.reservationDate !== dateFilter) return false;
        return true;
      }),
    [reservations, statusFilter, dateFilter],
  );

  const handleStatusChange = async (id: string, nextStatus: ReservationStatus) => {
    setBusyId(id);
    setError(null);
    try {
      await updateAdminReservationStatus(id, nextStatus);
      await loadReservations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update reservation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setError(null);
    try {
      await deleteAdminReservation(deleteTarget.id);
      setDeleteTarget(null);
      await loadReservations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete reservation.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-brand-dark sm:text-4xl">
            Reservations
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Review table booking requests, confirm guest arrivals, and manage cancellations.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          leftIcon={<RefreshCw className="size-4" />}
          onClick={() => void loadReservations()}
        >
          Refresh
        </Button>
      </div>

      {error && <AdminErrorBanner message={error} onRetry={() => void loadReservations()} />}

      <div className="flex flex-wrap gap-3 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-4">
        <select
          aria-label="Filter by reservation status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ReservationStatus)}
          className="min-h-10 rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 px-3 py-2 text-sm text-brand-dark"
        >
          <option value="all">All Statuses</option>
          {RESERVATION_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="Filter by reservation date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="min-h-10 rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 px-3 py-2 text-sm text-brand-dark"
        />

        {(statusFilter !== 'all' || dateFilter) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatusFilter('all');
              setDateFilter('');
            }}
          >
            Clear Filters
          </Button>
        )}
      </div>

      {loading ? (
        <AdminLoadingState label="Loading reservations..." />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          icon={<CalendarDays className="size-6" />}
          title="No reservations found"
          description="Incoming guest reservation requests will appear here once submitted."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((res) => (
            <div
              key={res.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-brand-dark">{res.customerName}</h2>
                  <AdminStatusBadge value={res.status} />
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  {res.phone} &middot; {res.reservationDate} at {res.reservationTime} &middot;{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-brand-dark">
                    <Users className="size-3.5" aria-hidden="true" />
                    {res.guestCount} guests
                  </span>
                </p>
                {res.specialRequest && (
                  <p className="mt-1.5 text-xs text-brand-orange">Note: {res.specialRequest}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label={`Update status for ${res.customerName}`}
                  disabled={busyId === res.id}
                  value={res.status}
                  onChange={(e) =>
                    void handleStatusChange(res.id, e.target.value as ReservationStatus)
                  }
                  className="min-h-9 rounded-full border border-[var(--color-border-strong)] bg-surface-light px-3 py-1 text-xs font-semibold capitalize text-brand-dark"
                >
                  {RESERVATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  aria-label={`Delete reservation for ${res.customerName}`}
                  onClick={() => setDeleteTarget(res)}
                  className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-red-200 text-red-600 hover:bg-red-600 hover:text-white"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Reservation"
        description={`Remove reservation for ${deleteTarget?.customerName ?? ''}?`}
        confirmLabel="Delete"
        isLoading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
