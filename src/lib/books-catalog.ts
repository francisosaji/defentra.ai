export type BookCategory = "ai" | "cybersecurity" | "leadership";

export type BookFormat = "ebook" | "paperback";

export type Book = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  author: string;
  category: BookCategory;
  format: BookFormat;
  /** Price in USD cents */
  priceCents: number;
  pages: number;
  year: number;
  blurb: string;
  topics: string[];
  cover: {
    from: string;
    to: string;
    ink: string;
  };
  /** Public URL for the cover mockup/image when available */
  coverImageUrl?: string | null;
  featured?: boolean;
  active?: boolean;
  sortOrder?: number;
};

/** Fallback shelf if the DB catalog is empty or unreachable. */
export const FALLBACK_BOOKS: Book[] = [
  {
    id: "practical-cyber-defense",
    slug: "practical-cyber-defense-for-everyday-leaders",
    title: "Practical Cyber Defense for Everyday Leaders",
    subtitle: "Simple Habits That Stop Breaches",
    author: "Francis Osaji, PhD, MBA, CISM",
    category: "leadership",
    format: "ebook",
    priceCents: 900,
    pages: 0,
    year: 2025,
    blurb:
      "A practical ebook for leaders who need clear cyber habits—not jargon. Learn simple, repeatable defenses that reduce breach risk in everyday operations.",
    topics: ["Leadership", "Cyber habits", "Breach prevention"],
    cover: { from: "#0b1b33", to: "#123a66", ink: "#f5f7ff" },
    coverImageUrl: "/books/practical-cyber-defense-v2.png",
    featured: true,
  },
  {
    id: "cyber-risks-iot-industrial",
    slug: "cybersecurity-risks-of-emerging-technologies-iot",
    title: "The Cybersecurity Risks of Emerging Technologies (IoT) in the Industrial Sector",
    subtitle: "Emerging Technologies and the Internet of Things",
    author: "Francis Osaji, PhD, MBA, CISM",
    category: "cybersecurity",
    format: "ebook",
    priceCents: 1000,
    pages: 0,
    year: 2025,
    blurb:
      "An ebook on IoT and emerging-technology risk in industrial environments—threat patterns, exposure points, and practical controls for operators and security teams.",
    topics: ["IoT", "Industrial security", "Emerging tech"],
    cover: { from: "#0a1628", to: "#1a3a6e", ink: "#eef5ff" },
    coverImageUrl: "/books/cyber-risks-iot-industrial-v2.png",
    featured: true,
  },
  {
    id: "banking-social-media-security-ai-agents",
    slug: "banking-social-media-security-in-the-era-of-ai-agents",
    title: "Banking & Social Media Security in the Era of AI Agents",
    subtitle: "Protecting financial and social channels as AI agents scale",
    author: "Francis Osaji, PhD, MBA, CISM",
    category: "ai",
    format: "ebook",
    priceCents: 1300,
    pages: 0,
    year: 2025,
    blurb:
      "An ebook on securing banking and social media in the age of AI agents—fraud patterns, account takeover risks, and practical controls for teams defending customer channels.",
    topics: ["AI agents", "Banking security", "Social media"],
    cover: { from: "#3b2418", to: "#6b4423", ink: "#f7f3ee" },
    coverImageUrl: "/books/banking-social-media-security-ai-agents.png",
    featured: true,
  },
  {
    id: "the-era-of-agentic-ai",
    slug: "the-era-of-agentic-ai-limit-access-to-our-data",
    title: "The Era of Agentic AI",
    subtitle: "How to Limit Their Access Over Our Data",
    author: "Francis Osaji, PhD, MBA, CISM",
    category: "ai",
    format: "ebook",
    priceCents: 900,
    pages: 0,
    year: 2025,
    blurb:
      "An ebook on governing agentic AI systems—how to scope, restrict, and monitor the data AI agents can reach so your organization keeps control of its information.",
    topics: ["Agentic AI", "Data access", "AI governance"],
    cover: { from: "#0f1f3d", to: "#1e3a6b", ink: "#f5f8ff" },
    coverImageUrl: "/books/the-era-of-agentic-ai.jpg",
    featured: true,
  },
];

/** @deprecated use FALLBACK_BOOKS — kept for older imports */
export const BOOKS = FALLBACK_BOOKS;

export const BOOK_CATEGORY_LABEL: Record<BookCategory, string> = {
  ai: "AI & ML security",
  cybersecurity: "Cybersecurity",
  leadership: "Leadership",
};

export type BookstoreBookRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  author: string;
  category: string;
  format: string;
  price_cents: number;
  pages: number;
  year: number;
  blurb: string | null;
  topics: string[] | null;
  cover_from: string;
  cover_to: string;
  cover_ink: string;
  cover_image_url?: string | null;
  featured: boolean;
  active: boolean;
  sort_order: number;
};

export function mapBookstoreRow(row: BookstoreBookRow): Book {
  const category = (["ai", "cybersecurity", "leadership"].includes(row.category)
    ? row.category
    : "cybersecurity") as BookCategory;
  const format = (row.format === "paperback" ? "paperback" : "ebook") as BookFormat;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle ?? "",
    author: row.author,
    category,
    format,
    priceCents: row.price_cents,
    pages: row.pages,
    year: row.year,
    blurb: row.blurb ?? "",
    topics: Array.isArray(row.topics) ? row.topics : [],
    cover: {
      from: row.cover_from || "#1a2744",
      to: row.cover_to || "#3d5a99",
      ink: row.cover_ink || "#eef3ff",
    },
    coverImageUrl: row.cover_image_url || null,
    featured: !!row.featured,
    active: !!row.active,
    sortOrder: row.sort_order,
  };
}

export function formatBookPrice(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function getBookById(id: string, catalog: Book[] = FALLBACK_BOOKS): Book | undefined {
  return catalog.find((b) => b.id === id);
}

export function slugifyBookId(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
