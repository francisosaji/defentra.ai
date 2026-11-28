from pathlib import Path

from defentra.engine.base import Engine, EngineContext, EngineTarget
from defentra.engine.registry import EngineRegistry
from defentra.engine.runner import run_scan
from defentra.schema.finding import Finding, Severity


class StubEngine(Engine):
    name = "stub"
    description = "test stub"
    binaries = ()

    def __init__(self, findings: list[Finding] | None = None) -> None:
        self._findings = findings or []

    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        return list(self._findings)


class MissingBinaryEngine(Engine):
    name = "missing"
    binaries = ("definitely-not-installed-xyz",)

    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        self.require_binary()
        return []


def test_run_scan_collects_findings(tmp_path: Path):
    reg = EngineRegistry()
    reg.register(
        StubEngine(
            [
                Finding(
                    engine="stub",
                    title="demo",
                    severity=Severity.LOW,
                    rule_id="R1",
                )
            ]
        )
    )
    result = run_scan(
        engines=["stub"],
        path=tmp_path,
        registry=reg,
        work_dir=tmp_path / "work",
    )
    assert len(result.findings) == 1
    assert result.findings[0].title == "demo"
    assert result.finished_at is not None


def test_run_scan_skips_unavailable(tmp_path: Path):
    reg = EngineRegistry()
    reg.register(MissingBinaryEngine())
    result = run_scan(
        engines=["missing"],
        path=tmp_path,
        registry=reg,
        work_dir=tmp_path / "work",
        skip_unavailable=True,
    )
    assert result.findings == []
    assert "missing" in result.skipped


def test_dry_run(tmp_path: Path):
    reg = EngineRegistry()
    reg.register(StubEngine())
    result = run_scan(engines=["stub"], path=tmp_path, registry=reg, dry_run=True)
    assert result.skipped["stub"] == "dry_run"
