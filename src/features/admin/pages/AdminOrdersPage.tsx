import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Check,
  ChevronLeft,
  ChevronRight,
  History,
  Radio,
  RefreshCw,
  Search,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { useAdminAuth } from '@/features/admin/auth/useAdminAuth';
import { AdminConfirmDialog } from '@/features/admin/components/AdminConfirmDialog';
import {
  AdminEmptyState,
  AdminErrorBanner,
  AdminLoadingState,
} from '@/features/admin/components/AdminFeedback';
import { AdminStatusBadge } from '@/features/admin/components/AdminStatusBadge';
import { OldOrdersPanel } from '@/features/admin/components/OldOrdersPanel';
import {
  fetchAdminOrdersPage,
  fetchAdminTables,
  fetchOrderStatusHistory,
  updateAdminOrderStatus,
  updateAdminPaymentStatus,
} from '@/features/admin/services/adminOperationsService';
import { useDocumentTitle } from '@/hooks';
import { getSupabaseClient } from '@/services';
import type {
  AdminOrder,
  AdminOrderStatusHistory,
  AdminRestaurantTable,
  OrderStatus,
  PaymentStatus,
} from '@/types';
import { formatCurrency, formatIstDateTime } from '@/utils';

const ORDERS_PAGE_SIZE = 20;

const ORDER_STATUS_OPTIONS: readonly OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
  'completed',
  'cancelled',
];

const PAYMENT_STATUS_OPTIONS: readonly PaymentStatus[] = [
  'unpaid',
  'pending',
  'paid',
  'refunded',
  'failed',
];

type RealtimeState = 'connecting' | 'live' | 'unavailable';

function parseVariantAndAddonsSnapshot(snapshot: string | null): {
  variant: string | null;
  addons: string | null;
} {
  if (!snapshot || !snapshot.trim()) {
    return { variant: null, addons: null };
  }
  const trimmed = snapshot.trim();
  const match = /^(.*?)\s*\(\+\s*(.+)\)$/.exec(trimmed);
  if (match) {
    return {
      variant: match[1].trim() || null,
      addons: match[2].trim() || null,
    };
  }
  return { variant: trimmed, addons: null };
}

function OrderLineItemsList({ items }: { items: AdminOrder['items'] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-xl bg-surface-light/70 px-3.5 py-2.5 text-sm text-ink-muted">
        No line items recorded for this order.
      </p>
    );
  }

  return (
    <ul className="space-y-2.5" aria-label="Ordered dishes">
      {items.map((item) => {
        const { variant, addons } = parseVariantAndAddonsSnapshot(item.variantNameSnapshot);
        return (
          <li
            key={item.id}
            className="flex items-start justify-between gap-3 rounded-xl border border-[var(--color-border-subtle)] bg-surface-light/60 px-3.5 py-3"
          >
            <div className="min-w-0 flex-1">
              <p className="text-lg font-bold leading-snug text-brand-dark sm:text-[19px]">
                <span className="text-brand-orange tabular-nums">{item.quantity} &times;</span>{' '}
                <span>{item.itemNameSnapshot}</span>
              </p>

              {(variant || addons) && (
                <div className="mt-1 space-y-0.5 text-xs sm:text-sm">
                  {variant && <p className="font-medium text-ink-muted">Size: {variant}</p>}
                  {addons && (
                    <p className="font-medium text-brand-dark/80">Add-ons: {addons}</p>
                  )}
                </div>
              )}
            </div>

            <div className="shrink-0 text-right tabular-nums">
              <span className="block text-base font-bold text-brand-dark sm:text-lg">
                {formatCurrency(item.lineTotal)}
              </span>
              {item.quantity > 1 && (
                <span className="block text-xs text-ink-muted">
                  {formatCurrency(item.unitPriceSnapshot)} each
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Full Order Management console: search, filter, server pagination, Supabase Realtime,
 * accept/reject, update statuses & payments, and inspect line-item snapshots and audit history.
 */
export function AdminOrdersPage() {
  useDocumentTitle('Order Management');
  const { profile } = useAdminAuth();
  const isAdminUser = profile?.role === 'admin';

  const [showOldOrders, setShowOldOrders] = useState(false);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [tables, setTables] = useState<AdminRestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | AdminOrder['orderType']>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [history, setHistory] = useState<AdminOrderStatusHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [mutatingOrderId, setMutatingOrderId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminOrder | null>(null);
  const [realtimeState, setRealtimeState] = useState<RealtimeState>('connecting');

  const latestQueryRef = useRef({
    page,
    statusFilter,
    typeFilter,
    searchQuery,
    selectedOrderId,
  });
  const realtimeDebounceRef = useRef<number | null>(null);
  const realtimeRequestSeqRef = useRef(0);

  useEffect(() => {
    latestQueryRef.current = {
      page,
      statusFilter,
      typeFilter,
      searchQuery,
      selectedOrderId,
    };
  }, [page, statusFilter, typeFilter, searchQuery, selectedOrderId]);

  const fetchOrdersPage = useCallback(
    async (
      params: {
        page: number;
        statusFilter: 'all' | OrderStatus;
        typeFilter: 'all' | AdminOrder['orderType'];
        searchQuery: string;
      },
      options?: { showSpinner?: boolean },
    ) => {
      if (options?.showSpinner) {
        setLoading(true);
      }
      try {
        const result = await fetchAdminOrdersPage({
          page: params.page,
          pageSize: ORDERS_PAGE_SIZE,
          status: params.statusFilter,
          orderType: params.typeFilter,
          searchQuery: params.searchQuery,
        });
        setOrders(result.orders);
        setTotalCount(result.totalCount);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load orders.');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const loadData = useCallback(() => {
    setLoading(true);
    setError(null);
    return fetchOrdersPage({ page, statusFilter, typeFilter, searchQuery });
  }, [fetchOrdersPage, page, statusFilter, typeFilter, searchQuery]);

  // Initial load of dining tables
  useEffect(() => {
    let cancelled = false;
    fetchAdminTables()
      .then((tablesData) => {
        if (!cancelled) setTables(tablesData);
      })
      .catch(() => {
        // Table labels remain optional if table lookup fails temporarily
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load paginated orders when filters, search, or page change
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetchAdminOrdersPage({
        page,
        pageSize: ORDERS_PAGE_SIZE,
        status: statusFilter,
        orderType: typeFilter,
        searchQuery,
      })
        .then((result) => {
          if (cancelled) return;
          setOrders(result.orders);
          setTotalCount(result.totalCount);
          setError(null);
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : 'Failed to load orders.');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, searchQuery.trim() ? 200 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [page, statusFilter, typeFilter, searchQuery]);

  // Supabase Realtime subscription on orders table (debounced so 50 concurrent order bursts coalesce cleanly)
  useEffect(() => {
    const client = getSupabaseClient();
    const channel = client
      .channel('admin-orders-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload) => {
          const changedOrderId =
            (payload.new as { id?: string } | null)?.id ??
            (payload.old as { id?: string } | null)?.id;

          if (realtimeDebounceRef.current !== null) {
            window.clearTimeout(realtimeDebounceRef.current);
          }

          realtimeDebounceRef.current = window.setTimeout(() => {
            realtimeDebounceRef.current = null;
            const current = latestQueryRef.current;
            const requestSeq = ++realtimeRequestSeqRef.current;

            void fetchAdminOrdersPage({
              page: current.page,
              pageSize: ORDERS_PAGE_SIZE,
              status: current.statusFilter,
              orderType: current.typeFilter,
              searchQuery: current.searchQuery,
            })
              .then((result) => {
                if (requestSeq !== realtimeRequestSeqRef.current) return;
                setOrders(result.orders);
                setTotalCount(result.totalCount);
              })
              .catch(() => {
                // Preserve visible orders if a background realtime sync hits a transient network error
              });

            if (changedOrderId && current.selectedOrderId === changedOrderId) {
              void fetchOrderStatusHistory(changedOrderId)
                .then((rows) => {
                  if (requestSeq === realtimeRequestSeqRef.current) {
                    setHistory(rows);
                  }
                })
                .catch(() => {
                  // Keep existing history visible on transient error
                });
            }
          }, 300);
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeState('live');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtimeState('unavailable');
        }
      });

    return () => {
      if (realtimeDebounceRef.current !== null) {
        window.clearTimeout(realtimeDebounceRef.current);
        realtimeDebounceRef.current = null;
      }
      void client.removeChannel(channel);
    };
  }, []);

  const tableMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const table of tables) {
      map.set(table.id, table.tableName);
    }
    return map;
  }, [tables]);

  const totalPages = Math.max(1, Math.ceil(totalCount / ORDERS_PAGE_SIZE));
  const rangeStart = totalCount === 0 ? 0 : (page - 1) * ORDERS_PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * ORDERS_PAGE_SIZE, totalCount);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  const loadHistory = async (orderId: string, scrollOnMobile = false) => {
    setSelectedOrderId(orderId);
    if (scrollOnMobile && typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.requestAnimationFrame(() => {
        document
          .getElementById('admin-order-details-panel')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    setHistoryLoading(true);
    try {
      const rows = await fetchOrderStatusHistory(orderId);
      setHistory(rows);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setMutatingOrderId(orderId);
    setError(null);
    try {
      await updateAdminOrderStatus(orderId, nextStatus);
      await loadData();
      if (selectedOrderId === orderId) {
        await loadHistory(orderId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order status.');
    } finally {
      setMutatingOrderId(null);
      setRejectTarget(null);
    }
  };

  const handlePaymentChange = async (orderId: string, nextPayment: PaymentStatus) => {
    setMutatingOrderId(orderId);
    setError(null);
    try {
      await updateAdminPaymentStatus(orderId, nextPayment);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update payment status.');
    } finally {
      setMutatingOrderId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-bold text-brand-dark sm:text-4xl">
              Order Management
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                realtimeState === 'live'
                  ? 'bg-emerald-50 text-emerald-700'
                  : realtimeState === 'connecting'
                    ? 'bg-amber-50 text-amber-800'
                    : 'bg-surface-light text-ink-muted'
              }`}
              title="Supabase Realtime order updates"
            >
              <Radio className="size-3.5" aria-hidden="true" />
              {realtimeState === 'live'
                ? 'Live Updates'
                : realtimeState === 'connecting'
                  ? 'Connecting Live...'
                  : 'Manual Refresh'}
            </span>
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            Accept, reject, advance preparation statuses, and track payment status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdminUser && (
            <Button
              variant={showOldOrders ? 'primary' : 'outline'}
              size="sm"
              leftIcon={<Archive className="size-4" />}
              onClick={() => setShowOldOrders((prev) => !prev)}
            >
              Manage Old Orders
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="size-4" />}
            onClick={() => void loadData()}
          >
            Refresh
          </Button>
        </div>
      </div>

      {isAdminUser && showOldOrders && (
        <OldOrdersPanel
          onOrdersDeleted={() => void loadData()}
          onClose={() => setShowOldOrders(false)}
        />
      )}

      {error && <AdminErrorBanner message={error} onRetry={() => void loadData()} />}

      {/* Filters */}
      <div className="grid gap-3 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-4 sm:grid-cols-3">
        <div className="relative">
          <label htmlFor="admin-order-search" className="visually-hidden">
            Search orders
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id="admin-order-search"
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Order #, customer name, or phone..."
            className="min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/50 py-2 pr-3 pl-9 text-base text-brand-dark focus:border-brand-gold focus:bg-white focus:outline-none sm:text-sm"
          />
        </div>

        <div>
          <label htmlFor="admin-order-status-filter" className="visually-hidden">
            Filter by order status
          </label>
          <select
            id="admin-order-status-filter"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | OrderStatus);
              setPage(1);
            }}
            className="min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/50 px-3 py-2 text-base text-brand-dark focus:border-brand-gold focus:bg-white focus:outline-none sm:text-sm"
          >
            <option value="all">All Statuses</option>
            {ORDER_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="admin-order-type-filter" className="visually-hidden">
            Filter by order type
          </label>
          <select
            id="admin-order-type-filter"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'all' | AdminOrder['orderType']);
              setPage(1);
            }}
            className="min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/50 px-3 py-2 text-base text-brand-dark focus:border-brand-gold focus:bg-white focus:outline-none sm:text-sm"
          >
            <option value="all">All Order Types</option>
            <option value="dine_in">Dine-in</option>
            <option value="takeaway">Takeaway</option>
            <option value="home_delivery">Home Delivery</option>
          </select>
        </div>
      </div>

      {loading ? (
        <AdminLoadingState label="Loading orders..." />
      ) : orders.length === 0 ? (
        <AdminEmptyState
          icon={<ShoppingBag className="size-6" />}
          title="No matching orders"
          description="Try clearing your search or status filter."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Orders List */}
          <div className="space-y-3 lg:col-span-7">
            {orders.map((order) => {
              const isBusy = mutatingOrderId === order.id;
              const isSelected = selectedOrderId === order.id;
              return (
                <article
                  key={order.id}
                  className={`rounded-[var(--radius-card)] border bg-white p-5 shadow-2xs transition-colors ${
                    isSelected
                      ? 'border-brand-orange ring-1 ring-brand-orange/40'
                      : 'border-[var(--color-border-subtle)]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-brand-dark">
                          {order.orderNumber}
                        </span>
                        <AdminStatusBadge value={order.status} />
                        <AdminStatusBadge value={order.paymentStatus} />
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-brand-dark">
                        {order.customerName}
                        {order.customerPhone && (
                          <>
                            {' '}
                            &middot;{' '}
                            <span className="font-normal text-ink-muted">
                              {order.customerPhone}
                            </span>
                          </>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted capitalize">
                        {order.orderType.replace(/_/g, ' ')}
                        {order.tableId && tableMap.has(order.tableId)
                          ? ` (${tableMap.get(order.tableId)})`
                          : ''}
                        {' · '}
                        {formatIstDateTime(order.createdAt)}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-lg font-bold text-brand-dark">
                        {formatCurrency(order.totalAmount)}
                      </span>
                      <p className="text-xs text-ink-muted">
                        {order.items.reduce((s, i) => s + i.quantity, 0)} items
                      </p>
                    </div>
                  </div>

                  {/* Prominent Ordered Dishes */}
                  <div className="mt-4 border-t border-[var(--color-border-subtle)] pt-3.5">
                    <OrderLineItemsList items={order.items} />
                  </div>

                  {/* Quick Actions */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--color-border-subtle)] pt-3.5">
                    {order.status === 'pending' && (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isBusy}
                          leftIcon={<Check className="size-3.5" />}
                          onClick={() => void handleStatusChange(order.id, 'confirmed')}
                        >
                          Accept
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          leftIcon={<XCircle className="size-3.5" />}
                          onClick={() => setRejectTarget(order)}
                          className="border-red-300 text-red-600 hover:border-red-600 hover:bg-red-600 hover:text-white"
                        >
                          Reject
                        </Button>
                      </>
                    )}

                    <select
                      aria-label={`Change order status for ${order.orderNumber}`}
                      disabled={isBusy}
                      value={order.status}
                      onChange={(e) =>
                        void handleStatusChange(order.id, e.target.value as OrderStatus)
                      }
                      className="min-h-9 rounded-full border border-[var(--color-border-strong)] bg-surface-light px-3 py-1 text-xs font-semibold capitalize text-brand-dark"
                    >
                      {ORDER_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          Status: {st.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label={`Change payment status for ${order.orderNumber}`}
                      disabled={isBusy}
                      value={order.paymentStatus}
                      onChange={(e) =>
                        void handlePaymentChange(order.id, e.target.value as PaymentStatus)
                      }
                      className="min-h-9 rounded-full border border-[var(--color-border-strong)] bg-surface-light px-3 py-1 text-xs font-semibold capitalize text-brand-dark"
                    >
                      {PAYMENT_STATUS_OPTIONS.map((pst) => (
                        <option key={pst} value={pst}>
                          Payment: {pst}
                        </option>
                      ))}
                    </select>

                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<History className="size-3.5" />}
                      onClick={() => void loadHistory(order.id, true)}
                      className="ml-auto"
                    >
                      Details
                    </Button>
                  </div>
                </article>
              );
            })}

            {/* Server Pagination Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white px-4 py-3 text-xs">
              <p className="text-ink-muted">
                Showing <strong className="text-brand-dark">{rangeStart}</strong>–
                <strong className="text-brand-dark">{rangeEnd}</strong> of{' '}
                <strong className="text-brand-dark">{totalCount}</strong> orders
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  leftIcon={<ChevronLeft className="size-4" />}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                >
                  Previous
                </Button>
                <span className="px-2 font-semibold text-brand-dark">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  rightIcon={<ChevronRight className="size-4" />}
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>

          {/* Order Detail & Audit Panel */}
          <aside
            id="admin-order-details-panel"
            className="scroll-mt-20 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs lg:sticky lg:top-24 lg:col-span-5"
          >
            {!selectedOrder ? (
              <p className="py-10 text-center text-sm text-ink-muted">
                Select <strong>Details</strong> on any order to view item snapshots, delivery
                details, and status history.
              </p>
            ) : (
              <div className="space-y-5">
                <div className="border-b border-[var(--color-border-subtle)] pb-3">
                  <p className="font-mono text-xs font-bold text-brand-orange">
                    {selectedOrder.orderNumber}
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold text-brand-dark">
                    {selectedOrder.customerName}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {selectedOrder.customerPhone ?? 'No mobile number (Dine-in)'}
                  </p>
                </div>

                {selectedOrder.deliveryAddress && (
                  <div className="rounded-xl bg-surface-light p-3 text-xs">
                    <p className="font-bold text-brand-dark">Delivery Address</p>
                    <p className="mt-1 text-ink-muted">{selectedOrder.deliveryAddress}</p>
                    {selectedOrder.landmark && (
                      <p className="mt-0.5 text-ink-muted">Landmark: {selectedOrder.landmark}</p>
                    )}
                    {selectedOrder.deliveryInstructions && (
                      <p className="mt-0.5 text-ink-muted">
                        Instructions: {selectedOrder.deliveryInstructions}
                      </p>
                    )}
                  </div>
                )}

                {selectedOrder.orderNote && (
                  <div className="rounded-xl bg-brand-gold-soft p-3 text-xs text-brand-dark">
                    <strong>Note:</strong> {selectedOrder.orderNote}
                  </div>
                )}

                <div>
                  <h3 className="mb-2.5 text-xs font-bold tracking-wider text-ink-muted uppercase">
                    Ordered Dishes
                  </h3>
                  <OrderLineItemsList items={selectedOrder.items} />

                  <div className="mt-3 space-y-1 border-t border-[var(--color-border-subtle)] pt-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Subtotal</span>
                      <span>{formatCurrency(selectedOrder.subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Delivery</span>
                      <span>{formatCurrency(selectedOrder.deliveryCharge)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Tax</span>
                      <span>{formatCurrency(selectedOrder.taxAmount)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-brand-dark">
                      <span>Total</span>
                      <span>{formatCurrency(selectedOrder.totalAmount)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold tracking-wider text-ink-muted uppercase">
                    Status History
                  </h3>
                  {historyLoading ? (
                    <p className="mt-2 text-xs text-ink-muted">Loading history...</p>
                  ) : history.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-muted">No status entries recorded.</p>
                  ) : (
                    <ul className="mt-2 space-y-2 text-xs">
                      {history.map((entry) => (
                        <li
                          key={entry.id}
                          className="flex items-center justify-between rounded-lg bg-surface-light px-3 py-2"
                        >
                          <span className="font-semibold capitalize text-brand-dark">
                            {entry.oldStatus ? `${entry.oldStatus} → ` : ''}
                            {entry.newStatus.replace(/_/g, ' ')}
                          </span>
                          <span className="text-ink-muted">
                            {new Date(entry.createdAt).toLocaleTimeString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(rejectTarget)}
        title="Reject Order"
        description={`Are you sure you want to mark order ${rejectTarget?.orderNumber ?? ''} as cancelled?`}
        confirmLabel="Reject Order"
        isLoading={Boolean(rejectTarget && mutatingOrderId === rejectTarget.id)}
        onCancel={() => setRejectTarget(null)}
        onConfirm={() => {
          if (rejectTarget) {
            void handleStatusChange(rejectTarget.id, 'cancelled');
          }
        }}
      />
    </div>
  );
}
