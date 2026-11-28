const LEFT_CODE = `$ defentra scan --url https://lab.example \\
  -e nuclei -e zap -e aig-infra

> ownership: verified
> collecting DNS + TLS + headers
> probe:/admin → 403
> finding: missing HSTS  [A05]
> severity: medium
> remediation: Strict-Transport-Security

$ semgrep --config auto --sarif -o findings.sarif
$ trivy fs ./app --format json
$ gitleaks detect -s . --report-format sarif

engines: gitleaks · semgrep · trivy
          nuclei · zap · aig-infra

# live evidence, not invented findings`;

const RIGHT_CODE = `{
  "version": "2.1.0",
  "runs": [{
    "tool": { "driver": { "name": "defentra" } },
    "results": [{
      "ruleId": "10035",
      "level": "warning",
      "message": { "text": "Missing HSTS" },
      "properties": {
        "owasp": "A05",
        "engine": "zap"
      }
    }]
  }]
}

GET /              200  42ms
GET /login         200  58ms
GET /.env          404  31ms
GET /admin         403  27ms
HEAD /api/health   200  19ms`;

/** Static, low-opacity coding/scan backdrop — no motion. */
export function ScanAtmosphere() {
  return (
    <div className="scan-atmosphere" aria-hidden="true">
      <div className="scan-atmosphere__wash" />
      <div className="scan-atmosphere__grid" />
      <pre className="scan-atmosphere__code scan-atmosphere__code--left">
        {LEFT_CODE}
      </pre>
      <pre className="scan-atmosphere__code scan-atmosphere__code--right">
        {RIGHT_CODE}
      </pre>
      <div className="scan-atmosphere__scrim" />
    </div>
  );
}
