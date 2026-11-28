"""Abstract engine contract for Defentra scanners."""

from __future__ import annotations

import shutil
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from defentra.schema.finding import Finding


class EngineUnavailable(RuntimeError):
    """Raised when a required CLI binary or dependency is missing."""


@dataclass
class EngineTarget:
    """What to scan. Engines use the fields that apply to them."""

    path: Path | None = None
    url: str | None = None
    image: str | None = None
    params: dict[str, Any] = field(default_factory=dict)


@dataclass
class EngineContext:
    """Runtime options shared across engines."""

    work_dir: Path
    timeout_seconds: int = 600
    dry_run: bool = False
    extra: dict[str, Any] = field(default_factory=dict)


class Engine(ABC):
    """Pluggable scanner: install/health optional; run → Finding[]."""

    name: str
    description: str = ""
    # Binary names checked on PATH (first found wins).
    binaries: tuple[str, ...] = ()

    def binary_path(self) -> str | None:
        for name in self.binaries:
            found = shutil.which(name)
            if found:
                return found
        return None

    def available(self) -> bool:
        if not self.binaries:
            return True
        return self.binary_path() is not None

    def health(self) -> dict[str, Any]:
        path = self.binary_path()
        return {
            "engine": self.name,
            "available": self.available(),
            "binary": path,
            "binaries_checked": list(self.binaries),
            "description": self.description,
        }

    def require_binary(self) -> str:
        path = self.binary_path()
        if not path:
            wanted = ", ".join(self.binaries) or "(none)"
            raise EngineUnavailable(
                f"Engine '{self.name}' requires one of: {wanted}. "
                "Install the tool or run inside a container that provides it."
            )
        return path

    @abstractmethod
    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        """Execute the scanner and return normalized findings."""
