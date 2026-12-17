\set ON_ERROR_STOP on
BEGIN;

DO $$
BEGIN
    IF has_function_privilege('anon', 'public.serve_public_share_link(uuid)', 'EXECUTE')
        OR has_function_privilege('authenticated', 'public.serve_public_share_link(uuid)', 'EXECUTE')
        OR NOT has_function_privilege('service_role', 'public.serve_public_share_link(uuid)', 'EXECUTE') THEN
        RAISE EXCEPTION 'Only the API service role should be able to execute the share RPC';
    END IF;
END;
$$;

SET LOCAL ROLE service_role;

DO $$
DECLARE
    owner_id uuid := gen_random_uuid();
    share_id uuid := gen_random_uuid();
    expired_share_id uuid := gen_random_uuid();
    served public.share_links%ROWTYPE;
BEGIN
    INSERT INTO public.users (id, clerk_id) VALUES (owner_id, 'share-owner-' || owner_id);
    INSERT INTO public.share_links (id, user_id, token_hash, snapshot, expires_at)
    VALUES
        (share_id, owner_id, share_id::text, '{"example":true}', now() + interval '1 day'),
        (expired_share_id, owner_id, expired_share_id::text, '{}', now() - interval '1 day');

    SELECT * INTO STRICT served FROM public.serve_public_share_link(share_id);
    IF (served.id, served.view_count, served.snapshot)
        IS DISTINCT FROM (share_id, 1, '{"example":true}'::jsonb) THEN
        RAISE EXCEPTION 'The API could not serve and count an active share';
    END IF;

    UPDATE public.share_links SET is_active = false WHERE id = share_id;
    IF EXISTS (SELECT 1 FROM public.serve_public_share_link(share_id))
        OR EXISTS (SELECT 1 FROM public.serve_public_share_link(expired_share_id)) THEN
        RAISE EXCEPTION 'The RPC served a revoked or expired share';
    END IF;
END;
$$;

ROLLBACK;
\echo share link serving regression passed
