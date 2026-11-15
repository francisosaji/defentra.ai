REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;

REVOKE EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.consume_admin_invite() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.consume_admin_invite() FROM anon;
REVOKE EXECUTE ON FUNCTION public.consume_admin_invite() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.consume_admin_invite() TO service_role;