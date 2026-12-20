import type {
  CartItem,
  CheckoutFormValues,
  ConfirmedOrder,
  ConfirmedOrderItem,
  OrderType,
  ServerOrderType,
} from '@/types';
import { sanitizePlainText } from '@/utils';
import { getSupabaseClient } from './supabase';

function mapOrderTypeToServer(orderType: OrderType): ServerOrderType {
  switch (orderType) {
    case 'dine-in':
      return 'dine_in';
    case 'takeaway':
      return 'takeaway';
    case 'delivery':
      return 'home_delivery';
  }
}

interface RawOrderItemResponse {
  menu_item_id: string | null;
  item_name_snapshot: string;
  variant_name_snapshot: string | null;
  unit_price_snapshot: number | string;
  quantity: number;
  line_total: number | string;
}

interface RawCreateOrderResponse {
  success?: boolean;
  error?: string;
  order?: {
    order_id: string;
    order_number: string;
    status: string;
    payment_status: string;
    order_type: ServerOrderType;
    table_id: string | null;
    table_name: string | null;
    customer_name: string;
    customer_phone: string | null;
    delivery_address: string | null;
    landmark: string | null;
    delivery_instructions: string | null;
    order_note: string | null;
    subtotal: number | string;
    delivery_charge: number | string;
    tax_amount: number | string;
    total_amount: number | string;
    created_at: string;
    items: RawOrderItemResponse[];
  };
}

/**
 * Submits an order to the trusted `create-order` Supabase Edge Function.
 * Never sends frontend-computed prices or totals as authoritative data.
 */
export async function submitOrder(
  values: CheckoutFormValues,
  items: CartItem[],
  idempotencyKey: string,
): Promise<ConfirmedOrder> {
  const client = getSupabaseClient();

  const missingServerIds = items.some((item) => !item.menuItemId || !item.variantId);
  if (missingServerIds) {
    throw new Error(
      'One or more items in your cart are sample preview items. Please clear your cart and add live menu items before placing an order.',
    );
  }

  const requestPayload = {
    idempotencyKey,
    customerName: sanitizePlainText(values.customerName, 120),
    customerPhone: values.mobileNumber.trim() || undefined,
    orderType: mapOrderTypeToServer(values.orderType),
    tableQrToken:
      values.orderType === 'dine-in' && values.tableQrToken?.trim()
        ? values.tableQrToken.trim()
        : undefined,
    deliveryAddress:
      values.orderType === 'delivery' ? sanitizePlainText(values.deliveryAddress, 400) : undefined,
    landmark: values.orderType === 'delivery' ? sanitizePlainText(values.landmark, 160) : undefined,
    deliveryInstructions:
      values.orderType === 'delivery'
        ? sanitizePlainText(values.deliveryInstructions, 300)
        : undefined,
    orderNote: sanitizePlainText(values.orderNote, 400) || undefined,
    items: items.map((item) => ({
      menuItemId: item.menuItemId,
      variantId: item.variantId,
      addonIds: item.addonIds ?? [],
      quantity: item.quantity,
    })),
  };

  const { data, error } = await client.functions.invoke<RawCreateOrderResponse>('create-order', {
    body: requestPayload,
  });

  if (error) {
    let serverMessage = 'Unable to place your order. Please try again.';
    const errorWithContext = error as { context?: Response; message?: string };
    if (errorWithContext.context && typeof errorWithContext.context.json === 'function') {
      try {
        const parsed = (await errorWithContext.context.json()) as { error?: string };
        if (parsed?.error) {
          serverMessage = parsed.error;
        }
      } catch {
        // Fallback to default message if response body is not JSON
      }
    } else if (errorWithContext.message) {
      serverMessage = errorWithContext.message;
    }
    throw new Error(serverMessage);
  }

  if (!data?.success || !data.order) {
    throw new Error(data?.error ?? 'Order service returned an unexpected response.');
  }

  const raw = data.order;
  const mappedItems: ConfirmedOrderItem[] = (raw.items ?? []).map((line) => ({
    menuItemId: line.menu_item_id,
    itemNameSnapshot: line.item_name_snapshot,
    variantNameSnapshot: line.variant_name_snapshot,
    unitPriceSnapshot: Number(line.unit_price_snapshot),
    quantity: line.quantity,
    lineTotal: Number(line.line_total),
  }));

  return {
    orderId: raw.order_id,
    orderNumber: raw.order_number,
    status: raw.status,
    paymentStatus: raw.payment_status,
    orderType: raw.order_type,
    tableId: raw.table_id,
    tableName: raw.table_name,
    customerName: raw.customer_name,
    customerPhone: raw.customer_phone ?? null,
    deliveryAddress: raw.delivery_address,
    landmark: raw.landmark,
    deliveryInstructions: raw.delivery_instructions,
    orderNote: raw.order_note,
    subtotal: Number(raw.subtotal),
    deliveryCharge: Number(raw.delivery_charge),
    taxAmount: Number(raw.tax_amount),
    totalAmount: Number(raw.total_amount),
    createdAt: raw.created_at,
    items: mappedItems,
  };
}
