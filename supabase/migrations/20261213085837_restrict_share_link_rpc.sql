ALTER FUNCTION public.serve_public_share_link(UUID) SECURITY INVOKER;
REVOKE EXECUTE ON FUNCTION public.serve_public_share_link(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.serve_public_share_link(UUID) TO service_role;
