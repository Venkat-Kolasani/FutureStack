CREATE TABLE public.user_api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    key_prefix TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    scopes TEXT[] NOT NULL DEFAULT ARRAY['all']::TEXT[],
    last_used_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX user_api_keys_user_created_idx ON public.user_api_keys (user_id, created_at DESC);
CREATE INDEX user_api_keys_active_hash_idx ON public.user_api_keys (key_hash) WHERE revoked_at IS NULL;

ALTER TABLE public.user_api_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.user_api_keys FROM anon, authenticated;
