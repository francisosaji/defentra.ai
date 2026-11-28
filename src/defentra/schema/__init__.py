"""Unified finding schema (SARIF-oriented)."""

from defentra.schema.finding import Finding, Location, ScanResult, Severity
from defentra.schema.sarif import findings_to_sarif, sarif_to_findings

__all__ = [
    "Finding",
    "Location",
    "ScanResult",
    "Severity",
    "findings_to_sarif",
    "sarif_to_findings",
]
