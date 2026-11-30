export const SITE_ORIGIN = "https://defentra.ai";
export const OG_IMAGE = `${SITE_ORIGIN}/og-image.png`;

export const DEFAULT_TITLE = "Defentra — friendly security scans";
export const DEFAULT_DESCRIPTION =
  "Authorized vulnerability scanning of websites, domains, IPs, networks, and email — plus automated penetration testing (SAST & DAST) of code and web apps you own. Plain-English findings and a PDF report.";

export function pageHead(opts: { title: string; description: string; path: string }) {
  const path = opts.path.startsWith("/") ? opts.path : `/${opts.path}`;
  const url = path === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`;
  return {
    meta: [
      { title: opts.title },
      { name: "description", content: opts.description },
      { property: "og:title", content: opts.title },
      { property: "og:description", content: opts.description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:site_name", content: "Defentra" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: opts.title },
      { name: "twitter:description", content: opts.description },
      { name: "twitter:image", content: OG_IMAGE },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

export const PUBLIC_SITEMAP_PATHS = [
  "/",
  "/features",
  "/how-it-works",
  "/pricing",
  "/billing",
  "/about",
  "/francis-osaji",
  "/books",
  "/contact",
  "/signup",
  "/login",
  "/report-abuse",
  "/privacy",
  "/terms",
  "/acceptable-use",
  "/scanner-info",
] as const;
