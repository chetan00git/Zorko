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
const NVIDIA_NVCF_STATUS_BASE = 'https://api.nvcf.nvidia.com/v2/nvcf/pexec/status/';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB ceiling per menu photo
const INITIAL_NVIDIA_TIMEOUT_MS = 35_000;
const STATUS_POLL_TIMEOUT_MS = 15_000;
const INTERNAL_POLL_BUDGET_MS = 28_000;
const INTERNAL_POLL_INTERVAL_MS = 2_000;

type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

function detectImageMimeFromBytes(bytes: Uint8Array): SupportedImageMime | null {
  if (bytes.length < 12) return null;

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const handle = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(handle);
  }
}

function mapNvidiaHttpError(
  req: Request,
  status: number,
): Response {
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

async function pollNvcfStatusOnce(
  requestId: string,
  nvidiaApiKey: string,
): Promise<
  | { state: 'pending' }
  | { state: 'done'; payload: unknown }
  | { state: 'error'; status: number; message?: string }
> {
  const safeId = encodeURIComponent(requestId);
  const res = await fetchWithTimeout(
    `${NVIDIA_NVCF_STATUS_BASE}${safeId}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${nvidiaApiKey}`,
        Accept: 'application/json',
      },
    },
    STATUS_POLL_TIMEOUT_MS,
  );

  if (res.status === 202) {
    return { state: 'pending' };
  }

  if (!res.ok) {
    return { state: 'error', status: res.status };
  }

  let payload: unknown;
  try {
    payload = await res.json();
  } catch {
    return { state: 'error', status: 502, message: 'Malformed JSON from NVIDIA status endpoint.' };
  }

  const maybeStatus = (payload as { status?: unknown } | null)?.status;
  if (maybeStatus === 'in-progress' || maybeStatus === 'queued') {
    return { state: 'pending' };
  }

  return { state: 'done', payload };
}

function respondWithParsedPayload(
  req: Request,
  nvidiaPayload: unknown,
  pageIndex: number,
): Response {
  const rawContent = extractNemotronContentString(nvidiaPayload);
  const parsed = parseNemotronMenuContent(rawContent, pageIndex);

  return jsonSecurityResponse(
    req,
    {
      success: true,
      pending: false,
      pageIndex,
      rawText: parsed.rawText,
      detectedCategories: parsed.detectedCategories,
      items: parsed.items,
      pageWarnings: parsed.pageWarnings,
    },
    200,
  );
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

  const contentType = (req.headers.get('Content-Type') ?? '').toLowerCase();

  // Mode 1: Poll an async NVIDIA Cloud Function requestId without holding one connection too long
  if (contentType.includes('application/json')) {
    const rateCheck = await enforceRateLimit(supabaseAdmin, req, {
      scope: 'scan-menu:poll',
      maxRequests: 120,
      windowSeconds: 300,
      extraKeyPart: authResult.userId,
    });
    if (!rateCheck.allowed) {
      return jsonSecurityResponse(
        req,
        { success: false, error: 'Too many status checks. Please wait briefly.' },
        429,
        { 'Retry-After': String(rateCheck.retryAfterSeconds) },
      );
    }

    let body: { requestId?: unknown; pageIndex?: unknown };
    try {
      body = (await req.json()) as { requestId?: unknown; pageIndex?: unknown };
    } catch {
      return jsonSecurityResponse(req, { success: false, error: 'Malformed JSON body.' }, 400);
    }

    const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
    const pageIndex =
      typeof body.pageIndex === 'number' && Number.isInteger(body.pageIndex) && body.pageIndex >= 0
        ? body.pageIndex
        : 0;

    if (!/^[a-zA-Z0-9_-]{8,128}$/.test(requestId)) {
      return jsonSecurityResponse(
        req,
        { success: false, error: 'Invalid scan request identifier.' },
        400,
      );
    }

    try {
      const pollResult = await pollNvcfStatusOnce(requestId, nvidiaApiKey);
      if (pollResult.state === 'pending') {
        return jsonSecurityResponse(
          req,
          { success: true, pending: true, requestId, pageIndex },
          202,
        );
      }
      if (pollResult.state === 'error') {
        if (pollResult.message) {
          return jsonSecurityResponse(req, { success: false, error: pollResult.message }, 502);
        }
        return mapNvidiaHttpError(req, pollResult.status);
      }
      return respondWithParsedPayload(req, pollResult.payload, pageIndex);
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      return jsonSecurityResponse(
        req,
        {
          success: false,
          error: isTimeout
            ? 'Timed out checking NVIDIA AI scan progress. Please retry.'
            : 'Unable to check NVIDIA AI scan status.',
        },
        isTimeout ? 504 : 502,
      );
    }
  }

  // Mode 2: Initial multipart menu image upload -> NVIDIA Nemotron 3.5 Parse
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
    new Blob([JSON.stringify({ decoding: { max_output_tokens: 4096 } })], {
      type: 'application/json',
    }),
  );

  let nvidiaResponse: Response;
  try {
    // Request NVCF to hold up to 20s before falling back to async 202 polling
    nvidiaResponse = await fetchWithTimeout(
      NVIDIA_NEMOTRON_PARSE_URL,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${nvidiaApiKey}`,
          Accept: 'application/json',
          'NVCF-POLL-SECONDS': '20',
        },
        body: upstreamForm,
      },
      INITIAL_NVIDIA_TIMEOUT_MS,
    );
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === 'AbortError';
    console.error('[scan-menu] Upstream NVIDIA request failed:', isTimeout ? 'timeout' : 'network');
    return jsonSecurityResponse(
      req,
      {
        success: false,
        error: isTimeout
          ? 'NVIDIA Nemotron AI took too long to respond for this image. Try cropping or uploading a smaller JPG photo.'
          : 'Unable to reach NVIDIA Nemotron API right now. Please try again.',
      },
      isTimeout ? 504 : 502,
    );
  }

  // Handle async 202 Accepted cleanly via short internal poll + frontend continuation if needed
  if (nvidiaResponse.status === 202) {
    const reqId = nvidiaResponse.headers.get('nvcf-reqid')?.trim() ?? '';
    if (!/^[a-zA-Z0-9_-]{8,128}$/.test(reqId)) {
      return jsonSecurityResponse(
        req,
        {
          success: false,
          error: 'NVIDIA AI queued the request without a tracking ID. Please retry.',
        },
        502,
      );
    }

    const pollStart = Date.now();
    while (Date.now() - pollStart < INTERNAL_POLL_BUDGET_MS) {
      await sleep(INTERNAL_POLL_INTERVAL_MS);
      try {
        const check = await pollNvcfStatusOnce(reqId, nvidiaApiKey);
        if (check.state === 'done') {
          return respondWithParsedPayload(req, check.payload, pageIndex);
        }
        if (check.state === 'error') {
          if (check.message) {
            return jsonSecurityResponse(req, { success: false, error: check.message }, 502);
          }
          return mapNvidiaHttpError(req, check.status);
        }
      } catch {
        // Keep trying within budget or hand off to client polling
        break;
      }
    }

    return jsonSecurityResponse(
      req,
      { success: true, pending: true, requestId: reqId, pageIndex },
      202,
    );
  }

  if (!nvidiaResponse.ok) {
    return mapNvidiaHttpError(req, nvidiaResponse.status);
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

  return respondWithParsedPayload(req, nvidiaPayload, pageIndex);
});
