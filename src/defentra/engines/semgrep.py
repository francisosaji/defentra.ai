"""Semgrep SAST adapter (SARIF ingest)."""

from __future__ import annotations

from defentra.engine.base import Engine, EngineContext, EngineTarget, EngineUnavailable
from defentra.engine.subprocess_util import read_json, run_command
from defentra.schema.finding import Finding
from defentra.schema.sarif import sarif_to_findings


class SemgrepEngine(Engine):
    name = "semgrep"
    description = "Static analysis via Semgrep CLI (SARIF output normalized to Finding)."
    binaries = ("semgrep",)

    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        if not target.path:
            raise EngineUnavailable("semgrep requires a filesystem path (--path)")
        binary = self.require_binary()
        out = ctx.work_dir / "semgrep.sarif.json"
        config = target.params.get("config") or "auto"
        argv = [
            binary,
            "scan",
            "--sarif",
            f"--config={config}",
            "--quiet",
            "--metrics=off",
            str(target.path),
        ]
        proc = run_command(argv, timeout=ctx.timeout_seconds)
        # Semgrep writes SARIF to stdout when --sarif is set.
        if proc.returncode not in (0, 1):
            raise RuntimeError(
                f"semgrep failed (exit {proc.returncode}): {proc.stderr.strip() or proc.stdout[:500]}"
            )
        text = proc.stdout.strip()
        if not text:
            return []
        out.write_text(text, encoding="utf-8")
        document = read_json(out)
        findings = sarif_to_findings(document, default_engine=self.name)
        for f in findings:
            f.engine = self.name
            if "sast" not in f.tags:
                f.tags = [*f.tags, "sast"]
        return findings
