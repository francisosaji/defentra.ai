-- Lock down SECURITY DEFINER helper functions: revoke EXECUTE from PUBLIC and authenticated.
-- These functions are used by RLS policies and triggers, which run with the function owner's
-- privileges regardless of the caller's EXECUTE grants.

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.scan_cost(target_type, scan_depth) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_scan_credits() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.apply_credit_transaction() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Re-assert search_path on every SECURITY DEFINER function defensively.
ALTER FUNCTION public.has_role(uuid, app_role) SET search_path = public;
ALTER FUNCTION public.scan_cost(target_type, scan_depth) SET search_path = public;
ALTER FUNCTION public.enforce_scan_credits() SET search_path = public;
ALTER FUNCTION public.apply_credit_transaction() SET search_path = public;
ALTER FUNCTION public.handle_new_user() SET search_path = public;