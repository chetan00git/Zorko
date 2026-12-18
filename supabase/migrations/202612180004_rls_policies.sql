-- ============================================================================
-- Migration 0004: Row Level Security (RLS) Policies for All 13 Tables
-- ============================================================================

-- Enable RLS unconditionally on every application table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_item_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waiter_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_settings ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. profiles
-- ----------------------------------------------------------------------------
CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "Admin and manager can view all profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.is_admin_or_manager());

CREATE POLICY "Users can update their own non-role profile fields"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT p.role FROM public.profiles AS p WHERE p.id = auth.uid())
  );

CREATE POLICY "Admins can update any profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 2. categories
-- ----------------------------------------------------------------------------
CREATE POLICY "Public can read active categories"
  ON public.categories
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE POLICY "Operational staff can read all categories"
  ON public.categories
  FOR SELECT
  TO authenticated
  USING (public.is_operational_staff());

CREATE POLICY "Admin and manager can insert categories"
  ON public.categories
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Admin and manager can update categories"
  ON public.categories
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_manager())
  WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Admin and manager can delete categories"
  ON public.categories
  FOR DELETE
  TO authenticated
  USING (public.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 3. menu_items
-- ----------------------------------------------------------------------------
CREATE POLICY "Public can read available active menu items"
  ON public.menu_items
  FOR SELECT
  TO anon, authenticated
  USING (
    is_active = true
    AND is_available = true
    AND EXISTS (
      SELECT 1
      FROM public.categories AS c
      WHERE c.id = category_id AND c.is_active = true
    )
  );

CREATE POLICY "Operational staff can read all menu items"
  ON public.menu_items
  FOR SELECT
  TO authenticated
  USING (public.is_operational_staff());

CREATE POLICY "Admin and manager can insert menu items"
  ON public.menu_items
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Admin and manager can update menu items"
  ON public.menu_items
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_manager())
  WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Admin and manager can delete menu items"
  ON public.menu_items
  FOR DELETE
  TO authenticated
  USING (public.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 4. menu_variants
-- ----------------------------------------------------------------------------
CREATE POLICY "Public can read available variants of active menu items"
  ON public.menu_variants
  FOR SELECT
  TO anon, authenticated
  USING (
    is_available = true
    AND EXISTS (
      SELECT 1
      FROM public.menu_items AS mi
      JOIN public.categories AS c ON c.id = mi.category_id
      WHERE mi.id = menu_item_id
        AND mi.is_active = true
        AND mi.is_available = true
        AND c.is_active = true
    )
  );

CREATE POLICY "Operational staff can read all menu variants"
  ON public.menu_variants
  FOR SELECT
  TO authenticated
  USING (public.is_operational_staff());

CREATE POLICY "Admin and manager can insert menu variants"
  ON public.menu_variants
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Admin and manager can update menu variants"
  ON public.menu_variants
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_manager())
  WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Admin and manager can delete menu variants"
  ON public.menu_variants
  FOR DELETE
  TO authenticated
  USING (public.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 5. addons
-- ----------------------------------------------------------------------------
CREATE POLICY "Public can read available addons"
  ON public.addons
  FOR SELECT
  TO anon, authenticated
  USING (is_available = true);

CREATE POLICY "Operational staff can read all addons"
  ON public.addons
  FOR SELECT
  TO authenticated
  USING (public.is_operational_staff());

CREATE POLICY "Admin and manager can manage addons"
  ON public.addons
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_manager())
  WITH CHECK (public.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 6. menu_item_addons
-- ----------------------------------------------------------------------------
CREATE POLICY "Public can read addons for available active menu items"
  ON public.menu_item_addons
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.menu_items AS mi
      JOIN public.categories AS c ON c.id = mi.category_id
      WHERE mi.id = menu_item_id
        AND mi.is_active = true
        AND mi.is_available = true
        AND c.is_active = true
    )
    AND EXISTS (
      SELECT 1
      FROM public.addons AS a
      WHERE a.id = addon_id AND a.is_available = true
    )
  );

CREATE POLICY "Operational staff can read all menu item addons"
  ON public.menu_item_addons
  FOR SELECT
  TO authenticated
  USING (public.is_operational_staff());

CREATE POLICY "Admin and manager can manage menu item addons"
  ON public.menu_item_addons
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_manager())
  WITH CHECK (public.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 7. restaurant_tables
-- Table QR tokens are sensitive operational identifiers; public visitors cannot list them.
-- ----------------------------------------------------------------------------
CREATE POLICY "Operational staff can read restaurant tables"
  ON public.restaurant_tables
  FOR SELECT
  TO authenticated
  USING (public.is_operational_staff());

CREATE POLICY "Admin and manager can manage restaurant tables"
  ON public.restaurant_tables
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_manager())
  WITH CHECK (public.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 8. orders
-- No client INSERT policy: orders MUST be created server-side via trusted Edge Function.
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers can read their own orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (customer_id = auth.uid());

CREATE POLICY "Operational staff can read orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (public.is_operational_staff());

CREATE POLICY "Admin and manager can update orders"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_manager())
  WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Kitchen staff can update active kitchen order status"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (
    public.has_role(ARRAY['kitchen_staff']::public.user_role[])
    AND status IN ('pending', 'confirmed', 'preparing')
  )
  WITH CHECK (
    public.has_role(ARRAY['kitchen_staff']::public.user_role[])
    AND status IN ('confirmed', 'preparing', 'ready')
  );

CREATE POLICY "Waiters can update dine-in order status"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (
    public.has_role(ARRAY['waiter']::public.user_role[])
    AND order_type = 'dine_in'
    AND status IN ('pending', 'ready')
  )
  WITH CHECK (
    public.has_role(ARRAY['waiter']::public.user_role[])
    AND order_type = 'dine_in'
    AND status IN ('confirmed', 'completed')
  );

CREATE POLICY "Admins can delete orders"
  ON public.orders
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 9. order_items
-- No client INSERT/UPDATE/DELETE policies: managed exclusively server-side.
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers can read items in their own orders"
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders AS o
      WHERE o.id = order_id AND o.customer_id = auth.uid()
    )
  );

CREATE POLICY "Operational staff can read all order items"
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (public.is_operational_staff());

-- ----------------------------------------------------------------------------
-- 10. order_status_history
-- Written automatically via database trigger / service_role only.
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers can read status history for their own orders"
  ON public.order_status_history
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders AS o
      WHERE o.id = order_id AND o.customer_id = auth.uid()
    )
  );

CREATE POLICY "Operational staff can read all order status history"
  ON public.order_status_history
  FOR SELECT
  TO authenticated
  USING (public.is_operational_staff());

-- ----------------------------------------------------------------------------
-- 11. reservations
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers can read their own reservations"
  ON public.reservations
  FOR SELECT
  TO authenticated
  USING (customer_id = auth.uid());

CREATE POLICY "Front-of-house staff can read all reservations"
  ON public.reservations
  FOR SELECT
  TO authenticated
  USING (public.has_role(ARRAY['admin', 'manager', 'waiter']::public.user_role[]));

CREATE POLICY "Visitors can submit pending reservation requests"
  ON public.reservations
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND (
      (auth.uid() IS NULL AND customer_id IS NULL)
      OR (auth.uid() IS NOT NULL AND (customer_id IS NULL OR customer_id = auth.uid()))
    )
  );

CREATE POLICY "Front-of-house staff can update reservation status"
  ON public.reservations
  FOR UPDATE
  TO authenticated
  USING (public.has_role(ARRAY['admin', 'manager', 'waiter']::public.user_role[]))
  WITH CHECK (public.has_role(ARRAY['admin', 'manager', 'waiter']::public.user_role[]));

CREATE POLICY "Admin and manager can delete reservations"
  ON public.reservations
  FOR DELETE
  TO authenticated
  USING (public.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 12. waiter_calls
-- Public waiter call creation should go through a QR-validated Edge Function;
-- front-of-house staff can view and manage active table requests.
-- ----------------------------------------------------------------------------
CREATE POLICY "Front-of-house staff can read waiter calls"
  ON public.waiter_calls
  FOR SELECT
  TO authenticated
  USING (public.has_role(ARRAY['admin', 'manager', 'waiter']::public.user_role[]));

CREATE POLICY "Front-of-house staff can create and update waiter calls"
  ON public.waiter_calls
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(ARRAY['admin', 'manager', 'waiter']::public.user_role[]));

CREATE POLICY "Front-of-house staff can update waiter calls"
  ON public.waiter_calls
  FOR UPDATE
  TO authenticated
  USING (public.has_role(ARRAY['admin', 'manager', 'waiter']::public.user_role[]))
  WITH CHECK (public.has_role(ARRAY['admin', 'manager', 'waiter']::public.user_role[]));

CREATE POLICY "Admin and manager can delete waiter calls"
  ON public.waiter_calls
  FOR DELETE
  TO authenticated
  USING (public.is_admin_or_manager());

-- ----------------------------------------------------------------------------
-- 13. restaurant_settings
-- ----------------------------------------------------------------------------
CREATE POLICY "Public can read restaurant settings"
  ON public.restaurant_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admin and manager can insert restaurant settings"
  ON public.restaurant_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Admin and manager can update restaurant settings"
  ON public.restaurant_settings
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_manager())
  WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Admins can delete restaurant settings"
  ON public.restaurant_settings
  FOR DELETE
  TO authenticated
  USING (public.is_admin());
