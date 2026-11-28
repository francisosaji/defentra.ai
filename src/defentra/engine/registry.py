"""Engine registry and built-in registration."""

from __future__ import annotations

from defentra.engine.base import Engine


class EngineRegistry:
    def __init__(self) -> None:
        self._engines: dict[str, Engine] = {}

    def register(self, engine: Engine) -> None:
        self._engines[engine.name] = engine

    def get(self, name: str) -> Engine:
        try:
            return self._engines[name]
        except KeyError as exc:
            known = ", ".join(sorted(self._engines)) or "(none)"
            raise KeyError(f"Unknown engine '{name}'. Known: {known}") from exc

    def list(self) -> list[Engine]:
        return [self._engines[k] for k in sorted(self._engines)]

    def names(self) -> list[str]:
        return sorted(self._engines)

    def health(self) -> list[dict]:
        return [e.health() for e in self.list()]


def _build_default_registry() -> EngineRegistry:
    # Import adapters lazily to keep registry import light for tests that stub engines.
    from defentra.engines.aig_agent import AigAgentEngine
    from defentra.engines.aig_infra import AigInfraEngine
    from defentra.engines.aig_mcp import AigMcpEngine
    from defentra.engines.aig_skill import AigSkillEngine
    from defentra.engines.gitleaks import GitleaksEngine
    from defentra.engines.nuclei import NucleiEngine
    from defentra.engines.semgrep import SemgrepEngine
    from defentra.engines.trivy import TrivyEngine
    from defentra.engines.zap import ZapEngine

    registry = EngineRegistry()
    for engine in (
        GitleaksEngine(),
        SemgrepEngine(),
        TrivyEngine(),
        AigInfraEngine(),
        AigMcpEngine(),
        AigSkillEngine(),
        AigAgentEngine(),
        NucleiEngine(),
        ZapEngine(),
    ):
        registry.register(engine)
    return registry


default_registry = _build_default_registry()
