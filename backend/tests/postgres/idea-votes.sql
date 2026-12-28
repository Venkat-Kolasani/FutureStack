\set ON_ERROR_STOP on
BEGIN;
SET LOCAL ROLE service_role;

DO $$
DECLARE
    owner_id uuid := gen_random_uuid();
    hackathon_id uuid := gen_random_uuid();
    workspace_id uuid := gen_random_uuid();
    other_workspace_id uuid := gen_random_uuid();
    test_idea_id uuid := gen_random_uuid();
    vote record;
BEGIN
    INSERT INTO public.users (id, clerk_id) VALUES (owner_id, 'vote-owner-' || owner_id);
    INSERT INTO public.opportunities (id, user_id, title, category, status)
    VALUES (hackathon_id, owner_id, 'Voting regression', 'hackathon', 'applied');
    INSERT INTO public.hackathon_teams (id, opportunity_id, user_id, name)
    VALUES (workspace_id, hackathon_id, owner_id, 'Regression workspace');
    INSERT INTO public.brainstorm_ideas (id, team_id, title)
    VALUES (test_idea_id, workspace_id, 'Regression idea');

    IF EXISTS (SELECT 1 FROM public.cast_idea_vote(test_idea_id, other_workspace_id, owner_id)) THEN
        RAISE EXCEPTION 'An idea accepted a vote from the wrong workspace';
    END IF;
    SELECT * INTO STRICT vote FROM public.cast_idea_vote(test_idea_id, workspace_id, owner_id);
    IF (vote.idea_id, vote.vote_count, vote.created) IS DISTINCT FROM (test_idea_id, 1, true) THEN
        RAISE EXCEPTION 'The first vote did not increment the count';
    END IF;
    SELECT * INTO STRICT vote FROM public.cast_idea_vote(test_idea_id, workspace_id, owner_id);
    IF (vote.vote_count, vote.created) IS DISTINCT FROM (1, false) THEN
        RAISE EXCEPTION 'A duplicate vote changed the count';
    END IF;
    IF EXISTS (SELECT 1 FROM public.remove_idea_vote(test_idea_id, other_workspace_id, owner_id)) THEN
        RAISE EXCEPTION 'An idea removed a vote from the wrong workspace';
    END IF;
    SELECT * INTO STRICT vote FROM public.remove_idea_vote(test_idea_id, workspace_id, owner_id);
    IF (vote.vote_count, vote.removed) IS DISTINCT FROM (0, true) THEN
        RAISE EXCEPTION 'Vote removal did not decrement the count';
    END IF;
    SELECT * INTO STRICT vote FROM public.remove_idea_vote(test_idea_id, workspace_id, owner_id);
    IF (vote.vote_count, vote.removed) IS DISTINCT FROM (0, false) THEN
        RAISE EXCEPTION 'Repeated removal changed the count';
    END IF;
END;
$$;

ROLLBACK;
\echo idea voting regression passed
