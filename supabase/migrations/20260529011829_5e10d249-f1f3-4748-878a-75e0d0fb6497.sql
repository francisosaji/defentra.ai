
-- 1) Grant admin role to donfrancis89@gmail.com (if user exists)
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role FROM auth.users WHERE email = 'donfrancis89@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

-- 2) Admin oversight RLS policies (additive; non-admins unaffected)
CREATE POLICY "Admins view all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update all profiles" ON public.profiles
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins view all credits" ON public.user_credits
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins view all transactions" ON public.credit_transactions
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins view all scans" ON public.scans
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete any scan" ON public.scans
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins view all roles" ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete roles" ON public.user_roles
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 3) Admin invites table
CREATE TABLE public.admin_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  invited_by uuid NOT NULL,
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  status text NOT NULL DEFAULT 'pending', -- pending | accepted | revoked
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  accepted_user_id uuid
);
CREATE UNIQUE INDEX admin_invites_email_pending_idx ON public.admin_invites (lower(email)) WHERE status = 'pending';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_invites TO authenticated;
GRANT ALL ON public.admin_invites TO service_role;

ALTER TABLE public.admin_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view invites" ON public.admin_invites
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins create invites" ON public.admin_invites
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') AND invited_by = auth.uid());
CREATE POLICY "Admins update invites" ON public.admin_invites
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete invites" ON public.admin_invites
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 4) Auto-grant admin on signup if a pending invite matches the email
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

-- 5) Admin function to adjust credits (records a transaction; trigger updates balance)
CREATE OR REPLACE FUNCTION public.admin_adjust_credits(
  _target_user uuid,
  _delta integer,
  _reason text DEFAULT 'Admin adjustment'
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _new_balance integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = 'insufficient_privilege';
  END IF;

  INSERT INTO public.credit_transactions (user_id, delta, reason, notes)
  VALUES (_target_user, _delta, CASE WHEN _delta >= 0 THEN 'grant'::credit_tx_reason ELSE 'adjustment'::credit_tx_reason END, _reason);

  SELECT balance INTO _new_balance FROM public.user_credits WHERE user_id = _target_user;
  RETURN COALESCE(_new_balance, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) TO authenticated;
