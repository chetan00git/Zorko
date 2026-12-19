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

const MAX_NORMALIZED_DIMENSION_PX = 2200;
const TARGET_NORMALIZED_MAX_BYTES = 4.5 * 1024 * 1024;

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
    if (isWebp && !needsSizeCheck && scale === 1) {
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      if (pngBlob.size <= 7 * 1024 * 1024) {
        return new File([pngBlob], `${baseName}.png`, { type: 'image/png' });
      }
    }

    const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
    return new File([jpegBlob], `${baseName}.jpg`, { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function extractEdgeFunctionErrorMessage(error: unknown, fallback: string): Promise<string> {
  const errObj = error as { context?: Response; message?: string } | null;
  if (errObj?.context && typeof errObj.context.json === 'function') {
    try {
      const parsed = (await errObj.context.json()) as { error?: string };
      if (parsed?.error) return parsed.error;
    } catch {
      // Ignore non-JSON body
    }
  }
  if (errObj?.message && !errObj.message.includes('non-2xx')) {
    return errObj.message;
  }
  return fallback;
}

interface RawScanEdgeResponse {
  success?: boolean;
  pageIndex?: number;
  rawText?: string;
  detectedCategories?: string[];
  items?: RawScannedMenuDish[];
  pageWarnings?: string[];
  error?: string;
}

export async function scanMenuImageWithAi(
  file: File,
  pageIndex: number,
): Promise<ScanMenuPageResult> {
  const client = getSupabaseClient();
  const preparedFile = await prepareMenuPhotoForScan(file);

  const formData = new FormData();
  formData.append('image', preparedFile, preparedFile.name);
  formData.append('pageIndex', String(pageIndex));

  const { data, error } = await client.functions.invoke<RawScanEdgeResponse>('scan-menu', {
    body: formData,
  });

  if (error) {
    throw new Error(
      await extractEdgeFunctionErrorMessage(error, 'Failed to scan menu image with NVIDIA AI.'),
    );
  }

  if (!data?.success) {
    throw new Error(data?.error ?? 'AI scanner returned an unexpected response.');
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
