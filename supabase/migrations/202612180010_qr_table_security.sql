-- ============================================================================
-- Migration 0010: Secure QR Table Resolution & Strict Server-Side QR Validation
-- 1. Allows customers with a valid active QR token to see their table number/name
--    without exposing restaurant_tables rows or database table UUIDs to anon.
-- 2. Removes `rt.id::text = v_table_input` from create_order_atomic so a browser-
--    supplied table UUID is never trusted. Strictly enforces QR tokens when provided.
-- ============================================================================

-- 1. Public-safe QR token resolver returning ONLY validity + display number/name (never table UUID)
CREATE OR REPLACE FUNCTION public.resolve_table_by_qr_token(p_qr_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_token text;
  v_table_number integer;
  v_table_name text;
BEGIN
  v_token := nullif(trim(coalesce(p_qr_token, '')), '');
  IF v_token IS NULL OR char_length(v_token) < 8 OR char_length(v_token) > 128 THEN
    RETURN jsonb_build_object('valid', false);
  END IF;

  SELECT rt.table_number, rt.table_name
  INTO v_table_number, v_table_name
  FROM public.restaurant_tables AS rt
  WHERE rt.is_active = true
    AND rt.qr_token = v_token
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false);
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'table_number', v_table_number,
    'table_name', v_table_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_table_by_qr_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_table_by_qr_token(text) TO anon, authenticated;

-- 2. Update create_order_atomic so dine-in orders validate QR tokens strictly and never trust
--    client-supplied database table UUIDs (`rt.id`).
CREATE OR REPLACE FUNCTION public.create_order_atomic(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_customer_id uuid;
  v_customer_name text;
  v_customer_phone text;
  v_order_type_raw text;
  v_order_type public.order_type;
  v_qr_token text;
  v_table_input text;
  v_table_num integer;
  v_table_id uuid;
  v_table_name text;
  v_delivery_address text;
  v_landmark text;
  v_delivery_instructions text;
  v_order_note text;
  v_items jsonb;
  v_item jsonb;
  v_menu_item_id uuid;
  v_variant_id uuid;
  v_quantity integer;
  v_addon_ids uuid[];
  v_addon_count integer;
  v_valid_addon_count integer;
  v_addon_total numeric(10, 2);
  v_addon_names text;
  v_item_name text;
  v_variant_name text;
  v_variant_price numeric(10, 2);
  v_unit_price numeric(10, 2);
  v_line_total numeric(10, 2);
  v_snapshot_variant text;
  v_subtotal numeric(10, 2) := 0.00;
  v_delivery_charge numeric(10, 2) := 0.00;
  v_tax_amount numeric(10, 2) := 0.00;
  v_total_amount numeric(10, 2) := 0.00;
  v_settings public.restaurant_settings%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_order_number text;
  v_resolved_items jsonb := '[]'::jsonb;
  v_resolved_row jsonb;
  v_attempt integer := 0;
BEGIN
  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Request payload must be a JSON object.' USING ERRCODE = 'P0001';
  END IF;

  -- Extract and validate customer fields
  v_customer_name := trim(coalesce(p_payload ->> 'customer_name', ''));
  v_customer_phone := trim(coalesce(p_payload ->> 'customer_phone', ''));
  v_order_type_raw := trim(coalesce(p_payload ->> 'order_type', ''));
  v_qr_token := nullif(trim(coalesce(p_payload ->> 'table_qr_token', '')), '');
  v_table_input := nullif(trim(coalesce(p_payload ->> 'table_identifier', '')), '');
  v_delivery_address := nullif(trim(coalesce(p_payload ->> 'delivery_address', '')), '');
  v_landmark := nullif(trim(coalesce(p_payload ->> 'landmark', '')), '');
  v_delivery_instructions := nullif(trim(coalesce(p_payload ->> 'delivery_instructions', '')), '');
  v_order_note := nullif(trim(coalesce(p_payload ->> 'order_note', '')), '');
  v_items := p_payload -> 'items';

  IF char_length(v_customer_name) < 2 OR char_length(v_customer_name) > 120 THEN
    RAISE EXCEPTION 'Customer name must be between 2 and 120 characters.' USING ERRCODE = 'P0001';
  END IF;

  IF v_customer_phone !~ '^[6-9][0-9]{9}$' THEN
    RAISE EXCEPTION 'Customer phone must be a valid 10-digit Indian mobile number.' USING ERRCODE = 'P0001';
  END IF;

  IF v_order_type_raw NOT IN ('dine_in', 'takeaway', 'home_delivery') THEN
    RAISE EXCEPTION 'Order type must be dine_in, takeaway, or home_delivery.' USING ERRCODE = 'P0001';
  END IF;
  v_order_type := v_order_type_raw::public.order_type;

  IF nullif(trim(coalesce(p_payload ->> 'customer_id', '')), '') IS NOT NULL THEN
    v_customer_id := (p_payload ->> 'customer_id')::uuid;
    IF NOT EXISTS (SELECT 1 FROM public.profiles AS p WHERE p.id = v_customer_id) THEN
      v_customer_id := NULL;
    END IF;
  END IF;

  IF v_items IS NULL OR jsonb_typeof(v_items) <> 'array' OR jsonb_array_length(v_items) = 0 THEN
    RAISE EXCEPTION 'Cart must contain at least one item.' USING ERRCODE = 'P0001';
  END IF;

  IF jsonb_array_length(v_items) > 50 THEN
    RAISE EXCEPTION 'An order cannot contain more than 50 line items.' USING ERRCODE = 'P0001';
  END IF;

  -- Load singleton restaurant settings
  SELECT * INTO v_settings
  FROM public.restaurant_settings
  WHERE singleton_key = true
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Restaurant settings are not configured.' USING ERRCODE = 'P0001';
  END IF;

  -- Enforce enabled order types from restaurant_settings
  IF v_order_type = 'dine_in' AND NOT v_settings.dine_in_enabled THEN
    RAISE EXCEPTION 'Dine-in ordering is currently disabled.' USING ERRCODE = 'P0001';
  ELSIF v_order_type = 'takeaway' AND NOT v_settings.takeaway_enabled THEN
    RAISE EXCEPTION 'Takeaway ordering is currently disabled.' USING ERRCODE = 'P0001';
  ELSIF v_order_type = 'home_delivery' AND NOT v_settings.delivery_enabled THEN
    RAISE EXCEPTION 'Home delivery ordering is currently disabled.' USING ERRCODE = 'P0001';
  END IF;

  -- Validate order-type specific requirements (never trust a raw table UUID from client)
  IF v_order_type = 'dine_in' THEN
    IF v_qr_token IS NOT NULL THEN
      SELECT rt.id, rt.table_name
      INTO v_table_id, v_table_name
      FROM public.restaurant_tables AS rt
      WHERE rt.is_active = true
        AND rt.qr_token = v_qr_token
      LIMIT 1;

      IF v_table_id IS NULL THEN
        RAISE EXCEPTION 'Invalid or expired table QR code. Please scan the current QR code on your table.'
          USING ERRCODE = 'P0001';
      END IF;
    ELSE
      IF v_table_input IS NULL THEN
        RAISE EXCEPTION 'Table number or QR verification is required for dine-in orders.' USING ERRCODE = 'P0001';
      END IF;

      -- Explicitly reject raw UUID table_id values supplied by browser
      IF v_table_input ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
        RAISE EXCEPTION 'Direct table IDs are not permitted. Scan your table QR or enter your table number.'
          USING ERRCODE = 'P0001';
      END IF;

      IF lower(v_table_input) ~ '^(?:table\s*)?#?\s*([0-9]{1,4})$' THEN
        v_table_num := (regexp_match(lower(v_table_input), '^(?:table\s*)?#?\s*([0-9]{1,4})$'))[1]::integer;
      ELSE
        v_table_num := NULL;
      END IF;

      SELECT rt.id, rt.table_name
      INTO v_table_id, v_table_name
      FROM public.restaurant_tables AS rt
      WHERE rt.is_active = true
        AND (
          rt.qr_token = v_table_input
          OR lower(rt.table_name) = lower(v_table_input)
          OR (v_table_num IS NOT NULL AND rt.table_number = v_table_num)
        )
      LIMIT 1;

      IF v_table_id IS NULL THEN
        RAISE EXCEPTION 'Selected dining table was not found, is inactive, or its QR code has been revoked.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
  ELSIF v_order_type = 'home_delivery' THEN
    IF v_delivery_address IS NULL OR char_length(v_delivery_address) < 5 THEN
      RAISE EXCEPTION 'A complete delivery address (at least 5 characters) is required for home delivery.' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  -- Validate every line item & compute authoritative prices from database records
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_items)
  LOOP
    IF jsonb_typeof(v_item) <> 'object' THEN
      RAISE EXCEPTION 'Each order item must be an object.' USING ERRCODE = 'P0001';
    END IF;

    BEGIN
      v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
      v_variant_id := (v_item ->> 'variant_id')::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
      RAISE EXCEPTION 'Invalid menu item or variant identifier.' USING ERRCODE = 'P0001';
    END;

    IF v_menu_item_id IS NULL OR v_variant_id IS NULL THEN
      RAISE EXCEPTION 'Each item must include menu_item_id and variant_id.' USING ERRCODE = 'P0001';
    END IF;

    IF (v_item ->> 'quantity') IS NULL OR (v_item ->> 'quantity') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'Item quantity must be a positive whole number.' USING ERRCODE = 'P0001';
    END IF;

    v_quantity := (v_item ->> 'quantity')::integer;
    IF v_quantity < 1 OR v_quantity > 50 THEN
      RAISE EXCEPTION 'Item quantity must be between 1 and 50.' USING ERRCODE = 'P0001';
    END IF;

    SELECT mi.name, mv.name, mv.price
    INTO v_item_name, v_variant_name, v_variant_price
    FROM public.menu_items AS mi
    JOIN public.categories AS c ON c.id = mi.category_id
    JOIN public.menu_variants AS mv ON mv.menu_item_id = mi.id
    WHERE mi.id = v_menu_item_id
      AND mv.id = v_variant_id
      AND mi.is_active = true
      AND mi.is_available = true
      AND c.is_active = true
      AND mv.is_available = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'One or more menu items or variants are unavailable, inactive, or invalid.' USING ERRCODE = 'P0001';
    END IF;

    v_addon_ids := ARRAY[]::uuid[];
    v_addon_total := 0.00;
    v_addon_names := NULL;

    IF (v_item -> 'addon_ids') IS NOT NULL AND jsonb_typeof(v_item -> 'addon_ids') <> 'null' THEN
      IF jsonb_typeof(v_item -> 'addon_ids') <> 'array' THEN
        RAISE EXCEPTION 'addon_ids must be an array.' USING ERRCODE = 'P0001';
      END IF;

      BEGIN
        SELECT coalesce(array_agg(DISTINCT elem::uuid), ARRAY[]::uuid[])
        INTO v_addon_ids
        FROM jsonb_array_elements_text(v_item -> 'addon_ids') AS elem;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'Invalid addon identifier supplied.' USING ERRCODE = 'P0001';
      END;

      v_addon_count := coalesce(array_length(v_addon_ids, 1), 0);
      IF v_addon_count > 0 THEN
        SELECT count(*), coalesce(sum(a.price), 0.00), string_agg(a.name, ', ' ORDER BY a.name)
        INTO v_valid_addon_count, v_addon_total, v_addon_names
        FROM public.addons AS a
        JOIN public.menu_item_addons AS mia ON mia.addon_id = a.id
        WHERE mia.menu_item_id = v_menu_item_id
          AND a.id = ANY(v_addon_ids)
          AND a.is_available = true;

        IF v_valid_addon_count <> v_addon_count THEN
          RAISE EXCEPTION 'One or more selected addons are unavailable or not permitted for %.', v_item_name
            USING ERRCODE = 'P0001';
        END IF;
      END IF;
    END IF;

    v_unit_price := round(v_variant_price + v_addon_total, 2);
    v_line_total := round(v_unit_price * v_quantity, 2);
    v_subtotal := round(v_subtotal + v_line_total, 2);

    IF v_addon_names IS NOT NULL THEN
      v_snapshot_variant := v_variant_name || ' (+ ' || v_addon_names || ')';
    ELSE
      v_snapshot_variant := v_variant_name;
    END IF;

    v_resolved_row := jsonb_build_object(
      'menu_item_id', v_menu_item_id,
      'item_name_snapshot', v_item_name,
      'variant_name_snapshot', v_snapshot_variant,
      'unit_price_snapshot', v_unit_price,
      'quantity', v_quantity,
      'line_total', v_line_total
    );
    v_resolved_items := v_resolved_items || jsonb_build_array(v_resolved_row);
  END LOOP;

  -- Authoritative total calculation from restaurant_settings
  IF v_order_type = 'home_delivery' THEN
    v_delivery_charge := round(v_settings.delivery_charge, 2);
  ELSE
    v_delivery_charge := 0.00;
  END IF;

  IF v_settings.tax_enabled AND v_settings.tax_rate_percent > 0 THEN
    v_tax_amount := round((v_subtotal * v_settings.tax_rate_percent) / 100.0, 2);
  ELSE
    v_tax_amount := 0.00;
  END IF;

  v_total_amount := round(v_subtotal + v_delivery_charge + v_tax_amount, 2);

  LOOP
    v_attempt := v_attempt + 1;
    v_order_number := 'HOF-' ||
      to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDD') || '-' ||
      upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 6));

    BEGIN
      INSERT INTO public.orders (
        order_number,
        customer_id,
        customer_name,
        customer_phone,
        order_type,
        table_id,
        delivery_address,
        landmark,
        delivery_instructions,
        order_note,
        subtotal,
        delivery_charge,
        tax_amount,
        total_amount,
        status,
        payment_status
      )
      VALUES (
        v_order_number,
        v_customer_id,
        v_customer_name,
        v_customer_phone,
        v_order_type,
        v_table_id,
        CASE WHEN v_order_type = 'home_delivery' THEN v_delivery_address ELSE NULL END,
        CASE WHEN v_order_type = 'home_delivery' THEN v_landmark ELSE NULL END,
        CASE WHEN v_order_type = 'home_delivery' THEN v_delivery_instructions ELSE NULL END,
        v_order_note,
        v_subtotal,
        v_delivery_charge,
        v_tax_amount,
        v_total_amount,
        'pending'::public.order_status,
        'unpaid'::public.payment_status
      )
      RETURNING * INTO v_order;

      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_attempt >= 5 THEN
        RAISE EXCEPTION 'Could not generate a unique order reference. Please retry.' USING ERRCODE = 'P0001';
      END IF;
    END;
  END LOOP;

  INSERT INTO public.order_items (
    order_id,
    menu_item_id,
    item_name_snapshot,
    variant_name_snapshot,
    unit_price_snapshot,
    quantity,
    line_total
  )
  SELECT
    v_order.id,
    (elem ->> 'menu_item_id')::uuid,
    elem ->> 'item_name_snapshot',
    elem ->> 'variant_name_snapshot',
    (elem ->> 'unit_price_snapshot')::numeric(10, 2),
    (elem ->> 'quantity')::integer,
    (elem ->> 'line_total')::numeric(10, 2)
  FROM jsonb_array_elements(v_resolved_items) AS elem;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'status', v_order.status,
    'payment_status', v_order.payment_status,
    'order_type', v_order.order_type,
    'table_id', v_order.table_id,
    'table_name', v_table_name,
    'customer_name', v_order.customer_name,
    'customer_phone', v_order.customer_phone,
    'delivery_address', v_order.delivery_address,
    'landmark', v_order.landmark,
    'delivery_instructions', v_order.delivery_instructions,
    'order_note', v_order.order_note,
    'subtotal', v_order.subtotal,
    'delivery_charge', v_order.delivery_charge,
    'tax_amount', v_order.tax_amount,
    'total_amount', v_order.total_amount,
    'created_at', v_order.created_at,
    'items', v_resolved_items
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_atomic(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_atomic(jsonb) TO service_role;
