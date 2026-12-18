import { z } from 'zod';
import { isValidIndianMobile, normalizeIndianMobile } from '@/features/cart/utils/checkoutValidation';
import { getSupabaseClient } from '@/services/supabase';
import { getIstDateKey, sanitizePlainText } from '@/utils';

export interface ReservationFormValues {
  customerName: string;
  phone: string;
  reservationDate: string;
  reservationTime: string;
  guestCount: string;
  specialRequest: string;
}

export interface ReservationFieldErrors {
  customerName?: string;
  phone?: string;
  reservationDate?: string;
  reservationTime?: string;
  guestCount?: string;
  specialRequest?: string;
}

export interface SubmittedReservationSummary {
  customerName: string;
  phone: string;
  reservationDate: string;
  reservationTime: string;
  guestCount: number;
  specialRequest?: string;
  status: 'pending';
}

function buildReservationSchema(todayIstKey: string) {
  return z.object({
    customerName: z
      .string()
      .transform((val) => sanitizePlainText(val, 120))
      .refine((val) => val.length > 0, { message: 'Please enter your full name.' })
      .refine((val) => val.length >= 2, { message: 'Name must be at least 2 characters.' }),
    phone: z
      .string()
      .transform((val) => val.trim())
      .refine((val) => val.length > 0, { message: 'Please enter your 10-digit mobile number.' })
      .refine((val) => isValidIndianMobile(val), {
        message: 'Enter a valid 10-digit Indian mobile number starting with 6–9.',
      }),
    reservationDate: z
      .string()
      .transform((val) => val.trim())
      .refine((val) => val.length > 0, { message: 'Please select a reservation date.' })
      .refine((val) => /^\d{4}-\d{2}-\d{2}$/.test(val), {
        message: 'Please choose a valid date.',
      })
      .refine((val) => val >= todayIstKey, {
        message: 'Reservation date cannot be in the past.',
      }),
    reservationTime: z
      .string()
      .transform((val) => val.trim())
      .refine((val) => val.length > 0, { message: 'Please select a preferred dining time.' })
      .refine((val) => /^\d{2}:\d{2}(:\d{2})?$/.test(val), {
        message: 'Please select a valid time.',
      }),
    guestCount: z
      .string()
      .transform((val) => val.trim())
      .refine((val) => val.length > 0 && /^\d+$/.test(val), {
        message: 'Enter the number of guests (1 to 100).',
      })
      .refine(
        (val) => {
          const n = Number(val);
          return Number.isInteger(n) && n >= 1 && n <= 100;
        },
        { message: 'Guest count must be between 1 and 100.' },
      ),
    specialRequest: z
      .string()
      .transform((val) => sanitizePlainText(val, 505))
      .refine((val) => val.length <= 500, {
        message: 'Special request must be 500 characters or fewer.',
      }),
  });
}

export function validateReservationForm(
  values: ReservationFormValues,
  todayIstKey: string = getIstDateKey(),
): ReservationFieldErrors {
  const errors: ReservationFieldErrors = {};
  const parsed = buildReservationSchema(todayIstKey).safeParse(values);

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof ReservationFieldErrors | undefined;
      if (field && !errors[field]) {
        errors[field] = issue.message;
      }
    }
  }

  return errors;
}

interface RawCreateReservationResponse {
  success?: boolean;
  error?: string;
  reservation?: {
    customer_name: string;
    phone: string;
    reservation_date: string;
    reservation_time: string;
    guest_count: number;
    special_request: string | null;
    status: 'pending';
  };
}

/**
 * Submits a customer reservation request through the rate-limited, Zod-validated
 * `create-reservation` Supabase Edge Function.
 */
export async function submitReservationRequest(
  values: ReservationFormValues,
): Promise<SubmittedReservationSummary> {
  const client = getSupabaseClient();
  const requestPayload = {
    customerName: sanitizePlainText(values.customerName, 120),
    phone: normalizeIndianMobile(values.phone),
    reservationDate: values.reservationDate.trim(),
    reservationTime: values.reservationTime.trim(),
    guestCount: Number(values.guestCount),
    specialRequest: sanitizePlainText(values.specialRequest, 500) || undefined,
  };

  const { data, error } = await client.functions.invoke<RawCreateReservationResponse>(
    'create-reservation',
    {
      body: requestPayload,
    },
  );

  if (error) {
    let serverMessage = 'Unable to submit reservation request. Please try again.';
    const errorWithContext = error as { context?: Response; message?: string };
    if (errorWithContext.context && typeof errorWithContext.context.json === 'function') {
      try {
        const parsed = (await errorWithContext.context.json()) as { error?: string };
        if (parsed?.error) {
          serverMessage = parsed.error;
        }
      } catch {
        // Keep generic message when body is non-JSON
      }
    } else if (errorWithContext.message) {
      serverMessage = errorWithContext.message;
    }
    throw new Error(serverMessage);
  }

  if (!data?.success || !data.reservation) {
    throw new Error(data?.error ?? 'Reservation service returned an unexpected response.');
  }

  const row = data.reservation;
  return {
    customerName: row.customer_name,
    phone: row.phone,
    reservationDate: row.reservation_date,
    reservationTime: row.reservation_time,
    guestCount: row.guest_count,
    specialRequest: row.special_request ?? undefined,
    status: row.status,
  };
}
