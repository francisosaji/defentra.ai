"""Defentra orchestration CLI."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

import typer
from rich.console import Console
from rich.table import Table

from defentra import __version__
from defentra.engine.registry import default_registry
from defentra.engine.runner import run_scan
from defentra.schema.sarif import findings_to_sarif

app = typer.Typer(
    name="defentra",
    help="Defentra multi-engine vulnerability scanner orchestrator.",
    no_args_is_help=True,
)
console = Console()


@app.command("version")
def version_cmd() -> None:
    """Print package version."""
    console.print(__version__)


@app.command("engines")
def engines_cmd(
    json_out: bool = typer.Option(False, "--json", help="Emit JSON health report"),
) -> None:
    """List registered engines and whether their CLIs are on PATH."""
    rows = default_registry.health()
    if json_out:
        console.print_json(data=rows)
        return
    table = Table(title="Defentra engines")
    table.add_column("Engine")
    table.add_column("Available")
    table.add_column("Binary")
    table.add_column("Description")
    for row in rows:
        table.add_row(
            row["engine"],
            "yes" if row["available"] else "no",
            row["binary"] or "—",
            row["description"] or "",
        )
    console.print(table)


@app.command("scan")
def scan_cmd(
    path: Optional[Path] = typer.Option(None, "--path", "-p", help="Repo / filesystem path"),
    url: Optional[str] = typer.Option(
        None,
        "--url",
        "-u",
        help="HTTP(S) target (aig-infra / nuclei / zap; aig-mcp dynamic via MCP URL)",
    ),
    image: Optional[str] = typer.Option(None, "--image", help="Container image (trivy)"),
    engine: Optional[list[str]] = typer.Option(
        None,
        "--engine",
        "-e",
        help="Engine to run (repeatable). Default: all registered.",
    ),
    output: Optional[Path] = typer.Option(None, "--output", "-o", help="Write JSON ScanResult"),
    sarif: Optional[Path] = typer.Option(None, "--sarif", help="Write SARIF 2.1.0 export"),
    fps: Optional[Path] = typer.Option(
        None,
        "--fps",
        help="AIG fingerprint YAML dir (passed to aig-infra-scan --fps)",
    ),
    vul: Optional[Path] = typer.Option(
        None,
        "--vul",
        help="AIG advisory YAML dir (passed to aig-infra-scan --vul)",
    ),
    templates: Optional[str] = typer.Option(
        None,
        "--templates",
        help="Nuclei template path(s), comma-separated (passed as -t)",
    ),
    zap_mode: Optional[str] = typer.Option(
        None,
        "--zap-mode",
        help="ZAP mode: baseline (default) or api",
    ),
    mcp_server_url: Optional[str] = typer.Option(
        None,
        "--mcp-server-url",
        help="Live MCP server URL for aig-mcp dynamic mode",
    ),
    dry_run: bool = typer.Option(False, "--dry-run", help="Skip execution; report plan only"),
    fail_unavailable: bool = typer.Option(
        False,
        "--fail-unavailable",
        help="Error if a selected engine binary is missing",
    ),
    timeout: int = typer.Option(600, "--timeout", help="Per-engine timeout seconds"),
) -> None:
    """Run selected engines and normalize findings."""
    if not path and not url and not image and not dry_run:
        raise typer.BadParameter("Provide --path, --url, and/or --image (or --dry-run)")

    params: dict = {}
    if fps:
        params["fps"] = str(fps)
    if vul:
        params["vul"] = str(vul)
    if templates:
        params["templates"] = templates
    if zap_mode:
        params["mode"] = zap_mode
    if mcp_server_url:
        params["server_url"] = mcp_server_url

    result = run_scan(
        engines=engine,
        path=path,
        url=url,
        image=image,
        params=params,
        timeout_seconds=timeout,
        dry_run=dry_run,
        skip_unavailable=not fail_unavailable,
    )

    if output:
        output.write_text(json.dumps(result.to_dict(), indent=2), encoding="utf-8")
        console.print(f"Wrote findings JSON → {output}")
    if sarif:
        doc = findings_to_sarif(result.findings, tool_name="defentra", tool_version=__version__)
        sarif.write_text(json.dumps(doc, indent=2), encoding="utf-8")
        console.print(f"Wrote SARIF → {sarif}")

    _print_summary(result)
    if result.errors:
        raise typer.Exit(code=2)


def _print_summary(result) -> None:
    console.print(
        f"[bold]scan[/bold] {result.scan_id}  findings={len(result.findings)}  "
        f"engines={','.join(result.engines)}"
    )
    if result.skipped:
        for name, reason in result.skipped.items():
            console.print(f"  [yellow]skipped[/yellow] {name}: {reason}")
    if result.errors:
        for name, err in result.errors.items():
            console.print(f"  [red]error[/red] {name}: {err}")

    if not result.findings:
        console.print("No findings.")
        return

    table = Table(title="Findings")
    table.add_column("Severity")
    table.add_column("Engine")
    table.add_column("Title")
    table.add_column("Location")
    for f in result.findings[:100]:
        loc = f.location.display() if f.location else ""
        table.add_row(f.severity.value, f.engine, f.title[:80], loc)
    if len(result.findings) > 100:
        console.print(f"(showing 100 of {len(result.findings)})")
    console.print(table)


def main() -> None:
    app()


if __name__ == "__main__":
    main()
