"""SARIF 2.1.0 import/export helpers for Defentra findings."""

from __future__ import annotations

from typing import Any

from defentra.schema.finding import Finding, Location, Severity

SARIF_VERSION = "2.1.0"
SARIF_SCHEMA = (
    "https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json"
)

_LEVEL_TO_SEVERITY = {
    "error": Severity.HIGH,
    "warning": Severity.MEDIUM,
    "note": Severity.LOW,
    "none": Severity.INFO,
}

_SEVERITY_TO_LEVEL = {
    Severity.CRITICAL: "error",
    Severity.HIGH: "error",
    Severity.MEDIUM: "warning",
    Severity.LOW: "note",
    Severity.INFO: "note",
    Severity.UNKNOWN: "warning",
}


def findings_to_sarif(
    findings: list[Finding],
    *,
    tool_name: str = "defentra",
    tool_version: str = "0.1.0",
) -> dict[str, Any]:
    """Export normalized findings as a SARIF 2.1.0 document."""
    rules: dict[str, dict[str, Any]] = {}
    results: list[dict[str, Any]] = []

    for finding in findings:
        rule_id = finding.rule_id or finding.id
        if rule_id not in rules:
            rules[rule_id] = {
                "id": rule_id,
                "name": finding.title,
                "shortDescription": {"text": finding.title},
                "fullDescription": {"text": finding.description or finding.title},
                "help": {"text": finding.remediation or ""},
                "properties": {
                    "engine": finding.engine,
                    "tags": finding.tags,
                    "cve": finding.cve,
                    "ghsa": finding.ghsa,
                    "owasp": finding.owasp,
                    "owasp_asi": finding.owasp_asi,
                    "product": finding.product,
                    "fingerprint": finding.fingerprint,
                    "severity": finding.severity.value,
                },
            }

        result: dict[str, Any] = {
            "ruleId": rule_id,
            "level": _SEVERITY_TO_LEVEL.get(finding.severity, "warning"),
            "message": {"text": finding.title},
            "properties": {
                "engine": finding.engine,
                "findingId": finding.id,
                "confidence": finding.confidence,
            },
        }
        if finding.evidence:
            result["message"]["text"] = f"{finding.title}\n{finding.evidence}"

        if finding.location:
            loc = finding.location
            physical: dict[str, Any] = {"artifactLocation": {}}
            if loc.path:
                physical["artifactLocation"]["uri"] = loc.path
            elif loc.url:
                physical["artifactLocation"]["uri"] = loc.url
            if loc.start_line is not None:
                physical["region"] = {"startLine": loc.start_line}
                if loc.end_line is not None:
                    physical["region"]["endLine"] = loc.end_line
                if loc.start_column is not None:
                    physical["region"]["startColumn"] = loc.start_column
                if loc.end_column is not None:
                    physical["region"]["endColumn"] = loc.end_column
                if loc.snippet:
                    physical["region"]["snippet"] = {"text": loc.snippet}
            if physical.get("artifactLocation"):
                result["locations"] = [{"physicalLocation": physical}]

        results.append(result)

    return {
        "$schema": SARIF_SCHEMA,
        "version": SARIF_VERSION,
        "runs": [
            {
                "tool": {
                    "driver": {
                        "name": tool_name,
                        "version": tool_version,
                        "informationUri": "https://github.com/francisosaji/defentra.ai",
                        "rules": list(rules.values()),
                    }
                },
                "results": results,
            }
        ],
    }


def sarif_to_findings(document: dict[str, Any], *, default_engine: str = "sarif") -> list[Finding]:
    """Import SARIF results into Defentra findings (used by Semgrep / future aig-mcp)."""
    findings: list[Finding] = []
    for run in document.get("runs", []) or []:
        driver = (run.get("tool") or {}).get("driver") or {}
        engine = driver.get("name") or default_engine
        rule_index: dict[str, dict[str, Any]] = {
            r.get("id", ""): r for r in (driver.get("rules") or []) if r.get("id")
        }

        for result in run.get("results") or []:
            rule_id = result.get("ruleId")
            rule = rule_index.get(rule_id or "", {})
            props = {**(rule.get("properties") or {}), **(result.get("properties") or {})}
            level = (result.get("level") or "warning").lower()
            severity = Severity.from_string(props.get("severity") or _LEVEL_TO_SEVERITY.get(level, Severity.UNKNOWN).value)

            message = result.get("message") or {}
            title = message.get("text") or rule.get("name") or rule_id or "Finding"
            if "\n" in title:
                title = title.split("\n", 1)[0]

            location = _location_from_sarif_result(result)
            findings.append(
                Finding(
                    engine=str(props.get("engine") or engine),
                    rule_id=rule_id,
                    severity=severity,
                    title=title[:500],
                    description=(rule.get("fullDescription") or {}).get("text")
                    or message.get("text"),
                    evidence=message.get("text") if "\n" in (message.get("text") or "") else None,
                    location=location,
                    cve=list(props.get("cve") or []),
                    ghsa=list(props.get("ghsa") or []),
                    fingerprint=props.get("fingerprint"),
                    product=props.get("product"),
                    owasp=list(props.get("owasp") or []),
                    owasp_asi=list(props.get("owasp_asi") or []),
                    remediation=(rule.get("help") or {}).get("text") or None,
                    confidence=props.get("confidence"),
                    tags=list(props.get("tags") or []),
                    raw=result,
                )
            )
    return findings


def _location_from_sarif_result(result: dict[str, Any]) -> Location | None:
    locations = result.get("locations") or []
    if not locations:
        return None
    physical = (locations[0].get("physicalLocation") or {})
    artifact = physical.get("artifactLocation") or {}
    region = physical.get("region") or {}
    uri = artifact.get("uri")
    snippet = ((region.get("snippet") or {}).get("text")) if region else None
    is_url = bool(uri and (uri.startswith("http://") or uri.startswith("https://")))
    return Location(
        path=None if is_url else uri,
        url=uri if is_url else None,
        start_line=region.get("startLine"),
        end_line=region.get("endLine"),
        start_column=region.get("startColumn"),
        end_column=region.get("endColumn"),
        snippet=snippet,
    )
