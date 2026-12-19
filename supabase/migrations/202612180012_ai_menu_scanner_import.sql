-- ============================================================================
-- Migration 0012: Transactional Admin Menu Import RPC for AI Menu Scanner
-- Enforces admin/manager authorization, inspects existing categories/items/variants,
-- skips duplicate dishes cleanly, and keeps existing manually created items untouched.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.import_scanned_menu_for_admin(
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_item jsonb;
  v_variant jsonb;
  v_category_name text;
  v_category_slug text;
  v_base_slug text;
  v_slug_suffix integer;
  v_category_id uuid;
  v_next_cat_order integer;
  v_next_item_order integer;
  v_dish_name text;
  v_description text;
  v_is_veg boolean;
  v_is_available boolean;
  v_existing_item_id uuid;
  v_new_item_id uuid;
  v_variant_name text;
  v_variant_price numeric(10, 2);
  v_variant_count integer;
  v_created_categories_count integer := 0;
  v_reused_categories_ids uuid[] := ARRAY[]::uuid[];
  v_imported_count integer := 0;
  v_skipped_duplicates_count integer := 0;
  v_imported_items jsonb := '[]'::jsonb;
  v_skipped_items jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.is_admin_or_manager() THEN
    RAISE EXCEPTION 'Only an authenticated admin or manager can import scanned menu items.'
      USING ERRCODE = '42501';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'At least one validated menu item is required for import.'
      USING ERRCODE = 'P0001';
  END IF;

  IF jsonb_array_length(p_items) > 200 THEN
    RAISE EXCEPTION 'Cannot import more than 200 dishes in a single batch.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT coalesce(max(c.display_order), 0) + 10
  INTO v_next_cat_order
  FROM public.categories AS c;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_category_name := trim(coalesce(v_item ->> 'categoryName', ''));
    v_dish_name := trim(coalesce(v_item ->> 'name', ''));
    v_description := nullif(trim(coalesce(v_item ->> 'description', '')), '');
    v_is_veg := coalesce((v_item ->> 'isVegetarian')::boolean, true);
    v_is_available := coalesce((v_item ->> 'isAvailable')::boolean, true);

    IF char_length(v_category_name) < 2 OR char_length(v_category_name) > 80 THEN
      RAISE EXCEPTION 'Invalid category name encountered during import.'
        USING ERRCODE = 'P0001';
    END IF;

    IF char_length(v_dish_name) < 1 OR char_length(v_dish_name) > 120 THEN
      RAISE EXCEPTION 'Invalid dish name encountered during import.'
        USING ERRCODE = 'P0001';
    END IF;

    IF jsonb_typeof(v_item -> 'variants') <> 'array' OR jsonb_array_length(v_item -> 'variants') = 0 THEN
      RAISE EXCEPTION 'Each dish must have at least one priced variant before importing: %', v_dish_name
        USING ERRCODE = 'P0001';
    END IF;

    -- Build clean slug conforming to chk_categories_slug_format
    v_base_slug := regexp_replace(lower(v_category_name), '[^a-z0-9]+', '-', 'g');
    v_base_slug := regexp_replace(v_base_slug, '^-+|-+$', '', 'g');
    IF v_base_slug = '' THEN
      v_base_slug := 'category';
    END IF;

    -- Look up existing category by case-insensitive name first, then slug
    SELECT c.id
    INTO v_category_id
    FROM public.categories AS c
    WHERE lower(trim(c.name)) = lower(v_category_name)
       OR c.slug = v_base_slug
    LIMIT 1;

    IF v_category_id IS NULL THEN
      v_category_slug := v_base_slug;
      v_slug_suffix := 2;
      WHILE EXISTS (SELECT 1 FROM public.categories AS c WHERE c.slug = v_category_slug) LOOP
        v_category_slug := v_base_slug || '-' || v_slug_suffix::text;
        v_slug_suffix := v_slug_suffix + 1;
      END LOOP;

      INSERT INTO public.categories (name, slug, display_order, is_active)
      VALUES (v_category_name, v_category_slug, v_next_cat_order, true)
      RETURNING id INTO v_category_id;

      v_next_cat_order := v_next_cat_order + 10;
      v_created_categories_count := v_created_categories_count + 1;
    ELSE
      IF NOT (v_category_id = ANY (v_reused_categories_ids)) THEN
        v_reused_categories_ids := array_append(v_reused_categories_ids, v_category_id);
      END IF;
    END IF;

    -- Prevent duplicate imports & preserve existing manually created menu items untouched
    SELECT mi.id
    INTO v_existing_item_id
    FROM public.menu_items AS mi
    WHERE mi.category_id = v_category_id
      AND lower(trim(mi.name)) = lower(v_dish_name)
    LIMIT 1;

    IF v_existing_item_id IS NOT NULL THEN
      v_skipped_duplicates_count := v_skipped_duplicates_count + 1;
      v_skipped_items := v_skipped_items || jsonb_build_array(
        jsonb_build_object(
          'name', v_dish_name,
          'categoryName', v_category_name,
          'reason', 'Already exists in this category'
        )
      );
      CONTINUE;
    END IF;

    SELECT coalesce(max(mi.display_order), 0) + 10
    INTO v_next_item_order
    FROM public.menu_items AS mi
    WHERE mi.category_id = v_category_id;

    INSERT INTO public.menu_items (
      category_id,
      name,
      description,
      is_vegetarian,
      is_available,
      is_active,
      display_order
    )
    VALUES (
      v_category_id,
      v_dish_name,
      v_description,
      v_is_veg,
      v_is_available,
      true,
      v_next_item_order
    )
    RETURNING id INTO v_new_item_id;

    v_variant_count := 0;
    FOR v_variant IN
      SELECT value FROM jsonb_array_elements(v_item -> 'variants')
    LOOP
      v_variant_name := trim(coalesce(v_variant ->> 'name', ''));
      IF v_variant_name = '' THEN
        v_variant_name := 'Regular';
      END IF;

      v_variant_price := round((v_variant ->> 'price')::numeric, 2);
      IF v_variant_price IS NULL OR v_variant_price < 0 THEN
        RAISE EXCEPTION 'Invalid variant price for dish: %', v_dish_name
          USING ERRCODE = 'P0001';
      END IF;

      INSERT INTO public.menu_variants (menu_item_id, name, price, is_available)
      VALUES (v_new_item_id, v_variant_name, v_variant_price, true)
      ON CONFLICT ON CONSTRAINT uq_menu_variants_item_name DO NOTHING;

      v_variant_count := v_variant_count + 1;
    END LOOP;

    IF v_variant_count = 0 THEN
      RAISE EXCEPTION 'At least one variant is required for dish: %', v_dish_name
        USING ERRCODE = 'P0001';
    END IF;

    v_imported_count := v_imported_count + 1;
    v_imported_items := v_imported_items || jsonb_build_array(
      jsonb_build_object(
        'id', v_new_item_id,
        'name', v_dish_name,
        'categoryName', v_category_name
      )
    );
  END LOOP;

  RETURN jsonb_build_object(
    'imported_count', v_imported_count,
    'skipped_duplicates_count', v_skipped_duplicates_count,
    'created_categories_count', v_created_categories_count,
    'reused_categories_count', coalesce(array_length(v_reused_categories_ids, 1), 0),
    'imported_items', v_imported_items,
    'skipped_items', v_skipped_items
  );
END;
$$;

REVOKE ALL ON FUNCTION public.import_scanned_menu_for_admin(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_scanned_menu_for_admin(jsonb) TO authenticated;
