-- Bookstore catalog managed from Admin → Books
CREATE TABLE IF NOT EXISTS public.bookstore_books (
  id text PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  author text NOT NULL DEFAULT 'Francis Osaji, PhD, MBA, CISM',
  category text NOT NULL CHECK (category IN ('ai', 'cybersecurity', 'leadership')),
  format text NOT NULL DEFAULT 'ebook' CHECK (format IN ('ebook', 'paperback')),
  price_cents integer NOT NULL CHECK (price_cents >= 0 AND price_cents <= 100000000),
  pages integer NOT NULL DEFAULT 0 CHECK (pages >= 0 AND pages <= 100000),
  year integer NOT NULL DEFAULT EXTRACT(YEAR FROM now())::integer,
  blurb text NOT NULL DEFAULT '',
  topics text[] NOT NULL DEFAULT '{}',
  cover_from text NOT NULL DEFAULT '#1a2744',
  cover_to text NOT NULL DEFAULT '#3d5a99',
  cover_ink text NOT NULL DEFAULT '#eef3ff',
  featured boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS bookstore_books_active_sort_idx
  ON public.bookstore_books (active, sort_order, title);

ALTER TABLE public.bookstore_books ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bookstore_books_public_read_active" ON public.bookstore_books;
CREATE POLICY "bookstore_books_public_read_active"
  ON public.bookstore_books FOR SELECT
  USING (active = true);

-- Writes go through service role (admin server functions). No public INSERT/UPDATE/DELETE.

CREATE OR REPLACE FUNCTION public.touch_bookstore_books_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bookstore_books_updated_at ON public.bookstore_books;
CREATE TRIGGER bookstore_books_updated_at
  BEFORE UPDATE ON public.bookstore_books
  FOR EACH ROW EXECUTE FUNCTION public.touch_bookstore_books_updated_at();

INSERT INTO public.bookstore_books (
  id, slug, title, subtitle, author, category, format, price_cents, pages, year, blurb, topics,
  cover_from, cover_to, cover_ink, featured, active, sort_order
) VALUES
  (
    'ai-security-essentials', 'ai-security-essentials',
    'AI Security Essentials', 'Defending models, prompts, and pipelines',
    'Francis Osaji, PhD, MBA, CISM', 'ai', 'ebook', 2499, 186, 2026,
    'A practical field guide to securing AI systems: threat models for LLMs, supply-chain risks, data leakage, and controls you can ship without slowing delivery.',
    ARRAY['LLM threats', 'Model governance', 'Secure pipelines'],
    '#0f3d5c', '#1a7a8c', '#e8f7ff', true, true, 10
  ),
  (
    'prompt-injection-defense', 'prompt-injection-and-llm-abuse',
    'Prompt Injection & LLM Abuse', 'Practical defenses for production AI',
    'Francis Osaji, PhD, MBA, CISM', 'ai', 'ebook', 1999, 142, 2026,
    'How attackers jailbreak and manipulate language models — and the patterns that actually reduce risk in apps, agents, and customer-facing chat.',
    ARRAY['Prompt injection', 'Agent safety', 'Red teaming'],
    '#3b1d6e', '#6b3fa0', '#f3eaff', true, true, 20
  ),
  (
    'hardening-the-firewall', 'hardening-the-firewall',
    'Hardening the Firewall', 'Network defense that holds under pressure',
    'Francis Osaji, PhD, MBA, CISM', 'cybersecurity', 'ebook', 1799, 128, 2020,
    'From research to practice: firewall policy design, segmentation, and hardening steps that cut noise while keeping defenders in control.',
    ARRAY['Network defense', 'Segmentation', 'Policy'],
    '#1e3a2f', '#2f6b4f', '#e8fff4', false, true, 30
  ),
  (
    'cyber-ops-compliance', 'cybersecurity-operational-compliance',
    'Cybersecurity Operational Compliance', 'Controls that auditors and engineers both accept',
    'Francis Osaji, PhD, MBA, CISM', 'cybersecurity', 'ebook', 2199, 164, 2021,
    'Map operational security work to compliance outcomes — evidence, ownership, and repeatable checks without drowning teams in paperwork.',
    ARRAY['Compliance', 'Evidence', 'Ops'],
    '#4a2c14', '#a05a2c', '#fff5eb', false, true, 40
  ),
  (
    'cyber-roadmap', 'cybersecurity-roadmap-private-sector',
    'A Cybersecurity Roadmap', 'Building a private-sector security program',
    'Francis Osaji, PhD, MBA, CISM', 'leadership', 'ebook', 2299, 158, 2022,
    'A stepwise roadmap for organizations starting or maturing security: risk, people, process, and technology sequenced for real budgets.',
    ARRAY['Program building', 'Risk', 'Strategy'],
    '#1a2744', '#3d5a99', '#eef3ff', false, true, 50
  ),
  (
    'secure-ai-leaders', 'secure-ai-for-business-leaders',
    'Secure AI for Business Leaders', 'Decisions that keep innovation safe',
    'Francis Osaji, PhD, MBA, CISM', 'leadership', 'ebook', 1899, 112, 2026,
    'Board-ready framing for AI adoption: what to ask vendors, what to measure, and how to balance speed with accountable security.',
    ARRAY['Governance', 'Vendor risk', 'ROI'],
    '#5c1a2e', '#b33b5a', '#ffeef3', false, true, 60
  )
ON CONFLICT (id) DO NOTHING;
