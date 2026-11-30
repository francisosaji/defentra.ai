import { useEffect, useState } from "react";

const links = [
  ["/features", "Features"],
  ["/how-it-works", "How it works"],
  ["/books", "Books"],
  ["/pricing", "Pricing"],
  ["/billing", "Billing"],
  ["/contact", "Contact"],
];

function Navigation({ mobile = false }: { mobile?: boolean }) {
  return (
    <nav className={mobile ? undefined : "desktop-nav"} aria-label="Primary">
      {links.map(([href, label]) => (
        <a key={href} href={href}>
          {label}
        </a>
      ))}
      {mobile && (
        <>
          <a href="/login">Sign in</a>
          <a href="/signup">Get started</a>
        </>
      )}
    </nav>
  );
}

const samples = {
  auth: {
    filename: "auth.ts",
    lines: [
      "const session = await verifySession(request);",
      "if (!session) return unauthorized();",
      "return reports.get(reportId);",
    ],
    highlight: 2,
    result:
      "High · Add a resource-level authorization check before returning the report.",
  },
  headers: {
    filename: "headers.conf",
    lines: [
      "[response_headers]",
      "X-Content-Type-Options = nosniff",
      "# Content-Security-Policy is unset",
    ],
    highlight: 2,
    result: "Medium · Define and test a content security policy.",
  },
  logging: {
    filename: "logging.ts",
    lines: [
      "function reportFailure(error) {",
      "  logger.error({ error });",
      "  return { message: 'Request failed' };",
      "}",
    ],
    highlight: 1,
    result:
      "Low · Log an allowlisted error code instead of the raw error object.",
  },
};

function ScanDemo() {
  const [sample, setSample] = useState<keyof typeof samples>("auth");
  const [progress, setProgress] = useState<number | null>(null);
  const active = samples[sample];
  const running = progress !== null && progress < 100;
  const done = progress === 100;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(
      () => setProgress((value) => Math.min((value ?? 0) + 10, 100)),
      100,
    );
    return () => window.clearInterval(timer);
  }, [running]);

  return (
    <div className="console">
      <div className="bar">
        <strong>Scan console</strong>
        <label className="tag" htmlFor="sample">
          Sample file
        </label>
        <select
          id="sample"
          value={sample}
          disabled={running}
          onChange={(event) => {
            setSample(event.target.value as keyof typeof samples);
            setProgress(null);
          }}
        >
          {Object.entries(samples).map(([key, value]) => (
            <option key={key} value={key}>
              {value.filename}
            </option>
          ))}
        </select>
      </div>
      <div className="inner">
        <pre>
          <code>
            {active.lines.map((line, index) => (
              <span key={line}>
                {index > 0 && "\n"}
                {String(index + 1).padStart(2, "0")}
                {"  "}
                {done && index === active.highlight ? (
                  <mark>{line}</mark>
                ) : (
                  line
                )}
              </span>
            ))}
          </code>
        </pre>
        <button
          className="btn primary"
          type="button"
          disabled={running}
          onClick={() => {
            setProgress(
              window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ? 100
                : 0,
            );
          }}
        >
          Run sample scan
        </button>
        {progress !== null && (
          <progress
            value={progress}
            max={100}
            aria-label="Sample scan progress"
          />
        )}
        <p className="result" role="status">
          {done
            ? active.result
            : running
              ? "Reviewing sample…"
              : "Ready to scan a bundled sample."}
        </p>
      </div>
    </div>
  );
}

export default function App() {
  const [severity, setSeverity] = useState("all");
  return (
    <div id="top">
      <header>
        <div className="wrap">
          <a className="brand" href="/" aria-current="page">
            <img src="/defentra-mark.png" alt="" />
            <span>
              Defentra <b>AI</b>
            </span>
          </a>
          <Navigation />
          <div className="header-actions">
            <a href="/login">Sign in</a>
            <a className="btn primary" href="/signup">
              Get started
            </a>
            <details className="mobile-nav">
              <summary className="btn">Menu</summary>
              <Navigation mobile />
            </details>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wrap">
            <div className="hero-copy">
              <p className="eyebrow">Security assessment</p>
              <h1>
                Find weaknesses.
                <br />
                <span>Fix what matters.</span>
              </h1>
              <p>
                A workspace for authorized penetration testing, vulnerability
                analysis, and remediation tracking.
              </p>
              <div className="actions">
                <a
                  className="btn primary"
                  href="/signup?next=%2Fapp%2Fscan%2Fnew"
                >
                  Start a free scan
                </a>
                <a className="btn" href="#demo">
                  Explore the scan demo
                </a>
                <a className="btn" href="#findings">
                  View sample findings
                </a>
              </div>
            </div>
          </div>
        </section>
        <div className="strip">
          <div className="wrap">
            <span>Penetration testing</span>
            <span>Vulnerability analysis</span>
            <span>Remediation reporting</span>
          </div>
        </div>
        <section className="content" id="capabilities">
          <div className="wrap">
            <div className="intro">
              <p className="eyebrow">Capabilities</p>
              <h2>From test scope to the next fix.</h2>
              <p>
                Give assessment teams a clear place to document scope, review
                evidence, and track remediation.
              </p>
            </div>
            <div className="grid">
              <article className="card">
                <div className="icon" aria-hidden="true">
                  ⌖
                </div>
                <h3>Define test scope</h3>
                <p>
                  Document approved assets, testing boundaries, and assessment
                  objectives before work begins.
                </p>
              </article>
              <article className="card">
                <div className="icon" aria-hidden="true">
                  &lt;/&gt;
                </div>
                <h3>Analyze vulnerabilities</h3>
                <p>
                  Review findings with severity, affected components, and
                  evidence in one place.
                </p>
              </article>
              <article className="card">
                <div className="icon" aria-hidden="true">
                  ✓
                </div>
                <h3>Track remediation</h3>
                <p>
                  Record corrective actions and capture retest outcomes before
                  closing findings.
                </p>
              </article>
            </div>
          </div>
        </section>
        <section className="content workflow" id="demo">
          <div className="wrap split">
            <div>
              <p className="eyebrow">Interactive demo</p>
              <h2>Watch a review take shape.</h2>
              <p>
                Choose a bundled sample and run a simulated scan. Each sample
                shows how a finding moves from evidence to remediation.
              </p>
              <ul className="steps">
                <li>
                  <strong>Choose a sample</strong>Review source code or
                  application configuration.
                </li>
                <li>
                  <strong>Inspect the finding</strong>Read the result and its
                  suggested next action.
                </li>
              </ul>
            </div>
            <ScanDemo />
          </div>
        </section>
        <section className="content workspace" id="findings">
          <div className="wrap">
            <p className="eyebrow">Sample report</p>
            <div className="bar">
              <h2>Vulnerability findings</h2>
              <div>
                <label htmlFor="severity">Severity </label>
                <select
                  id="severity"
                  value={severity}
                  onChange={(event) => setSeverity(event.target.value)}
                >
                  <option value="all">All severities</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>
            <div className="grid metrics">
              <div className="card">
                <strong>1</strong>
                <p>High</p>
              </div>
              <div className="card">
                <strong>1</strong>
                <p>Medium</p>
              </div>
              <div className="card">
                <strong>1</strong>
                <p>Low</p>
              </div>
            </div>
            <div className="console table-shell">
              <table aria-label="Sample vulnerability findings">
                <thead>
                  <tr>
                    <th scope="col">Finding</th>
                    <th scope="col">Severity</th>
                    <th scope="col">Component</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr hidden={severity !== "all" && severity !== "High"}>
                    <td>Missing resource authorization</td>
                    <td className="severity high">High</td>
                    <td>auth.ts</td>
                    <td>Open</td>
                  </tr>
                  <tr hidden={severity !== "all" && severity !== "Medium"}>
                    <td>Missing content security policy</td>
                    <td className="severity">Medium</td>
                    <td>headers.conf</td>
                    <td>In review</td>
                  </tr>
                  <tr hidden={severity !== "all" && severity !== "Low"}>
                    <td>Verbose error logging</td>
                    <td className="severity low">Low</td>
                    <td>logging.ts</td>
                    <td>Retest pending</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p id="filter-status" className="result" role="status">
              Showing{" "}
              {severity === "all" ? "3 sample findings" : "1 sample finding"}.
            </p>
          </div>
        </section>
        <section className="content workflow">
          <div className="wrap split">
            <div>
              <p className="eyebrow">FAQ</p>
              <h2>About the demo</h2>
            </div>
            <div>
              <details>
                <summary>What does the scan demo analyze?</summary>
                <p>
                  It plays back a simulated review of three bundled examples.
                  All findings and statuses are sample data.
                </p>
              </details>
              <details>
                <summary>What should an assessment define up front?</summary>
                <p>
                  Record authorized assets, test dates, testing boundaries, and
                  who can approve changes to scope.
                </p>
              </details>
              <details>
                <summary>What belongs in a finding?</summary>
                <p>
                  Include the affected component, severity rationale, supporting
                  evidence, proposed fix, and retest outcome.
                </p>
              </details>
            </div>
          </div>
        </section>
        <div className="closing">
          <div className="wrap bar">
            <h2>Explore a sample assessment.</h2>
            <a className="btn primary" href="#demo">
              Try the scan demo
            </a>
          </div>
        </div>
      </main>
      <footer>
        <div className="wrap">
          <a className="brand" href="#top">
            Defentra <b>AI</b>
          </a>
          <small>Security assessment</small>
          <a href="#top">Back to top</a>
        </div>
      </footer>
    </div>
  );
}
