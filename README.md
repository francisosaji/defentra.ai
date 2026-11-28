# Defentra

Multi-engine vulnerability scanner orchestrator for classical AppSec and AI infrastructure.

Defentra does **not** fork ScopeSentry (AGPL) or the AIG web platform. It wraps upstream CLIs behind a shared `Engine` interface and normalizes results into a unified Finding / SARIF schema.

## Engines (P0)

| Engine | Role | Binary |
|--------|------|--------|
| `gitleaks` | Secrets in repos | `gitleaks` |
| `semgrep` | SAST (SARIF ingest) | `semgrep` |
| `trivy` | FS / image CVE + misconfig | `trivy` |
| `aig-infra` | AI product fingerprint + advisories | `aig-infra-scan` (official Tencent) |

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
pip install aig-infra-scan   # official Tencent AI-Infra-Guard CLI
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
```

Python API:

```python
from pathlib import Path
from defentra import run_scan

result = run_scan(path=Path("."), engines=["gitleaks", "semgrep", "trivy"])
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
   └── aig-infra  (Tencent aig-infra-scan + optional data/ overlays)
```

Finding fields (SARIF-aligned): `id`, `engine`, `rule_id`, `severity`, `title`,
`description`, `evidence`, `location`, `cve`/`ghsa`, `fingerprint`/`product`,
`owasp`/`owasp_asi`, `remediation`, `references`, `confidence`, `raw`.

## License attributions

- **Defentra** — MIT (`LICENSE`)
- **AI-Infra-Guard** — Apache-2.0; required notice: *Based on Tencent Zhuque Lab AI-Infra-Guard* — https://github.com/Tencent/AI-Infra-Guard (see `NOTICE`)
- **Gitleaks** — MIT · **Semgrep** — LGPL-2.1 · **Trivy** — Apache-2.0 (CLIs not bundled; invoke when present)

ScopeSentry is **not** wrapped or redistributed.

## Next steps (not in this PR)

- `aig-mcp-scan` (SARIF) behind an AI/MCP profile
- ProjectDiscovery **Nuclei**
- OWASP **ZAP**
- Optional Norma-inspired agent permission sandbox (P2)
- Scan profiles, job API, webhooks / triage

## Development

```bash
pip install -e ".[dev]"
pytest
```
