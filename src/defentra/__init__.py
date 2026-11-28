"""Defentra — multi-engine vulnerability scanner orchestrator."""

from defentra.schema.finding import Finding, Location, ScanResult, Severity
from defentra.engine.base import Engine, EngineContext, EngineTarget
from defentra.engine.registry import default_registry
from defentra.engine.runner import run_scan
from defentra.profiles import SCAN_PROFILES, list_profiles, resolve_profile

__all__ = [
    "Engine",
    "EngineContext",
    "EngineTarget",
    "Finding",
    "Location",
    "SCAN_PROFILES",
    "ScanResult",
    "Severity",
    "default_registry",
    "list_profiles",
    "resolve_profile",
    "run_scan",
]

__version__ = "0.1.0"
