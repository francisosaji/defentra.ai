"""Tencent AI-Infra-Guard infra-scan adapter (official CLI, not Autumn-27 fork)."""

from __future__ import annotations

from pathlib import Path

from defentra.engine.base import Engine, EngineContext, EngineTarget, EngineUnavailable
from defentra.engine.subprocess_util import read_json, run_command
from defentra.schema.finding import Finding, Location, Severity

# Attribution required by AIG NOTICE when integrating / redistributing.
AIG_ATTRIBUTION = "Based on Tencent Zhuque Lab AI-Infra-Guard"
AIG_URL = "https://github.com/Tencent/AI-Infra-Guard"

# Optional local overlays for fingerprints / advisories (reuse upstream data layout).
# Place YAML under these dirs or pass --fps / --vul via engine params.
DEFAULT_FPS_HINT = "vendor/aig-data/fingerprints"
DEFAULT_VULN_HINT = "vendor/aig-data/vuln_en"


class AigInfraEngine(Engine):
    """
    Wrap published `aig-infra-scan` (PyPI / Go binary).

    Prefer official Tencent releases over any Autumn-27 fork.
    Fingerprint + advisory YAML may be overlaid via params:
      fps: path to fingerprint dir (upstream data/fingerprints)
      vul: path to advisory dir (upstream data/vuln_en)
    """

    name = "aig-infra"
    description = (
        "AI infrastructure fingerprint + CVE match via aig-infra-scan "
        f"({AIG_ATTRIBUTION}: {AIG_URL})."
    )
    binaries = ("aig-infra-scan", "ai-infra-guard")

    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        url = target.url or target.params.get("target")
        if not url:
            raise EngineUnavailable("aig-infra requires a URL (--url)")
        binary = self.require_binary()
        out = ctx.work_dir / "aig-infra.json"

        argv = [
            binary,
            "-t",
            url,
            "--json",
            "--lang",
            "en",
            "-o",
            str(out),
        ]
        fps = target.params.get("fps")
        vul = target.params.get("vul")
        if fps:
            argv.extend(["--fps", str(Path(fps))])
        if vul:
            argv.extend(["--vul", str(Path(vul))])

        proc = run_command(argv, timeout=ctx.timeout_seconds)
        if proc.returncode != 0 and not out.exists():
            raise RuntimeError(
                f"aig-infra-scan failed (exit {proc.returncode}): "
                f"{proc.stderr.strip() or proc.stdout.strip()}"
            )
        if not out.exists():
            # Some builds print JSON to stdout.
            text = proc.stdout.strip()
            if text.startswith("{") or text.startswith("["):
                out.write_text(text, encoding="utf-8")
            else:
                return []

        data = read_json(out)
        return _parse_aig_infra(data, engine=self.name, target_url=url)


def _parse_aig_infra(data: dict | list, *, engine: str, target_url: str) -> list[Finding]:
    """
    Map CallbackScanResult-shaped JSON into Finding[].

    Expected shape (per AIG docs / plugins):
      target_url, fingerprint, vulnerabilities[] with
      cve, severity, summary, details, security_advise, references
    Also tolerate list-of-results and advisory-style keys.
    """
    findings: list[Finding] = []
    results = data if isinstance(data, list) else [data]

    for block in results:
        if not isinstance(block, dict):
            continue
        url = block.get("target_url") or block.get("url") or target_url
        fingerprint = block.get("fingerprint") or block.get("product") or block.get("name")
        product = fingerprint if isinstance(fingerprint, str) else None
        vulns = (
            block.get("vulnerabilities")
            or block.get("advisories")
            or block.get("vulns")
            or []
        )
        # Fingerprint-only hit (no CVE) still useful as inventory signal.
        if not vulns and product:
            findings.append(
                Finding(
                    engine=engine,
                    rule_id="ai-infra-fingerprint",
                    severity=Severity.INFO,
                    title=f"AI infrastructure detected: {product}",
                    description=AIG_ATTRIBUTION,
                    location=Location(url=url),
                    fingerprint=product,
                    product=product,
                    tags=["ai-infra", "fingerprint"],
                    references=[AIG_URL],
                    raw=block,
                )
            )
            continue

        for vuln in vulns:
            if not isinstance(vuln, dict):
                continue
            cve = vuln.get("cve") or vuln.get("CVE") or vuln.get("id")
            ghsa = vuln.get("ghsa") or vuln.get("GHSA")
            cve_list = [cve] if cve and str(cve).upper().startswith("CVE-") else []
            ghsa_list = []
            if ghsa:
                ghsa_list = [ghsa] if isinstance(ghsa, str) else list(ghsa)
            elif cve and str(cve).upper().startswith("GHSA-"):
                ghsa_list = [cve]
                cve_list = []

            summary = vuln.get("summary") or vuln.get("title") or cve or "AI infra advisory"
            details = vuln.get("details") or vuln.get("description")
            refs = vuln.get("references") or vuln.get("reference") or []
            if isinstance(refs, str):
                refs = [refs]

            findings.append(
                Finding(
                    engine=engine,
                    rule_id=str(cve) if cve else None,
                    severity=Severity.from_string(vuln.get("severity") or vuln.get("level")),
                    title=str(summary),
                    description=details,
                    evidence=product,
                    location=Location(url=url),
                    cve=cve_list,
                    ghsa=ghsa_list,
                    fingerprint=product,
                    product=product,
                    remediation=vuln.get("security_advise")
                    or vuln.get("remediation")
                    or vuln.get("security_advice"),
                    references=[*list(refs)[:10], AIG_URL],
                    tags=["ai-infra", "advisory"],
                    raw=vuln,
                )
            )
    return findings
