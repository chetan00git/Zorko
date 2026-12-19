-- ============================================================================
-- ZORKO / House of Flavours — Full Menu Bulk Import Script
-- Source: ZORKO FINAL Booklet Menu (10 pages, 25 categories, 126 dishes)
--
-- Safe to run in Supabase Dashboard -> SQL Editor (runs transactionally).
-- Actions performed:
--   1. Clears previous test/demo menu items, categories, and addons cleanly
--      (historical order_items keep their snapshots via ON DELETE SET NULL).
--   2. Inserts all 14 addons and 25 categories in exact booklet order.
--   3. Inserts all 126 vegetarian dishes with sequential display_order
--      (increments of 10 so you can reorder/insert items easily in Admin),
--      all variants/sizes & exact prices, and item-to-addon links.
--   4. Leaves image_url NULL so the storefront displays matching built-in
--      food photography automatically, while allowing you to upload or edit
--      custom photos, prices, and display_order anytime from Admin Panel.
-- ============================================================================

BEGIN;

-- 1. Clean out existing test/demo catalog safely
DELETE FROM public.menu_item_addons;
DELETE FROM public.menu_variants;
DELETE FROM public.menu_items;
DELETE FROM public.categories;
DELETE FROM public.addons;

DO $$
DECLARE
  -- Category IDs
  c_burgers uuid;
  c_fries uuid;
  c_wraps uuid;
  c_pizza uuid;
  c_single_pizza uuid;
  c_double_pizza uuid;
  c_kulhad uuid;
  c_panini uuid;
  c_sandwiches uuid;
  c_pasta uuid;
  c_garlic_bread uuid;
  c_special_buns uuid;
  c_toastie uuid;
  c_nachos uuid;
  c_cold_coffee uuid;
  c_hot uuid;
  c_mojitos uuid;
  c_milkshakes uuid;
  c_ice_tea uuid;
  c_desserts uuid;
  c_momos_rolls uuid;
  c_noodles_rice uuid;
  c_chinese_mains uuid;
  c_combos uuid;
  c_party uuid;

  -- Addon IDs
  a_cheese_slice uuid;
  a_double_cheese_slice uuid;
  a_grill_burger uuid;
  a_cheese_injector uuid;
  a_make_cheesy uuid;
  a_add_cheese uuid;
  a_pizza_cheese_reg uuid;
  a_pizza_cheese_med uuid;
  a_pizza_cheese_lrg uuid;
  a_icecream_scoop uuid;
  a_add_float uuid;
  a_mojito_injector uuid;
  a_combo_cold_coffee uuid;

  -- Temporary item ID
  v_item uuid;
BEGIN
  -- --------------------------------------------------------------------------
  -- 2. Addons
  -- --------------------------------------------------------------------------
  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Add Cheese Slice', 'Add a melted cheese slice to your burger', 20.00, true)
  RETURNING id INTO a_cheese_slice;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Double Cheese Slice', 'Add double cheese slices to your burger', 30.00, true)
  RETURNING id INTO a_double_cheese_slice;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Grill Burger', 'Get your burger freshly grilled', 30.00, true)
  RETURNING id INTO a_grill_burger;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Add Cheese Injector', 'Rich liquid cheese injector for your burger', 30.00, true)
  RETURNING id INTO a_cheese_injector;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Make it Cheesy', 'Load your fries with rich cheese sauce', 40.00, true)
  RETURNING id INTO a_make_cheesy;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Add Cheese', 'Add extra melted cheese', 30.00, true)
  RETURNING id INTO a_add_cheese;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Extra Cheese (Regular Pizza)', 'Extra mozzarella cheese for Regular size pizza', 30.00, true)
  RETURNING id INTO a_pizza_cheese_reg;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Extra Cheese (Medium Pizza)', 'Extra mozzarella cheese for Medium size pizza', 50.00, true)
  RETURNING id INTO a_pizza_cheese_med;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Extra Cheese (Large Pizza)', 'Extra mozzarella cheese for Large size pizza', 70.00, true)
  RETURNING id INTO a_pizza_cheese_lrg;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('With Ice-Cream Scoop', 'Top with a rich vanilla ice-cream scoop', 25.00, true)
  RETURNING id INTO a_icecream_scoop;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Add Float', 'Add a chilled ice-cream float topping', 30.00, true)
  RETURNING id INTO a_add_float;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Add Flavor Injector', 'Add a tangy flavor injector shot to your mojito', 30.00, true)
  RETURNING id INTO a_mojito_injector;

  INSERT INTO public.addons (name, description, price, is_available)
  VALUES ('Cold Coffee Instead of Mojito', 'Swap Mojito / Ice Tea for Cold Coffee in your combo', 10.00, true)
  RETURNING id INTO a_combo_cold_coffee;

  -- --------------------------------------------------------------------------
  -- 3. Categories (in exact Booklet Page order)
  -- --------------------------------------------------------------------------
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Burgers', 'burgers', 'Veg burgers with signature patties and ZORKO sauces', 1, true) RETURNING id INTO c_burgers;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Fries', 'fries', 'Crispy salted, peri-peri, Korean and sizzling Italian fries', 2, true) RETURNING id INTO c_fries;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Wraps', 'wraps', 'Freshly grilled tortilla wraps with veggies and paneer', 3, true) RETURNING id INTO c_wraps;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Pizza', 'pizza', 'Freshly baked pizzas in Regular, Medium and Large sizes', 4, true) RETURNING id INTO c_pizza;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Single Topping Pizza', 'single-topping-pizza', 'Classic single-topping vegetarian pizzas', 5, true) RETURNING id INTO c_single_pizza;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Double Topping Pizza', 'double-topping-pizza', 'Classic double-topping vegetarian pizza combinations', 6, true) RETURNING id INTO c_double_pizza;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Kulhad', 'kulhad', 'Cheese-loaded baked kulhad specialties', 7, true) RETURNING id INTO c_kulhad;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Panini Subs', 'panini-subs', 'Freshly toasted vegetarian panini subs', 8, true) RETURNING id INTO c_panini;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Sandwiches', 'sandwiches', 'Hot grilled vegetarian and paneer sandwiches', 9, true) RETURNING id INTO c_sandwiches;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Pasta', 'pasta', 'Creamy penne pasta in regular and baked styles', 10, true) RETURNING id INTO c_pasta;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Garlic Bread', 'garlic-bread', 'Freshly baked 3-slice garlic bread varieties', 11, true) RETURNING id INTO c_garlic_bread;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Special Buns', 'special-buns', 'Stuffed pull & tear garlic buns and Korean buns', 12, true) RETURNING id INTO c_special_buns;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Toastie', 'toastie', 'Cheesy toasted bread specialties', 13, true) RETURNING id INTO c_toastie;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Nachos', 'nachos', 'Crispy tortilla nachos with cheese dip and salsa', 14, true) RETURNING id INTO c_nachos;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Cold Coffee', 'cold-coffee', 'Chilled blended cold coffees', 15, true) RETURNING id INTO c_cold_coffee;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Hot Beverages', 'hot-beverages', 'Hot coffee, masala chai and hot chocolate', 16, true) RETURNING id INTO c_hot;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Mojitos & Refreshers', 'mojitos-and-refreshers', 'Refreshing mojitos and fresh lime soda', 17, true) RETURNING id INTO c_mojitos;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Milk Shakes', 'milk-shakes', 'Thick creamy shakes with optional ice-cream scoop', 18, true) RETURNING id INTO c_milkshakes;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Ice Tea', 'ice-tea', 'Chilled fruit-flavored iced teas', 19, true) RETURNING id INTO c_ice_tea;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Desserts', 'desserts', 'Warm chocolate brownie and kulhad mud pie', 20, true) RETURNING id INTO c_desserts;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Momos & Rolls', 'momos-and-rolls', 'Steamed, chilli, jhol, kurkure momos and spring rolls', 21, true) RETURNING id INTO c_momos_rolls;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Noodles & Rice', 'noodles-and-rice', 'Wok-tossed noodles and fried rice in Half and Full portions', 22, true) RETURNING id INTO c_noodles_rice;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Chinese Starters & Mains', 'chinese-starters-and-mains', 'Crispy Chinese starters, Manchurian, Chilli Paneer and chopsuey', 23, true) RETURNING id INTO c_chinese_mains;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Combos', 'combos', 'Value combo meals and Make A Meal pairings', 24, true) RETURNING id INTO c_combos;
  INSERT INTO public.categories (name, slug, description, display_order, is_active) VALUES
    ('Party Packages', 'party-packages', 'Birthday, kitty party and celebration feast packages', 25, true) RETURNING id INTO c_party;

  -- --------------------------------------------------------------------------
  -- 4. Menu Items, Variants & Addon Links (Page 2 -> Page 10)
  -- --------------------------------------------------------------------------

  -- === BURGERS ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_burgers, 'Mexican King Burger', 'The Ultimate Burger Packed With Tsunami Of Flavor & Succulence, It''s A Combination Of Patty, Veggies And ZORKO Special Sauces. Crowned As ZORKO''S Best Seller.', true, true, true, 10)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 99.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_cheese_slice), (v_item, a_double_cheese_slice), (v_item, a_grill_burger), (v_item, a_cheese_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_burgers, 'Spicy Salsa Barbeque Burger', 'Burger With Veg Patty, Fresh Veggies, Spicy BBQ Salsa & ZORKO Special Sauces.', true, true, true, 20)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 89.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_cheese_slice), (v_item, a_double_cheese_slice), (v_item, a_grill_burger), (v_item, a_cheese_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_burgers, 'Korean Burger', 'Burger With Veg Patty, Fresh Veggies, ZORKO Special Sauces & Spicy Korean Sauce.', true, true, true, 30)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 129.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_cheese_slice), (v_item, a_double_cheese_slice), (v_item, a_grill_burger), (v_item, a_cheese_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_burgers, 'Double Tikki Burger', NULL, true, true, true, 40)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 89.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_cheese_slice), (v_item, a_double_cheese_slice), (v_item, a_grill_burger), (v_item, a_cheese_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_burgers, 'Classic OG Burger', 'Burger Layered With Vegetable Patty, Veggies & ZORKO Special Sauces.', true, true, true, 50)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 49.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_cheese_slice), (v_item, a_double_cheese_slice), (v_item, a_grill_burger), (v_item, a_cheese_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_burgers, 'Royal Paneer Grilled Burger', 'A Delightful, Flavorful & Creamy Burger Layered With Freshly Grilled Paneer Covered With ZORKO Special Sauces & Veggies.', true, true, true, 60)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 139.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_cheese_slice), (v_item, a_double_cheese_slice), (v_item, a_grill_burger), (v_item, a_cheese_injector);

  -- === FRIES ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_fries, 'PeriPeri French Fries', 'Served With Cheese Dip.', true, true, true, 70)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'With Cheese Dip', 99.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_make_cheesy);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_fries, 'Salted French Fries', 'With Cheese Dip. Batons of Potato Fried Until Golden Brown And Seasoned With Salt.', true, true, true, 80)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'With Cheese Dip', 79.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_make_cheesy);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_fries, 'Korean Cheesy Fries', 'Crispy Fries Loaded With Korean Sauce & Rich Orange Cheese Sauce For A Spicy, Cheesy Kick.', true, true, true, 90)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 120.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_fries, 'Sizzling Italian Fries', 'Sizzling Fries Topped With Cheese Sauce, ZORKO''S Special Sauces, Jalapenos, Paprika, Olives & Cheese.', true, true, true, 100)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 149.00);

  -- === WRAPS ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_wraps, 'Mexican Salsa Wrap', 'Grilled Tortilla Rolled With Fresh Tomato Salsa, Exotic Veggies, Potato Patty, Special Sauces & Crispy Nachos.', true, true, true, 110)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 129.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_wraps, 'Classic Veg Wrap', 'Tortilla Wrapped With Veg Patty, Fresh Veggies, ZORKO Special Sauces Loaded With Corn, Olive, Jalapeno & Red Paprika.', true, true, true, 120)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 109.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_wraps, 'Grilled Paneer Wrap', 'Grilled Paneer Tossed In ZORKO Exotic Sauce Accompanied With Fresh Veggies & Spices.', true, true, true, 130)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 149.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  -- === PIZZA (Page 3) ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, 'Margherita', 'Classic Pizza Named After The Queen Margherita Of Savoy. Traditionally Made With Tomato Based Sauce & Mozzarella.', true, true, true, 140)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 119.00), (v_item, 'Medium', 229.00), (v_item, 'Large', 339.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_reg), (v_item, a_pizza_cheese_med), (v_item, a_pizza_cheese_lrg);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, 'Golden Harvest Pizza', 'Kids Special — Delicious Cheesy Twist On The Pizza. Sweet Corn Tossed With Cream Cheese, Mix Herbs And Topped With Mozzarella.', true, true, true, 150)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 119.00), (v_item, 'Medium', 229.00), (v_item, 'Large', 339.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_reg), (v_item, a_pizza_cheese_med), (v_item, a_pizza_cheese_lrg);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, 'Pizza Di Sicilia (World''s Thinnest Pizza)', 'Thin Crust Pizza With Exotic Veggies And Punch of Red Paprika.', true, true, true, 160)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 149.00), (v_item, 'Medium', 289.00), (v_item, 'Large', 419.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_reg), (v_item, a_pizza_cheese_med), (v_item, a_pizza_cheese_lrg);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, 'Hot To Hell Pizza', 'Pizza Loaded With Spicy Sauce, Veggies, Punch of Red Paprika and Mozzarella Cheese.', true, true, true, 170)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 149.00), (v_item, 'Medium', 289.00), (v_item, 'Large', 419.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_reg), (v_item, a_pizza_cheese_med), (v_item, a_pizza_cheese_lrg);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, 'Farm House Pizza', NULL, true, true, true, 180)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 159.00), (v_item, 'Medium', 299.00), (v_item, 'Large', 429.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_reg), (v_item, a_pizza_cheese_med), (v_item, a_pizza_cheese_lrg);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, 'Veg Exotica Pizza', 'Pizza Loaded With Exotic Veggies And ZORKO Special Sauces.', true, true, true, 190)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 159.00), (v_item, 'Medium', 299.00), (v_item, 'Large', 429.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_reg), (v_item, a_pizza_cheese_med), (v_item, a_pizza_cheese_lrg);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, 'Paneer Barbeque Pizza', 'Cubes Of Paneer & Onion Tossed In ZORKO BBQ Sauce, Topped On The Pizza With Mozzarella Cheese.', true, true, true, 200)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 179.00), (v_item, 'Medium', 339.00), (v_item, 'Large', 479.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_reg), (v_item, a_pizza_cheese_med), (v_item, a_pizza_cheese_lrg);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, 'Spicy Paneer Pizza', NULL, true, true, true, 210)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 179.00), (v_item, 'Medium', 339.00), (v_item, 'Large', 479.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_reg), (v_item, a_pizza_cheese_med), (v_item, a_pizza_cheese_lrg);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, 'Korean Pizza', 'Pizza Topped With Korean Sauce, Jalapenos, Mozzarella Cheese & Fresh Veggies.', true, true, true, 220)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 189.00), (v_item, 'Medium', 349.00), (v_item, 'Large', 489.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_reg), (v_item, a_pizza_cheese_med), (v_item, a_pizza_cheese_lrg);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, 'The Xplod (Cheese Burst)', 'Sinful Pizza Stuffed With Orange Cheese Sauce & Topped With Veggies.', true, true, true, 230)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 209.00), (v_item, 'Medium', 389.00), (v_item, 'Large', 539.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_reg), (v_item, a_pizza_cheese_med), (v_item, a_pizza_cheese_lrg);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, 'Four Cheese Pizza', 'The Heaven For Cheese Lovers. Pizza Topped With Orange Cheese, Mozzarella, Cheddar & Processed Cheese.', true, true, true, 240)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 219.00), (v_item, 'Medium', 399.00), (v_item, 'Large', 549.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_reg), (v_item, a_pizza_cheese_med), (v_item, a_pizza_cheese_lrg);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pizza, '6-in-One Pizza', NULL, true, true, true, 250)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Medium', 419.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_pizza_cheese_med);

  -- === SINGLE TOPPING PIZZA (Page 4) ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_single_pizza, 'Onion Pizza', NULL, true, true, true, 260) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 80.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_single_pizza, 'Capsicum Pizza', NULL, true, true, true, 270) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 80.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_single_pizza, 'Tomato Pizza', NULL, true, true, true, 280) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 80.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_single_pizza, 'Corn Pizza', NULL, true, true, true, 290) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 80.00);

  -- === DOUBLE TOPPING PIZZA ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_double_pizza, 'Onion + Capsicum', NULL, true, true, true, 300) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 90.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_double_pizza, 'Jalapeno + Onion', NULL, true, true, true, 310) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 90.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_double_pizza, 'Tomato + Corn', NULL, true, true, true, 320) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 90.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_double_pizza, 'Capsicum + Corn', NULL, true, true, true, 330) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 90.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_double_pizza, 'Paneer + Capsicum', NULL, true, true, true, 340) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 100.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_double_pizza, 'Paneer + Onion', NULL, true, true, true, 350) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 100.00);

  -- === KULHAD ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_kulhad, 'Cheese Volcano Kulhad Momos', 'Fried Momos Tossed In Special Creamy Sauces Stuffed In Kulhad Topped With Mozzarella Cheese & Baked.', true, true, true, 360)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 139.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_kulhad, 'Cheese Loaded Kulhad Pizza', 'Covered With Mozzarella Cheese And Baked.', true, true, true, 370)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 149.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_kulhad, 'Cheese Chatori Kulhad Maggi', 'A Burst Of Chatakedaar Maggi Baked In A Kulhad Loaded With Mozzarella Cheese.', true, true, true, 380)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 149.00);

  -- === PANINI SUBS ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_panini, 'Veg Patty Panini Sub', NULL, true, true, true, 390) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 139.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_panini, 'Paneer Panini Sub', NULL, true, true, true, 400) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 159.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  -- === SANDWICHES (Page 5) ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_sandwiches, 'Veggie Grilled Sandwich', NULL, true, true, true, 410) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 80.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_sandwiches, 'Paneer Sandwich', NULL, true, true, true, 420) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 99.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_sandwiches, 'Cheese Chilli Sandwich', NULL, true, true, true, 430) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 129.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_sandwiches, 'Veggie Mumbai Grilled Sandwich', NULL, true, true, true, 440) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 139.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_sandwiches, 'Mexican Veg Sandwich', NULL, true, true, true, 450) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 139.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_sandwiches, 'Paneer Maharaja Sandwich', NULL, true, true, true, 460) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 149.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  -- === PASTA ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pasta, 'Alfredo (White Sauce)', 'Penne Tossed With Creamy Cheesy White Sauce With Veggies.', true, true, true, 470)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 139.00), (v_item, 'Baked', 169.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pasta, 'Arrabbiata (Red Sauce)', 'Penne Tossed In Tomato Sauce Infused With Special Spices, Veggies With Punch of Chilli Flakes.', true, true, true, 480)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 139.00), (v_item, 'Baked', 169.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pasta, 'Ala Rosey (Pink Sauce)', 'Pasta Infused In A Cocktail Sauce Which Is A Combination Of Red And White Sauce. The Perfect Blend Of Flavors With Creamy Textured Sauce.', true, true, true, 490)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 139.00), (v_item, 'Baked', 169.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_pasta, 'Peri Peri Pasta', 'Penne Pasta Tossed In Cheesy & Creamy Fusion Peri Peri Sauce Along With Golden Corn And Italian Herbs.', true, true, true, 500)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 139.00), (v_item, 'Baked', 169.00);

  -- === GARLIC BREAD ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_garlic_bread, 'Cheese Garlic Bread', '3 slices.', true, true, true, 510) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, '3 Slices', 89.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_garlic_bread, 'Supreme Treat Garlic Bread', 'Garlic Bread Loaded With Golden Corn, Jalapeno, Onion, Special Seasoning & Mozzarella (3 slices).', true, true, true, 520)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, '3 Slices', 99.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_garlic_bread, 'Paneer Toofani Garlic Bread', 'Crispy Garlic Bread Loaded With Spicy Green Chutney-marinated Paneer & Onions, Topped With Gooey Mozzarella (3 slices).', true, true, true, 530)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, '3 Slices', 119.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  -- === SPECIAL BUNS ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_special_buns, 'Cheese Pull & Tear Garlic Bun', NULL, true, true, true, 540) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 149.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_special_buns, 'Korean Jalapeno Bun', 'The Korean Treat Of Bun Stuffed With Jalapeno, Orange Cheese Sauce, Herbs, Mozzarella, Garlic Butter & Korean Sauce.', true, true, true, 550)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 149.00);

  -- === TOASTIE (Page 6) ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_toastie, 'Korean Spicy Paneer', 'Paneer And Veggies Marinated In Korean Sauce, Topped With Cheese On Toasted Bread.', true, true, true, 560)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 89.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_toastie, 'Peri Peri Cheese Blast', 'Peri Peri-Spiced Cheese Cubes And Onions With Orange Cheese Sauce And A Cheesy Topping.', true, true, true, 570)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 99.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_toastie, 'Italian Treat', 'ZORKO-Style Marinated Veggies On Toast, Crowned With Cheesy Goodness.', true, true, true, 580)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 79.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_cheese);

  -- === NACHOS ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_nachos, 'Cheesy Delight Nachos', 'Crunchy Nachos Tossed With Cheese & ZORKO Special Sauces And Grated Cheese.', true, true, true, 590)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 129.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_nachos, 'Nachos with Cheese Dip', 'Crispy Flavorful Nachos Chips Served With Special Creamy Dip.', true, true, true, 600)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 79.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_nachos, 'Nachos & Salsa', 'Whip Up These Tangy, Spicy & Cheesy Nachos For A Casual Get-together With Friends. Crispy Tortilla Chips Loaded With In-House Made Salsa & Cheese Sauce.', true, true, true, 610)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 149.00);

  -- === COLD COFFEE ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_cold_coffee, 'Premium Cold Coffee', NULL, true, true, true, 620) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 79.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_icecream_scoop);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_cold_coffee, 'Strong Cold Coffee', NULL, true, true, true, 630) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 89.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_icecream_scoop);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_cold_coffee, 'Chocolate Cold Coffee', NULL, true, true, true, 640) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 99.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_icecream_scoop);

  -- === HOT BEVERAGES ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_hot, 'Hot Coffee', NULL, true, true, true, 650) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 70.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_hot, 'Masala Chai', NULL, true, true, true, 660) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 39.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_hot, 'Hot Chocolate', NULL, true, true, true, 670) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 50.00);

  -- === MOJITOS & REFRESHERS (Page 7) ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Fresh Lime Soda', NULL, true, true, true, 680) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 49.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Surprise Mojito', NULL, true, true, true, 690) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 59.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Spicy Devil Mojito', NULL, true, true, true, 700) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 59.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Pineapple Punch Mojito', NULL, true, true, true, 710) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 59.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Mary Litchi Mojito', NULL, true, true, true, 720) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 59.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Mint Mojito', NULL, true, true, true, 730) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 59.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Cranberry Mojito', NULL, true, true, true, 740) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 59.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Passion Mojito', NULL, true, true, true, 750) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 59.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Peach Mojito', NULL, true, true, true, 760) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 59.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Korean Mojito', NULL, true, true, true, 770) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 59.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Tangy Mango Mojito', NULL, true, true, true, 780) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 79.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Blue Heaven Mojito', NULL, true, true, true, 790) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 99.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Orange Cinderella Mojito', NULL, true, true, true, 800) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 99.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_mojitos, 'Rose Petal Mojito', NULL, true, true, true, 810) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 119.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_add_float), (v_item, a_mojito_injector);

  -- === MILK SHAKES ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_milkshakes, 'Oreo Chocolate Shake', NULL, true, true, true, 820) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 99.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_icecream_scoop);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_milkshakes, 'Rose Delight Shake', NULL, true, true, true, 830) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 79.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_icecream_scoop);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_milkshakes, 'Strawberry Shake', NULL, true, true, true, 840) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 79.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_icecream_scoop);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_milkshakes, 'KitKat Chocolate Shake', NULL, true, true, true, 850) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 109.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_icecream_scoop);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_milkshakes, 'Brownie Blast Shake', NULL, true, true, true, 860) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 119.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_icecream_scoop);

  -- === ICE TEA ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_ice_tea, 'Lemon Ice Tea', NULL, true, true, true, 870) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 49.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_ice_tea, 'Peach Ice Tea', NULL, true, true, true, 880) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 49.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_ice_tea, 'Passion Fruit Ice Tea', NULL, true, true, true, 890) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 49.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_ice_tea, 'Cranberry Ice Tea', NULL, true, true, true, 900) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 49.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_ice_tea, 'American Blue Ice Tea', NULL, true, true, true, 910) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 49.00);

  -- === DESSERTS ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_desserts, 'Sizzling Brownie', NULL, true, true, true, 920) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 149.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_desserts, 'Special Kulhad Chocolaty Mud Pie', NULL, true, true, true, 930) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Regular', 199.00);

  -- === MOMOS & ROLLS (Page 8) ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_momos_rolls, 'Veg Momo', NULL, true, true, true, 940) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 40.00), (v_item, 'Full', 80.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_momos_rolls, 'Chilli Momo', NULL, true, true, true, 950) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 60.00), (v_item, 'Full', 120.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_momos_rolls, 'Jhol Momo', NULL, true, true, true, 960) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Full', 150.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_momos_rolls, 'Gravy Momo', NULL, true, true, true, 970) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Full', 150.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_momos_rolls, 'Kurkure Momo', NULL, true, true, true, 980) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 150.00), (v_item, 'Full', 150.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_momos_rolls, 'Spring Roll', NULL, true, true, true, 990) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 80.00), (v_item, 'Full', 80.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_momos_rolls, 'Cheese Cigar Roll', NULL, true, true, true, 1000) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 70.00), (v_item, 'Full', 140.00);

  -- === NOODLES & RICE ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_noodles_rice, 'Veg Noodles', NULL, true, true, true, 1010) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 40.00), (v_item, 'Full', 80.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_noodles_rice, 'Chilli Garlic Noodles', NULL, true, true, true, 1020) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 50.00), (v_item, 'Full', 100.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_noodles_rice, 'Wonton Noodles', NULL, true, true, true, 1030) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Full', 120.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_noodles_rice, 'Hakka Noodles', NULL, true, true, true, 1040) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 70.00), (v_item, 'Full', 140.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_noodles_rice, 'Paneer Schezwan Noodle', NULL, true, true, true, 1050) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 100.00), (v_item, 'Full', 180.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_noodles_rice, 'Veg Fried Rice', NULL, true, true, true, 1060) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 70.00), (v_item, 'Full', 140.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_noodles_rice, 'Schezwan Paneer Fried Rice', NULL, true, true, true, 1070) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 100.00), (v_item, 'Full', 180.00);

  -- === CHINESE STARTERS & MAINS ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_chinese_mains, 'Dragon Kissed', NULL, true, true, true, 1080) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Full', 100.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_chinese_mains, 'Potato Honey Chilli', NULL, true, true, true, 1090) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Full', 120.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_chinese_mains, 'Potato Crispy Corn', NULL, true, true, true, 1100) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Full', 120.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_chinese_mains, 'Veg Manchurian', NULL, true, true, true, 1110) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 120.00), (v_item, 'Full', 200.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_chinese_mains, 'Chilli Paneer', NULL, true, true, true, 1120) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Half', 120.00), (v_item, 'Full', 220.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_chinese_mains, 'Stir Fried Veggies', NULL, true, true, true, 1130) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Full', 130.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_chinese_mains, 'Veg Chopsuey', NULL, true, true, true, 1140) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Full', 180.00);

  -- === COMBOS (Page 9) ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_combos, 'Classic OG Burger + Any Mojito / Ice Tea', NULL, true, true, true, 1150) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Combo', 89.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_combo_cold_coffee);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_combos, 'Pizza Di Sicilia + Any Mojito / Ice Tea', NULL, true, true, true, 1160) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Combo', 179.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_combo_cold_coffee);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_combos, 'Any Toastie + French Fries + Any Mojito / Ice Tea', NULL, true, true, true, 1170) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Combo', 199.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_combo_cold_coffee);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_combos, 'Any Kulhad + Any Mojito / Ice Tea', NULL, true, true, true, 1180) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Combo', 179.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_combo_cold_coffee);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_combos, 'Any Small Pizza + Any Mojito / Ice Tea', NULL, true, true, true, 1190) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Combo', 199.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_combo_cold_coffee);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_combos, '3 Any Mojito / Ice Tea', NULL, true, true, true, 1200) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Combo', 140.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_combo_cold_coffee);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_combos, 'Korean Burger + French Fries + Any Mojito / Ice Tea', NULL, true, true, true, 1210) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Combo', 169.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_combo_cold_coffee);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_combos, 'Mumbai Grilled Sandwich + Any Mojito / Ice Tea', NULL, true, true, true, 1220) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Combo', 179.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_combo_cold_coffee);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_combos, '2 Premium Cold Coffee', NULL, true, true, true, 1230) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Combo', 140.00);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_combos, 'Make A Meal: French Fries + Any Mojito / Ice Tea', NULL, true, true, true, 1240) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Meal', 99.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_combo_cold_coffee);

  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_combos, 'Make A Meal: Garlic Bread + Any Mojito / Ice Tea', NULL, true, true, true, 1250) RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Meal', 109.00);
  INSERT INTO public.menu_item_addons (menu_item_id, addon_id) VALUES (v_item, a_combo_cold_coffee);

  -- === PARTY PACKAGES (Page 10) ===
  INSERT INTO public.menu_items (category_id, name, description, is_vegetarian, is_available, is_active, display_order)
  VALUES (c_party, 'Birthday / Kitty / Celebration Package', 'Includes: 5 Classic OG Burger, 2 Small Exotica Pizza, 2 Paneer Barbeque Pizza (Small), 2 Salted Fries & 2 Peri Peri Fries, 2 Cheese Chilli Sandwich, 2 Sizzling Brownie, and 10 Any Mojito.', true, true, true, 1260)
  RETURNING id INTO v_item;
  INSERT INTO public.menu_variants (menu_item_id, name, price) VALUES (v_item, 'Package', 2200.00);
END $$;

COMMIT;

-- Verification summary
SELECT
  (SELECT count(*) FROM public.categories) AS categories_count,
  (SELECT count(*) FROM public.menu_items) AS items_count,
  (SELECT count(*) FROM public.menu_variants) AS variants_count,
  (SELECT count(*) FROM public.addons) AS addons_count,
  (SELECT count(*) FROM public.menu_item_addons) AS item_addon_links_count;
