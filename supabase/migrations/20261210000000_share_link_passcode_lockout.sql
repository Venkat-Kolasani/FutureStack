-- Per-link passcode lockout. The verify endpoint's per-IP rate limit does not stop
-- guessing spread across many IPs, so the link itself counts wrong passcodes and
-- locks for a while once the limit is reached.

ALTER TABLE share_links
  ADD COLUMN IF NOT EXISTS failed_passcode_attempts INTEGER NOT NULL DEFAULT 0
    CHECK (failed_passcode_attempts >= 0),
  ADD COLUMN IF NOT EXISTS passcode_locked_until TIMESTAMPTZ;

-- Atomic so concurrent wrong guesses cannot skip past the limit.
CREATE OR REPLACE FUNCTION record_share_passcode_failure(
  p_share_id uuid,
  p_max_attempts integer,
  p_lock_seconds integer
)
RETURNS timestamptz
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE share_links
  SET failed_passcode_attempts = CASE
        WHEN failed_passcode_attempts + 1 >= p_max_attempts THEN 0
        ELSE failed_passcode_attempts + 1
      END,
      passcode_locked_until = CASE
        WHEN failed_passcode_attempts + 1 >= p_max_attempts THEN NOW() + make_interval(secs => p_lock_seconds)
        ELSE passcode_locked_until
      END,
      updated_at = NOW()
  WHERE id = p_share_id
  RETURNING passcode_locked_until;
$$;

-- Both share RPCs are SECURITY DEFINER and return share rows; only the API may call them.
REVOKE ALL ON FUNCTION public.record_share_passcode_failure(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_share_passcode_failure(uuid, integer, integer) TO service_role;
REVOKE ALL ON FUNCTION public.serve_public_share_link(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.serve_public_share_link(uuid) TO service_role;
