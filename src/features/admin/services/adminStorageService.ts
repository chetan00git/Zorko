import { getSupabaseClient } from '@/services';
import type { AdminStorageImage } from '@/types';

const MENU_IMAGES_BUCKET = 'menu-images';
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB matching bucket policy
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export function validateImageUploadFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return 'Only JPEG, PNG, WebP, and AVIF images are allowed.';
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'Image file size must be 5 MB or smaller.';
  }
  return null;
}

export async function listMenuImages(folder = 'dishes'): Promise<AdminStorageImage[]> {
  const client = getSupabaseClient();
  const { data, error } = await client.storage.from(MENU_IMAGES_BUCKET).list(folder, {
    limit: 100,
    sortBy: { column: 'created_at', order: 'desc' },
  });

  if (error) throw new Error(error.message);

  const results: AdminStorageImage[] = [];
  for (const item of data ?? []) {
    if (!item.name || item.name === '.emptyFolderPlaceholder') continue;
    const objectPath = `${folder}/${item.name}`;
    const { data: urlData } = client.storage.from(MENU_IMAGES_BUCKET).getPublicUrl(objectPath);
    const meta = item.metadata as { size?: number } | null;

    results.push({
      name: item.name,
      path: objectPath,
      publicUrl: urlData.publicUrl,
      sizeBytes: typeof meta?.size === 'number' ? meta.size : null,
      createdAt: item.created_at ?? null,
    });
  }
  return results;
}

export async function uploadMenuImage(
  file: File,
  folder = 'dishes',
): Promise<AdminStorageImage> {
  const validationError = validateImageUploadFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const client = getSupabaseClient();
  const sanitizedBase = file.name
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'dish';

  const ext = file.name.split('.').pop()?.toLowerCase() || 'webp';
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const objectPath = `${folder}/${sanitizedBase}-${uniqueSuffix}.${ext}`;

  const { error } = await client.storage.from(MENU_IMAGES_BUCKET).upload(objectPath, file, {
    cacheControl: '3600',
    contentType: file.type,
    upsert: false,
  });

  if (error) throw new Error(error.message);

  const { data: urlData } = client.storage.from(MENU_IMAGES_BUCKET).getPublicUrl(objectPath);
  return {
    name: objectPath.split('/').pop() ?? objectPath,
    path: objectPath,
    publicUrl: urlData.publicUrl,
    sizeBytes: file.size,
    createdAt: new Date().toISOString(),
  };
}

export async function deleteMenuImage(objectPath: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.storage.from(MENU_IMAGES_BUCKET).remove([objectPath]);
  if (error) throw new Error(error.message);
}
