"""Tencent AI-Infra-Guard mcp-scan adapter (official CLI; SARIF → Finding)."""

from __future__ import annotations

import os
from pathlib import Path

from defentra.engine.base import Engine, EngineContext, EngineTarget, EngineUnavailable
from defentra.engine.subprocess_util import read_json, run_command
from defentra.engines.aig_infra import AIG_ATTRIBUTION, AIG_URL
from defentra.schema.finding import Finding
from defentra.schema.sarif import sarif_to_findings


class AigMcpEngine(Engine):
    """
    Wrap published `aig-mcp-scan` (PyPI).

    Static mode: ``--repo <checkout> -o findings.sarif.json``
    Dynamic mode: ``--server_url <mcp-url>`` (optional, via params / target.url)

    Prefer official Tencent releases. LLM credentials come from the environment
    (``LLM_API_KEY`` / ``OPENAI_API_KEY`` / ``OPENROUTER_API_KEY``) or params.
    """

    name = "aig-mcp"
    description = (
        "MCP server audit via aig-mcp-scan (SARIF 2.1.0) "
        f"({AIG_ATTRIBUTION}: {AIG_URL})."
    )
    binaries = ("aig-mcp-scan",)

    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        binary = self.require_binary()
        out = ctx.work_dir / "aig-mcp.sarif.json"

        server_url = target.params.get("server_url") or (
            target.url if target.url and _looks_like_mcp_url(target.url) else None
        )
        repo = target.path
        if not repo and not server_url:
            raise EngineUnavailable(
                "aig-mcp requires --path (MCP server checkout) or params.server_url / MCP URL"
            )

        argv = [binary, "-o", str(out), "--language", "en"]
        if repo:
            argv.extend(["--repo", str(Path(repo))])
        if server_url:
            argv.extend(["--server_url", str(server_url)])

        model = target.params.get("model")
        if model:
            argv.extend(["-m", str(model)])
        prompt = target.params.get("prompt")
        if prompt:
            argv.extend(["-p", str(prompt)])
        base_url = target.params.get("base_url")
        if base_url:
            argv.extend(["--base_url", str(base_url)])
        api_key = target.params.get("api_key")
        if api_key:
            argv.extend(["-k", str(api_key)])
        for header in target.params.get("headers") or []:
            argv.extend(["--header", str(header)])
        if target.params.get("debug"):
            argv.append("--debug")

        env = None
        # Surface known LLM env vars into the child without inventing secrets.
        llm_keys = ("LLM_API_KEY", "OPENAI_API_KEY", "OPENROUTER_API_KEY")
        if any(os.environ.get(k) for k in llm_keys) or api_key:
            env = os.environ.copy()

        proc = run_command(argv, timeout=ctx.timeout_seconds, env=env)
        if proc.returncode != 0 and not out.exists():
            # CLI may still print SARIF on stdout.
            text = proc.stdout.strip()
            if text.startswith("{"):
                out.write_text(text, encoding="utf-8")
            else:
                raise RuntimeError(
                    f"aig-mcp-scan failed (exit {proc.returncode}): "
                    f"{proc.stderr.strip() or proc.stdout.strip()[:500]}"
                )
        if not out.exists():
            text = proc.stdout.strip()
            if text.startswith("{"):
                out.write_text(text, encoding="utf-8")
            else:
                return []

        document = read_json(out)
        findings = sarif_to_findings(document, default_engine=self.name)
        for f in findings:
            f.engine = self.name
            if AIG_URL not in f.references:
                f.references = [*f.references, AIG_URL]
            # Prefer remediation from SARIF properties.suggestion when present.
            suggestion = (f.raw or {}).get("properties", {}).get("suggestion") if f.raw else None
            if suggestion and not f.remediation:
                f.remediation = str(suggestion)
            tags = set(f.tags or [])
            tags.update({"mcp", "ai", "aig"})
            f.tags = sorted(tags)
            if not f.description:
                f.description = AIG_ATTRIBUTION
        return findings


def _looks_like_mcp_url(url: str) -> bool:
    """Heuristic: SSE/MCP endpoints; plain web URLs stay for nuclei/zap/aig-infra."""
    lower = url.lower()
    return any(token in lower for token in ("/sse", "/mcp", "mcp.", "modelcontextprotocol"))
