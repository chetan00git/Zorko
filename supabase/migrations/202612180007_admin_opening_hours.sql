-- ============================================================================
-- Migration 0007: Opening Hours & Singleton Restaurant Settings Guard
-- Safe additive migration: preserves all existing settings and data.
-- ============================================================================

ALTER TABLE public.restaurant_settings
  ADD COLUMN IF NOT EXISTS opening_hours jsonb NOT NULL DEFAULT '{
    "monday": { "open": "10:00", "close": "22:00", "closed": false },
    "tuesday": { "open": "10:00", "close": "22:00", "closed": false },
    "wednesday": { "open": "10:00", "close": "22:00", "closed": false },
    "thursday": { "open": "10:00", "close": "22:00", "closed": false },
    "friday": { "open": "10:00", "close": "22:00", "closed": false },
    "saturday": { "open": "10:00", "close": "22:00", "closed": false },
    "sunday": { "open": "10:00", "close": "22:00", "closed": false }
  }'::jsonb;

-- Guarantee a default singleton row exists on fresh deployments without
-- modifying any existing configuration values.
INSERT INTO public.restaurant_settings (singleton_key)
VALUES (true)
ON CONFLICT (singleton_key) DO NOTHING;
