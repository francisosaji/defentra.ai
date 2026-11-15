-- Remove admin from hostnetsystems@gmail.com. Keep the user account as a normal user.
DELETE FROM public.user_roles ur
USING auth.users u
WHERE ur.user_id = u.id
  AND ur.role = 'admin'
  AND lower(u.email) = 'hostnetsystems@gmail.com';

UPDATE public.admin_invites
SET status = 'revoked'
WHERE lower(email) = 'hostnetsystems@gmail.com'
  AND status = 'pending';

CREATE OR REPLACE FUNCTION public.prevent_blocked_admin_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _email text;
BEGIN
  IF NEW.role <> 'admin' THEN
    RETURN NEW;
  END IF;
  SELECT lower(email) INTO _email FROM auth.users WHERE id = NEW.user_id;
  IF _email = 'hostnetsystems@gmail.com' THEN
    RAISE EXCEPTION 'This account cannot be granted admin access';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_blocked_admin_role ON public.user_roles;
CREATE TRIGGER trg_prevent_blocked_admin_role
BEFORE INSERT OR UPDATE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.prevent_blocked_admin_role();

CREATE OR REPLACE FUNCTION public.consume_admin_invite()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _invite_id uuid;
BEGIN
  IF lower(coalesce(NEW.email, '')) = 'hostnetsystems@gmail.com' THEN
    UPDATE public.admin_invites
       SET status = 'revoked'
     WHERE lower(email) = 'hostnetsystems@gmail.com' AND status = 'pending';
    RETURN NEW;
  END IF;

  SELECT id INTO _invite_id
    FROM public.admin_invites
   WHERE lower(email) = lower(NEW.email) AND status = 'pending'
   LIMIT 1;
  IF _invite_id IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
      ON CONFLICT (user_id, role) DO NOTHING;
    UPDATE public.admin_invites
       SET status = 'accepted', accepted_at = now(), accepted_user_id = NEW.id
     WHERE id = _invite_id;
  END IF;
  RETURN NEW;
END;
$$;
