-- ============================================================================
-- Migration 0009: Old Orders Archive, Export & Safe Deletion (Admin-Only)
-- Strengthens DELETE RLS on `public.orders` so only eligible terminal orders
-- (`completed` or `cancelled`) may ever be deleted by an authenticated admin.
-- ============================================================================

-- 1. Tighten DELETE RLS policy on public.orders to protect active/unfinished orders
DROP POLICY IF EXISTS "Admins can delete orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can delete eligible old orders" ON public.orders;

CREATE POLICY "Admins can delete eligible old orders"
  ON public.orders
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin()
    AND status IN ('completed'::public.order_status, 'cancelled'::public.order_status)
  );

-- 2. Server-verified lookup/export of eligible old orders strictly for admin role
CREATE OR REPLACE FUNCTION public.get_eligible_old_orders_for_admin(
  p_cutoff timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_eligible_orders jsonb;
  v_skipped_active_count integer := 0;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only an authenticated administrator can access or export old orders.'
      USING ERRCODE = '42501';
  END IF;

  IF p_cutoff IS NULL OR p_cutoff > now() THEN
    RAISE EXCEPTION 'Cutoff date must be a valid timestamp in the past.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*)::integer
  INTO v_skipped_active_count
  FROM public.orders AS o
  WHERE o.created_at < p_cutoff
    AND o.status NOT IN ('completed'::public.order_status, 'cancelled'::public.order_status);

  SELECT coalesce(
    jsonb_agg(order_payload ORDER BY created_at_sort DESC),
    '[]'::jsonb
  )
  INTO v_eligible_orders
  FROM (
    SELECT
      o.created_at AS created_at_sort,
      jsonb_build_object(
        'id', o.id,
        'order_number', o.order_number,
        'customer_id', o.customer_id,
        'customer_name', o.customer_name,
        'customer_phone', o.customer_phone,
        'order_type', o.order_type,
        'table_id', o.table_id,
        'table_name', rt.table_name,
        'delivery_address', o.delivery_address,
        'landmark', o.landmark,
        'delivery_instructions', o.delivery_instructions,
        'order_note', o.order_note,
        'subtotal', o.subtotal,
        'delivery_charge', o.delivery_charge,
        'tax_amount', o.tax_amount,
        'total_amount', o.total_amount,
        'status', o.status,
        'payment_status', o.payment_status,
        'created_at', o.created_at,
        'updated_at', o.updated_at,
        'order_items', coalesce((
          SELECT jsonb_agg(
            jsonb_build_object(
              'id', oi.id,
              'order_id', oi.order_id,
              'menu_item_id', oi.menu_item_id,
              'item_name_snapshot', oi.item_name_snapshot,
              'variant_name_snapshot', oi.variant_name_snapshot,
              'unit_price_snapshot', oi.unit_price_snapshot,
              'quantity', oi.quantity,
              'line_total', oi.line_total
            )
            ORDER BY oi.created_at ASC, oi.id ASC
          )
          FROM public.order_items AS oi
          WHERE oi.order_id = o.id
        ), '[]'::jsonb)
      ) AS order_payload
    FROM public.orders AS o
    LEFT JOIN public.restaurant_tables AS rt ON rt.id = o.table_id
    WHERE o.created_at < p_cutoff
      AND o.status IN ('completed'::public.order_status, 'cancelled'::public.order_status)
    ORDER BY o.created_at DESC
    LIMIT 2000
  ) AS sub;

  RETURN jsonb_build_object(
    'eligible_orders', v_eligible_orders,
    'skipped_active_count', v_skipped_active_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_eligible_old_orders_for_admin(timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_eligible_old_orders_for_admin(timestamptz) TO authenticated;

-- 3. Server-verified deletion of selected eligible old orders strictly for admin role
-- Cascading deletion removes related `order_items` and `order_status_history` atomically.
CREATE OR REPLACE FUNCTION public.delete_eligible_old_orders_for_admin(
  p_cutoff timestamptz,
  p_order_ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_deleted_count integer := 0;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only an authenticated administrator can delete old orders.'
      USING ERRCODE = '42501';
  END IF;

  IF p_cutoff IS NULL OR p_cutoff > now() THEN
    RAISE EXCEPTION 'Cutoff date must be a valid timestamp in the past.'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_order_ids IS NULL OR coalesce(array_length(p_order_ids, 1), 0) = 0 THEN
    RAISE EXCEPTION 'Select at least one eligible order to delete.'
      USING ERRCODE = 'P0001';
  END IF;

  IF array_length(p_order_ids, 1) > 500 THEN
    RAISE EXCEPTION 'Cannot delete more than 500 orders in a single batch.'
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.orders AS o
  WHERE o.id = ANY(p_order_ids)
    AND o.created_at < p_cutoff
    AND o.status IN ('completed'::public.order_status, 'cancelled'::public.order_status);

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'deleted_count', v_deleted_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_eligible_old_orders_for_admin(timestamptz, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_eligible_old_orders_for_admin(timestamptz, uuid[]) TO authenticated;
