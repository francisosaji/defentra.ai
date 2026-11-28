"""ProjectDiscovery Nuclei adapter (upstream CLI; JSONL → Finding)."""

from __future__ import annotations

from pathlib import Path

from defentra.engine.base import Engine, EngineContext, EngineTarget, EngineUnavailable
from defentra.engine.subprocess_util import read_jsonl, run_command
from defentra.schema.finding import Finding, Location, Severity

NUCLEI_URL = "https://github.com/projectdiscovery/nuclei"


class NucleiEngine(Engine):
    """
    Wrap upstream ProjectDiscovery ``nuclei`` (not ScopeSentry's embedded fork).

    Targets: ``--url`` / ``-u``, or a list file via ``params.list``.
    Templates: ``params.templates`` (path or comma-separated); default = installed set.
    """

    name = "nuclei"
    description = (
        "Template-based vulnerability scan via ProjectDiscovery Nuclei "
        f"({NUCLEI_URL})."
    )
    binaries = ("nuclei",)

    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        binary = self.require_binary()
        out = ctx.work_dir / "nuclei.jsonl"

        list_file = target.params.get("list")
        url = target.url or target.params.get("target")
        if not url and not list_file:
            raise EngineUnavailable("nuclei requires --url or params.list (target file)")

        argv = [
            binary,
            "-jsonl",
            "-o",
            str(out),
            "-silent",
            "-nc",  # no color
        ]
        if url:
            argv.extend(["-u", str(url)])
        if list_file:
            argv.extend(["-l", str(Path(list_file))])

        templates = target.params.get("templates") or target.params.get("t")
        if templates:
            # Accept str, Path, or list.
            if isinstance(templates, (list, tuple)):
                for t in templates:
                    argv.extend(["-t", str(t)])
            else:
                argv.extend(["-t", str(templates)])

        severity = target.params.get("severity")
        if severity:
            argv.extend(["-severity", str(severity)])
        tags = target.params.get("tags")
        if tags:
            argv.extend(["-tags", str(tags) if not isinstance(tags, list) else ",".join(tags)])
        rate_limit = target.params.get("rate_limit")
        if rate_limit is not None:
            argv.extend(["-rate-limit", str(rate_limit)])
        if target.params.get("include_rr") or target.params.get("include-rr"):
            argv.append("-include-rr")

        proc = run_command(argv, timeout=ctx.timeout_seconds)
        # Nuclei exits 0 with findings; some versions use non-zero on errors only.
        if proc.returncode not in (0, 1) and not out.exists():
            raise RuntimeError(
                f"nuclei failed (exit {proc.returncode}): "
                f"{proc.stderr.strip() or proc.stdout.strip()[:500]}"
            )
        if not out.exists():
            # Fallback: JSONL on stdout.
            text = proc.stdout.strip()
            if text:
                out.write_text(text + "\n", encoding="utf-8")
            else:
                return []

        rows = read_jsonl(out)
        return _parse_nuclei(rows, engine=self.name)


def _parse_nuclei(rows: list[dict], *, engine: str) -> list[Finding]:
    findings: list[Finding] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        info = row.get("info") or {}
        if not isinstance(info, dict):
            info = {}

        template_id = (
            row.get("template-id")
            or row.get("templateID")
            or row.get("template-path")
            or row.get("template")
            or info.get("name")
        )
        name = info.get("name") or template_id or "Nuclei match"
        severity = Severity.from_string(info.get("severity") or row.get("severity"))
        description = info.get("description")
        matched = (
            row.get("matched-at")
            or row.get("matched")
            or row.get("host")
            or row.get("url")
            or row.get("ip")
        )
        refs = info.get("reference") or info.get("references") or []
        if isinstance(refs, str):
            refs = [refs]
        tags = list(info.get("tags") or [])
        if "nuclei" not in tags:
            tags = [*tags, "nuclei"]

        classification = info.get("classification") or {}
        cve: list[str] = []
        cve_id = classification.get("cve-id") or classification.get("cve_id")
        if cve_id:
            if isinstance(cve_id, str):
                cve = [cve_id]
            else:
                cve = [str(x) for x in cve_id]
        for maybe in refs:
            if isinstance(maybe, str) and maybe.upper().startswith("CVE-") and maybe not in cve:
                cve.append(maybe)

        evidence_parts = []
        if row.get("matcher-name"):
            evidence_parts.append(f"matcher={row['matcher-name']}")
        if row.get("extracted-results"):
            evidence_parts.append(f"extracted={row['extracted-results']}")
        curl = row.get("curl-command")
        if curl:
            evidence_parts.append(str(curl)[:200])
        req = row.get("request")
        if req and not evidence_parts:
            evidence_parts.append(str(req)[:200])

        findings.append(
            Finding(
                engine=engine,
                rule_id=str(template_id) if template_id else None,
                severity=severity,
                title=str(name),
                description=description,
                evidence="; ".join(evidence_parts) if evidence_parts else None,
                location=Location(url=str(matched)) if matched else None,
                cve=cve,
                remediation=None,
                references=[*list(refs)[:10], NUCLEI_URL],
                tags=tags,
                confidence=row.get("type"),
                raw=row,
            )
        )
    return findings
