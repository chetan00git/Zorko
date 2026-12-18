-- ============================================================================
-- Seed Data for House of Flavours (DEMO / TESTING ONLY)
-- IMPORTANT: All sample dishes, variants, and prices below are demo test records.
-- They are NOT verified restaurant prices and must be replaced with real menu
-- data by an authorized administrator before production launch.
-- ============================================================================

-- Singleton restaurant settings
INSERT INTO public.restaurant_settings (
  singleton_key,
  restaurant_name,
  phone,
  address,
  delivery_enabled,
  takeaway_enabled,
  dine_in_enabled,
  delivery_charge,
  tax_enabled,
  tax_rate_percent,
  tax_label
)
VALUES (
  true,
  'House of Flavours',
  '78765 59935',
  '11/7, Near Delhi Gate, Opposite Hindu Ashram, Nahan, Himachal Pradesh',
  false,
  true,
  true,
  0.00,
  false,
  0.00,
  'GST'
)
ON CONFLICT (singleton_key) DO NOTHING;

-- Demo dining tables
INSERT INTO public.restaurant_tables (table_number, table_name, is_active)
VALUES
  (1, 'Table 1', true),
  (2, 'Table 2', true),
  (3, 'Table 3', true),
  (4, 'Table 4', true),
  (5, 'Table 5', true)
ON CONFLICT (table_number) DO NOTHING;

-- Demo categories
INSERT INTO public.categories (id, name, slug, description, display_order, is_active)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'Pizza', 'pizza', 'DEMO: Vegetarian hand-stretched pizzas.', 1, true),
  ('10000000-0000-4000-8000-000000000002', 'Burgers', 'burgers', 'DEMO: Crispy vegetarian burgers.', 2, true),
  ('10000000-0000-4000-8000-000000000003', 'Momos', 'momos', 'DEMO: Steamed and crispy vegetarian momos.', 3, true),
  ('10000000-0000-4000-8000-000000000004', 'Pasta', 'pasta', 'DEMO: Creamy penne pasta bowls.', 4, true),
  ('10000000-0000-4000-8000-000000000005', 'Chinese', 'chinese', 'DEMO: Wok-tossed noodles and starters.', 5, true),
  ('10000000-0000-4000-8000-000000000006', 'Beverages', 'beverages', 'DEMO: Mojitos and milkshakes.', 6, true)
ON CONFLICT (slug) DO NOTHING;

-- Demo menu items (strictly demo data)
INSERT INTO public.menu_items (
  id, category_id, name, description, is_vegetarian, is_available, is_active, display_order
)
VALUES
  (
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '[DEMO] Classic Garden Pizza',
    'DEMO ITEM: Hand-stretched crust with tomato sauce, olives, peppers, and mozzarella.',
    true, true, true, 1
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    '[DEMO] Golden Corn & Cheese Pizza',
    'DEMO ITEM: Sweet golden corn kernels, Italian herbs, and mozzarella cheese.',
    true, true, true, 2
  ),
  (
    '20000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000002',
    '[DEMO] Classic OG Veg Burger',
    'DEMO ITEM: Crispy vegetable patty with fresh veggies and house sauce.',
    true, true, true, 1
  ),
  (
    '20000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000003',
    '[DEMO] Steamed Veg Momos',
    'DEMO ITEM: Soft steamed vegetable dumplings served with red chutney.',
    true, true, true, 1
  ),
  (
    '20000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000004',
    '[DEMO] Creamy Mix-Sauce Pasta',
    'DEMO ITEM: Penne tossed in tomato-cream sauce with olives and herbs.',
    true, true, true, 1
  ),
  (
    '20000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000005',
    '[DEMO] Veg Hakka Noodles',
    'DEMO ITEM: Wok-tossed noodles with crisp vegetables and soy seasoning.',
    true, true, true, 1
  ),
  (
    '20000000-0000-4000-8000-000000000007',
    '10000000-0000-4000-8000-000000000006',
    '[DEMO] Virgin Mint Mojito',
    'DEMO ITEM: Chilled mint and lime sparkling refresher.',
    true, true, true, 1
  ),
  (
    '20000000-0000-4000-8000-000000000008',
    '10000000-0000-4000-8000-000000000004',
    '[DEMO] Baked Herb Penne (Unavailable Sample)',
    'DEMO ITEM: Marked unavailable for testing visibility/filtering behavior.',
    true, false, true, 2
  )
ON CONFLICT (id) DO NOTHING;

-- Demo variants (strictly illustrative demo prices)
INSERT INTO public.menu_variants (menu_item_id, name, price, is_available)
VALUES
  ('20000000-0000-4000-8000-000000000001', 'Regular (Demo)', 149.00, true),
  ('20000000-0000-4000-8000-000000000001', 'Medium (Demo)', 249.00, true),
  ('20000000-0000-4000-8000-000000000002', 'Regular (Demo)', 169.00, true),
  ('20000000-0000-4000-8000-000000000003', 'Single (Demo)', 69.00, true),
  ('20000000-0000-4000-8000-000000000004', '6 Pieces (Demo)', 89.00, true),
  ('20000000-0000-4000-8000-000000000005', 'Regular Bowl (Demo)', 149.00, true),
  ('20000000-0000-4000-8000-000000000006', 'Half Plate (Demo)', 119.00, true),
  ('20000000-0000-4000-8000-000000000007', '300 ml (Demo)', 79.00, true),
  ('20000000-0000-4000-8000-000000000008', 'Regular Bowl (Demo)', 169.00, false)
ON CONFLICT (menu_item_id, name) DO NOTHING;

-- Demo addons
INSERT INTO public.addons (id, name, description, price, is_available)
VALUES
  ('30000000-0000-4000-8000-000000000001', '[DEMO] Extra Mozzarella', 'DEMO ADDON: Additional mozzarella cheese layer.', 40.00, true),
  ('30000000-0000-4000-8000-000000000002', '[DEMO] Spicy Schezwan Dip', 'DEMO ADDON: Side cup of fiery Schezwan chutney.', 20.00, true)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.menu_item_addons (menu_item_id, addon_id)
VALUES
  ('20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002')
ON CONFLICT (menu_item_id, addon_id) DO NOTHING;
