"""Gitleaks secrets scanner adapter."""

from __future__ import annotations

from pathlib import Path

from defentra.engine.base import Engine, EngineContext, EngineTarget, EngineUnavailable
from defentra.engine.subprocess_util import read_json, run_command
from defentra.schema.finding import Finding, Location, Severity


class GitleaksEngine(Engine):
    name = "gitleaks"
    description = "Detect secrets and credentials in source trees / git history (Gitleaks CLI)."
    binaries = ("gitleaks",)

    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        if not target.path:
            raise EngineUnavailable("gitleaks requires a filesystem path (--path)")
        binary = self.require_binary()
        out = ctx.work_dir / "gitleaks-report.json"
        # Prefer directory scan (works without .git); fall back to git if requested.
        mode = (target.params.get("mode") or "dir").lower()
        argv = [
            binary,
            "detect",
            f"--source={target.path}",
            f"--report-path={out}",
            "--report-format=json",
            "--no-banner",
            "--exit-code=0",
        ]
        if mode == "dir":
            argv.append("--no-git")

        proc = run_command(argv, cwd=target.path, timeout=ctx.timeout_seconds)
        if proc.returncode not in (0, 1) and not out.exists():
            raise RuntimeError(
                f"gitleaks failed (exit {proc.returncode}): {proc.stderr.strip() or proc.stdout.strip()}"
            )

        if not out.exists():
            return []

        data = read_json(out)
        # Gitleaks may emit a list or {"Findings": [...]} depending on version.
        if isinstance(data, dict):
            rows = data.get("Findings") or data.get("findings") or []
        else:
            rows = data or []

        findings: list[Finding] = []
        for row in rows:
            file_path = row.get("File") or row.get("file")
            start = row.get("StartLine") or row.get("startLine")
            end = row.get("EndLine") or row.get("endLine")
            rule = row.get("RuleID") or row.get("ruleId") or row.get("Description")
            desc = row.get("Description") or row.get("description") or "Secret detected"
            secret = row.get("Secret") or row.get("Match") or ""
            evidence = (secret[:80] + "…") if len(str(secret)) > 80 else secret
            findings.append(
                Finding(
                    engine=self.name,
                    rule_id=str(rule) if rule else None,
                    severity=Severity.HIGH,
                    title=desc if isinstance(desc, str) else "Secret detected",
                    description=f"Gitleaks rule {rule}" if rule else None,
                    evidence=str(evidence) if evidence else None,
                    location=Location(
                        path=_rel(target.path, file_path),
                        start_line=int(start) if start else None,
                        end_line=int(end) if end else None,
                    )
                    if file_path
                    else None,
                    tags=["secrets"],
                    confidence=row.get("Entropy") and "high" or None,
                    raw=row if isinstance(row, dict) else {"value": row},
                )
            )
        return findings


def _rel(root: Path, file_path: str | None) -> str | None:
    if not file_path:
        return None
    try:
        return str(Path(file_path).resolve().relative_to(root.resolve()))
    except Exception:  # noqa: BLE001
        return file_path
