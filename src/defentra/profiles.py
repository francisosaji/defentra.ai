"""Named scan profiles — engine sets for common Defentra use cases."""

from __future__ import annotations

# Profiles select which registered engines run. Callers may still override with
# explicit ``--engine`` flags; ``--profile`` expands to an engine list.
SCAN_PROFILES: dict[str, list[str]] = {
    # Classical AppSec baseline
    "appsec": ["gitleaks", "semgrep", "trivy"],
    # AI infrastructure fingerprint + MCP
    "ai": ["aig-infra", "aig-mcp"],
    # Agent Skill package audit (OpenClaw-style skill dirs)
    "ai-skills": ["aig-skill"],
    # Dynamic agent black-box (OWASP ASI)
    "ai-agent": ["aig-agent"],
    # Optional deep AI surface: infra + MCP + skills + live agent
    "ai-deep": ["aig-infra", "aig-mcp", "aig-skill", "aig-agent"],
    # Classic web DAST companions (kept separate from agent-scan)
    "web-dast": ["nuclei", "zap"],
}


def list_profiles() -> dict[str, list[str]]:
    return {name: list(engines) for name, engines in sorted(SCAN_PROFILES.items())}


def resolve_profile(name: str) -> list[str]:
    key = name.strip().lower()
    try:
        return list(SCAN_PROFILES[key])
    except KeyError as exc:
        known = ", ".join(sorted(SCAN_PROFILES)) or "(none)"
        raise KeyError(f"Unknown scan profile '{name}'. Known: {known}") from exc
