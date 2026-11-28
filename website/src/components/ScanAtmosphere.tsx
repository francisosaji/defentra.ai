import type { ReactNode } from "react";

const ENGINES = [
  { name: "gitleaks", status: "ok", detail: "0 secrets" },
  { name: "semgrep", status: "run", detail: "SARIF → Finding[]" },
  { name: "trivy", status: "ok", detail: "fs + image" },
  { name: "nuclei", status: "run", detail: "templates/http" },
  { name: "zap", status: "wait", detail: "baseline" },
  { name: "aig-infra", status: "ok", detail: "fingerprint" },
];

const TERMINAL_LINES = [
  { tone: "cmd", text: "$ defentra scan --url https://lab.example -e nuclei -e zap" },
  { tone: "ok", text: "✓ ownership sticker verified" },
  { tone: "dim", text: "… collecting DNS + TLS + headers" },
  { tone: "warn", text: "! probe /admin → 403  missing HSTS [A05]" },
  { tone: "cmd", text: "$ semgrep --config auto --sarif -o findings.sarif" },
  { tone: "dim", text: "… ingest SARIF → Finding[]  confidence: high" },
  { tone: "cmd", text: "$ trivy fs ./app --format json" },
  { tone: "ok", text: "✓ 12 packages scanned · 0 critical" },
  { tone: "cmd", text: "$ gitleaks detect -s . --report-format sarif" },
  { tone: "ok", text: "✓ no leaked credentials" },
  { tone: "warn", text: "! nuclei: outdated TLS cipher on :443" },
  { tone: "ok", text: "✓ report ready · risk 34 / 100" },
  { tone: "cmd", text: "$ defentra engines" },
  { tone: "dim", text: "… queue: web-app-test · code-scan · owasp-map" },
  { tone: "cmd", text: "$ defentra scan --path . -e semgrep -e trivy --sarif out.sarif" },
  { tone: "ok", text: "✓ live evidence, not invented findings" },
];

const SARIF_SNIPPET = `{
  "version": "2.1.0",
  "runs": [{
    "tool": { "driver": { "name": "defentra" } },
    "results": [{
      "ruleId": "10035",
      "level": "warning",
      "message": { "text": "Missing HSTS" },
      "properties": { "owasp": "A05", "engine": "zap" }
    }]
  }]
}`;

const PROBES = [
  { path: "GET /", code: "200", ms: "42ms" },
  { path: "GET /login", code: "200", ms: "58ms" },
  { path: "GET /.env", code: "404", ms: "31ms" },
  { path: "GET /admin", code: "403", ms: "27ms" },
  { path: "HEAD /api/health", code: "200", ms: "19ms" },
  { path: "OPTIONS /graphql", code: "204", ms: "44ms" },
];

function TerminalPane({
  title,
  accent,
  className,
  children,
}: {
  title: string;
  accent: "cyan" | "mint" | "amber" | "violet";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`scan-pane scan-pane--${accent} ${className ?? ""}`}>
      <div className="scan-pane__chrome">
        <span className="scan-pane__dot scan-pane__dot--r" />
        <span className="scan-pane__dot scan-pane__dot--a" />
        <span className="scan-pane__dot scan-pane__dot--g" />
        <span className="scan-pane__title">{title}</span>
        <span className="scan-pane__live">SCAN</span>
      </div>
      <div className="scan-pane__body">{children}</div>
      <div className="scan-pane__scanline" />
    </div>
  );
}

export function ScanAtmosphere() {
  const looped = [...TERMINAL_LINES, ...TERMINAL_LINES];

  return (
    <div className="scan-atmosphere" aria-hidden="true">
      <div className="scan-atmosphere__depth">
        <div className="scan-atmosphere__floor" />
        <div className="scan-atmosphere__plane scan-atmosphere__plane--a" />
        <div className="scan-atmosphere__plane scan-atmosphere__plane--b" />
        <div className="scan-atmosphere__plane scan-atmosphere__plane--c" />
      </div>

      <div className="scan-atmosphere__hud">
        <div className="scan-hud-rail">
          {ENGINES.map((engine) => (
            <div
              key={engine.name}
              className={`scan-hud-chip scan-hud-chip--${engine.status}`}
            >
              <span className="scan-hud-chip__name">{engine.name}</span>
              <span className="scan-hud-chip__detail">{engine.detail}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="scan-atmosphere__stage">
        <TerminalPane
          title="defentra · engines"
          accent="cyan"
          className="scan-pane--engines"
        >
          <div className="scan-engines">
            {ENGINES.map((engine) => (
              <div key={engine.name} className="scan-engines__row">
                <span className={`scan-engines__pulse scan-engines__pulse--${engine.status}`} />
                <code>{engine.name}</code>
                <span>{engine.detail}</span>
              </div>
            ))}
          </div>
        </TerminalPane>

        <TerminalPane
          title="~/lab · terminal"
          accent="mint"
          className="scan-pane--terminal"
        >
          <div className="scan-term-scroll">
            <div className="scan-term-scroll__track">
              {looped.map((line, i) => (
                <div key={`${line.text}-${i}`} className={`scan-term-line scan-term-line--${line.tone}`}>
                  {line.text}
                </div>
              ))}
            </div>
          </div>
        </TerminalPane>

        <TerminalPane
          title="findings.sarif"
          accent="amber"
          className="scan-pane--sarif"
        >
          <pre className="scan-sarif">{SARIF_SNIPPET}</pre>
        </TerminalPane>

        <TerminalPane
          title="network · probe HUD"
          accent="violet"
          className="scan-pane--probes"
        >
          <div className="scan-probes">
            {PROBES.map((probe) => (
              <div key={probe.path} className="scan-probes__row">
                <span className="scan-probes__path">{probe.path}</span>
                <span
                  className={`scan-probes__code ${
                    probe.code.startsWith("2") || probe.code.startsWith("3")
                      ? "scan-probes__code--ok"
                      : probe.code === "403"
                        ? "scan-probes__code--warn"
                        : "scan-probes__code--dim"
                  }`}
                >
                  {probe.code}
                </span>
                <span className="scan-probes__ms">{probe.ms}</span>
              </div>
            ))}
          </div>
          <div className="scan-probes__radar">
            <span />
            <span />
            <span />
          </div>
        </TerminalPane>
      </div>

      <div className="scan-atmosphere__beam" />
      <div className="scan-atmosphere__beam scan-atmosphere__beam--slow" />
      <div className="scan-atmosphere__raster" />
      <div className="scan-atmosphere__vignette" />
    </div>
  );
}
