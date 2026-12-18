-- ============================================================================
-- Migration 0003: Role Helper Functions, Auth Signup Trigger & Audit Triggers
-- ============================================================================

-- Role lookup helpers using SECURITY DEFINER with pinned empty search_path.
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role
  FROM public.profiles AS p
  WHERE p.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.has_role(allowed_roles public.user_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(public.get_my_role() = ANY(allowed_roles), false);
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.has_role(ARRAY['admin']::public.user_role[]);
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_manager()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.has_role(ARRAY['admin', 'manager']::public.user_role[]);
$$;

CREATE OR REPLACE FUNCTION public.is_operational_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.has_role(
    ARRAY['admin', 'manager', 'kitchen_staff', 'waiter']::public.user_role[]
  );
$$;

-- Automatically provision a customer profile when a new auth.users row is created.
-- Never trusts client-supplied metadata for roles: always initializes role = 'customer'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, role)
  VALUES (
    NEW.id,
    coalesce(nullif(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), ''),
    nullif(trim(NEW.raw_user_meta_data ->> 'phone'), ''),
    'customer'::public.user_role
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Prevent privilege escalation: only service_role, postgres, or an existing admin
-- may change a profile's role. Runs as SECURITY INVOKER so current_user reflects caller.
CREATE OR REPLACE FUNCTION public.prevent_non_admin_role_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
       AND coalesce(auth.role(), '') <> 'service_role'
       AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Only an administrator can modify user roles.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_prevent_role_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_non_admin_role_change();

-- Enforce column-level order update permissions for kitchen_staff and waiter roles.
-- Only trusted server/service_role or admin/manager may alter totals, payment_status,
-- customer details, or order metadata. Runs as SECURITY INVOKER so current_user reflects caller.
CREATE OR REPLACE FUNCTION public.enforce_order_update_permissions()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  caller_role public.user_role;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role')
     OR coalesce(auth.role(), '') = 'service_role' THEN
    RETURN NEW;
  END IF;

  caller_role := public.get_my_role();

  IF caller_role IN ('admin'::public.user_role, 'manager'::public.user_role) THEN
    RETURN NEW;
  END IF;

  IF caller_role IN ('kitchen_staff'::public.user_role, 'waiter'::public.user_role) THEN
    IF NEW.order_number IS DISTINCT FROM OLD.order_number
       OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
       OR NEW.customer_name IS DISTINCT FROM OLD.customer_name
       OR NEW.customer_phone IS DISTINCT FROM OLD.customer_phone
       OR NEW.order_type IS DISTINCT FROM OLD.order_type
       OR NEW.table_id IS DISTINCT FROM OLD.table_id
       OR NEW.delivery_address IS DISTINCT FROM OLD.delivery_address
       OR NEW.landmark IS DISTINCT FROM OLD.landmark
       OR NEW.delivery_instructions IS DISTINCT FROM OLD.delivery_instructions
       OR NEW.order_note IS DISTINCT FROM OLD.order_note
       OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
       OR NEW.delivery_charge IS DISTINCT FROM OLD.delivery_charge
       OR NEW.tax_amount IS DISTINCT FROM OLD.tax_amount
       OR NEW.total_amount IS DISTINCT FROM OLD.total_amount
       OR NEW.payment_status IS DISTINCT FROM OLD.payment_status THEN
      RAISE EXCEPTION 'Kitchen staff and waiters may only update order status.'
        USING ERRCODE = '42501';
    END IF;

    IF caller_role = 'kitchen_staff'::public.user_role
       AND NEW.status NOT IN ('confirmed', 'preparing', 'ready') THEN
      RAISE EXCEPTION 'Kitchen staff may only transition orders through confirmed, preparing, or ready.'
        USING ERRCODE = '42501';
    END IF;

    IF caller_role = 'waiter'::public.user_role
       AND (OLD.order_type <> 'dine_in' OR NEW.status NOT IN ('confirmed', 'completed')) THEN
      RAISE EXCEPTION 'Waiters may only confirm or complete dine-in orders.'
        USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Insufficient permissions to update orders.'
    USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER trg_orders_enforce_update_permissions
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_order_update_permissions();

-- Automatically record an immutable audit entry whenever an order is created or changes status.
CREATE OR REPLACE FUNCTION public.log_order_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  actor_id uuid;
BEGIN
  -- Ensure actor_id exists in profiles before attributing changed_by
  SELECT p.id INTO actor_id
  FROM public.profiles AS p
  WHERE p.id = auth.uid();

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.order_status_history (order_id, old_status, new_status, changed_by)
    VALUES (NEW.id, NULL, NEW.status, actor_id);
  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.order_status_history (order_id, old_status, new_status, changed_by)
    VALUES (NEW.id, OLD.status, NEW.status, actor_id);
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_orders_log_status_history
  AFTER INSERT OR UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.log_order_status_change();
