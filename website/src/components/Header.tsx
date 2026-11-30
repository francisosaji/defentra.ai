import { LogoMark } from "./LogoMark";

const NAV = [
  { href: "/", label: "Home", current: true },
  { href: "/features", label: "Features" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/books", label: "Books" },
  { href: "/pricing", label: "Pricing" },
  { href: "/billing", label: "Billing" },
  { href: "/contact", label: "Contact" },
];

export function Header() {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <a className="brand" href="/" aria-current="page">
          <LogoMark className="brand__mark" height={36} />
          <span className="brand__text">
            <span className="brand__name">Defentra</span>
            <span className="brand__tag">Friendly security, serious checks</span>
          </span>
        </a>

        <nav className="site-nav" aria-label="Primary">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={item.current ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          <a className="header-actions__signin" href="/login">
            Sign in
          </a>
          <a className="toon-btn toon-btn--primary toon-btn--sm" href="/signup">
            Get started
          </a>
          <button type="button" className="menu-btn" aria-label="Open menu">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 5h16" />
              <path d="M4 12h16" />
              <path d="M4 19h16" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
