"""Unified Finding model aligned with SARIF-oriented fields."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any
from uuid import uuid4

from pydantic import BaseModel, Field


class Severity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    INFO = "info"
    UNKNOWN = "unknown"

    @classmethod
    def from_string(cls, value: str | None) -> Severity:
        if not value:
            return cls.UNKNOWN
        key = value.strip().lower()
        aliases = {
            "critical": cls.CRITICAL,
            "high": cls.HIGH,
            "error": cls.HIGH,
            "medium": cls.MEDIUM,
            "moderate": cls.MEDIUM,
            "warning": cls.MEDIUM,
            "low": cls.LOW,
            "note": cls.LOW,
            "info": cls.INFO,
            "informational": cls.INFO,
            "none": cls.INFO,
            "unknown": cls.UNKNOWN,
        }
        return aliases.get(key, cls.UNKNOWN)


class Location(BaseModel):
    """File path, URL, or both — maps to SARIF physicalLocation / logicalLocation."""

    path: str | None = None
    start_line: int | None = None
    end_line: int | None = None
    start_column: int | None = None
    end_column: int | None = None
    url: str | None = None
    snippet: str | None = None

    def display(self) -> str:
        if self.path and self.start_line:
            return f"{self.path}:{self.start_line}"
        if self.path:
            return self.path
        if self.url:
            return self.url
        return ""


class Finding(BaseModel):
    """Normalized finding produced by any Defentra engine."""

    id: str = Field(default_factory=lambda: str(uuid4()))
    engine: str
    rule_id: str | None = None
    severity: Severity = Severity.UNKNOWN
    title: str
    description: str | None = None
    evidence: str | None = None
    location: Location | None = None
    cve: list[str] = Field(default_factory=list)
    ghsa: list[str] = Field(default_factory=list)
    fingerprint: str | None = None
    product: str | None = None
    owasp: list[str] = Field(default_factory=list)
    owasp_asi: list[str] = Field(default_factory=list)
    remediation: str | None = None
    references: list[str] = Field(default_factory=list)
    confidence: str | None = None
    tags: list[str] = Field(default_factory=list)
    raw: dict[str, Any] | None = None

    def to_dict(self) -> dict[str, Any]:
        return self.model_dump(mode="json", exclude_none=True)


class ScanResult(BaseModel):
    """Aggregate result from one or more engines."""

    scan_id: str = Field(default_factory=lambda: str(uuid4()))
    started_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    finished_at: datetime | None = None
    engines: list[str] = Field(default_factory=list)
    findings: list[Finding] = Field(default_factory=list)
    skipped: dict[str, str] = Field(default_factory=dict)
    errors: dict[str, str] = Field(default_factory=dict)
    meta: dict[str, Any] = Field(default_factory=dict)

    def mark_finished(self) -> None:
        self.finished_at = datetime.now(timezone.utc)

    def to_dict(self) -> dict[str, Any]:
        return self.model_dump(mode="json", exclude_none=True)
