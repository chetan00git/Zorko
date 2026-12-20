import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, IndianRupee, ShoppingBag, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui';
import {
  AdminEmptyState,
  AdminErrorBanner,
  AdminLoadingState,
} from '@/features/admin/components/AdminFeedback';
import { AdminStatCard } from '@/features/admin/components/AdminStatCard';
import { fetchSalesReportOrders } from '@/features/admin/services/adminOperationsService';
import { useDocumentTitle } from '@/hooks';
import type { AdminOrder } from '@/types';
import { cn, formatCurrency, formatIstDateTime, getIstPeriodRange, type IstReportPeriod } from '@/utils';

/**
 * Daily, Weekly, and Monthly sales reporting module computed from live order snapshots.
 */
export function AdminReportsPage() {
  useDocumentTitle('Sales Reports');

  const [period, setPeriod] = useState<IstReportPeriod>('daily');
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const range = useMemo(() => getIstPeriodRange(period), [period]);

  const fetchReportData = useCallback(async () => {
    try {
      const rows = await fetchSalesReportOrders(range.startIso, range.endIso);
      setOrders(rows);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sales report.');
    } finally {
      setLoading(false);
    }
  }, [range.startIso, range.endIso]);

  const loadReport = useCallback(() => {
    setLoading(true);
    setError(null);
    return fetchReportData();
  }, [fetchReportData]);

  useEffect(() => {
    let cancelled = false;
    fetchSalesReportOrders(range.startIso, range.endIso)
      .then((rows) => {
        if (cancelled) return;
        setOrders(rows);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load sales report.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range.startIso, range.endIso]);

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const cancelledOrders = orders.filter((o) => o.status === 'cancelled');
    const grossRevenue = activeOrders.reduce((s, o) => s + o.totalAmount, 0);
    const paidRevenue = activeOrders
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((s, o) => s + o.totalAmount, 0);
    const avgOrder = activeOrders.length > 0 ? grossRevenue / activeOrders.length : 0;

    const byType = {
      dine_in: activeOrders.filter((o) => o.orderType === 'dine_in').length,
      takeaway: activeOrders.filter((o) => o.orderType === 'takeaway').length,
      home_delivery: activeOrders.filter((o) => o.orderType === 'home_delivery').length,
    };

    const itemTally = new Map<string, { name: string; quantity: number; revenue: number }>();
    for (const order of activeOrders) {
      for (const line of order.items) {
        const key = line.itemNameSnapshot;
        const current = itemTally.get(key) ?? { name: key, quantity: 0, revenue: 0 };
        current.quantity += line.quantity;
        current.revenue += line.lineTotal;
        itemTally.set(key, current);
      }
    }

    const topItems = Array.from(itemTally.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);

    return {
      totalCount: orders.length,
      activeCount: activeOrders.length,
      cancelledCount: cancelledOrders.length,
      grossRevenue,
      paidRevenue,
      avgOrder,
      byType,
      topItems,
    };
  }, [orders]);

  const handleExportCsv = () => {
    const header = [
      'Order Number',
      'Created At (IST)',
      'Customer',
      'Phone',
      'Order Type',
      'Status',
      'Payment Status',
      'Subtotal',
      'Delivery Charge',
      'Tax',
      'Total',
    ];
    const rows = orders.map((o) => [
      o.orderNumber,
      `"${formatIstDateTime(o.createdAt).replace(/"/g, '""')}"`,
      `"${o.customerName.replace(/"/g, '""')}"`,
      o.customerPhone ?? '',
      o.orderType,
      o.status,
      o.paymentStatus,
      o.subtotal.toFixed(2),
      o.deliveryCharge.toFixed(2),
      o.taxAmount.toFixed(2),
      o.totalAmount.toFixed(2),
    ]);

    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `house-of-flavours-${period}-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-brand-dark sm:text-4xl">
            Sales Reports
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Period: <strong>{range.label}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['daily', 'weekly', 'monthly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={cn(
                'cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold capitalize transition-colors sm:text-sm',
                period === p
                  ? 'bg-brand-dark text-brand-gold'
                  : 'border border-[var(--color-border-strong)] bg-white text-brand-dark hover:border-brand-gold',
              )}
            >
              {p}
            </button>
          ))}

          <Button
            variant="primary"
            size="sm"
            disabled={orders.length === 0}
            leftIcon={<Download className="size-4" />}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
        </div>
      </div>

      {error && <AdminErrorBanner message={error} onRetry={() => void loadReport()} />}

      {loading ? (
        <AdminLoadingState label="Generating report..." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <AdminStatCard
              label="Total Revenue"
              value={formatCurrency(metrics.grossRevenue)}
              helper={`Paid: ${formatCurrency(metrics.paidRevenue)}`}
              icon={<IndianRupee className="size-5" />}
              accent="emerald"
            />
            <AdminStatCard
              label="Active Orders"
              value={String(metrics.activeCount)}
              helper={`${metrics.cancelledCount} cancelled`}
              icon={<ShoppingBag className="size-5" />}
              accent="gold"
            />
            <AdminStatCard
              label="Average Order Value"
              value={formatCurrency(metrics.avgOrder)}
              helper="Excludes cancelled orders"
              icon={<TrendingUp className="size-5" />}
              accent="orange"
            />
            <AdminStatCard
              label="Order Mix"
              value={`${metrics.byType.dine_in} / ${metrics.byType.takeaway} / ${metrics.byType.home_delivery}`}
              helper="Dine-in / Takeaway / Delivery"
              icon={<BarChart3 className="size-5" />}
              accent="dark"
            />
          </div>

          <div className="rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs">
            <h2 className="text-base font-bold text-brand-dark">Top Ordered Dishes ({range.label})</h2>

            {metrics.topItems.length === 0 ? (
              <div className="mt-4">
                <AdminEmptyState
                  icon={<BarChart3 className="size-6" />}
                  title="No sales in this period"
                  description="Switch between Daily, Weekly, or Monthly tabs once orders are recorded."
                />
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[var(--color-border-subtle)] bg-surface-light/60 text-xs font-bold text-ink-muted uppercase">
                    <tr>
                      <th scope="col" className="px-4 py-2.5">
                        Dish Name
                      </th>
                      <th scope="col" className="px-4 py-2.5">
                        Quantity Sold
                      </th>
                      <th scope="col" className="px-4 py-2.5">
                        Gross Item Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border-subtle)]">
                    {metrics.topItems.map((item) => (
                      <tr key={item.name}>
                        <td className="px-4 py-2.5 font-semibold text-brand-dark">{item.name}</td>
                        <td className="px-4 py-2.5 text-ink-muted">{item.quantity}</td>
                        <td className="px-4 py-2.5 font-bold text-brand-dark">
                          {formatCurrency(item.revenue)}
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
