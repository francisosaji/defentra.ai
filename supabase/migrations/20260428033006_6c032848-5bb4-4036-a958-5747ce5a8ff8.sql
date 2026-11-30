
-- Update default new-user grant to 10 credits
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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
  INSERT INTO public.user_credits (user_id, balance) VALUES (NEW.id, 10);
  RETURN NEW;
END;
$function$;

-- Backfill existing users who still have the old default of 5 (and never spent)
UPDATE public.user_credits SET balance = 10 WHERE balance = 5;

-- Compute cost for a scan
CREATE OR REPLACE FUNCTION public.scan_cost(_target_type target_type, _depth scan_depth)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE _target_type
    WHEN 'network' THEN CASE _depth WHEN 'quick' THEN 5 WHEN 'standard' THEN 15 WHEN 'deep' THEN 50 END
    WHEN 'email'   THEN CASE _depth WHEN 'quick' THEN 1 WHEN 'standard' THEN 2  WHEN 'deep' THEN 5  END
    ELSE                CASE _depth WHEN 'quick' THEN 1 WHEN 'standard' THEN 3  WHEN 'deep' THEN 10 END
  END;
$$;

-- Enforce credit balance at scan creation and deduct atomically
CREATE OR REPLACE FUNCTION public.enforce_scan_credits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _cost integer;
  _balance integer;
BEGIN
  _cost := public.scan_cost(NEW.target_type, NEW.depth);
  SELECT balance INTO _balance FROM public.user_credits WHERE user_id = NEW.user_id FOR UPDATE;
  IF _balance IS NULL OR _balance < _cost THEN
    RAISE EXCEPTION 'INSUFFICIENT_CREDITS: You need % credits but have %.', _cost, COALESCE(_balance, 0)
      USING ERRCODE = 'check_violation';
  END IF;

  -- Record deduction (trigger apply_credit_transaction will update user_credits)
  INSERT INTO public.credit_transactions (user_id, delta, reason, scan_id, notes)
  VALUES (NEW.user_id, -_cost, 'scan_deduction', NEW.id, 'Scan ' || NEW.target_type || ' / ' || NEW.depth);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_scan_credits ON public.scans;
CREATE TRIGGER trg_enforce_scan_credits
BEFORE INSERT ON public.scans
FOR EACH ROW EXECUTE FUNCTION public.enforce_scan_credits();

-- Ensure apply_credit_transaction trigger exists on credit_transactions
DROP TRIGGER IF EXISTS trg_apply_credit_transaction ON public.credit_transactions;
CREATE TRIGGER trg_apply_credit_transaction
AFTER INSERT ON public.credit_transactions
FOR EACH ROW EXECUTE FUNCTION public.apply_credit_transaction();
