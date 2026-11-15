DROP POLICY IF EXISTS "Admins view abuse reports" ON public.abuse_reports;
DROP POLICY IF EXISTS "Admins update abuse reports" ON public.abuse_reports;
DROP POLICY IF EXISTS "Admins delete abuse reports" ON public.abuse_reports;

DROP POLICY IF EXISTS "Admins update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins view all profiles" ON public.profiles;

DROP POLICY IF EXISTS "Admins view all scans" ON public.scans;
DROP POLICY IF EXISTS "Admins delete any scan" ON public.scans;

DROP POLICY IF EXISTS "Admins view all credits" ON public.user_credits;
DROP POLICY IF EXISTS "Admins view all transactions" ON public.credit_transactions;
DROP POLICY IF EXISTS "Admins view all subscriptions" ON public.subscriptions;

DROP POLICY IF EXISTS "Admins view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins delete roles" ON public.user_roles;

DROP POLICY IF EXISTS "Admins view invites" ON public.admin_invites;
DROP POLICY IF EXISTS "Admins create invites" ON public.admin_invites;
DROP POLICY IF EXISTS "Admins update invites" ON public.admin_invites;
DROP POLICY IF EXISTS "Admins delete invites" ON public.admin_invites;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;