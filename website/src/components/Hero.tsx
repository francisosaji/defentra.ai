import { Notebook } from "./Notebook";

const SCOPES = [
  { label: "Network", color: "var(--c-cyan)" },
  { label: "Web app", color: "var(--c-mint)" },
  { label: "Domain", color: "var(--c-amber)" },
  { label: "Email", color: "var(--c-violet)" },
  { label: "Code Scan", color: "var(--c-mint)" },
  { label: "Web App Test", color: "var(--c-orange)" },
  { label: "OWASP", color: "var(--c-orange)" },
];

export function Hero() {
  return (
    <section className="hero">
      <div className="hero__grid">
        <div className="hero__copy">
          <div className="pill-row">
            <div className="pill pill--secondary">
              <span className="pill__dot" />
              AI-enabled scanning
            </div>
            <div className="pill pill--orange">New · Automated pentest</div>
          </div>

          <h1>
            Find the wobbly bits.
            <span>Fix them with a smile.</span>
          </h1>

          <p className="hero__lede">
            Vulnerability scanning for websites, IPs, and emails you own — plus
            automated penetration testing (SAST &amp; DAST) for your own code
            and verified web apps. Plain language, with steps you can actually
            follow.
          </p>

          <div className="hero__ctas">
            <a
              className="toon-btn toon-btn--primary"
              href="/signup?next=%2Fapp%2Fscan%2Fnew"
            >
              Start a free scan
            </a>
            <a className="toon-btn toon-btn--ghost" href="/how-it-works">
              How it works
            </a>
          </div>

          <p className="hero__note">
            Authorized assets only · live evidence, not invented findings.
          </p>

          <div className="scope-chips">
            {SCOPES.map((scope) => (
              <span
                key={scope.label}
                style={{
                  background: `color-mix(in oklab, ${scope.color} 22%, white)`,
                  color: scope.color,
                }}
              >
                {scope.label}
              </span>
            ))}
          </div>
        </div>

        <div>
          <Notebook />
        </div>
      </div>
    </section>
  );
}
