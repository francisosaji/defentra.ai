const STATS = [
  { value: "10+", label: "Check types", color: "var(--c-cyan)" },
  { value: "SAST + DAST", label: "Automated pentest", color: "var(--c-orange)" },
  { value: "OWASP", label: "Top 10 mapped", color: "var(--c-mint)" },
  {
    value: "Plain English",
    label: "Fixes, not jargon",
    color: "var(--c-violet)",
  },
];

export function Stats() {
  return (
    <section className="stats" aria-label="Product highlights">
      <div className="stats__grid">
        {STATS.map((stat) => (
          <div key={stat.label} className="toon-card stat-card">
            <div className="stat-card__value" style={{ color: stat.color }}>
              {stat.value}
            </div>
            <div className="stat-card__label">{stat.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
