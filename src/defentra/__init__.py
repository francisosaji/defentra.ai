"""Defentra — multi-engine vulnerability scanner orchestrator."""

from defentra.schema.finding import Finding, Location, ScanResult, Severity
from defentra.engine.base import Engine, EngineContext, EngineTarget
from defentra.engine.registry import default_registry
from defentra.engine.runner import run_scan

__all__ = [
    "Engine",
    "EngineContext",
    "EngineTarget",
    "Finding",
    "Location",
    "ScanResult",
    "Severity",
    "default_registry",
    "run_scan",
]

__version__ = "0.1.0"
