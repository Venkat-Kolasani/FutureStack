\set ON_ERROR_STOP on
BEGIN;
SET LOCAL ROLE service_role;

DO $$
DECLARE
    owner_id uuid := gen_random_uuid();
    invitee_id uuid := gen_random_uuid();
    hackathon_id uuid := gen_random_uuid();
    workspace_id uuid := gen_random_uuid();
    editor_token text := repeat('a', 64);
    viewer_token text := repeat('b', 64);
    expired_token text := repeat('c', 64);
    redeemed record;
BEGIN
    INSERT INTO public.users (id, clerk_id)
    VALUES (owner_id, 'owner-' || owner_id), (invitee_id, 'invitee-' || invitee_id);
    INSERT INTO public.opportunities (id, user_id, title, category, status)
    VALUES (hackathon_id, owner_id, 'Invite regression', 'hackathon', 'applied');
    INSERT INTO public.hackathon_teams (id, opportunity_id, user_id, name)
    VALUES (workspace_id, hackathon_id, owner_id, 'Regression workspace');
    INSERT INTO public.team_invites (team_id, token_hash, role, invited_by, created_at, expires_at)
    VALUES
        (workspace_id, editor_token, 'editor', owner_id, now(), now() + interval '1 day'),
        (workspace_id, viewer_token, 'viewer', owner_id, now(), now() + interval '1 day'),
        (workspace_id, expired_token, 'editor', owner_id, now() - interval '2 days', now() - interval '1 day');

    SELECT * INTO STRICT redeemed FROM public.accept_team_invite(editor_token, invitee_id);
    IF (redeemed.team_id, redeemed.opportunity_id, redeemed.role)
            IS DISTINCT FROM (workspace_id, hackathon_id, 'editor'::text) THEN
        RAISE EXCEPTION 'A valid editor invite did not return the workspace and role';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.team_memberships
        WHERE team_id = workspace_id AND user_id = invitee_id AND role = 'editor'
    ) OR NOT EXISTS (
        SELECT 1 FROM public.team_invites
        WHERE token_hash = editor_token AND accepted_by = invitee_id AND accepted_at IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Redemption did not record the membership and consume the invite';
    END IF;
    IF EXISTS (SELECT 1 FROM public.accept_team_invite(editor_token, owner_id)) THEN
        RAISE EXCEPTION 'A consumed invite was accepted a second time';
    END IF;

    SELECT * INTO STRICT redeemed FROM public.accept_team_invite(viewer_token, owner_id);
    IF redeemed.role IS DISTINCT FROM 'owner' THEN
        RAISE EXCEPTION 'An invite downgraded the workspace owner';
    END IF;
    IF EXISTS (SELECT 1 FROM public.accept_team_invite(expired_token, invitee_id)) THEN
        RAISE EXCEPTION 'An expired invite was accepted';
    END IF;
END;
$$;

ROLLBACK;
\echo accept_team_invite regression passed
