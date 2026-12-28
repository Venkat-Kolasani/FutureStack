\set ON_ERROR_STOP on
BEGIN;
SET LOCAL ROLE service_role;

DO $$
DECLARE
    owner_id uuid := gen_random_uuid();
    hackathon_id uuid := gen_random_uuid();
    workspace_id uuid := gen_random_uuid();
    test_idea_id uuid := gen_random_uuid();
    vote record;
    index_name text;
BEGIN
    IF has_function_privilege('anon', 'public.remove_idea_vote(uuid,uuid,uuid)', 'EXECUTE')
        OR has_function_privilege('authenticated', 'public.remove_idea_vote(uuid,uuid,uuid)', 'EXECUTE')
        OR NOT has_function_privilege('service_role', 'public.remove_idea_vote(uuid,uuid,uuid)', 'EXECUTE') THEN
        RAISE EXCEPTION 'Unexpected vote-removal RPC grants';
    END IF;

    INSERT INTO public.users (id, clerk_id) VALUES (owner_id, 'drift-owner-' || owner_id);
    INSERT INTO public.opportunities (id, user_id, title, category, status)
    VALUES (hackathon_id, owner_id, 'Drift regression', 'hackathon', 'applied');
    INSERT INTO public.hackathon_teams (id, opportunity_id, user_id, name)
    VALUES (workspace_id, hackathon_id, owner_id, 'Drift regression workspace');
    INSERT INTO public.brainstorm_ideas (id, team_id, title, vote_count)
    VALUES (test_idea_id, workspace_id, 'Drift regression idea', 1);
    INSERT INTO public.idea_votes (idea_id, user_id) VALUES (test_idea_id, owner_id);

    IF EXISTS (SELECT 1 FROM public.remove_idea_vote(test_idea_id, gen_random_uuid(), owner_id))
        OR NOT EXISTS (SELECT 1 FROM public.idea_votes WHERE idea_id = test_idea_id AND user_id = owner_id) THEN
        RAISE EXCEPTION 'Wrong-team removal affected the vote';
    END IF;
    SELECT * INTO STRICT vote FROM public.remove_idea_vote(test_idea_id, workspace_id, owner_id);
    IF (vote.idea_id, vote.vote_count, vote.removed) IS DISTINCT FROM (test_idea_id, 0, true) THEN
        RAISE EXCEPTION 'Vote removal did not decrement the count';
    END IF;
    SELECT * INTO STRICT vote FROM public.remove_idea_vote(test_idea_id, workspace_id, owner_id);
    IF (vote.vote_count, vote.removed) IS DISTINCT FROM (0, false) THEN
        RAISE EXCEPTION 'Repeated vote removal changed the count';
    END IF;

    BEGIN
        UPDATE public.brainstorm_ideas SET vote_count = -1 WHERE id = test_idea_id;
        RAISE EXCEPTION 'Negative vote count was accepted';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;

    INSERT INTO public.user_ai_settings
        (user_id, provider, model, api_key_ciphertext, api_key_iv, api_key_auth_tag)
    VALUES (owner_id, 'gemini', 'model-a', 'fixture', 'fixture', 'fixture');
    INSERT INTO public.user_ai_settings
        (user_id, provider, model, api_key_ciphertext, api_key_iv, api_key_auth_tag)
    VALUES (owner_id, 'ollama', 'model-b', 'updated', 'fixture', 'fixture')
    ON CONFLICT (user_id) DO UPDATE
    SET provider = EXCLUDED.provider, model = EXCLUDED.model, api_key_ciphertext = EXCLUDED.api_key_ciphertext;

    IF (SELECT count(*) FROM public.user_ai_settings WHERE user_id = owner_id) <> 1
        OR NOT EXISTS (SELECT 1 FROM public.user_ai_settings WHERE user_id = owner_id
            AND provider = 'ollama' AND model = 'model-b' AND api_key_ciphertext = 'updated') THEN
        RAISE EXCEPTION 'Per-user AI settings upsert did not replace the saved settings';
    END IF;
    BEGIN
        UPDATE public.user_ai_settings SET provider = 'groq' WHERE user_id = owner_id;
        RAISE EXCEPTION 'Unsupported AI provider was accepted';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;

    IF pg_get_indexdef('public.idx_notification_jobs_dead'::regclass)
        NOT LIKE '%(updated_at DESC) WHERE (state = %' THEN
        RAISE EXCEPTION 'Dead-job index does not match the admin sort order';
    END IF;

    FOREACH index_name IN ARRAY ARRAY[
        'idx_users_clerk_id', 'idx_hackathon_teams_opportunity_id', 'idx_user_profiles_user_id',
        'idx_interview_prep_opportunity_id', 'idx_share_links_token_hash'
    ] LOOP
        IF to_regclass('public.' || index_name) IS NOT NULL THEN
            RAISE EXCEPTION 'Duplicate index still exists: %', index_name;
        END IF;
    END LOOP;
    FOREACH index_name IN ARRAY ARRAY[
        'users_clerk_id_key', 'hackathon_teams_opportunity_id_key',
        'interview_prep_opportunity_id_key', 'share_links_token_hash_key'
    ] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_index
            WHERE indexrelid = to_regclass('public.' || index_name) AND indisunique AND indisvalid) THEN
            RAISE EXCEPTION 'Expected unique index is missing: %', index_name;
        END IF;
    END LOOP;
    IF to_regclass('public.user_profiles') IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM pg_index
        WHERE indexrelid = to_regclass('public.user_profiles_user_id_key') AND indisunique AND indisvalid
    ) THEN
        RAISE EXCEPTION 'Expected legacy user profile unique index is missing';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_index WHERE indexrelid = 'public.idx_share_links_active_token_hash'::regclass
        AND indpred IS NOT NULL AND indisvalid) THEN
        RAISE EXCEPTION 'Expected active-share partial index is missing';
    END IF;
END;
$$;

ROLLBACK;
\echo schema drift regression passed
