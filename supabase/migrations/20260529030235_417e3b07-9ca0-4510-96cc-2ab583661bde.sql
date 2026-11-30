CREATE POLICY "No direct admin invite access"
  ON public.admin_invites FOR SELECT
  TO authenticated
  USING (false);