import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildApprovedImportPayload,
  buildDraftItemsFromScan,
  evaluateDraftRowState,
  validateScannerImageFile,
} from '../src/features/admin/utils/menuScannerUtils.ts';
import type { AdminCategory, AdminMenuItem } from '../src/types/admin.ts';

const EXISTING_CATEGORIES: AdminCategory[] = [
  {
    id: 'cat-1',
    name: 'Burger',
    slug: 'burger',
    description: null,
    imageUrl: null,
    displayOrder: 10,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
];

const EXISTING_ITEMS: AdminMenuItem[] = [
  {
    id: 'item-1',
    categoryId: 'cat-1',
    name: 'Classic Veg Burger',
    description: null,
    imageUrl: null,
    isVegetarian: true,
    isAvailable: true,
    isActive: true,
    displayOrder: 10,
    variants: [],
    addonIds: [],
  },
];

test('validateScannerImageFile accepts JPG, PNG, WebP and rejects unsupported formats or oversized files', () => {
  assert.equal(validateScannerImageFile({ name: 'menu.jpg', type: 'image/jpeg', size: 1024 }), null);
  assert.equal(validateScannerImageFile({ name: 'menu.png', type: 'image/png', size: 2048 }), null);
  assert.equal(validateScannerImageFile({ name: 'menu.webp', type: 'image/webp', size: 2048 }), null);
  assert.ok(validateScannerImageFile({ name: 'menu.pdf', type: 'application/pdf', size: 2048 }));
  assert.ok(validateScannerImageFile({ name: 'huge.png', type: 'image/png', size: 15 * 1024 * 1024 }));
});

test('buildDraftItemsFromScan deselects duplicates and items with missing prices automatically', () => {
  const drafts = buildDraftItemsFromScan(
    [
      {
        categoryName: 'burger',
        name: 'Classic Veg Burger',
        description: '',
        variants: [{ name: 'Regular', price: 89, uncertain: false }],
        warnings: [],
        needsReview: false,
        sourcePageIndex: 0,
      },
      {
        categoryName: 'Pizzas',
        name: 'Margherita',
        description: 'Classic mozzarella',
        variants: [{ name: 'Regular', price: 149, uncertain: false }],
        warnings: [],
        needsReview: false,
        sourcePageIndex: 0,
      },
      {
        categoryName: 'Pizzas',
        name: 'Farmhouse',
        description: '',
        variants: [{ name: 'Regular', price: null, uncertain: true }],
        warnings: ['Price missing or unreadable — verify before importing.'],
        needsReview: true,
        sourcePageIndex: 0,
      },
    ],
    EXISTING_CATEGORIES,
    EXISTING_ITEMS,
  );

  assert.equal(drafts.length, 3);
  assert.equal(drafts[0].categoryName, 'Burger'); // matched existing category casing
  assert.equal(drafts[0].selected, false); // duplicate of existing manual item
  assert.equal(drafts[1].selected, true); // ready new dish
  assert.equal(drafts[2].selected, false); // missing price requires manual review
});

test('evaluateDraftRowState detects blocking issues and builds sanitized approved import payload', () => {
  const drafts = buildDraftItemsFromScan(
    [
      {
        categoryName: 'Pizzas',
        name: '<b>Margherita</b>',
        description: 'Tomato & cheese',
        variants: [{ name: 'Regular', price: 149, uncertain: false }],
        warnings: [],
        needsReview: false,
        sourcePageIndex: 0,
      },
    ],
    EXISTING_CATEGORIES,
    EXISTING_ITEMS,
  );

  const evalValid = evaluateDraftRowState(
    drafts[0],
    EXISTING_CATEGORIES,
    EXISTING_ITEMS,
    new Map([['pizzas::<b>margherita</b>', 1]]),
  );
  assert.equal(evalValid.blockingIssues.length, 0);

  const payload = buildApprovedImportPayload(drafts);
  assert.equal(payload[0].name, 'bMargherita/b'); // angle brackets stripped safely
  assert.equal(payload[0].variants[0].price, 149);
});
