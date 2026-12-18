-- ============================================================================
-- Migration 0008: Rate Limiting Store, Atomic Rate-Limit RPC & Strict RLS Hardening
-- ============================================================================

-- 1. Rate-limit state table locked down exclusively to server-side Edge Functions
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  bucket_key text PRIMARY KEY CHECK (char_length(bucket_key) BETWEEN 3 AND 160),
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_window_started
  ON public.api_rate_limits (window_started_at);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.api_rate_limits FROM PUBLIC, anon, authenticated;

-- 2. Atomic, parameterized fixed-window rate limiter callable ONLY by service_role
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_bucket_key text,
  p_max_requests integer,
  p_window_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := now();
  v_count integer;
  v_window_start timestamptz;
  v_window_end timestamptz;
  v_retry_after integer;
BEGIN
  IF p_bucket_key IS NULL OR char_length(trim(p_bucket_key)) < 3 THEN
    RAISE EXCEPTION 'Invalid rate limit bucket key.' USING ERRCODE = 'P0001';
  END IF;

  IF p_max_requests IS NULL OR p_max_requests < 1 OR p_window_seconds IS NULL OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'Rate limit window parameters must be positive integers.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.api_rate_limits (bucket_key, request_count, window_started_at, updated_at)
  VALUES (p_bucket_key, 0, v_now, v_now)
  ON CONFLICT (bucket_key) DO NOTHING;

  SELECT rl.request_count, rl.window_started_at
  INTO v_count, v_window_start
  FROM public.api_rate_limits AS rl
  WHERE rl.bucket_key = p_bucket_key
  FOR UPDATE;

  v_window_end := v_window_start + make_interval(secs => p_window_seconds);

  IF v_window_end <= v_now THEN
    v_count := 1;
    v_window_start := v_now;

    UPDATE public.api_rate_limits
    SET
      request_count = v_count,
      window_started_at = v_window_start,
      updated_at = v_now
    WHERE bucket_key = p_bucket_key;

    RETURN jsonb_build_object(
      'allowed', true,
      'remaining', GREATEST(0, p_max_requests - v_count),
      'retry_after_seconds', 0
    );
  END IF;

  IF v_count >= p_max_requests THEN
    v_retry_after := GREATEST(1, ceil(extract(epoch FROM (v_window_end - v_now)))::integer);
    RETURN jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'retry_after_seconds', v_retry_after
    );
  END IF;

  v_count := v_count + 1;
  UPDATE public.api_rate_limits
  SET
    request_count = v_count,
    updated_at = v_now
  WHERE bucket_key = p_bucket_key;

  RETURN jsonb_build_object(
    'allowed', true,
    'remaining', GREATEST(0, p_max_requests - v_count),
    'retry_after_seconds', 0
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO service_role;

-- 3. Tighten reservations INSERT RLS:
-- Anonymous guests submit reservations through the Zod-validated, rate-limited
-- `create-reservation` Edge Function; authenticated users can insert only for themselves.
DROP POLICY IF EXISTS "Visitors can submit pending reservation requests" ON public.reservations;
DROP POLICY IF EXISTS "Authenticated users can create their own pending reservations" ON public.reservations;

CREATE POLICY "Authenticated users can create their own pending reservations"
  ON public.reservations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    status = 'pending'
    AND customer_id = auth.uid()
  );
