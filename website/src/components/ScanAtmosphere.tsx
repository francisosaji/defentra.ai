const LEFT_CODE = `defentra scan --url https://lab.example \\
  -e nuclei -e zap -e aig-infra

> ownership: verified
> collecting DNS + TLS + headers
> probe:/admin → 403
> finding: missing HSTS  [A05]
> severity: medium
> remediation: add Strict-Transport-Security

for target in assets:
  if not owned(target):
    skip(target)
  else:
    emit(evidence(target))

# live evidence, not invented findings`;

const RIGHT_CODE = `$ semgrep --sarif .
$ trivy fs ./app
$ gitleaks detect -s .

[{
  "engine": "zap",
  "rule_id": "10035",
  "title": "Missing HSTS",
  "owasp": "A05"
}]

scan_plane.z = 0.42
scan_plane.sweep()
queue.push("web-app-test")`;

export function ScanAtmosphere() {
  return (
    <div className="scan-atmosphere" aria-hidden="true">
      <div className="scan-atmosphere__depth">
        <div className="scan-atmosphere__floor" />
        <div className="scan-atmosphere__plane scan-atmosphere__plane--a" />
        <div className="scan-atmosphere__plane scan-atmosphere__plane--b" />
        <div className="scan-atmosphere__plane scan-atmosphere__plane--c" />
      </div>

      <div className="scan-atmosphere__beam" />

      <div className="scan-atmosphere__code">
        <pre className="scan-atmosphere__code-col scan-atmosphere__code-col--left">
          {LEFT_CODE}
        </pre>
        <pre className="scan-atmosphere__code-col scan-atmosphere__code-col--right">
          {RIGHT_CODE}
        </pre>
      </div>

      <div className="scan-atmosphere__vignette" />
    </div>
  );
}
