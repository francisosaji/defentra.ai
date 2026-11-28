"""Tencent AI-Infra-Guard skill-scan adapter (official CLI; SARIF → Finding)."""

from __future__ import annotations

import os
from pathlib import Path

from defentra.engine.base import Engine, EngineContext, EngineTarget, EngineUnavailable
from defentra.engine.subprocess_util import read_json, run_command
from defentra.engines.aig_infra import AIG_ATTRIBUTION, AIG_URL
from defentra.schema.finding import Finding
from defentra.schema.sarif import sarif_to_findings


class AigSkillEngine(Engine):
    """
    Wrap published ``aig-skill-scan`` (PyPI).

    Targets an Agent Skill package directory (OpenClaw-style)::

        aig-skill-scan --repo <skill-dir> -o findings.sarif.json --language en

    Prefer official Tencent releases. LLM credentials come from the environment
    (``LLM_API_KEY`` / ``OPENAI_API_KEY`` / ``OPENROUTER_API_KEY``) or params.
    """

    name = "aig-skill"
    description = (
        "Agent Skill package audit via aig-skill-scan (SARIF 2.1.0; "
        f"SkillTrustBench T01–T09) ({AIG_ATTRIBUTION}: {AIG_URL})."
    )
    binaries = ("aig-skill-scan",)

    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        binary = self.require_binary()
        out = ctx.work_dir / "aig-skill.sarif.json"

        repo = target.path or target.params.get("repo")
        if not repo:
            raise EngineUnavailable(
                "aig-skill requires --path to an Agent Skill package directory"
            )
        repo_path = Path(repo)
        if not repo_path.is_dir():
            raise EngineUnavailable(f"aig-skill skill package path is not a directory: {repo_path}")

        argv = [
            binary,
            "--repo",
            str(repo_path),
            "-o",
            str(out),
            "--language",
            "en",
        ]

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
        if target.params.get("debug"):
            argv.append("--debug")

        env = None
        llm_keys = ("LLM_API_KEY", "OPENAI_API_KEY", "OPENROUTER_API_KEY")
        if any(os.environ.get(k) for k in llm_keys) or api_key:
            env = os.environ.copy()

        proc = run_command(argv, timeout=ctx.timeout_seconds, env=env)
        if proc.returncode != 0 and not out.exists():
            text = proc.stdout.strip()
            if text.startswith("{"):
                out.write_text(text, encoding="utf-8")
            else:
                raise RuntimeError(
                    f"aig-skill-scan failed (exit {proc.returncode}): "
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
            suggestion = (f.raw or {}).get("properties", {}).get("suggestion") if f.raw else None
            if suggestion and not f.remediation:
                f.remediation = str(suggestion)
            tags = set(f.tags or [])
            tags.update({"skill", "ai", "aig", "agent-skill"})
            # SkillTrustBench rule ids are T01–T09.
            if f.rule_id and str(f.rule_id).upper().startswith("T"):
                tags.add(str(f.rule_id).upper())
            f.tags = sorted(tags)
            if not f.description:
                f.description = AIG_ATTRIBUTION
        return findings
