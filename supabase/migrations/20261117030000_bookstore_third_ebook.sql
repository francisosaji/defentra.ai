-- Third ebook: Banking & Social Media Security in the Era of AI Agents ($13)
INSERT INTO public.bookstore_books (
  id, slug, title, subtitle, author, category, format, price_cents, pages, year, blurb, topics,
  cover_from, cover_to, cover_ink, cover_image_url, featured, active, sort_order
) VALUES (
  'banking-social-media-security-ai-agents',
  'banking-social-media-security-in-the-era-of-ai-agents',
  'Banking & Social Media Security in the Era of AI Agents',
  'Protecting financial and social channels as AI agents scale',
  'Francis Osaji, PhD, MBA, CISM',
  'ai',
  'ebook',
  1300,
  0,
  2025,
  'An ebook on securing banking and social media in the age of AI agents—fraud patterns, account takeover risks, and practical controls for teams defending customer channels.',
  ARRAY['AI agents', 'Banking security', 'Social media'],
  '#3b2418', '#6b4423', '#f7f3ee',
  '/books/banking-social-media-security-ai-agents.png',
  true,
  true,
  30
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
