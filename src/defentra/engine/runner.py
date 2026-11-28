"""Orchestrate multiple engines against a target."""

from __future__ import annotations

import tempfile
from pathlib import Path
from typing import Iterable

from defentra.engine.base import Engine, EngineContext, EngineTarget, EngineUnavailable
from defentra.engine.registry import EngineRegistry, default_registry
from defentra.schema.finding import ScanResult


def run_scan(
    engines: Iterable[str] | None = None,
    *,
    path: Path | str | None = None,
    url: str | None = None,
    image: str | None = None,
    params: dict | None = None,
    work_dir: Path | str | None = None,
    timeout_seconds: int = 600,
    dry_run: bool = False,
    skip_unavailable: bool = True,
    registry: EngineRegistry | None = None,
) -> ScanResult:
    """Run selected engines and normalize findings into a ScanResult."""
    reg = registry or default_registry
    selected = list(engines) if engines is not None else reg.names()
    target = EngineTarget(
        path=Path(path).resolve() if path else None,
        url=url,
        image=image,
        params=params or {},
    )

    own_tmpdir = None
    if work_dir is None:
        own_tmpdir = tempfile.TemporaryDirectory(prefix="defentra-")
        work = Path(own_tmpdir.name)
    else:
        work = Path(work_dir)
        work.mkdir(parents=True, exist_ok=True)

    ctx = EngineContext(
        work_dir=work,
        timeout_seconds=timeout_seconds,
        dry_run=dry_run,
    )

    result = ScanResult(engines=selected, meta={"path": str(target.path) if target.path else None, "url": url, "image": image})
    try:
        for name in selected:
            engine: Engine = reg.get(name)
            if dry_run:
                result.skipped[name] = "dry_run"
                continue
            if not engine.available():
                msg = f"binary not found ({', '.join(engine.binaries)})"
                if skip_unavailable:
                    result.skipped[name] = msg
                    continue
                raise EngineUnavailable(msg)
            try:
                findings = engine.run(target, ctx)
                result.findings.extend(findings)
            except EngineUnavailable as exc:
                if skip_unavailable:
                    result.skipped[name] = str(exc)
                else:
                    raise
            except Exception as exc:  # noqa: BLE001 — surface per-engine failures
                result.errors[name] = f"{type(exc).__name__}: {exc}"
        result.mark_finished()
        return result
    finally:
        if own_tmpdir is not None:
            own_tmpdir.cleanup()
