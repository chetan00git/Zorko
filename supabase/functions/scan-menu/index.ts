import {
  buildCorsHeaders,
  createServiceRoleClient,
  enforceRateLimit,
  jsonSecurityResponse,
  requireAdminOrManager,
  validateRequestSecurity,
} from '../_shared/security.ts';
import { extractNemotronContentString, parseNemotronMenuContent } from './nemotronParser.ts';

const NVIDIA_NEMOTRON_PARSE_URL =
  'https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-parse/parse';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB ceiling per menu photo
const NVIDIA_TIMEOUT_MS = 45_000;

type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

function detectImageMimeFromBytes(bytes: Uint8Array): SupportedImageMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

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

  const securityError = validateRequestSecurity(req, { allowMultipart: true });
  if (securityError) {
    return jsonSecurityResponse(req, { success: false, error: securityError }, 403);
  }

  const { client: supabaseAdmin, missingEnv } = createServiceRoleClient();
  if (missingEnv || !supabaseAdmin) {
    console.error('[scan-menu] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    return jsonSecurityResponse(
      req,
      { success: false, error: 'Menu scanner service is temporarily misconfigured.' },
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
    scope: 'scan-menu:admin',
    maxRequests: 30,
    windowSeconds: 300,
    extraKeyPart: authResult.userId,
  });
  if (!rateCheck.allowed) {
    return jsonSecurityResponse(
      req,
      {
        success: false,
        error: 'Rate limit reached for AI menu scanning. Please wait a minute and try again.',
      },
      429,
      { 'Retry-After': String(rateCheck.retryAfterSeconds) },
    );
  }

  const nvidiaApiKey = Deno.env.get('NVIDIA_API_KEY')?.trim() ?? '';
  if (!nvidiaApiKey) {
    return jsonSecurityResponse(
      req,
      {
        success: false,
        error:
          'NVIDIA_API_KEY is missing or empty in Supabase Edge Function secrets. Configure it before scanning menus.',
      },
      503,
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return jsonSecurityResponse(
      req,
      { success: false, error: 'Invalid multipart form payload.' },
      400,
    );
  }

  const uploadedEntry = formData.get('image');
  if (!(uploadedEntry instanceof File)) {
    return jsonSecurityResponse(
      req,
      { success: false, error: 'Please upload a valid menu image file (JPG, PNG, or WebP).' },
      400,
    );
  }

  if (uploadedEntry.size === 0) {
    return jsonSecurityResponse(req, { success: false, error: 'Uploaded image file is empty.' }, 400);
  }

  if (uploadedEntry.size > MAX_IMAGE_BYTES) {
    return jsonSecurityResponse(
      req,
      { success: false, error: 'Menu image must be 8 MB or smaller.' },
      413,
    );
  }

  const rawPageIndex = Number(formData.get('pageIndex') ?? 0);
  const pageIndex = Number.isInteger(rawPageIndex) && rawPageIndex >= 0 ? rawPageIndex : 0;

  const imageBuffer = new Uint8Array(await uploadedEntry.arrayBuffer());
  const detectedMime = detectImageMimeFromBytes(imageBuffer);
  if (!detectedMime) {
    return jsonSecurityResponse(
      req,
      {
        success: false,
        error: 'Unsupported or corrupted image file. Upload a valid JPG, PNG, or WebP photo.',
      },
      400,
    );
  }

  const ext = detectedMime === 'image/png' ? 'png' : detectedMime === 'image/webp' ? 'webp' : 'jpg';
  const upstreamForm = new FormData();
  upstreamForm.append('document', new Blob([imageBuffer], { type: detectedMime }), `menu-page.${ext}`);
  upstreamForm.append(
    'options',
    new Blob([JSON.stringify({ decoding: { max_output_tokens: 9000 } })], {
      type: 'application/json',
    }),
  );

  const abortController = new AbortController();
  const timeoutHandle = setTimeout(() => {
    abortController.abort();
  }, NVIDIA_TIMEOUT_MS);

  let nvidiaResponse: Response;
  try {
    nvidiaResponse = await fetch(NVIDIA_NEMOTRON_PARSE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${nvidiaApiKey}`,
        Accept: 'application/json',
      },
      body: upstreamForm,
      signal: abortController.signal,
    });
  } catch (err) {
    clearTimeout(timeoutHandle);
    const isTimeout = err instanceof DOMException && err.name === 'AbortError';
    console.error('[scan-menu] Upstream NVIDIA request failed:', isTimeout ? 'timeout' : 'network');
    return jsonSecurityResponse(
      req,
      {
        success: false,
        error: isTimeout
          ? 'NVIDIA Nemotron AI timed out while scanning this page. Try a smaller or sharper image.'
          : 'Unable to reach NVIDIA Nemotron API right now. Please try again.',
      },
      isTimeout ? 504 : 502,
    );
  } finally {
    clearTimeout(timeoutHandle);
  }

  if (!nvidiaResponse.ok) {
    const status = nvidiaResponse.status;
    console.error('[scan-menu] NVIDIA API returned non-OK status:', status);

    if (status === 401 || status === 403) {
      return jsonSecurityResponse(
        req,
        {
          success: false,
          error:
            'NVIDIA API authentication failed. Verify that NVIDIA_API_KEY in Supabase secrets is valid.',
        },
        502,
      );
    }

    if (status === 429) {
      return jsonSecurityResponse(
        req,
        {
          success: false,
          error: 'NVIDIA API rate limit reached. Please wait briefly and retry.',
        },
        429,
      );
    }

    if (status === 415 || status === 422 || status === 400) {
      return jsonSecurityResponse(
        req,
        {
          success: false,
          error:
            'NVIDIA Nemotron rejected this image format or size. Try converting the menu photo to PNG or JPG.',
        },
        400,
      );
    }

    return jsonSecurityResponse(
      req,
      {
        success: false,
        error: `NVIDIA Nemotron API returned HTTP ${status}. Please retry.`,
      },
      502,
    );
  }

  let nvidiaPayload: unknown;
  try {
    nvidiaPayload = await nvidiaResponse.json();
  } catch {
    return jsonSecurityResponse(
      req,
      { success: false, error: 'Received malformed JSON response from NVIDIA Nemotron API.' },
      502,
    );
  }

  const rawContent = extractNemotronContentString(nvidiaPayload);
  const parsed = parseNemotronMenuContent(rawContent, pageIndex);

  return jsonSecurityResponse(
    req,
    {
      success: true,
      pageIndex,
      rawText: parsed.rawText,
      detectedCategories: parsed.detectedCategories,
      items: parsed.items,
      pageWarnings: parsed.pageWarnings,
    },
    200,
  );
});
