-- Platform owners: always admin, seeded credit grant, protected identity.
-- Keeps existing app_role ('admin'|'user') so current RLS and /admin console stay intact.

CREATE TABLE IF NOT EXISTS public.platform_owners (
  email text PRIMARY KEY,
  credit_grant integer NOT NULL DEFAULT 100000 CHECK (credit_grant >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_owners ENABLE ROW LEVEL SECURITY;

INSERT INTO public.platform_owners (email, credit_grant)
VALUES ('donfrancis89@gmail.com', 100000)
ON CONFLICT (email) DO UPDATE SET credit_grant = EXCLUDED.credit_grant;

CREATE OR REPLACE FUNCTION public.apply_platform_owner(_user_id uuid, _email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
  _grant integer;
  _balance integer;
  _delta integer;
BEGIN
  IF _email IS NULL OR _user_id IS NULL THEN
    RETURN;
  END IF;

  SELECT credit_grant INTO _grant
  FROM public.platform_owners
  WHERE lower(email) = lower(_email);

  IF _grant IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.user_credits (user_id, balance)
  VALUES (_user_id, _grant)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT balance INTO _balance FROM public.user_credits WHERE user_id = _user_id;
  _delta := _grant - COALESCE(_balance, 0);
  IF _delta > 0 THEN
    INSERT INTO public.credit_transactions (user_id, delta, reason, notes)
    VALUES (_user_id, _delta, 'grant', 'Platform owner seed');
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name, full_name)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'display_name',
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    ),
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      NEW.raw_user_meta_data->>'display_name'
    )
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  INSERT INTO public.user_credits (user_id, balance)
  VALUES (NEW.id, 100)
  ON CONFLICT (user_id) DO NOTHING;
  PERFORM public.apply_platform_owner(NEW.id, NEW.email);
  RETURN NEW;
END;
$function$;

SELECT public.apply_platform_owner(u.id, u.email)
FROM auth.users u
WHERE lower(u.email) IN (SELECT lower(email) FROM public.platform_owners);
