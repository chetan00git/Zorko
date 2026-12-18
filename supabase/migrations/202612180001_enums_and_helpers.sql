-- ============================================================================
-- Migration 0001: Domain Enums and Shared Trigger Functions
-- House of Flavours — Nahan, Himachal Pradesh
-- ============================================================================

CREATE TYPE public.user_role AS ENUM (
  'customer',
  'admin',
  'manager',
  'kitchen_staff',
  'waiter'
);

CREATE TYPE public.order_type AS ENUM (
  'dine_in',
  'takeaway',
  'home_delivery'
);

CREATE TYPE public.order_status AS ENUM (
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
  'completed',
  'cancelled'
);

CREATE TYPE public.payment_status AS ENUM (
  'unpaid',
  'pending',
  'paid',
  'refunded',
  'failed'
);

CREATE TYPE public.reservation_status AS ENUM (
  'pending',
  'confirmed',
  'seated',
  'completed',
  'cancelled'
);

CREATE TYPE public.waiter_request_type AS ENUM (
  'assistance',
  'water',
  'bill',
  'cutlery',
  'other'
);

CREATE TYPE public.waiter_call_status AS ENUM (
  'pending',
  'acknowledged',
  'resolved',
  'cancelled'
);

-- Shared trigger function to automatically maintain updated_at timestamps.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
