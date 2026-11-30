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
| `aig-skill` | Agent Skill package audit (SARIF; T01–T09) | `aig-skill-scan` (official Tencent) |
| `aig-agent` | Dynamic agent tests (JSON → Finding; OWASP ASI) | `aig-agent-scan` (official Tencent) |
| `nuclei` | Template-based active vulns | `nuclei` (ProjectDiscovery) |
| `zap` | Classic web DAST (baseline / API) | `zap-baseline.py` / `zap-api-scan.py` |

Missing binaries are skipped by default so the scaffold runs in CI without every tool installed.

## Scan profiles

| Profile | Engines |
|---------|---------|
| `appsec` | gitleaks, semgrep, trivy |
| `ai` | aig-infra, aig-mcp |
| `ai-skills` | aig-skill |
| `ai-agent` | aig-agent |
| `ai-deep` | aig-infra, aig-mcp, aig-skill, aig-agent *(optional deep AI surface)* |
| `web-dast` | nuclei, zap |

```bash
defentra profiles
defentra scan --path ./skill-pkg --profile ai-skills --dry-run
```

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
pip install aig-infra-scan aig-mcp-scan aig-skill-scan aig-agent-scan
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

# Agent Skill package (needs aig-skill-scan + LLM_API_KEY; path = skill dir)
defentra scan --path ./my-skill --profile ai-skills -o skill.json
# or:
defentra scan --path ./my-skill -e aig-skill -o skill.json

# Dynamic agent scan (needs aig-agent-scan + LLM_API_KEY)
# Option A — existing AIG provider YAML:
defentra scan --agent-provider ./provider.yaml --profile ai-agent -o agent.json
# Option B — synthesize provider YAML from Defentra pentest-style flags:
defentra scan --url http://127.0.0.1:18081 -e aig-agent \
  --provider http --endpoint /chat --transform-response reply -o agent.json

# Optional deep AI profile (infra + mcp + skill + agent)
defentra scan --path ./repo --url https://lab.example \
  --agent-provider ./provider.yaml --profile ai-deep --dry-run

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
from defentra import run_scan, resolve_profile

result = run_scan(
    path=Path("./my-skill"),
    engines=resolve_profile("ai-skills"),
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
   ├── aig-skill   (Tencent aig-skill-scan → SARIF ingest)
   ├── aig-agent   (Tencent aig-agent-scan → JSON/OWASP ASI; secrets redacted)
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
- Model jailbreak / `aig-model-scan` wrapper (or thin eval harness)
- Job API, webhooks / triage
- Optional ASM profile (subfinder/httpx) only if selling external discovery

## Marketing hero (`website/`)

Landing/hero UI lives under [`website/`](website/) (Vite + React). The live
product app at defentra.ai is hosted separately; this folder is the in-repo
surface for hero/atmosphere iteration.

```bash
cd website && npm install && npm run dev
```

## Development

```bash
pip install -e ".[dev]"
pytest
```
