-- ============================================================================
-- Migration 0002: Core Tables, Constraints, Foreign Keys, and Indexes
-- Uses numeric(10, 2) for all monetary columns (never floating-point types).
-- ============================================================================

-- 1. User profiles linked 1:1 to auth.users
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text,
  role public.user_role NOT NULL DEFAULT 'customer',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_role ON public.profiles (role);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 2. Menu categories
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  image_url text,
  display_order integer NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_categories_name_nonempty CHECK (char_length(trim(name)) > 0),
  CONSTRAINT chk_categories_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

CREATE INDEX idx_categories_active_order ON public.categories (is_active, display_order);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Menu items
CREATE TABLE public.menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories (id) ON DELETE RESTRICT,
  name text NOT NULL,
  description text,
  image_url text,
  is_vegetarian boolean NOT NULL DEFAULT true,
  is_available boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_menu_items_name_nonempty CHECK (char_length(trim(name)) > 0)
);

CREATE INDEX idx_menu_items_category_id ON public.menu_items (category_id);
CREATE INDEX idx_menu_items_availability ON public.menu_items (is_active, is_available, display_order);

CREATE TRIGGER trg_menu_items_updated_at
  BEFORE UPDATE ON public.menu_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Menu variants (sizes/portions with exact decimal prices)
CREATE TABLE public.menu_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id uuid NOT NULL REFERENCES public.menu_items (id) ON DELETE CASCADE,
  name text NOT NULL,
  price numeric(10, 2) NOT NULL CHECK (price >= 0),
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_menu_variants_name_nonempty CHECK (char_length(trim(name)) > 0),
  CONSTRAINT uq_menu_variants_item_name UNIQUE (menu_item_id, name)
);

CREATE INDEX idx_menu_variants_item_available ON public.menu_variants (menu_item_id, is_available);

CREATE TRIGGER trg_menu_variants_updated_at
  BEFORE UPDATE ON public.menu_variants
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 5. Optional dish addons
CREATE TABLE public.addons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  price numeric(10, 2) NOT NULL CHECK (price >= 0),
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_addons_name_nonempty CHECK (char_length(trim(name)) > 0)
);

CREATE INDEX idx_addons_available ON public.addons (is_available);

CREATE TRIGGER trg_addons_updated_at
  BEFORE UPDATE ON public.addons
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 6. Junction table linking menu items to permitted addons
CREATE TABLE public.menu_item_addons (
  menu_item_id uuid NOT NULL REFERENCES public.menu_items (id) ON DELETE CASCADE,
  addon_id uuid NOT NULL REFERENCES public.addons (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (menu_item_id, addon_id)
);

CREATE INDEX idx_menu_item_addons_addon_id ON public.menu_item_addons (addon_id);

-- 7. Restaurant dining tables & QR tokens
CREATE TABLE public.restaurant_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_number integer NOT NULL UNIQUE CHECK (table_number > 0),
  table_name text NOT NULL,
  qr_token text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_restaurant_tables_name_nonempty CHECK (char_length(trim(table_name)) > 0)
);

CREATE INDEX idx_restaurant_tables_active ON public.restaurant_tables (is_active, table_number);

CREATE TRIGGER trg_restaurant_tables_updated_at
  BEFORE UPDATE ON public.restaurant_tables
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 8. Customer orders (created server-side via trusted Edge Function)
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  customer_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  order_type public.order_type NOT NULL,
  table_id uuid REFERENCES public.restaurant_tables (id) ON DELETE SET NULL,
  delivery_address text,
  landmark text,
  delivery_instructions text,
  order_note text,
  subtotal numeric(10, 2) NOT NULL CHECK (subtotal >= 0),
  delivery_charge numeric(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0),
  tax_amount numeric(10, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount numeric(10, 2) NOT NULL CHECK (total_amount >= 0),
  status public.order_status NOT NULL DEFAULT 'pending',
  payment_status public.payment_status NOT NULL DEFAULT 'unpaid',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_orders_customer_name_nonempty CHECK (char_length(trim(customer_name)) >= 2),
  CONSTRAINT chk_orders_customer_phone_nonempty CHECK (char_length(trim(customer_phone)) >= 10),
  CONSTRAINT chk_orders_total_consistency CHECK (
    total_amount = round(subtotal + delivery_charge + tax_amount, 2)
  ),
  CONSTRAINT chk_orders_delivery_address_required CHECK (
    order_type <> 'home_delivery' OR char_length(trim(coalesce(delivery_address, ''))) >= 5
  )
);

CREATE INDEX idx_orders_status_created ON public.orders (status, created_at DESC);
CREATE INDEX idx_orders_created_at ON public.orders (created_at DESC);
CREATE INDEX idx_orders_customer_id ON public.orders (customer_id, created_at DESC);
CREATE INDEX idx_orders_table_id ON public.orders (table_id) WHERE table_id IS NOT NULL;

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 9. Order line items with immutable price/name snapshots
CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES public.menu_items (id) ON DELETE SET NULL,
  item_name_snapshot text NOT NULL,
  variant_name_snapshot text,
  unit_price_snapshot numeric(10, 2) NOT NULL CHECK (unit_price_snapshot >= 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  line_total numeric(10, 2) NOT NULL CHECK (
    line_total = round(unit_price_snapshot * quantity, 2)
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_order_items_name_snapshot_nonempty CHECK (
    char_length(trim(item_name_snapshot)) > 0
  )
);

CREATE INDEX idx_order_items_order_id ON public.order_items (order_id);
CREATE INDEX idx_order_items_menu_item_id ON public.order_items (menu_item_id)
  WHERE menu_item_id IS NOT NULL;

-- 10. Order status audit trail
CREATE TABLE public.order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  old_status public.order_status,
  new_status public.order_status NOT NULL,
  changed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_order_status_history_order_id
  ON public.order_status_history (order_id, created_at DESC);

-- 11. Table reservations
CREATE TABLE public.reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  phone text NOT NULL,
  reservation_date date NOT NULL,
  reservation_time time NOT NULL,
  guest_count integer NOT NULL CHECK (guest_count > 0 AND guest_count <= 100),
  special_request text,
  status public.reservation_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_reservations_name_nonempty CHECK (char_length(trim(customer_name)) >= 2),
  CONSTRAINT chk_reservations_phone_nonempty CHECK (char_length(trim(phone)) >= 10)
);

CREATE INDEX idx_reservations_date_status ON public.reservations (reservation_date, status);
CREATE INDEX idx_reservations_customer_id ON public.reservations (customer_id)
  WHERE customer_id IS NOT NULL;

CREATE TRIGGER trg_reservations_updated_at
  BEFORE UPDATE ON public.reservations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 12. Dine-in waiter call requests
CREATE TABLE public.waiter_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id uuid NOT NULL REFERENCES public.restaurant_tables (id) ON DELETE CASCADE,
  request_type public.waiter_request_type NOT NULL DEFAULT 'assistance',
  status public.waiter_call_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_waiter_calls_status_created ON public.waiter_calls (status, created_at DESC);
CREATE INDEX idx_waiter_calls_table_id ON public.waiter_calls (table_id);

CREATE TRIGGER trg_waiter_calls_updated_at
  BEFORE UPDATE ON public.waiter_calls
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 13. Singleton restaurant settings table
CREATE TABLE public.restaurant_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton_key = true),
  restaurant_name text NOT NULL DEFAULT 'House of Flavours',
  phone text NOT NULL DEFAULT '78765 59935',
  address text NOT NULL DEFAULT '11/7, Near Delhi Gate, Opposite Hindu Ashram, Nahan, Himachal Pradesh',
  delivery_enabled boolean NOT NULL DEFAULT false,
  takeaway_enabled boolean NOT NULL DEFAULT true,
  dine_in_enabled boolean NOT NULL DEFAULT true,
  delivery_charge numeric(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0),
  tax_enabled boolean NOT NULL DEFAULT false,
  tax_rate_percent numeric(5, 2) NOT NULL DEFAULT 0 CHECK (
    tax_rate_percent >= 0 AND tax_rate_percent <= 100
  ),
  tax_label text NOT NULL DEFAULT 'GST',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_restaurant_settings_updated_at
  BEFORE UPDATE ON public.restaurant_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
