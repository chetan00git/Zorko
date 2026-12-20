import { z } from 'npm:zod@3.24.2';
import {
  ZodUuid,
  buildCorsHeaders,
  createServiceRoleClient,
  enforceRateLimit,
  formatZodError,
  jsonSecurityResponse,
  normalizeIndianMobile,
  parseBoundedJsonBody,
  resolveOptionalUserId,
  sanitizeServerText,
  validateRequestSecurity,
} from '../_shared/security.ts';

type OrderType = 'dine_in' | 'takeaway' | 'home_delivery';

function normalizeOrderType(raw: string): OrderType | null {
  switch (raw.trim()) {
    case 'dine_in':
    case 'dine-in':
      return 'dine_in';
    case 'takeaway':
      return 'takeaway';
    case 'home_delivery':
    case 'delivery':
      return 'home_delivery';
    default:
      return null;
  }
}

const OrderItemSchema = z.object({
  menuItemId: ZodUuid,
  variantId: ZodUuid,
  addonIds: z.array(ZodUuid).max(20, 'Too many addons selected per item.').optional().nullable(),
  quantity: z
    .number({ invalid_type_error: 'Item quantity must be a whole number.' })
    .int('Item quantity must be a whole number between 1 and 50.')
    .min(1, 'Item quantity must be at least 1.')
    .max(50, 'Item quantity cannot exceed 50.'),
});

const CreateOrderSchema = z
  .object({
    idempotencyKey: z
      .string({ required_error: 'Idempotency key is required.' })
      .trim()
      .uuid('Invalid order idempotency key.'),
    customerName: z
      .string({ required_error: 'Customer name is required.' })
      .transform((v) => sanitizeServerText(v, 120))
      .refine((v) => v.length >= 2 && v.length <= 120, {
        message: 'Customer name must be between 2 and 120 characters.',
      }),
    customerPhone: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v ? normalizeIndianMobile(v) : ''))
      .refine((v) => !v || /^[6-9]\d{9}$/.test(v), {
        message: 'Please provide a valid 10-digit Indian mobile number.',
      }),
    orderType: z
      .string({ required_error: 'Order type is required.' })
      .transform((v) => normalizeOrderType(v))
      .refine((v): v is OrderType => v !== null, {
        message: 'Order type must be dine_in, takeaway, or home_delivery.',
      }),
    tableQrToken: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v ? v.trim() : ''))
      .refine((v) => !v || /^[a-zA-Z0-9_-]{8,128}$/.test(v), {
        message: 'Invalid table QR token format.',
      }),
    deliveryAddress: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v ? sanitizeServerText(v, 400) : '')),
    landmark: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v ? sanitizeServerText(v, 160) : '')),
    deliveryInstructions: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v ? sanitizeServerText(v, 300) : '')),
    orderNote: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v ? sanitizeServerText(v, 400) : '')),
    items: z
      .array(OrderItemSchema, { required_error: 'Your cart is empty.' })
      .min(1, 'Your cart is empty. Add at least one item to place an order.')
      .max(50, 'Order cannot exceed 50 line items.'),
  })
  .superRefine((val, ctx) => {
    if (val.orderType !== 'dine_in' && !val.customerPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customerPhone'],
        message: 'Please provide a valid 10-digit Indian mobile number.',
      });
    }
    if (val.orderType === 'dine_in' && !val.tableQrToken) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['tableQrToken'],
        message: 'A valid table QR code is required for dine-in orders.',
      });
    }
    if (val.orderType === 'home_delivery' && val.deliveryAddress.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['deliveryAddress'],
        message: 'Full delivery address is required for home delivery.',
      });
    }
  });

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }

  if (req.method !== 'POST') {
    return jsonSecurityResponse(req, { success: false, error: 'Method not allowed. Use POST.' }, 405);
  }

  const securityError = validateRequestSecurity(req);
  if (securityError) {
    return jsonSecurityResponse(req, { success: false, error: securityError }, 403);
  }

  const { client: supabaseAdmin, missingEnv } = createServiceRoleClient();
  if (missingEnv || !supabaseAdmin) {
    console.error('[create-order] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    return jsonSecurityResponse(
      req,
      { success: false, error: 'Order service is temporarily misconfigured.' },
      500,
    );
  }

  // Enforce IP burst ceiling (100 orders/minute per IP) so 50+ simultaneous dine-in customers
  // sharing restaurant Wi-Fi or mobile carrier NAT can still place orders cleanly.
  const ipLimit = await enforceRateLimit(supabaseAdmin, req, {
    scope: 'create-order:ip',
    maxRequests: 100,
    windowSeconds: 60,
  });
  if (!ipLimit.allowed) {
    return jsonSecurityResponse(
      req,
      {
        success: false,
        error: 'Too many order requests from your network. Please wait a moment and try again.',
      },
      429,
      { 'Retry-After': String(ipLimit.retryAfterSeconds) },
    );
  }

  const bodyResult = await parseBoundedJsonBody(req);
  if (!bodyResult.ok) {
    return jsonSecurityResponse(
      req,
      { success: false, error: bodyResult.error },
      bodyResult.status,
    );
  }

  const parsed = CreateOrderSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return jsonSecurityResponse(
      req,
      { success: false, error: formatZodError(parsed.error) },
      400,
    );
  }

  const payload = parsed.data;

  // Enforce per-phone anti-spam rate limit when mobile is provided, or per-table burst limit for anonymous dine-in
  if (payload.customerPhone) {
    const phoneLimit = await enforceRateLimit(supabaseAdmin, req, {
      scope: 'create-order:phone',
      maxRequests: 10,
      windowSeconds: 60,
      extraKeyPart: payload.customerPhone,
    });
    if (!phoneLimit.allowed) {
      return jsonSecurityResponse(
        req,
        {
          success: false,
          error: 'Too many order attempts for this mobile number. Please wait a moment and retry.',
        },
        429,
        { 'Retry-After': String(phoneLimit.retryAfterSeconds) },
      );
    }
  } else if (payload.orderType === 'dine_in' && payload.tableQrToken) {
    const tableLimit = await enforceRateLimit(supabaseAdmin, req, {
      scope: 'create-order:table',
      maxRequests: 30,
      windowSeconds: 60,
      extraKeyPart: payload.tableQrToken,
    });
    if (!tableLimit.allowed) {
      return jsonSecurityResponse(
        req,
        {
          success: false,
          error: 'Too many rapid orders from this dining table. Please wait a moment and retry.',
        },
        429,
        { 'Retry-After': String(tableLimit.retryAfterSeconds) },
      );
    }
  }
  const sanitizedItems = payload.items.map((item) => ({
    menu_item_id: item.menuItemId,
    variant_id: item.variantId,
    addon_ids: item.addonIds ? Array.from(new Set(item.addonIds)) : [],
    quantity: item.quantity,
  }));

  const customerId = await resolveOptionalUserId(req, supabaseAdmin);

  const { data, error } = await supabaseAdmin.rpc('create_order_atomic', {
    p_payload: {
      idempotency_key: payload.idempotencyKey,
      customer_id: customerId,
      customer_name: payload.customerName,
      customer_phone: payload.customerPhone || null,
      order_type: payload.orderType,
      table_qr_token: payload.orderType === 'dine_in' ? payload.tableQrToken : null,
      delivery_address: payload.orderType === 'home_delivery' ? payload.deliveryAddress : null,
      landmark: payload.orderType === 'home_delivery' && payload.landmark ? payload.landmark : null,
      delivery_instructions:
        payload.orderType === 'home_delivery' && payload.deliveryInstructions
          ? payload.deliveryInstructions
          : null,
      order_note: payload.orderNote || null,
      items: sanitizedItems,
    },
  });

  if (error) {
    const isClientValidationError =
      error.code === 'P0001' || error.code === '23514' || error.code === '22P02';
    if (!isClientValidationError) {
      console.error('[create-order] Database RPC error:', error.code);
    }
    return jsonSecurityResponse(
      req,
      {
        success: false,
        error: isClientValidationError
          ? error.message
          : 'Unable to create order at this time. Please try again.',
      },
      isClientValidationError ? 400 : 500,
    );
  }

  const orderResult = data as { idempotent_replay?: boolean } | null;
  const responseStatus = orderResult?.idempotent_replay ? 200 : 201;
  return jsonSecurityResponse(req, { success: true, order: data }, responseStatus);
});
