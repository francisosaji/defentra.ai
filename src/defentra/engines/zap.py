"""OWASP ZAP baseline / API-friendly subprocess adapter."""

from __future__ import annotations

import re
from pathlib import Path

from defentra.engine.base import Engine, EngineContext, EngineTarget, EngineUnavailable
from defentra.engine.subprocess_util import read_json, run_command
from defentra.schema.finding import Finding, Location, Severity

ZAP_URL = "https://www.zaproxy.org/"


class ZapEngine(Engine):
    """
    Wrap OWASP ZAP baseline (and optional API scan) scripts.

    Prefers ``zap-baseline.py`` (Docker/CI entrypoint) with ``-J`` JSON report.
    Mode ``api`` uses ``zap-api-scan.py`` when OpenAPI/GraphQL targets are given
    via ``params.openapi`` / ``params.graphql`` / ``params.api_file``.

    Does not start a long-lived ZAP daemon; this is a subprocess wrap only.
    """

    name = "zap"
    description = (
        "Classic web DAST via OWASP ZAP baseline / API scan scripts "
        f"({ZAP_URL})."
    )
    binaries = (
        "zap-baseline.py",
        "zap-baseline",
        "zap-api-scan.py",
        "zap-api-scan",
        "zap.sh",
    )

    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        url = target.url or target.params.get("target")
        if not url:
            raise EngineUnavailable("zap requires --url")

        mode = (target.params.get("mode") or "baseline").lower()
        out = ctx.work_dir / "zap-report.json"

        if mode == "api":
            binary = self._resolve_binary(("zap-api-scan.py", "zap-api-scan", "zap-baseline.py", "zap-baseline"))
            argv = self._api_argv(binary, url, out, target)
        else:
            binary = self._resolve_binary(("zap-baseline.py", "zap-baseline", "zap.sh"))
            if Path(binary).name in ("zap.sh", "zap"):
                # Headless cmdline fallback when only the core ZAP binary is present.
                argv = [
                    binary,
                    "-cmd",
                    "-quickurl",
                    url,
                    "-quickout",
                    str(out),
                    "-quickprogress",
                ]
            else:
                argv = self._baseline_argv(binary, url, out, target)

        proc = run_command(argv, timeout=ctx.timeout_seconds, cwd=ctx.work_dir)
        # Baseline scripts: 0 = ok, 1 = warnings, 2 = failures, 3 = error.
        if proc.returncode not in (0, 1, 2) and not out.exists():
            raise RuntimeError(
                f"zap failed (exit {proc.returncode}): "
                f"{proc.stderr.strip() or proc.stdout.strip()[:500]}"
            )
        if not out.exists():
            # Some images write under ./zap/wrk/ relative paths.
            alt = ctx.work_dir / "zap" / "wrk" / out.name
            if alt.exists():
                out = alt
            else:
                return []

        data = read_json(out)
        return _parse_zap(data, engine=self.name, target_url=url)

    def _resolve_binary(self, preferred: tuple[str, ...]) -> str:
        import shutil

        for name in preferred:
            found = shutil.which(name)
            if found:
                return found
        return self.require_binary()

    def _baseline_argv(
        self, binary: str, url: str, out: Path, target: EngineTarget
    ) -> list[str]:
        # -J writes JSON report (relative to CWD / /zap/wrk in Docker).
        argv = [binary, "-t", url, "-J", out.name]
        mins = target.params.get("mins") or target.params.get("minutes")
        if mins is not None:
            argv.extend(["-m", str(mins)])
        config = target.params.get("config")
        if config:
            argv.extend(["-c", str(config)])
        if target.params.get("ajax"):
            argv.append("-j")  # use Ajax spider when supported
        if target.params.get("debug"):
            argv.append("-d")
        return argv

    def _api_argv(
        self, binary: str, url: str, out: Path, target: EngineTarget
    ) -> list[str]:
        name = Path(binary).name
        if name.startswith("zap-baseline"):
            # Fall back to baseline if api-scan script is missing.
            return self._baseline_argv(binary, url, out, target)

        argv = [binary, "-t", url, "-J", out.name]
        openapi = target.params.get("openapi") or target.params.get("api_file")
        if openapi:
            argv.extend(["-f", "openapi", "-t", str(openapi)])
            # zap-api-scan uses -t for the API definition; target host via -O / context.
            host = target.params.get("host") or url
            argv = [binary, "-t", str(openapi), "-f", "openapi", "-J", out.name]
            if host:
                argv.extend(["-O", str(host)])
        graphql = target.params.get("graphql")
        if graphql and not openapi:
            argv = [binary, "-t", str(graphql), "-f", "graphql", "-J", out.name]
        return argv


def _parse_zap(data: dict | list, *, engine: str, target_url: str) -> list[Finding]:
    """
    Normalize ZAP JSON reports.

    Tolerates:
      - baseline ``site[].alerts[]`` shape
      - API ``alerts[]`` / core view alerts
      - report JSON with ``@version`` / ``site``
    """
    findings: list[Finding] = []
    alerts: list[dict] = []

    if isinstance(data, list):
        alerts = [a for a in data if isinstance(a, dict)]
    elif isinstance(data, dict):
        if "alerts" in data and isinstance(data["alerts"], list):
            alerts = [a for a in data["alerts"] if isinstance(a, dict)]
        else:
            for site in data.get("site") or []:
                if not isinstance(site, dict):
                    continue
                for alert in site.get("alerts") or []:
                    if isinstance(alert, dict):
                        # Attach site name for URL fallback.
                        enriched = dict(alert)
                        enriched.setdefault("@site", site.get("@name") or site.get("name"))
                        alerts.append(enriched)

    for alert in alerts:
        name = (
            alert.get("alert")
            or alert.get("name")
            or alert.get("plugin")
            or "ZAP alert"
        )
        plugin_id = alert.get("pluginid") or alert.get("pluginId") or alert.get("plugin")
        risk = alert.get("riskdesc") or alert.get("risk") or alert.get("riskcode")
        severity = _zap_severity(risk, alert.get("riskcode"))
        desc = alert.get("desc") or alert.get("description")
        solution = alert.get("solution")
        refs = alert.get("reference") or alert.get("references") or []
        if isinstance(refs, str):
            # ZAP often embeds HTML <p> links; keep as single reference blob trimmed.
            refs = [refs[:500]] if refs.strip() else []

        # Instances may be nested under alert.
        instances = alert.get("instances") or alert.get("instance") or []
        if isinstance(instances, dict):
            instances = [instances]
        if not instances:
            instances = [{"uri": alert.get("url") or alert.get("uri") or target_url}]

        for inst in instances:
            if not isinstance(inst, dict):
                continue
            uri = (
                inst.get("uri")
                or inst.get("url")
                or alert.get("@site")
                or target_url
            )
            evidence = inst.get("evidence") or alert.get("evidence")
            param = inst.get("param") or inst.get("parameter")
            if param and evidence:
                evidence = f"{param}: {evidence}"
            elif param and not evidence:
                evidence = str(param)

            cwes = _cwe_list(alert)
            tags = ["dast", "zap", "baseline", *cwes]
            findings.append(
                Finding(
                    engine=engine,
                    rule_id=str(plugin_id) if plugin_id else None,
                    severity=severity,
                    title=str(name),
                    description=_strip_html(desc) if desc else None,
                    evidence=str(evidence)[:500] if evidence else None,
                    location=Location(url=str(uri)) if uri else Location(url=target_url),
                    remediation=_strip_html(solution) if solution else None,
                    references=[*list(refs)[:5], ZAP_URL],
                    owasp=_owasp_list(alert),
                    tags=tags,
                    confidence=str(alert.get("confidence") or alert.get("confidencecode") or "")
                    or None,
                    raw=alert,
                )
            )
    return findings


def _zap_severity(risk: object, riskcode: object = None) -> Severity:
    if riskcode is not None:
        # ZAP riskcode: 0 Informational, 1 Low, 2 Medium, 3 High
        try:
            code = int(riskcode)
            return {
                0: Severity.INFO,
                1: Severity.LOW,
                2: Severity.MEDIUM,
                3: Severity.HIGH,
            }.get(code, Severity.UNKNOWN)
        except (TypeError, ValueError):
            pass
    if risk is None:
        return Severity.UNKNOWN
    text = str(risk).lower()
    # riskdesc often looks like "Medium (Medium)".
    for token in ("critical", "high", "medium", "low", "informational", "info"):
        if token in text:
            return Severity.from_string(token)
    return Severity.from_string(text)


def _cwe_list(alert: dict) -> list[str]:
    """Return CWE tags (Finding has no dedicated cwe field)."""
    cweid = alert.get("cweid") or alert.get("cweId")
    if cweid and str(cweid) not in ("-1", "0"):
        return [f"CWE-{cweid}"]
    return []


def _owasp_list(alert: dict) -> list[str]:
    owasp = alert.get("owasp")
    if isinstance(owasp, list):
        return [str(x) for x in owasp]
    if isinstance(owasp, str) and owasp:
        return [owasp]
    return []


def _strip_html(value: str | None) -> str | None:
    if not value:
        return None
    text = re.sub(r"<[^>]+>", " ", value)
    text = re.sub(r"\s+", " ", text).strip()
    return text or None
