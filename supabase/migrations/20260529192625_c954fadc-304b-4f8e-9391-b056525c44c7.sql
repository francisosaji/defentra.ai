DROP POLICY "Anyone can create a support ticket" ON public.support_tickets;

CREATE POLICY "Anyone can create a support ticket"
  ON public.support_tickets FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    length(trim(name)) BETWEEN 1 AND 120
    AND length(trim(email)) BETWEEN 3 AND 255
    AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    AND length(trim(message)) BETWEEN 1 AND 5000
    AND (subject IS NULL OR length(subject) <= 200)
    AND (page_url IS NULL OR length(page_url) <= 500)
  );