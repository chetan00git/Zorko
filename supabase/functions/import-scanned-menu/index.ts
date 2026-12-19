import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.24.2';
import {
  buildCorsHeaders,
  createServiceRoleClient,
  enforceRateLimit,
  formatZodError,
  jsonSecurityResponse,
  parseBoundedJsonBody,
  requireAdminOrManager,
  sanitizeServerText,
  validateRequestSecurity,
} from '../_shared/security.ts';

const ImportVariantSchema = z.object({
  name: z
    .string({ required_error: 'Variant name is required.' })
    .transform((v) => sanitizeServerText(v, 60))
    .refine((v) => v.length >= 1 && v.length <= 60, {
      message: 'Variant name must be between 1 and 60 characters.',
    }),
  price: z
    .number({ invalid_type_error: 'Variant price must be a valid number.' })
    .finite('Variant price must be a finite number.')
    .min(0, 'Variant price cannot be negative.')
    .max(100000, 'Variant price exceeds permitted ceiling.')
    .transform((v) => Math.round(v * 100) / 100),
});

const ImportDishSchema = z.object({
  categoryName: z
    .string({ required_error: 'Category name is required.' })
    .transform((v) => sanitizeServerText(v, 80))
    .refine((v) => v.length >= 2 && v.length <= 80, {
      message: 'Category name must be between 2 and 80 characters.',
    }),
  name: z
    .string({ required_error: 'Dish name is required.' })
    .transform((v) => sanitizeServerText(v, 120))
    .refine((v) => v.length >= 1 && v.length <= 120, {
      message: 'Dish name must be between 1 and 120 characters.',
    }),
  description: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? sanitizeServerText(v, 500) : '')),
  isVegetarian: z.boolean().optional().default(true),
  isAvailable: z.boolean().optional().default(true),
  variants: z
    .array(ImportVariantSchema, { required_error: 'Each dish requires at least one variant.' })
    .min(1, 'Each dish must have at least one price variant.')
    .max(12, 'A dish cannot have more than 12 variants.'),
});

const ImportMenuPayloadSchema = z.object({
  items: z
    .array(ImportDishSchema, { required_error: 'Approved menu items list is required.' })
    .min(1, 'Select at least one dish to import.')
    .max(200, 'Cannot import more than 200 dishes at once.'),
});

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }

  if (req.method !== 'POST') {
    return jsonSecurityResponse(
      req,
      { success: false, error: 'Method not allowed. Use POST.' },
      405,
    );
  }

  const securityError = validateRequestSecurity(req);
  if (securityError) {
    return jsonSecurityResponse(req, { success: false, error: securityError }, 403);
  }

  const { client: supabaseAdmin, missingEnv } = createServiceRoleClient();
  if (missingEnv || !supabaseAdmin) {
    console.error('[import-scanned-menu] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    return jsonSecurityResponse(
      req,
      { success: false, error: 'Menu import service is temporarily misconfigured.' },
      500,
    );
  }

  const authResult = await requireAdminOrManager(req, supabaseAdmin);
  if (!authResult.ok) {
    return jsonSecurityResponse(
      req,
      { success: false, error: authResult.error },
      authResult.status,
    );
  }

  const rateCheck = await enforceRateLimit(supabaseAdmin, req, {
    scope: 'import-scanned-menu:admin',
    maxRequests: 15,
    windowSeconds: 300,
    extraKeyPart: authResult.userId,
  });
  if (!rateCheck.allowed) {
    return jsonSecurityResponse(
      req,
      {
        success: false,
        error: 'Too many import requests. Please wait a minute and try again.',
      },
      429,
      { 'Retry-After': String(rateCheck.retryAfterSeconds) },
    );
  }

  // Note: parseBoundedJsonBody allows 32KB; large imports with up to 200 items may exceed 32KB,
  // so verify explicit 256KB ceiling safely for authenticated admin import payloads.
  const MAX_IMPORT_BYTES = 256 * 1024;
  let bodyData: unknown;
  const contentLength = Number(req.headers.get('Content-Length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_IMPORT_BYTES) {
    return jsonSecurityResponse(req, { success: false, error: 'Import payload is too large.' }, 413);
  }

  if (contentLength > 0 && contentLength <= 30 * 1024) {
    const parsedSmall = await parseBoundedJsonBody(req);
    if (!parsedSmall.ok) {
      return jsonSecurityResponse(
        req,
        { success: false, error: parsedSmall.error },
        parsedSmall.status,
      );
    }
    bodyData = parsedSmall.data;
  } else {
    try {
      const rawText = await req.text();
      if (new TextEncoder().encode(rawText).byteLength > MAX_IMPORT_BYTES) {
        return jsonSecurityResponse(
          req,
          { success: false, error: 'Import payload exceeds size limit.' },
          413,
        );
      }
      bodyData = JSON.parse(rawText);
    } catch {
      return jsonSecurityResponse(
        req,
        { success: false, error: 'Malformed JSON import payload.' },
        400,
      );
    }
  }

  const validated = ImportMenuPayloadSchema.safeParse(bodyData);
  if (!validated.success) {
    return jsonSecurityResponse(
      req,
      { success: false, error: formatZodError(validated.error) },
      400,
    );
  }

  // Call the RLS-respecting SECURITY INVOKER RPC using an authenticated client bound to the caller's JWT
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? req.headers.get('apikey')?.trim() ?? '';
  if (!anonKey) {
    return jsonSecurityResponse(
      req,
      { success: false, error: 'Missing Supabase anon configuration.' },
      500,
    );
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${authResult.jwt}`,
      },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const deduplicatedItems = validated.data.items.map((item) => {
    const seenVariantNames = new Set<string>();
    const uniqueVariants = [];
    for (const v of item.variants) {
      const key = v.name.toLowerCase();
      if (seenVariantNames.has(key)) continue;
      seenVariantNames.add(key);
      uniqueVariants.push({ name: v.name, price: v.price });
    }
    return {
      categoryName: item.categoryName,
      name: item.name,
      description: item.description,
      isVegetarian: item.isVegetarian,
      isAvailable: item.isAvailable,
      variants: uniqueVariants,
    };
  });

  const { data, error } = await userClient.rpc('import_scanned_menu_for_admin', {
    p_items: deduplicatedItems,
  });

  if (error) {
    console.error('[import-scanned-menu] RPC failed:', error.code, error.message);
    return jsonSecurityResponse(
      req,
      {
        success: false,
        error:
          error.code === '42501'
            ? 'Insufficient database permissions to import menu items.'
            : error.message || 'Unable to import scanned menu items.',
      },
      error.code === '42501' ? 403 : 400,
    );
  }

  const result = data as {
    imported_count?: number;
    skipped_duplicates_count?: number;
    created_categories_count?: number;
    reused_categories_count?: number;
    imported_items?: Array<{ id: string; name: string; categoryName: string }>;
    skipped_items?: Array<{ name: string; categoryName: string; reason: string }>;
  } | null;

  return jsonSecurityResponse(
    req,
    {
      success: true,
      result: {
        importedCount: Number(result?.imported_count ?? 0),
        skippedDuplicatesCount: Number(result?.skipped_duplicates_count ?? 0),
        createdCategoriesCount: Number(result?.created_categories_count ?? 0),
        reusedCategoriesCount: Number(result?.reused_categories_count ?? 0),
        importedItems: result?.imported_items ?? [],
        skippedItems: result?.skipped_items ?? [],
      },
    },
    200,
  );
});
