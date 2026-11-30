-- Real ebook listings + cover images; hide placeholder seed titles
ALTER TABLE public.bookstore_books
  ADD COLUMN IF NOT EXISTS cover_image_url text;

UPDATE public.bookstore_books
SET active = false, updated_at = now()
WHERE id IN (
  'ai-security-essentials',
  'prompt-injection-defense',
  'hardening-the-firewall',
  'cyber-ops-compliance',
  'cyber-roadmap',
  'secure-ai-leaders'
);

INSERT INTO public.bookstore_books (
  id, slug, title, subtitle, author, category, format, price_cents, pages, year, blurb, topics,
  cover_from, cover_to, cover_ink, cover_image_url, featured, active, sort_order
) VALUES
  (
    'practical-cyber-defense',
    'practical-cyber-defense-for-everyday-leaders',
    'Practical Cyber Defense for Everyday Leaders',
    'Simple Habits That Stop Breaches',
    'Francis Osaji, PhD, MBA, CISM',
    'leadership',
    'ebook',
    900,
    0,
    2025,
    'A practical ebook for leaders who need clear cyber habits—not jargon. Learn simple, repeatable defenses that reduce breach risk in everyday operations.',
    ARRAY['Leadership', 'Cyber habits', 'Breach prevention'],
    '#0b1b33', '#123a66', '#f5f7ff',
    '/books/practical-cyber-defense.jpg',
    true,
    true,
    10
  ),
  (
    'cyber-risks-iot-industrial',
    'cybersecurity-risks-of-emerging-technologies-iot',
    'The Cybersecurity Risks of Emerging Technologies (IoT) in the Industrial Sector',
    'Emerging Technologies and the Internet of Things',
    'Francis Osaji, PhD, MBA, CISM',
    'cybersecurity',
    'ebook',
    1000,
    0,
    2025,
    'An ebook on IoT and emerging-technology risk in industrial environments—threat patterns, exposure points, and practical controls for operators and security teams.',
    ARRAY['IoT', 'Industrial security', 'Emerging tech'],
    '#0a1628', '#1a3a6e', '#eef5ff',
    '/books/cyber-risks-iot-industrial.png',
    true,
    true,
    20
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
