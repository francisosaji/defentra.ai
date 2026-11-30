import { LogoMark } from "./LogoMark";

const LINES = [
  { text: "Hey! Checking an example website…", color: "var(--foreground)" },
  { text: "Ownership sticker: verified ✓", color: "var(--c-green)" },
  { text: "DNS + TLS + headers collected", color: "var(--muted-foreground)" },
  { text: "Oops — missing HSTS header", color: "var(--c-orange)" },
  { text: "Mapped to OWASP A05. Easy fix!", color: "var(--c-violet)" },
  { text: "Report ready. Risk 34 / 100", color: "var(--c-mint)" },
];

export function Notebook() {
  return (
    <div className="notebook" aria-label="Defentra notebook preview">
      <div className="notebook__chrome">
        <LogoMark height={40} />
        <span
          className="notebook__traffic"
          style={{ background: "var(--c-red)" }}
        />
        <span
          className="notebook__traffic"
          style={{ background: "var(--c-amber)" }}
        />
        <span
          className="notebook__traffic"
          style={{ background: "var(--c-mint)" }}
        />
        <span className="notebook__title">Defentra notebook</span>
      </div>
      <div className="notebook__body">
        {LINES.map((line) => (
          <div
            key={line.text}
            className="notebook__line"
            style={{ color: line.color }}
          >
            {line.text}
          </div>
        ))}
      </div>
    </div>
  );
}
