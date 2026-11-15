-- Pending admin invites grant the admin role on first signup.

CREATE UNIQUE INDEX IF NOT EXISTS admin_invites_email_pending_idx
  ON public.admin_invites (lower(email))
  WHERE status = 'pending';

CREATE OR REPLACE FUNCTION public.consume_admin_invite()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _invite_id uuid;
BEGIN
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

DROP TRIGGER IF EXISTS on_auth_user_created_consume_invite ON auth.users;
CREATE TRIGGER on_auth_user_created_consume_invite
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.consume_admin_invite();
