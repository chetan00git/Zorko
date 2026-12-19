import { getSupabaseClient } from '@/services';
import type {
  ApprovedMenuImportItem,
  ImportScannedMenuResult,
  RawScannedMenuDish,
  ScanMenuPageResult,
} from '@/types';
import {
  buildApprovedImportPayload,
  buildDraftItemsFromScan,
  createEmptyDraftRow,
  evaluateDraftRowState,
  type EvaluatedDraftState,
  validateScannerImageFile,
} from '@/features/admin/utils/menuScannerUtils';

export {
  buildApprovedImportPayload,
  buildDraftItemsFromScan,
  createEmptyDraftRow,
  evaluateDraftRowState,
  validateScannerImageFile,
  type EvaluatedDraftState,
};

const MAX_NORMALIZED_DIMENSION_PX = 1400;
const TARGET_NORMALIZED_MAX_BYTES = 220 * 1024; // Normalize large photos/PNGs/WebP into fast 1400px JPEGs

function loadBrowserImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to decode menu image for scanning.'));
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode menu image.'));
          return;
        }
        resolve(blob);
      },
      type,
      quality,
    );
  });
}

/**
 * Ensures uploaded JPG, PNG, or WebP photos meet NVIDIA Nemotron 3.5 Parse input
 * requirements (image/png or image/jpeg under Edge Function payload limits) while
 * keeping crisp menu text legible.
 */
export async function prepareMenuPhotoForScan(file: File): Promise<File> {
  const lowerMime = file.type.toLowerCase();
  const isWebp = lowerMime === 'image/webp' || /\.webp$/i.test(file.name);
  const needsSizeCheck = file.size > TARGET_NORMALIZED_MAX_BYTES;

  if (!isWebp && !needsSizeCheck) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadBrowserImageElement(objectUrl);
    const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
    const scale =
      maxSide > MAX_NORMALIZED_DIMENSION_PX ? MAX_NORMALIZED_DIMENSION_PX / maxSide : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    if (!isWebp && scale === 1 && !needsSizeCheck) {
      return file;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return file;
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'menu-page';
    const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.88);
    return new File([jpegBlob], `${baseName}.jpg`, { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function extractEdgeFunctionErrorMessage(error: unknown, fallback: string): Promise<string> {
  const errObj = error as { context?: Response; message?: string; name?: string } | null;
  if (errObj?.context && typeof errObj.context.clone === 'function') {
    const status = errObj.context.status;
    try {
      const rawText = (await errObj.context.clone().text()).trim();
      if (rawText) {
        try {
          const parsed = JSON.parse(rawText) as {
            error?: string;
            message?: string;
            detail?: string;
          };
          const jsonMsg = parsed?.error || parsed?.message || parsed?.detail;
          if (typeof jsonMsg === 'string' && jsonMsg.trim()) {
            return jsonMsg.trim();
          }
        } catch {
          // Non-JSON gateway response (e.g. Supabase 504/502 proxy body)
        }
        const compact = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
        if (compact) {
          return status ? `Server error (HTTP ${status}): ${compact}` : compact;
        }
      }
      if (status) {
        return `Server error (HTTP ${status}). Please try again.`;
      }
    } catch {
      if (status) {
        return `Server error (HTTP ${status}). Please try again.`;
      }
    }
  }
  if (errObj?.message && !errObj.message.includes('non-2xx')) {
    return errObj.message;
  }
  return fallback;
}

interface RawScanEdgeResponse {
  success?: boolean;
  pending?: boolean;
  requestId?: string;
  pageIndex?: number;
  rawText?: string;
  detectedCategories?: string[];
  items?: RawScannedMenuDish[];
  pageWarnings?: string[];
  error?: string;
}

const MAX_CLIENT_POLL_ATTEMPTS = 45;
const CLIENT_POLL_DELAY_MS = 2500;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isFastTransientGatewayError(error: unknown, elapsedMs: number): boolean {
  if (elapsedMs > 15_000) return false;
  const errObj = error as { context?: Response } | null;
  const status = errObj?.context?.status;
  return status === 502 || status === 503;
}

export async function scanMenuImageWithAi(
  file: File,
  pageIndex: number,
): Promise<ScanMenuPageResult> {
  const client = getSupabaseClient();
  const preparedFile = await prepareMenuPhotoForScan(file);

  const invokeScanOnce = async () => {
    const formData = new FormData();
    formData.append('image', preparedFile, preparedFile.name);
    formData.append('pageIndex', String(pageIndex));
    return client.functions.invoke<RawScanEdgeResponse>('scan-menu', {
      body: formData,
    });
  };

  const startedAt = Date.now();
  let { data, error } = await invokeScanOnce();

  // Only retry fast 502/503 glitches; do not double-wait after a 45s timeout
  if (error && isFastTransientGatewayError(error, Date.now() - startedAt)) {
    await sleep(1500);
    const retryRes = await invokeScanOnce();
    data = retryRes.data;
    error = retryRes.error;
  }

  if (error) {
    throw new Error(
      await extractEdgeFunctionErrorMessage(error, 'Failed to scan menu image with NVIDIA AI.'),
    );
  }

  let attempts = 0;
  while (data?.success && data.pending && data.requestId && attempts < MAX_CLIENT_POLL_ATTEMPTS) {
    attempts += 1;
    await sleep(CLIENT_POLL_DELAY_MS);
    const pollRes = await client.functions.invoke<RawScanEdgeResponse>('scan-menu', {
      body: { requestId: data.requestId, pageIndex },
    });
    data = pollRes.data;
    error = pollRes.error;
    if (error) {
      throw new Error(
        await extractEdgeFunctionErrorMessage(
          error,
          'Failed while checking NVIDIA AI scan progress.',
        ),
      );
    }
  }

  if (!data?.success || data.pending) {
    throw new Error(
      data?.error ??
        'NVIDIA Nemotron AI took too long to finish scanning this image. Please try a smaller or cropped photo.',
    );
  }

  return {
    pageIndex: data.pageIndex ?? pageIndex,
    rawText: data.rawText ?? '',
    detectedCategories: data.detectedCategories ?? [],
    items: data.items ?? [],
    pageWarnings: data.pageWarnings ?? [],
  };
}

interface RawImportEdgeResponse {
  success?: boolean;
  result?: ImportScannedMenuResult;
  error?: string;
}

export async function importApprovedScannedMenu(
  items: ApprovedMenuImportItem[],
): Promise<ImportScannedMenuResult> {
  const client = getSupabaseClient();
  const { data, error } = await client.functions.invoke<RawImportEdgeResponse>(
    'import-scanned-menu',
    {
      body: { items },
    },
  );

  if (error) {
    throw new Error(
      await extractEdgeFunctionErrorMessage(error, 'Failed to import scanned menu items.'),
    );
  }

  if (!data?.success || !data.result) {
    throw new Error(data?.error ?? 'Menu import service returned an unexpected response.');
  }

  return data.result;
}
