import type {
  AdminCategory,
  AdminMenuItem,
  ApprovedMenuImportItem,
  RawScannedMenuDish,
  ScannedMenuDishDraft,
} from '../../../types/admin.ts';
import { sanitizePlainText } from '../../../utils/security.ts';

export const MAX_SOURCE_IMAGE_BYTES = 12 * 1024 * 1024; // 12 MB client upload cap

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_EXTENSION_RE = /\.(jpe?g|png|webp)$/i;

export function validateScannerImageFile(file: { name: string; type: string; size: number }): string | null {
  const mime = file.type.toLowerCase();
  const hasAllowedMime = mime ? ALLOWED_IMAGE_MIME_TYPES.has(mime) : false;
  const hasAllowedExtension = ALLOWED_EXTENSION_RE.test(file.name);

  if (!hasAllowedMime && !hasAllowedExtension) {
    return `"${file.name}" is not a supported format. Upload JPG, PNG, or WebP menu photos.`;
  }
  if (file.size <= 0) {
    return `"${file.name}" appears to be empty.`;
  }
  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    return `"${file.name}" exceeds 12 MB. Please upload a smaller photo.`;
  }
  return null;
}

function createDraftId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function buildDraftItemsFromScan(
  rawItems: RawScannedMenuDish[],
  existingCategories: AdminCategory[],
  existingMenuItems: AdminMenuItem[],
): ScannedMenuDishDraft[] {
  const existingCatNames = new Map<string, string>();
  for (const cat of existingCategories) {
    existingCatNames.set(cat.name.trim().toLowerCase(), cat.name);
  }

  const existingByCatAndName = new Set<string>();
  const existingGlobalNames = new Set<string>();
  for (const item of existingMenuItems) {
    existingByCatAndName.add(`${item.categoryId}::${item.name.trim().toLowerCase()}`);
    existingGlobalNames.add(item.name.trim().toLowerCase());
  }

  const catIdByLowerName = new Map<string, string>();
  for (const cat of existingCategories) {
    catIdByLowerName.set(cat.name.trim().toLowerCase(), cat.id);
  }

  const seenInBatch = new Set<string>();

  return rawItems.map((raw) => {
    const matchedCatName =
      existingCatNames.get(raw.categoryName.trim().toLowerCase()) ?? raw.categoryName.trim();
    const catLower = matchedCatName.toLowerCase();
    const dishLower = raw.name.trim().toLowerCase();
    const existingCatId = catIdByLowerName.get(catLower);
    const isDuplicateExisting = Boolean(
      (existingCatId && existingByCatAndName.has(`${existingCatId}::${dishLower}`)) ||
        (!matchedCatName && existingGlobalNames.has(dishLower)),
    );
    const batchKey = `${catLower}::${dishLower}`;
    const isBatchDuplicate = dishLower !== '' && seenInBatch.has(batchKey);
    if (dishLower) {
      seenInBatch.add(batchKey);
    }

    const variants = raw.variants.map((v) => ({
      clientId: createDraftId('var'),
      name: v.name,
      priceInput: v.price !== null && Number.isFinite(v.price) ? String(v.price) : '',
      uncertain: v.uncertain,
    }));

    const hasMissingOrInvalidPrice = variants.some((v) => {
      const n = Number(v.priceInput.trim());
      return !v.priceInput.trim() || !Number.isFinite(n) || n <= 0;
    });

    const isAutoSelectable =
      !isDuplicateExisting &&
      !isBatchDuplicate &&
      matchedCatName.trim().length >= 2 &&
      raw.name.trim().length >= 1 &&
      !hasMissingOrInvalidPrice;

    return {
      clientId: createDraftId('dish'),
      selected: isAutoSelectable,
      categoryName: matchedCatName,
      name: raw.name,
      description: raw.description,
      isVegetarian: true,
      isAvailable: true,
      variants,
      ocrWarnings: raw.warnings,
      sourcePageIndex: raw.sourcePageIndex,
    };
  });
}

export function createEmptyDraftRow(): ScannedMenuDishDraft {
  return {
    clientId: createDraftId('dish'),
    selected: true,
    categoryName: '',
    name: '',
    description: '',
    isVegetarian: true,
    isAvailable: true,
    variants: [
      {
        clientId: createDraftId('var'),
        name: 'Regular',
        priceInput: '',
        uncertain: false,
      },
    ],
    ocrWarnings: [],
    sourcePageIndex: 0,
  };
}

export interface EvaluatedDraftState {
  matchedExistingCategory: AdminCategory | null;
  duplicateExistingItem: AdminMenuItem | null;
  blockingIssues: string[];
  softWarnings: string[];
}

export function evaluateDraftRowState(
  draft: ScannedMenuDishDraft,
  existingCategories: AdminCategory[],
  existingMenuItems: AdminMenuItem[],
  batchCountsByKey: Map<string, number>,
): EvaluatedDraftState {
  const cleanCat = draft.categoryName.trim();
  const cleanDish = draft.name.trim();
  const catLower = cleanCat.toLowerCase();
  const dishLower = cleanDish.toLowerCase();

  const matchedExistingCategory =
    existingCategories.find((c) => c.name.trim().toLowerCase() === catLower) ?? null;

  const duplicateExistingItem =
    matchedExistingCategory && dishLower
      ? (existingMenuItems.find(
          (item) =>
            item.categoryId === matchedExistingCategory.id &&
            item.name.trim().toLowerCase() === dishLower,
        ) ?? null)
      : null;

  const blockingIssues: string[] = [];
  const softWarnings: string[] = [...draft.ocrWarnings];

  if (cleanCat.length < 2) {
    blockingIssues.push('Category name is required (min 2 characters).');
  }
  if (cleanDish.length < 1) {
    blockingIssues.push('Dish name is required.');
  }
  if (draft.variants.length === 0) {
    blockingIssues.push('Add at least one price variant.');
  }

  const seenVariantNames = new Set<string>();
  for (const variant of draft.variants) {
    const varName = variant.name.trim();
    const numericPrice = Number(variant.priceInput.trim());
    if (!varName) {
      blockingIssues.push('Variant name cannot be empty.');
    } else if (seenVariantNames.has(varName.toLowerCase())) {
      blockingIssues.push(`Duplicate variant name "${varName}".`);
    } else {
      seenVariantNames.add(varName.toLowerCase());
    }

    if (!variant.priceInput.trim() || !Number.isFinite(numericPrice) || numericPrice <= 0) {
      blockingIssues.push(
        `Enter a valid positive price for variant "${varName || 'Regular'}".`,
      );
    } else if (numericPrice > 100000) {
      blockingIssues.push(`Price for "${varName}" seems unusually high (> ₹1,00,000).`);
    }
  }

  if (duplicateExistingItem) {
    softWarnings.push(
      `Matches existing item "${duplicateExistingItem.name}" in "${matchedExistingCategory?.name}" — will be skipped to protect existing data.`,
    );
  }

  const batchKey = `${catLower}::${dishLower}`;
  if (cleanCat && cleanDish && (batchCountsByKey.get(batchKey) ?? 0) > 1) {
    softWarnings.push('Appears multiple times in this scanned batch — only the first entry will import.');
  }

  return {
    matchedExistingCategory,
    duplicateExistingItem,
    blockingIssues: Array.from(new Set(blockingIssues)),
    softWarnings: Array.from(new Set(softWarnings)),
  };
}

export function buildApprovedImportPayload(
  selectedDrafts: ScannedMenuDishDraft[],
): ApprovedMenuImportItem[] {
  return selectedDrafts.map((draft) => ({
    categoryName: sanitizePlainText(draft.categoryName, 80),
    name: sanitizePlainText(draft.name, 120),
    description: sanitizePlainText(draft.description, 500),
    isVegetarian: draft.isVegetarian,
    isAvailable: draft.isAvailable,
    variants: draft.variants.map((variant) => ({
      name: sanitizePlainText(variant.name, 60) || 'Regular',
      price: Math.round(Number(variant.priceInput.trim()) * 100) / 100,
    })),
  }));
}
