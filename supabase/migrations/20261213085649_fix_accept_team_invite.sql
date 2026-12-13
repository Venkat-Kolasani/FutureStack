CREATE OR REPLACE FUNCTION public.accept_team_invite(
    p_token_hash TEXT,
    p_user_id UUID
)
RETURNS TABLE (
    team_id UUID,
    opportunity_id UUID,
    role TEXT
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    invite_row public.team_invites%ROWTYPE;
BEGIN
    SELECT *
    INTO invite_row
    FROM public.team_invites
    WHERE token_hash = p_token_hash
      AND accepted_at IS NULL
      AND expires_at > NOW()
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    INSERT INTO public.team_memberships (team_id, user_id, role, invited_by)
    VALUES (invite_row.team_id, p_user_id, invite_row.role, invite_row.invited_by)
    ON CONFLICT ON CONSTRAINT team_memberships_pkey DO UPDATE
    SET role = CASE
            WHEN public.team_memberships.role = 'owner' THEN public.team_memberships.role
            ELSE EXCLUDED.role
        END,
        invited_by = EXCLUDED.invited_by,
        accepted_at = NOW();

    UPDATE public.team_invites
    SET accepted_at = NOW(),
        accepted_by = p_user_id
    WHERE id = invite_row.id;

    RETURN QUERY
    SELECT invite_row.team_id, team.opportunity_id, membership.role
    FROM public.hackathon_teams AS team
    JOIN public.team_memberships AS membership
        ON membership.team_id = team.id
       AND membership.user_id = p_user_id
    WHERE team.id = invite_row.team_id;
END;
$$;
