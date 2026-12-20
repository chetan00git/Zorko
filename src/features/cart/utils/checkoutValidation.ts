import { z } from 'zod';
import type { CheckoutFieldErrors, CheckoutFormValues } from '@/types';
import { sanitizePlainText } from '@/utils';

/**
 * Normalizes a user-entered Indian mobile number by removing spaces, dashes,
 * and an optional leading +91 or 0 prefix before validation.
 */
export function normalizeIndianMobile(raw: string): string {
  const digitsOnly = raw.replace(/\D/g, '');
  if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
    return digitsOnly.slice(2);
  }
  if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
    return digitsOnly.slice(1);
  }
  return digitsOnly;
}

/**
 * Validates that a mobile number is a valid 10-digit Indian mobile number (starts with 6-9).
 */
export function isValidIndianMobile(raw: string): boolean {
  const normalized = normalizeIndianMobile(raw);
  return /^[6-9]\d{9}$/.test(normalized);
}

const checkoutSchema = z
  .object({
    customerName: z
      .string()
      .transform((val) => sanitizePlainText(val, 120))
      .refine((val) => val.length > 0, { message: 'Please enter your full name.' })
      .refine((val) => val.length >= 2, { message: 'Name must be at least 2 characters.' }),
    mobileNumber: z
      .string()
      .transform((val) => val.trim())
      .refine((val) => val.length === 0 || isValidIndianMobile(val), {
        message: 'Enter a valid 10-digit Indian mobile number starting with 6–9.',
      }),
    orderType: z.enum(['dine-in', 'takeaway', 'delivery']),
    tableQrToken: z
      .string()
      .optional()
      .transform((val) => (val ? val.trim() : '')),
    tableIdentifier: z.string().transform((val) => sanitizePlainText(val, 128)),
    deliveryAddress: z.string().transform((val) => sanitizePlainText(val, 400)),
    landmark: z.string().transform((val) => sanitizePlainText(val, 160)),
    deliveryInstructions: z.string().transform((val) => sanitizePlainText(val, 300)),
    orderNote: z.string().transform((val) => sanitizePlainText(val, 400)),
  })
  .superRefine((val, ctx) => {
    if (val.orderType !== 'dine-in' && !val.mobileNumber) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mobileNumber'],
        message: 'Please enter your 10-digit mobile number.',
      });
    }
    if (val.orderType === 'dine-in') {
      const token = val.tableQrToken ?? '';
      if (!token || !/^[a-zA-Z0-9_-]{8,128}$/.test(token)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['tableIdentifier'],
          message: 'Please scan the QR code at your dining table to place a Dine In order.',
        });
      }
    }
    if (val.orderType === 'delivery') {
      if (!val.deliveryAddress) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['deliveryAddress'],
          message: 'Please enter your full delivery address.',
        });
      } else if (val.deliveryAddress.length < 8) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['deliveryAddress'],
          message: 'Please include complete street or locality details.',
        });
      }
    }
  });

/**
 * Validates all checkout fields conditionally based on order type and cart contents using Zod.
 */
export function validateCheckoutForm(
  values: CheckoutFormValues,
  cartItemCount: number,
): CheckoutFieldErrors {
  const errors: CheckoutFieldErrors = {};

  if (cartItemCount <= 0) {
    errors.cart = 'Your cart is empty. Please add at least one item before checking out.';
  }

  const parsed = checkoutSchema.safeParse(values);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof CheckoutFieldErrors | undefined;
      if (field && !errors[field]) {
        errors[field] = issue.message;
      }
    }
  }

  return errors;
}

/**
 * Generates a temporary client-side demo reference ID.
 */
export function createDemoOrderReference(): string {
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `DEMO-HOF-${suffix}`;
}
