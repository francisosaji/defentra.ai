"""Trivy FS / image / config scanner adapter."""

from __future__ import annotations

from defentra.engine.base import Engine, EngineContext, EngineTarget, EngineUnavailable
from defentra.engine.subprocess_util import read_json, run_command
from defentra.schema.finding import Finding, Location, Severity


class TrivyEngine(Engine):
    name = "trivy"
    description = "Vulnerability / misconfig / secret scan via Trivy (fs or image)."
    binaries = ("trivy",)

    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        binary = self.require_binary()
        out = ctx.work_dir / "trivy-report.json"
        scanners = target.params.get("scanners") or "vuln,misconfig,secret"

        if target.image:
            argv = [
                binary,
                "image",
                "--format",
                "json",
                "--output",
                str(out),
                "--scanners",
                scanners,
                "--quiet",
                target.image,
            ]
        elif target.path:
            argv = [
                binary,
                "fs",
                "--format",
                "json",
                "--output",
                str(out),
                "--scanners",
                scanners,
                "--quiet",
                str(target.path),
            ]
        else:
            raise EngineUnavailable("trivy requires --path or --image")

        proc = run_command(argv, timeout=ctx.timeout_seconds)
        if proc.returncode not in (0, 1) and not out.exists():
            raise RuntimeError(
                f"trivy failed (exit {proc.returncode}): {proc.stderr.strip() or proc.stdout.strip()}"
            )
        if not out.exists():
            return []

        data = read_json(out)
        return _parse_trivy(data, engine=self.name)


def _parse_trivy(data: dict | list, *, engine: str) -> list[Finding]:
    findings: list[Finding] = []
    results = data.get("Results") if isinstance(data, dict) else data
    if not results:
        return findings

    for block in results:
        target_name = block.get("Target") or block.get("target")
        for vuln in block.get("Vulnerabilities") or []:
            cve = vuln.get("VulnerabilityID") or vuln.get("VulnerabilityId")
            sev = Severity.from_string(vuln.get("Severity"))
            pkg = vuln.get("PkgName") or vuln.get("PkgID")
            title = vuln.get("Title") or cve or "Vulnerability"
            findings.append(
                Finding(
                    engine=engine,
                    rule_id=cve,
                    severity=sev,
                    title=title,
                    description=vuln.get("Description"),
                    evidence=f"{pkg}@{vuln.get('InstalledVersion')}" if pkg else None,
                    location=Location(path=target_name) if target_name else None,
                    cve=[cve] if cve and str(cve).upper().startswith("CVE-") else [],
                    ghsa=[cve] if cve and str(cve).upper().startswith("GHSA-") else [],
                    remediation=vuln.get("FixedVersion")
                    and f"Upgrade to {vuln.get('FixedVersion')}"
                    or None,
                    references=list(vuln.get("References") or [])[:10],
                    tags=["sca", "trivy"],
                    raw=vuln,
                )
            )
        for mis in block.get("Misconfigurations") or []:
            findings.append(
                Finding(
                    engine=engine,
                    rule_id=mis.get("ID") or mis.get("AVDID"),
                    severity=Severity.from_string(mis.get("Severity")),
                    title=mis.get("Title") or mis.get("ID") or "Misconfiguration",
                    description=mis.get("Description") or mis.get("Message"),
                    location=Location(path=target_name) if target_name else None,
                    remediation=mis.get("Resolution"),
                    references=list(mis.get("References") or [])[:10],
                    tags=["misconfig", "trivy"],
                    raw=mis,
                )
            )
        for secret in block.get("Secrets") or []:
            findings.append(
                Finding(
                    engine=engine,
                    rule_id=secret.get("RuleID"),
                    severity=Severity.from_string(secret.get("Severity") or "HIGH"),
                    title=secret.get("Title") or "Secret detected",
                    evidence=secret.get("Match"),
                    location=Location(
                        path=secret.get("Target") or target_name,
                        start_line=secret.get("StartLine"),
                        end_line=secret.get("EndLine"),
                    ),
                    tags=["secrets", "trivy"],
                    raw=secret,
                )
            )
    return findings
