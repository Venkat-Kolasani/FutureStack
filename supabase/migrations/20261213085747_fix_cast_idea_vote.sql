CREATE OR REPLACE FUNCTION public.cast_idea_vote(
    p_idea_id UUID,
    p_team_id UUID,
    p_user_id UUID
)
RETURNS TABLE (idea_id UUID, vote_count INTEGER, created BOOLEAN)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    inserted_rows INTEGER;
BEGIN
    INSERT INTO public.idea_votes (idea_id, user_id)
    SELECT p_idea_id, p_user_id
    WHERE EXISTS (
        SELECT 1
        FROM public.brainstorm_ideas
        WHERE id = p_idea_id AND team_id = p_team_id
    )
    ON CONFLICT ON CONSTRAINT idea_votes_pkey DO NOTHING;

    GET DIAGNOSTICS inserted_rows = ROW_COUNT;

    IF inserted_rows > 0 THEN
        RETURN QUERY
        UPDATE public.brainstorm_ideas AS idea
        SET vote_count = idea.vote_count + 1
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
