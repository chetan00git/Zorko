import assert from 'node:assert/strict';
import test from 'node:test';
import { extractNemotronContentString, parseNemotronMenuContent } from './nemotronParser.ts';

test('extractNemotronContentString handles top-level content and fallback shapes', () => {
  assert.equal(extractNemotronContentString({ content: 'hello' }), 'hello');
  assert.equal(
    extractNemotronContentString({ data: [{ content: 'page1' }, { content: 'page2' }] }),
    'page1\n\npage2',
  );
  assert.equal(
    extractNemotronContentString({ choices: [{ message: { content: 'choice1' } }] }),
    'choice1',
  );
  assert.equal(extractNemotronContentString(null), '');
});

test('parses Nemotron section headers and LaTeX multi-variant menu tables without inventing data', () => {
  const sampleContent = [
    '<x_0.1><y_0.04>House of Flavours<x_0.6><y_0.07><class_Page-header>',
    '<x_0.1><y_0.08>Ph: 78765 59935<x_0.5><y_0.10><class_Text>',
    '<x_0.1><y_0.12>**STEAMED MOMOS**<x_0.5><y_0.16><class_Section-header>',
    '<x_0.1><y_0.18>\\begin{tabular}{ccc}',
    'Item & Half & Full\\\\',
    'Veg Steamed Momos & 60 & 110\\\\',
    'Paneer Kurkure Momos & 90 & 160\\\\',
    '\\end{tabular}<x_0.9><y_0.40><class_Table>',
  ].join('\n\n');

  const parsed = parseNemotronMenuContent(sampleContent, 0);
  assert.deepEqual(parsed.detectedCategories, ['Steamed Momos']);
  assert.equal(parsed.items.length, 2);

  assert.equal(parsed.items[0].categoryName, 'Steamed Momos');
  assert.equal(parsed.items[0].name, 'Veg Steamed Momos');
  assert.equal(parsed.items[0].description, '');
  assert.equal(parsed.items[0].needsReview, false);
  assert.deepEqual(parsed.items[0].variants, [
    { name: 'Half', price: 60, uncertain: false },
    { name: 'Full', price: 110, uncertain: false },
  ]);

  assert.equal(parsed.items[1].name, 'Paneer Kurkure Momos');
  assert.deepEqual(parsed.items[1].variants, [
    { name: 'Half', price: 90, uncertain: false },
    { name: 'Full', price: 160, uncertain: false },
  ]);
});

test('parses side-by-side 4-column tables cleanly into separate dishes', () => {
  const sideBySide = [
    '<x_0.1><y_0.1>**PIZZAS**<x_0.3><y_0.14><class_Section-header>',
    '<x_0.1><y_0.16>\\begin{tabular}{cccc}',
    'Margherita & 149 & Farm Fresh & 199\\\\',
    'Paneer Makhani & 229 & Tandoori Corn & 189\\\\',
    '\\end{tabular}<x_0.9><y_0.35><class_Table>',
  ].join('\n');

  const parsed = parseNemotronMenuContent(sideBySide, 1);
  assert.equal(parsed.items.length, 4);
  assert.deepEqual(
    parsed.items.map((i) => ({ name: i.name, price: i.variants[0]?.price, page: i.sourcePageIndex })),
    [
      { name: 'Margherita', price: 149, page: 1 },
      { name: 'Farm Fresh', price: 199, page: 1 },
      { name: 'Paneer Makhani', price: 229, page: 1 },
      { name: 'Tandoori Corn', price: 189, page: 1 },
    ],
  );
});

test('parses inline multi-variants, trailing single prices, descriptions when present, and flags uncertain/missing prices', () => {
  const textMenu = [
    '<x_0.1><y_0.1>**BURGERS & BEVERAGES**<x_0.6><y_0.14><class_Section-header>',
    '<x_0.1><y_0.18>Classic Veg Burger .... ₹89<x_0.8><y_0.22><class_List-item>',
    '<x_0.1><y_0.23>Crispy aloo patty with lettuce, tomato and house sauce<x_0.8><y_0.26><class_Text>',
    '<x_0.1><y_0.28>Mint Virgin Mojito Regular 79 / Large 119<x_0.8><y_0.32><class_List-item>',
    '<x_0.1><y_0.34>Special Cheesy Sandwich - ??<x_0.8><y_0.38><class_List-item>',
    '<x_0.1><y_0.40>Paneer ?? Wrap - 129<x_0.8><y_0.44><class_List-item>',
  ].join('\n');

  const parsed = parseNemotronMenuContent(textMenu, 0);
  assert.equal(parsed.items.length, 4);

  // Burger with explicit description from menu
  assert.equal(parsed.items[0].name, 'Classic Veg Burger');
  assert.equal(parsed.items[0].description, 'Crispy aloo patty with lettuce, tomato and house sauce');
  assert.equal(parsed.items[0].variants[0].price, 89);
  assert.equal(parsed.items[0].needsReview, false);

  // Mojito with inline variants
  assert.equal(parsed.items[1].name, 'Mint Virgin Mojito');
  assert.equal(parsed.items[1].description, '');
  assert.deepEqual(parsed.items[1].variants, [
    { name: 'Regular', price: 79, uncertain: false },
    { name: 'Large', price: 119, uncertain: false },
  ]);

  // Missing/unreadable price must stay null and flag manual review
  assert.equal(parsed.items[2].name, 'Special Cheesy Sandwich');
  assert.equal(parsed.items[2].variants[0].price, null);
  assert.equal(parsed.items[2].variants[0].uncertain, true);
  assert.equal(parsed.items[2].needsReview, true);
  assert.ok(parsed.items[2].warnings.some((w) => w.toLowerCase().includes('price')));

  // Uncertain OCR characters in dish name
  assert.equal(parsed.items[3].needsReview, true);
  assert.ok(parsed.items[3].warnings.some((w) => w.toLowerCase().includes('uncertain')));
});

test('flags dishes appearing before any category header for manual category assignment', () => {
  const uncategorized = '<x_0.1><y_0.1>Spring Roll - 120<x_0.6><y_0.14><class_Text>';
  const parsed = parseNemotronMenuContent(uncategorized, 0);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].categoryName, '');
  assert.equal(parsed.items[0].needsReview, true);
  assert.ok(parsed.items[0].warnings.some((w) => w.toLowerCase().includes('category')));
});
