-- Fourth ebook: The Era of Agentic AI — How to Limit Their Access Over Our Data ($9)
INSERT INTO public.bookstore_books (
  id, slug, title, subtitle, author, category, format, price_cents, pages, year, blurb, topics,
  cover_from, cover_to, cover_ink, cover_image_url, featured, active, sort_order
) VALUES (
  'the-era-of-agentic-ai',
  'the-era-of-agentic-ai-limit-access-to-our-data',
  'The Era of Agentic AI',
  'How to Limit Their Access Over Our Data',
  'Francis Osaji, PhD, MBA, CISM',
  'ai',
  'ebook',
  900,
  0,
  2025,
  'An ebook on governing agentic AI systems—how to scope, restrict, and monitor the data AI agents can reach so your organization keeps control of its information.',
  ARRAY['Agentic AI', 'Data access', 'AI governance'],
  '#0f1f3d', '#1e3a6b', '#f5f8ff',
  '/books/the-era-of-agentic-ai.jpg',
  true,
  true,
  40
)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  author = EXCLUDED.author,
  category = EXCLUDED.category,
  format = EXCLUDED.format,
  price_cents = EXCLUDED.price_cents,
  pages = EXCLUDED.pages,
  year = EXCLUDED.year,
  blurb = EXCLUDED.blurb,
  topics = EXCLUDED.topics,
  cover_from = EXCLUDED.cover_from,
  cover_to = EXCLUDED.cover_to,
  cover_ink = EXCLUDED.cover_ink,
  cover_image_url = EXCLUDED.cover_image_url,
  featured = EXCLUDED.featured,
  active = EXCLUDED.active,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();
