import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  IndianRupee,
  RefreshCw,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react';
import { Button } from '@/components/ui';
import {
  AdminEmptyState,
  AdminErrorBanner,
  AdminLoadingState,
} from '@/features/admin/components/AdminFeedback';
import { AdminStatCard } from '@/features/admin/components/AdminStatCard';
import { AdminStatusBadge } from '@/features/admin/components/AdminStatusBadge';
import { fetchAdminMenuItems } from '@/features/admin/services/adminMenuService';
import {
  fetchAdminOverviewMetrics,
  fetchAdminReservations,
  fetchAdminTables,
  type AdminOverviewMetrics,
} from '@/features/admin/services/adminOperationsService';
import { useDocumentTitle } from '@/hooks';
import type { AdminMenuItem, AdminReservation, AdminRestaurantTable } from '@/types';
import { formatCurrency, getIstPeriodRange } from '@/utils';

/**
 * Admin overview dashboard summarizing live orders, revenue, pending items, and daily metrics.
 */
export function AdminOverviewPage() {
  useDocumentTitle('Admin Overview');

  const [metrics, setMetrics] = useState<AdminOverviewMetrics | null>(null);
  const [menuItems, setMenuItems] = useState<AdminMenuItem[]>([]);
  const [tables, setTables] = useState<AdminRestaurantTable[]>([]);
  const [reservations, setReservations] = useState<AdminReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAndSet = useCallback(async () => {
    try {
      const todayRange = getIstPeriodRange('daily');
      const [overviewRes, itemsRes, tablesRes, reservationsRes] = await Promise.all([
        fetchAdminOverviewMetrics(todayRange.startIso, todayRange.endIso),
        fetchAdminMenuItems(),
        fetchAdminTables(),
        fetchAdminReservations(),
      ]);
      setMetrics(overviewRes);
      setMenuItems(itemsRes);
      setTables(tablesRes);
      setReservations(reservationsRes);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOverview = useCallback(() => {
    setLoading(true);
    setError(null);
    void fetchAndSet();
  }, [fetchAndSet]);

  useEffect(() => {
    let cancelled = false;
    const todayRange = getIstPeriodRange('daily');
    Promise.all([
      fetchAdminOverviewMetrics(todayRange.startIso, todayRange.endIso),
      fetchAdminMenuItems(),
      fetchAdminTables(),
      fetchAdminReservations(),
    ])
      .then(([overviewRes, itemsRes, tablesRes, reservationsRes]) => {
        if (cancelled) return;
        setMetrics(overviewRes);
        setMenuItems(itemsRes);
        setTables(tablesRes);
        setReservations(reservationsRes);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load dashboard overview.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    const pendingReservations = reservations.filter((r) => r.status === 'pending');

    return {
      todayOrderCount: metrics?.todayOrderCount ?? 0,
      todayRevenue: metrics?.todayRevenue ?? 0,
      totalRevenue: metrics?.totalRevenue ?? 0,
      totalOrders: metrics?.totalOrderCount ?? 0,
      pendingCount: metrics?.pendingCount ?? 0,
      activeDishCount: menuItems.filter((m) => m.isActive && m.isAvailable).length,
      totalDishCount: menuItems.length,
      activeTableCount: tables.filter((t) => t.isActive).length,
      pendingReservationsCount: pendingReservations.length,
      recentOrders: metrics?.recentOrders ?? [],
    };
  }, [metrics, menuItems, tables, reservations]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-brand-dark sm:text-4xl">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Live snapshot of orders, menu availability, reservations, and daily sales.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          leftIcon={<RefreshCw className="size-4" />}
          onClick={() => {
            void loadOverview();
          }}
        >
          Refresh
        </Button>
      </div>

      {error && <AdminErrorBanner message={error} onRetry={() => void loadOverview()} />}

      {loading ? (
        <AdminLoadingState label="Loading dashboard metrics..." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <AdminStatCard
              label="Today's Orders (IST)"
              value={String(stats.todayOrderCount)}
              helper={`Today's revenue: ${formatCurrency(stats.todayRevenue)}`}
              icon={<ShoppingBag className="size-5" />}
              accent="gold"
            />
            <AdminStatCard
              label="Pending Orders"
              value={String(stats.pendingCount)}
              helper={`${stats.pendingReservationsCount} pending reservations`}
              icon={<Clock className="size-5" />}
              accent="orange"
            />
            <AdminStatCard
              label="Total Revenue"
              value={formatCurrency(stats.totalRevenue)}
              helper={`Across ${stats.totalOrders} orders (excl. cancelled)`}
              icon={<IndianRupee className="size-5" />}
              accent="emerald"
            />
            <AdminStatCard
              label="Menu & Tables"
              value={`${stats.activeDishCount} / ${stats.totalDishCount}`}
              helper={`${stats.activeTableCount} active dining tables`}
              icon={<UtensilsCrossed className="size-5" />}
              accent="dark"
            />
          </div>

          {/* Recent Orders Table */}
          <div className="rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] px-5 py-4">
              <h2 className="text-base font-bold text-brand-dark">Recent Orders</h2>
              <Link
                to="/admin/orders"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-orange hover:underline"
              >
                <span>Manage All Orders</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            {stats.recentOrders.length === 0 ? (
              <div className="p-6">
                <AdminEmptyState
                  icon={<ShoppingBag className="size-6" />}
                  title="No orders placed yet"
                  description="Once customers submit orders through checkout, they will appear here for confirmation and tracking."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[var(--color-border-subtle)] bg-surface-light/70 text-xs font-bold text-ink-muted uppercase">
                    <tr>
                      <th scope="col" className="px-5 py-3">
                        Order #
                      </th>
                      <th scope="col" className="px-5 py-3">
                        Customer
                      </th>
                      <th scope="col" className="px-5 py-3">
                        Type
                      </th>
                      <th scope="col" className="px-5 py-3">
                        Status
                      </th>
                      <th scope="col" className="px-5 py-3">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border-subtle)]">
                    {stats.recentOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-surface-light/40">
                        <td className="px-5 py-3.5 font-mono text-xs font-bold text-brand-dark">
                          {order.orderNumber}
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-brand-dark">{order.customerName}</p>
                          <p className="text-xs text-ink-muted">
                            {order.customerPhone ?? 'No phone (Dine-in)'}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-medium capitalize text-ink-muted">
                          {order.orderType.replace(/_/g, ' ')}
                        </td>
                        <td className="px-5 py-3.5">
                          <AdminStatusBadge value={order.status} />
                        </td>
                        <td className="px-5 py-3.5 font-bold text-brand-dark">
                          {formatCurrency(order.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
