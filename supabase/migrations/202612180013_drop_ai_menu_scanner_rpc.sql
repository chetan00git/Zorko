-- ============================================================================
-- Migration 0013: Remove AI Menu Scanner RPC after feature removal
-- Preserves all categories, menu_items, and menu_variants data intact.
-- ============================================================================

DROP FUNCTION IF EXISTS public.import_scanned_menu_for_admin(jsonb);
