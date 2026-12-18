import { z } from 'npm:zod@3.24.2';
import {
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

function getIstDateKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

const CreateReservationSchema = z.object({
  customerName: z
    .string({ required_error: 'Guest name is required.' })
    .transform((v) => sanitizeServerText(v, 120))
    .refine((v) => v.length >= 2 && v.length <= 120, {
      message: 'Name must be between 2 and 120 characters.',
    }),
  phone: z
    .string({ required_error: 'Mobile number is required.' })
    .transform((v) => normalizeIndianMobile(v))
    .refine((v) => /^[6-9]\d{9}$/.test(v), {
      message: 'Please provide a valid 10-digit Indian mobile number.',
    }),
  reservationDate: z
    .string({ required_error: 'Reservation date is required.' })
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Reservation date must be in YYYY-MM-DD format.')
    .refine((val) => val >= getIstDateKey(), {
      message: 'Reservation date cannot be in the past.',
    }),
  reservationTime: z
    .string({ required_error: 'Reservation time is required.' })
    .trim()
    .regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Reservation time must be in HH:MM format.'),
  guestCount: z
    .number({ invalid_type_error: 'Guest count must be a whole number.' })
    .int('Guest count must be a whole number between 1 and 100.')
    .min(1, 'Guest count must be at least 1.')
    .max(100, 'Guest count cannot exceed 100.'),
  specialRequest: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? sanitizeServerText(v, 500) : '')),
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
    console.error('[create-reservation] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    return jsonSecurityResponse(
      req,
      { success: false, error: 'Reservation service is temporarily misconfigured.' },
      500,
    );
  }

  // Strict spam protection: 5 reservation requests per minute per IP
  const ipLimit = await enforceRateLimit(supabaseAdmin, req, {
    scope: 'create-reservation:ip',
    maxRequests: 5,
    windowSeconds: 60,
  });
  if (!ipLimit.allowed) {
    return jsonSecurityResponse(
      req,
      {
        success: false,
        error: 'Too many reservation requests. Please wait a minute before trying again.',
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

  const parsed = CreateReservationSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return jsonSecurityResponse(
      req,
      { success: false, error: formatZodError(parsed.error) },
      400,
    );
  }

  const payload = parsed.data;
  const customerId = await resolveOptionalUserId(req, supabaseAdmin);

  const { data, error } = await supabaseAdmin
    .from('reservations')
    .insert({
      customer_id: customerId,
      customer_name: payload.customerName,
      phone: payload.phone,
      reservation_date: payload.reservationDate,
      reservation_time: payload.reservationTime,
      guest_count: payload.guestCount,
      special_request: payload.specialRequest || null,
      status: 'pending', // Never trust client-supplied status
    })
    .select(
      'customer_name, phone, reservation_date, reservation_time, guest_count, special_request, status',
    )
    .single();

  if (error || !data) {
    console.error('[create-reservation] Database insert error:', error?.code);
    return jsonSecurityResponse(
      req,
      { success: false, error: 'Unable to submit reservation at this time. Please try again.' },
      500,
    );
  }

  return jsonSecurityResponse(req, { success: true, reservation: data }, 201);
});
