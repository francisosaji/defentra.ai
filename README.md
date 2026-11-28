# Defentra

Multi-engine vulnerability scanner orchestrator for classical AppSec and AI infrastructure.

Defentra does **not** fork ScopeSentry (AGPL) or the AIG web platform. It wraps upstream CLIs behind a shared `Engine` interface and normalizes results into a unified Finding / SARIF schema.

## Engines

| Engine | Role | Binary |
|--------|------|--------|
| `gitleaks` | Secrets in repos | `gitleaks` |
| `semgrep` | SAST (SARIF ingest) | `semgrep` |
| `trivy` | FS / image CVE + misconfig | `trivy` |
| `aig-infra` | AI product fingerprint + advisories | `aig-infra-scan` (official Tencent) |
| `aig-mcp` | MCP server audit (SARIF) | `aig-mcp-scan` (official Tencent) |
| `nuclei` | Template-based active vulns | `nuclei` (ProjectDiscovery) |
| `zap` | Classic web DAST (baseline / API) | `zap-baseline.py` / `zap-api-scan.py` |

Missing binaries are skipped by default so the scaffold runs in CI without every tool installed.

## Install

```bash
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
```

Optional scanners (install what you need):

```bash
# secrets
# https://github.com/gitleaks/gitleaks

pip install semgrep
# https://aquasecurity.github.io/trivy/
pip install aig-infra-scan aig-mcp-scan   # official Tencent AI-Infra-Guard CLIs
# https://github.com/projectdiscovery/nuclei
# OWASP ZAP baseline scripts (Docker image or local install):
#   docker run --rm -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -h
```

## Usage

```bash
# Health / availability
defentra engines

# Dry-run plan (no CLIs required)
defentra scan --path . --dry-run

# Classical AppSec on a checkout
defentra scan --path ./my-repo -e gitleaks -e semgrep -e trivy \
  -o findings.json --sarif findings.sarif.json

# AI infra fingerprint/CVE (needs aig-infra-scan + reachable URL)
defentra scan --url https://lab.example -e aig-infra -o infra.json

# Optional local AIG YAML overlays (see vendor/aig-data/README.md)
defentra scan --url https://lab.example -e aig-infra \
  --fps vendor/aig-data/fingerprints \
  --vul vendor/aig-data/vuln_en

# MCP audit (needs aig-mcp-scan + LLM_API_KEY; SARIF → Finding)
export LLM_API_KEY=…
defentra scan --path ./mcp-server -e aig-mcp -o mcp.json
# Live MCP endpoint:
defentra scan --path ./mcp-server -e aig-mcp \
  --mcp-server-url http://localhost:8000/sse -o mcp-live.json

# Nuclei (upstream ProjectDiscovery; not via ScopeSentry)
defentra scan --url https://lab.example -e nuclei \
  --templates ~/nuclei-templates/http/misconfiguration -o nuclei.json

# ZAP baseline DAST
defentra scan --url https://lab.example -e zap -o zap.json
# API-oriented mode (zap-api-scan.py when present):
defentra scan --url https://lab.example -e zap --zap-mode api -o zap-api.json
```

Python API:

```python
from pathlib import Path
from defentra import run_scan

result = run_scan(
    path=Path("."),
    url="https://lab.example",
    engines=["gitleaks", "semgrep", "trivy", "aig-mcp", "nuclei", "zap"],
)
for finding in result.findings:
    print(finding.severity, finding.engine, finding.title)
```

## Architecture

```
CLI / API
   │
   ▼
EngineRunner  →  Finding[] / SARIF
   │
   ├── gitleaks
   ├── semgrep
   ├── trivy
   ├── aig-infra   (Tencent aig-infra-scan + optional data/ overlays)
   ├── aig-mcp     (Tencent aig-mcp-scan → SARIF ingest)
   ├── nuclei      (ProjectDiscovery upstream)
   └── zap         (OWASP baseline / API subprocess)
```

Finding fields (SARIF-aligned): `id`, `engine`, `rule_id`, `severity`, `title`,
`description`, `evidence`, `location`, `cve`/`ghsa`, `fingerprint`/`product`,
`owasp`/`owasp_asi`, `remediation`, `references`, `confidence`, `raw`.

## License attributions

- **Defentra** — MIT (`LICENSE`)
- **AI-Infra-Guard** — Apache-2.0; required notice: *Based on Tencent Zhuque Lab AI-Infra-Guard* — https://github.com/Tencent/AI-Infra-Guard (see `NOTICE`)
- **Gitleaks** — MIT · **Semgrep** — LGPL-2.1 · **Trivy** — Apache-2.0
- **Nuclei** — MIT · **OWASP ZAP** — Apache-2.0 (CLIs not bundled; invoke when present)

ScopeSentry is **not** wrapped or redistributed.

## Next steps (not in this PR)

- Optional Norma-inspired agent permission sandbox (P2)
- `aig-agent-scan` / model eval wrappers
- Scan profiles, job API, webhooks / triage
- Optional ASM profile (subfinder/httpx) only if selling external discovery

## Development

```bash
pip install -e ".[dev]"
pytest
```
