CREATE OR REPLACE FUNCTION public.remove_idea_vote(
    p_idea_id UUID,
    p_team_id UUID,
    p_user_id UUID
)
RETURNS TABLE (idea_id UUID, vote_count INTEGER, removed BOOLEAN)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    deleted_rows INTEGER;
BEGIN
    DELETE FROM public.idea_votes AS vote
    USING public.brainstorm_ideas AS idea
    WHERE vote.idea_id = p_idea_id
      AND vote.user_id = p_user_id
      AND idea.id = vote.idea_id
      AND idea.team_id = p_team_id;

    GET DIAGNOSTICS deleted_rows = ROW_COUNT;

    IF deleted_rows > 0 THEN
        RETURN QUERY
        UPDATE public.brainstorm_ideas AS idea
        SET vote_count = GREATEST(idea.vote_count - 1, 0)
        WHERE idea.id = p_idea_id AND idea.team_id = p_team_id
        RETURNING idea.id, idea.vote_count, TRUE;
    ELSE
        RETURN QUERY
        SELECT idea.id, idea.vote_count, FALSE
        FROM public.brainstorm_ideas AS idea
        WHERE idea.id = p_idea_id AND idea.team_id = p_team_id;
    END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.remove_idea_vote(UUID, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_idea_vote(UUID, UUID, UUID) TO service_role;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.brainstorm_ideas'::regclass
          AND conname = 'brainstorm_ideas_vote_count_nonnegative'
    ) THEN
        ALTER TABLE public.brainstorm_ideas
            ADD CONSTRAINT brainstorm_ideas_vote_count_nonnegative
            CHECK (vote_count >= 0) NOT VALID;
    END IF;
END;
$$;

UPDATE public.brainstorm_ideas
SET vote_count = 0
WHERE vote_count < 0;

ALTER TABLE public.brainstorm_ideas
    VALIDATE CONSTRAINT brainstorm_ideas_vote_count_nonnegative;

DROP INDEX IF EXISTS public.idx_notification_jobs_dead;
CREATE INDEX idx_notification_jobs_dead
    ON public.notification_jobs (updated_at DESC)
    WHERE state = 'dead';

DO $$
BEGIN
    LOCK TABLE public.user_ai_settings IN ACCESS EXCLUSIVE MODE;

    IF EXISTS (SELECT 1 FROM public.user_ai_settings GROUP BY user_id HAVING COUNT(*) > 1) THEN
        RAISE EXCEPTION 'Cannot restore single-row AI settings: some users have multiple saved providers';
    END IF;
    IF EXISTS (SELECT 1 FROM public.user_ai_settings WHERE provider NOT IN ('gemini', 'ollama')) THEN
        RAISE EXCEPTION 'Cannot restore the AI provider constraint: unsupported saved providers exist';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.user_ai_settings'::regclass
          AND contype = 'p'
          AND pg_get_constraintdef(oid) = 'PRIMARY KEY (user_id)'
    ) THEN
        ALTER TABLE public.user_ai_settings
            DROP CONSTRAINT IF EXISTS user_ai_settings_pkey,
            ADD CONSTRAINT user_ai_settings_pkey PRIMARY KEY (user_id);
    END IF;

    ALTER TABLE public.user_ai_settings
        DROP CONSTRAINT IF EXISTS user_ai_settings_provider_check,
        ADD CONSTRAINT user_ai_settings_provider_check CHECK (provider IN ('gemini', 'ollama'));
END;
$$;

DROP INDEX IF EXISTS public.idx_users_clerk_id,
    public.idx_hackathon_teams_opportunity_id,
    public.idx_user_profiles_user_id,
    public.idx_interview_prep_opportunity_id,
    public.idx_share_links_token_hash;
