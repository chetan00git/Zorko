import { getSupabaseClient } from '@/services';
import type {
  AdminOrder,
  AdminOrderItem,
  AdminOrderStatusHistory,
  AdminReservation,
  AdminRestaurantSettings,
  AdminRestaurantTable,
  OrderStatus,
  PaymentStatus,
  ReservationStatus,
} from '@/types';
import { formatIstDateTime, normalizeOpeningHours, sanitizePostgrestSearchTerm } from '@/utils';

interface DbOrderItemRow {
  id: string;
  order_id: string;
  menu_item_id: string | null;
  item_name_snapshot: string;
  variant_name_snapshot: string | null;
  unit_price_snapshot: number | string;
  quantity: number;
  line_total: number | string;
}

interface DbOrderRow {
  id: string;
  order_number: string;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  order_type: 'dine_in' | 'takeaway' | 'home_delivery';
  table_id: string | null;
  delivery_address: string | null;
  landmark: string | null;
  delivery_instructions: string | null;
  order_note: string | null;
  subtotal: number | string;
  delivery_charge: number | string;
  tax_amount: number | string;
  total_amount: number | string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  created_at: string;
  updated_at: string;
  order_items: DbOrderItemRow[] | null;
}

function mapOrderItem(row: DbOrderItemRow): AdminOrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    menuItemId: row.menu_item_id,
    itemNameSnapshot: row.item_name_snapshot,
    variantNameSnapshot: row.variant_name_snapshot,
    unitPriceSnapshot: Number(row.unit_price_snapshot),
    quantity: row.quantity,
    lineTotal: Number(row.line_total),
  };
}

function mapOrder(row: DbOrderRow): AdminOrder {
  return {
    id: row.id,
    orderNumber: row.order_number,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    orderType: row.order_type,
    tableId: row.table_id,
    deliveryAddress: row.delivery_address,
    landmark: row.landmark,
    deliveryInstructions: row.delivery_instructions,
    orderNote: row.order_note,
    subtotal: Number(row.subtotal),
    deliveryCharge: Number(row.delivery_charge),
    taxAmount: Number(row.tax_amount),
    totalAmount: Number(row.total_amount),
    status: row.status,
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: (row.order_items ?? []).map(mapOrderItem),
  };
}

export interface AdminOverviewMetrics {
  todayOrderCount: number;
  todayRevenue: number;
  pendingCount: number;
  totalOrderCount: number;
  totalRevenue: number;
  recentOrders: AdminOrder[];
}

export interface AdminOrdersPageParams {
  page: number;
  pageSize: number;
  status?: OrderStatus | 'all';
  orderType?: AdminOrder['orderType'] | 'all';
  searchQuery?: string;
}

export interface AdminOrdersPageResult {
  orders: AdminOrder[];
  totalCount: number;
  page: number;
  pageSize: number;
}

const ORDER_WITH_ITEMS_SELECT =
  'id, order_number, customer_id, customer_name, customer_phone, order_type, table_id, delivery_address, landmark, delivery_instructions, order_note, subtotal, delivery_charge, tax_amount, total_amount, status, payment_status, created_at, updated_at, order_items ( id, order_id, menu_item_id, item_name_snapshot, variant_name_snapshot, unit_price_snapshot, quantity, line_total )';

const SUPABASE_PAGE_CHUNK = 1000;

export async function fetchAdminOrders(limit = 150): Promise<AdminOrder[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('orders')
    .select(ORDER_WITH_ITEMS_SELECT)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return ((data ?? []) as DbOrderRow[]).map(mapOrder);
}

/**
 * Fetches server-paginated and filtered orders with exact total count.
 */
export async function fetchAdminOrdersPage({
  page,
  pageSize,
  status = 'all',
  orderType = 'all',
  searchQuery = '',
}: AdminOrdersPageParams): Promise<AdminOrdersPageResult> {
  const client = getSupabaseClient();
  const safePage = Math.max(1, page);
  const safeSize = Math.max(1, pageSize);
  const from = (safePage - 1) * safeSize;
  const to = from + safeSize - 1;

  let query = client
    .from('orders')
    .select(ORDER_WITH_ITEMS_SELECT, { count: 'exact' })
    .order('created_at', { ascending: false });

  if (status !== 'all') {
    query = query.eq('status', status);
  }
  if (orderType !== 'all') {
    query = query.eq('order_type', orderType);
  }

  const sanitizedSearch = sanitizePostgrestSearchTerm(searchQuery);
  if (sanitizedSearch) {
    query = query.or(
      `order_number.ilike.%${sanitizedSearch}%,customer_name.ilike.%${sanitizedSearch}%,customer_phone.ilike.%${sanitizedSearch}%`,
    );
  }

  const { data, count, error } = await query.range(from, to);
  if (error) throw new Error(error.message);

  return {
    orders: ((data ?? []) as DbOrderRow[]).map(mapOrder),
    totalCount: count ?? 0,
    page: safePage,
    pageSize: safeSize,
  };
}

/**
 * Computes full-history overview metrics using IST day boundaries and paginated lightweight scans
 * so revenue and counts are never truncated by a fixed row limit.
 */
export async function fetchAdminOverviewMetrics(
  todayStartIso: string,
  todayEndIso: string,
): Promise<AdminOverviewMetrics> {
  const client = getSupabaseClient();

  const [recentOrders, pendingRes, todayRows] = await Promise.all([
    fetchAdminOrders(8),
    client.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    fetchPaginatedOrderAmounts(client, { startIso: todayStartIso, endIso: todayEndIso }),
  ]);

  if (pendingRes.error) throw new Error(pendingRes.error.message);

  const allOrderAmounts = await fetchPaginatedOrderAmounts(client, {});

  let todayRevenue = 0;
  for (const row of todayRows) {
    if (row.status !== 'cancelled') {
      todayRevenue += Number(row.total_amount);
    }
  }

  let totalRevenue = 0;
  for (const row of allOrderAmounts) {
    if (row.status !== 'cancelled') {
      totalRevenue += Number(row.total_amount);
    }
  }

  return {
    todayOrderCount: todayRows.length,
    todayRevenue,
    pendingCount: pendingRes.count ?? 0,
    totalOrderCount: allOrderAmounts.length,
    totalRevenue,
    recentOrders,
  };
}

async function fetchPaginatedOrderAmounts(
  client: ReturnType<typeof getSupabaseClient>,
  range: { startIso?: string; endIso?: string },
): Promise<Array<{ total_amount: number | string; status: OrderStatus }>> {
  const rows: Array<{ total_amount: number | string; status: OrderStatus }> = [];
  let offset = 0;

  while (true) {
    let query = client
      .from('orders')
      .select('total_amount, status')
      .order('created_at', { ascending: false })
      .range(offset, offset + SUPABASE_PAGE_CHUNK - 1);

    if (range.startIso) query = query.gte('created_at', range.startIso);
    if (range.endIso) query = query.lte('created_at', range.endIso);

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const batch = (data ?? []) as Array<{ total_amount: number | string; status: OrderStatus }>;
    rows.push(...batch);

    if (batch.length < SUPABASE_PAGE_CHUNK) break;
    offset += SUPABASE_PAGE_CHUNK;
  }

  return rows;
}

export async function fetchSalesReportOrders(
  startIso: string,
  endIso: string,
): Promise<AdminOrder[]> {
  const client = getSupabaseClient();
  const allRows: DbOrderRow[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await client
      .from('orders')
      .select(ORDER_WITH_ITEMS_SELECT)
      .gte('created_at', startIso)
      .lte('created_at', endIso)
      .order('created_at', { ascending: false })
      .range(offset, offset + SUPABASE_PAGE_CHUNK - 1);

    if (error) throw new Error(error.message);

    const batch = (data ?? []) as DbOrderRow[];
    allRows.push(...batch);
    if (batch.length < SUPABASE_PAGE_CHUNK) break;
    offset += SUPABASE_PAGE_CHUNK;
  }

  return allRows.map(mapOrder);
}

export async function fetchOrderStatusHistory(
  orderId: string,
): Promise<AdminOrderStatusHistory[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('order_status_history')
    .select('id, order_id, old_status, new_status, changed_by, created_at')
    .eq('order_id', orderId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return ((data ?? []) as Array<{
    id: string;
    order_id: string;
    old_status: OrderStatus | null;
    new_status: OrderStatus;
    changed_by: string | null;
    created_at: string;
  }>).map((row) => ({
    id: row.id,
    orderId: row.order_id,
    oldStatus: row.old_status,
    newStatus: row.new_status,
    changedBy: row.changed_by,
    createdAt: row.created_at,
  }));
}

export async function updateAdminOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('orders').update({ status }).eq('id', orderId);
  if (error) throw new Error(error.message);
}

export async function updateAdminPaymentStatus(
  orderId: string,
  paymentStatus: PaymentStatus,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('orders')
    .update({ payment_status: paymentStatus })
    .eq('id', orderId);
  if (error) throw new Error(error.message);
}

interface DbTableRow {
  id: string;
  table_number: number;
  table_name: string;
  qr_token: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export async function fetchAdminTables(): Promise<AdminRestaurantTable[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('restaurant_tables')
    .select('id, table_number, table_name, qr_token, is_active, created_at, updated_at')
    .order('table_number', { ascending: true });

  if (error) throw new Error(error.message);
  return ((data ?? []) as DbTableRow[]).map((row) => ({
    id: row.id,
    tableNumber: row.table_number,
    tableName: row.table_name,
    qrToken: row.qr_token,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function createAdminTable(input: {
  tableNumber: number;
  tableName: string;
  isActive: boolean;
}): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('restaurant_tables').insert({
    table_number: input.tableNumber,
    table_name: input.tableName.trim(),
    is_active: input.isActive,
  });
  if (error) throw new Error(error.message);
}

export async function updateAdminTable(
  id: string,
  input: { tableNumber: number; tableName: string; isActive: boolean },
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('restaurant_tables')
    .update({
      table_number: input.tableNumber,
      table_name: input.tableName.trim(),
      is_active: input.isActive,
    })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function regenerateTableQrToken(id: string): Promise<void> {
  const client = getSupabaseClient();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const newToken = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

  const { error } = await client
    .from('restaurant_tables')
    .update({ qr_token: newToken })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteAdminTable(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('restaurant_tables').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

interface DbReservationRow {
  id: string;
  customer_id: string | null;
  customer_name: string;
  phone: string;
  reservation_date: string;
  reservation_time: string;
  guest_count: number;
  special_request: string | null;
  status: ReservationStatus;
  created_at: string;
  updated_at: string;
}

export async function fetchAdminReservations(): Promise<AdminReservation[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('reservations')
    .select(
      'id, customer_id, customer_name, phone, reservation_date, reservation_time, guest_count, special_request, status, created_at, updated_at',
    )
    .order('reservation_date', { ascending: false })
    .order('reservation_time', { ascending: false });

  if (error) throw new Error(error.message);
  return ((data ?? []) as DbReservationRow[]).map((row) => ({
    id: row.id,
    customerId: row.customer_id,
    customerName: row.customer_name,
    phone: row.phone,
    reservationDate: row.reservation_date,
    reservationTime: row.reservation_time,
    guestCount: row.guest_count,
    specialRequest: row.special_request,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function updateAdminReservationStatus(
  id: string,
  status: ReservationStatus,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('reservations').update({ status }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteAdminReservation(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('reservations').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

interface DbAdminSettingsRow {
  id: string;
  restaurant_name: string;
  phone: string;
  address: string;
  delivery_enabled: boolean;
  takeaway_enabled: boolean;
  dine_in_enabled: boolean;
  delivery_charge: number | string;
  tax_enabled: boolean;
  tax_rate_percent: number | string;
  tax_label: string;
  opening_hours?: unknown;
  updated_at: string;
}

export async function fetchAdminSettings(): Promise<AdminRestaurantSettings | null> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('restaurant_settings')
    .select(
      'id, restaurant_name, phone, address, delivery_enabled, takeaway_enabled, dine_in_enabled, delivery_charge, tax_enabled, tax_rate_percent, tax_label, opening_hours, updated_at',
    )
    .eq('singleton_key', true)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as DbAdminSettingsRow;
  return {
    id: row.id,
    restaurantName: row.restaurant_name,
    phone: row.phone,
    address: row.address,
    deliveryEnabled: row.delivery_enabled,
    takeawayEnabled: row.takeaway_enabled,
    dineInEnabled: row.dine_in_enabled,
    deliveryCharge: Number(row.delivery_charge),
    taxEnabled: row.tax_enabled,
    taxRatePercent: Number(row.tax_rate_percent),
    taxLabel: row.tax_label,
    openingHours: normalizeOpeningHours(row.opening_hours),
    updatedAt: row.updated_at,
  };
}

export async function saveAdminSettings(
  input: Omit<AdminRestaurantSettings, 'id' | 'updatedAt'>,
  existingId?: string,
): Promise<AdminRestaurantSettings> {
  const client = getSupabaseClient();
  const payload = {
    singleton_key: true,
    restaurant_name: input.restaurantName.trim(),
    phone: input.phone.trim(),
    address: input.address.trim(),
    delivery_enabled: input.deliveryEnabled,
    takeaway_enabled: input.takeawayEnabled,
    dine_in_enabled: input.dineInEnabled,
    delivery_charge: input.deliveryCharge,
    tax_enabled: input.taxEnabled,
    tax_rate_percent: input.taxRatePercent,
    tax_label: input.taxLabel.trim() || 'GST',
    opening_hours: input.openingHours,
  };

  const query = existingId
    ? client.from('restaurant_settings').update(payload).eq('id', existingId)
    : client.from('restaurant_settings').insert(payload);

  const { data, error } = await query
    .select(
      'id, restaurant_name, phone, address, delivery_enabled, takeaway_enabled, dine_in_enabled, delivery_charge, tax_enabled, tax_rate_percent, tax_label, opening_hours, updated_at',
    )
    .single();

  if (error) throw new Error(error.message);
  const row = data as DbAdminSettingsRow;
  return {
    id: row.id,
    restaurantName: row.restaurant_name,
    phone: row.phone,
    address: row.address,
    deliveryEnabled: row.delivery_enabled,
    takeawayEnabled: row.takeaway_enabled,
    dineInEnabled: row.dine_in_enabled,
    deliveryCharge: Number(row.delivery_charge),
    taxEnabled: row.tax_enabled,
    taxRatePercent: Number(row.tax_rate_percent),
    taxLabel: row.tax_label,
    openingHours: normalizeOpeningHours(row.opening_hours),
    updatedAt: row.updated_at,
  };
}

export interface OldOrderArchiveItem extends AdminOrder {
  tableName: string | null;
}

export interface OldOrdersLookupResult {
  orders: OldOrderArchiveItem[];
  skippedActiveCount: number;
}

interface RpcOldOrderRow extends DbOrderRow {
  table_name: string | null;
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula triggers (=, +, -, @, tab, CR) on untrusted text
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Queries completed/cancelled orders strictly older than `cutoffIso` via the server-enforced
 * `get_eligible_old_orders_for_admin` RPC (admin-only).
 */
export async function fetchEligibleOldOrders(cutoffIso: string): Promise<OldOrdersLookupResult> {
  const client = getSupabaseClient();
  const { data, error } = await client.rpc('get_eligible_old_orders_for_admin', {
    p_cutoff: cutoffIso,
  });

  if (error) {
    throw new Error(error.message || 'Unable to load old orders.');
  }

  const result = data as {
    eligible_orders?: RpcOldOrderRow[];
    skipped_active_count?: number;
  } | null;

  const orders: OldOrderArchiveItem[] = (result?.eligible_orders ?? []).map((row) => ({
    ...mapOrder(row),
    tableName: row.table_name ?? null,
  }));

  return {
    orders,
    skippedActiveCount: Number(result?.skipped_active_count ?? 0),
  };
}

/**
 * Permanently deletes selected completed/cancelled orders older than `cutoffIso` via the
 * server-enforced `delete_eligible_old_orders_for_admin` RPC (cascades to order_items and status history).
 */
export async function deleteEligibleOldOrders(
  cutoffIso: string,
  orderIds: readonly string[],
): Promise<number> {
  if (orderIds.length === 0) return 0;

  const client = getSupabaseClient();
  let totalDeleted = 0;

  // Respect RPC 500-ID batch ceiling
  for (let i = 0; i < orderIds.length; i += 500) {
    const batch = orderIds.slice(i, i + 500);
    const { data, error } = await client.rpc('delete_eligible_old_orders_for_admin', {
      p_cutoff: cutoffIso,
      p_order_ids: batch,
    });

    if (error) {
      throw new Error(error.message || 'Failed to delete selected old orders.');
    }

    const res = data as { deleted_count?: number } | null;
    totalDeleted += Number(res?.deleted_count ?? 0);
  }

  return totalDeleted;
}

/**
 * Builds a complete CSV backup for selected old orders with formula-safe escaping.
 */
export function buildOldOrdersBackupCsv(orders: readonly OldOrderArchiveItem[]): string {
  const header = [
    'Order Number',
    'Created At (IST)',
    'Updated At (IST)',
    'Order Status',
    'Payment Status',
    'Order Type',
    'Table',
    'Customer Name',
    'Customer Phone',
    'Delivery Address',
    'Landmark',
    'Delivery Instructions',
    'Order Note',
    'Total Quantity',
    'Items Breakdown',
    'Subtotal',
    'Delivery Charge',
    'Tax Amount',
    'Total Amount',
  ];

  const rows = orders.map((order) => {
    const totalQuantity = order.items.reduce((sum, item) => sum + item.quantity, 0);
    const itemsBreakdown = order.items
      .map((item) => {
        const variantPart = item.variantNameSnapshot ? ` [${item.variantNameSnapshot}]` : '';
        return `${item.quantity} x ${item.itemNameSnapshot}${variantPart} @ ${item.unitPriceSnapshot.toFixed(2)} = ${item.lineTotal.toFixed(2)}`;
      })
      .join(' | ');

    return [
      escapeCsvCell(order.orderNumber),
      escapeCsvCell(formatIstDateTime(order.createdAt)),
      escapeCsvCell(formatIstDateTime(order.updatedAt)),
      escapeCsvCell(order.status),
      escapeCsvCell(order.paymentStatus),
      escapeCsvCell(order.orderType),
      escapeCsvCell(order.tableName ?? order.tableId ?? ''),
      escapeCsvCell(order.customerName),
      escapeCsvCell(order.customerPhone ?? ''),
      escapeCsvCell(order.deliveryAddress ?? ''),
      escapeCsvCell(order.landmark ?? ''),
      escapeCsvCell(order.deliveryInstructions ?? ''),
      escapeCsvCell(order.orderNote ?? ''),
      escapeCsvCell(totalQuantity),
      escapeCsvCell(itemsBreakdown),
      escapeCsvCell(order.subtotal.toFixed(2)),
      escapeCsvCell(order.deliveryCharge.toFixed(2)),
      escapeCsvCell(order.taxAmount.toFixed(2)),
      escapeCsvCell(order.totalAmount.toFixed(2)),
    ];
  });

  return [header.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export { DEFAULT_OPENING_HOURS } from '@/utils';
