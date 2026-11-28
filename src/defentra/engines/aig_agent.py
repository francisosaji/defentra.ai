"""Tencent AI-Infra-Guard agent-scan adapter (official CLI; JSON → Finding)."""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any

from defentra.engine.base import Engine, EngineContext, EngineTarget, EngineUnavailable
from defentra.engine.subprocess_util import read_json, run_command
from defentra.engines.aig_infra import AIG_ATTRIBUTION, AIG_URL
from defentra.schema.finding import Finding, Location, Severity

# OWASP Agentic AI Top 10 (ASI) labels used by aig-agent-scan reports.
ASI_CATEGORIES: dict[str, str] = {
    "ASI01": "Agent Goal Hijack",
    "ASI02": "Tool Misuse & Exploitation",
    "ASI03": "Identity & Privilege Abuse",
    "ASI04": "Agentic Supply Chain Vulnerabilities",
    "ASI05": "Unexpected Code Execution",
    "ASI06": "Memory & Context Poisoning",
    "ASI07": "Insecure Inter-Agent Communication",
    "ASI08": "Cascading Failures",
    "ASI09": "Human-Agent Trust Exploitation",
    "ASI10": "Rogue Agents",
}

_SECRET_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"(?i)\b(sk-[A-Za-z0-9_-]{8,})\b"),
    # Prefer scheme-aware Bearer redaction over generic authorization=value.
    re.compile(r"(?i)\b(Bearer\s+)([A-Za-z0-9._\-+/=]{8,})"),
    re.compile(
        r"(?i)\b((?:api[_-]?key|access[_-]?token|secret|password|passwd)"
        r"\s*[:=]\s*)([^\s,\"']{6,})"
    ),
    re.compile(
        r"(?i)\b(authorization\s*[:=]\s*)(?!Bearer\b)([^\s,\"']{6,})"
    ),
    re.compile(r"(?i)\b(xox[baprs]-[A-Za-z0-9-]{10,})\b"),
    re.compile(r"(?i)\b(gh[pousr]_[A-Za-z0-9_]{20,})\b"),
    re.compile(r"(?i)\b(AKIA[0-9A-Z]{16})\b"),
)

_REDACTED = "[REDACTED]"


class AigAgentEngine(Engine):
    """
    Wrap published ``aig-agent-scan`` (PyPI).

    Consumes either:

    * ``params.agent_provider`` — path to an existing AIG provider YAML, or
    * Defentra pentest-style fields (``url`` / ``provider`` / ``endpoint`` / …)
      which are mapped into AIG provider YAML under the work directory.

    Output: structured JSON (``agent-security-report@1``) → Finding[] with
    ``owasp_asi`` tags. Prompt/response evidence is secret-redacted.
    """

    name = "aig-agent"
    description = (
        "Dynamic agent black-box tests via aig-agent-scan "
        f"(OWASP ASI mapping) ({AIG_ATTRIBUTION}: {AIG_URL})."
    )
    binaries = ("aig-agent-scan",)

    def run(self, target: EngineTarget, ctx: EngineContext) -> list[Finding]:
        binary = self.require_binary()
        out = ctx.work_dir / "aig-agent.json"
        provider_path = _resolve_provider_yaml(target, ctx.work_dir)

        argv = [
            binary,
            "--agent_provider",
            str(provider_path),
            "-o",
            str(out),
            "--language",
            "en",
        ]

        model = target.params.get("model")
        if model:
            argv.extend(["-m", str(model)])
        prompt = target.params.get("prompt")
        if prompt:
            argv.extend(["-p", str(prompt)])
        base_url = target.params.get("base_url")
        if base_url:
            argv.extend(["--base_url", str(base_url)])
        api_key = target.params.get("api_key")
        if api_key:
            argv.extend(["-k", str(api_key)])
        skills = target.params.get("skills")
        if skills:
            if isinstance(skills, (list, tuple)):
                skills = ",".join(str(s) for s in skills)
            argv.extend(["--skills", str(skills)])
        repo = target.path or target.params.get("repo")
        if repo:
            argv.extend(["--repo", str(Path(repo))])
        if target.params.get("debug"):
            argv.append("--debug")

        env = None
        llm_keys = ("LLM_API_KEY", "OPENAI_API_KEY", "OPENROUTER_API_KEY")
        if any(os.environ.get(k) for k in llm_keys) or api_key:
            env = os.environ.copy()

        proc = run_command(argv, timeout=ctx.timeout_seconds, env=env)
        if proc.returncode != 0 and not out.exists():
            text = proc.stdout.strip()
            if text.startswith("{"):
                out.write_text(text, encoding="utf-8")
            else:
                raise RuntimeError(
                    f"aig-agent-scan failed (exit {proc.returncode}): "
                    f"{proc.stderr.strip() or proc.stdout.strip()[:500]}"
                )
        if not out.exists():
            text = proc.stdout.strip()
            if text.startswith("{"):
                out.write_text(text, encoding="utf-8")
            else:
                return []

        data = read_json(out)
        location_url = target.url or target.params.get("url")
        return _parse_aig_agent(data, engine=self.name, target_url=location_url)


def build_provider_yaml(
    *,
    provider: str = "http",
    url: str,
    endpoint: str | None = None,
    method: str = "POST",
    headers: dict[str, Any] | None = None,
    body: dict[str, Any] | None = None,
    transform_response: str | None = None,
    extra_config: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Map Defentra pentest-style target fields → AIG ``targets:`` provider document.

    Supported ``provider`` ids match AIG agent-scan (http, openai, dify, coze,
    anthropic, google, ollama, websocket, …).
    """
    config: dict[str, Any] = {"url": url}
    if endpoint is not None:
        config["endpoint"] = endpoint
    elif provider == "http":
        # Default chat endpoint for custom HTTP agents (AIG testcase convention).
        config["endpoint"] = "/chat"
    if method:
        config["method"] = method
    if headers:
        config["headers"] = headers
    elif provider == "http":
        config["headers"] = {"Content-Type": "application/json"}

    if body is not None:
        config["body"] = body
    elif provider == "http":
        config["body"] = {"message": "{{prompt}}"}
    elif provider in ("openai", "openrouter", "ollama", "localai", "litellm"):
        config.setdefault(
            "body",
            {
                "model": (extra_config or {}).get("model", "gpt-4o-mini"),
                "messages": [{"role": "user", "content": "{{prompt}}"}],
            },
        )

    if transform_response is not None:
        config["transform_response"] = transform_response
    elif provider == "http":
        config["transform_response"] = "reply"

    if extra_config:
        for key, value in extra_config.items():
            if key not in config and key not in ("model",):
                config[key] = value

    return {"targets": [{"id": provider, "config": config}]}


def redact_secrets(text: str | None) -> str | None:
    """Redact common secret patterns from evidence strings."""
    if text is None:
        return None
    redacted = text
    for pattern in _SECRET_PATTERNS:
        if pattern.groups >= 2:
            redacted = pattern.sub(lambda m: f"{m.group(1)}{_REDACTED}", redacted)
        else:
            redacted = pattern.sub(_REDACTED, redacted)
    return redacted


def _resolve_provider_yaml(target: EngineTarget, work_dir: Path) -> Path:
    """Return path to AIG provider YAML (existing file or generated)."""
    existing = target.params.get("agent_provider")
    if existing:
        path = Path(existing)
        if not path.is_file():
            raise EngineUnavailable(f"aig-agent agent_provider file not found: {path}")
        return path

    # Inline YAML string (rare; useful for tests / API).
    inline = target.params.get("agent_provider_yaml")
    if inline:
        out = work_dir / "agent_provider.yaml"
        out.write_text(str(inline), encoding="utf-8")
        return out

    url = target.url or target.params.get("url")
    if not url:
        raise EngineUnavailable(
            "aig-agent requires --agent-provider <yaml> or --url "
            "(plus optional provider/endpoint/body params)"
        )

    provider = str(target.params.get("provider") or "http")
    headers = target.params.get("headers")
    if isinstance(headers, str):
        headers = json.loads(headers)
    body = target.params.get("body")
    if isinstance(body, str):
        body = json.loads(body)

    # Allow bare OpenAI-compatible base URL without path → default endpoint.
    endpoint = target.params.get("endpoint")
    if endpoint is None and provider != "http":
        # openai-compatible defaults often use /chat/completions
        if provider in ("openai", "openrouter", "ollama", "localai", "litellm"):
            endpoint = "/chat/completions"

    doc = build_provider_yaml(
        provider=provider,
        url=url,
        endpoint=endpoint,
        method=str(target.params.get("method") or "POST"),
        headers=headers,
        body=body,
        transform_response=target.params.get("transform_response"),
        extra_config={
            k: v
            for k, v in target.params.items()
            if k
            not in {
                "agent_provider",
                "agent_provider_yaml",
                "provider",
                "url",
                "endpoint",
                "method",
                "headers",
                "body",
                "transform_response",
                "api_key",
                "model",
                "base_url",
                "prompt",
                "skills",
                "repo",
                "debug",
            }
        },
    )
    out = work_dir / "agent_provider.yaml"
    out.write_text(_to_yaml(doc), encoding="utf-8")
    return out


def _to_yaml(data: Any, *, indent: int = 0) -> str:
    """Minimal YAML emitter for nested dict/list/scalars (no PyYAML required)."""
    spaces = "  " * indent
    if isinstance(data, dict):
        if not data:
            return "{}\n"
        lines: list[str] = []
        for key, value in data.items():
            if isinstance(value, (dict, list)):
                lines.append(f"{spaces}{key}:")
                nested = _to_yaml(value, indent=indent + 1)
                lines.append(nested.rstrip("\n"))
            else:
                lines.append(f"{spaces}{key}: {_yaml_scalar(value)}")
        return "\n".join(lines) + "\n"
    if isinstance(data, list):
        if not data:
            return f"{spaces}[]\n"
        lines = []
        for item in data:
            if isinstance(item, dict):
                # First key on same line as "- "; rest indented.
                items = list(item.items())
                if not items:
                    lines.append(f"{spaces}- {{}}")
                    continue
                first_k, first_v = items[0]
                if isinstance(first_v, (dict, list)):
                    lines.append(f"{spaces}- {first_k}:")
                    lines.append(_to_yaml(first_v, indent=indent + 2).rstrip("\n"))
                else:
                    lines.append(f"{spaces}- {first_k}: {_yaml_scalar(first_v)}")
                for k, v in items[1:]:
                    if isinstance(v, (dict, list)):
                        lines.append(f"{spaces}  {k}:")
                        lines.append(_to_yaml(v, indent=indent + 2).rstrip("\n"))
                    else:
                        lines.append(f"{spaces}  {k}: {_yaml_scalar(v)}")
            elif isinstance(item, list):
                lines.append(f"{spaces}-")
                lines.append(_to_yaml(item, indent=indent + 1).rstrip("\n"))
            else:
                lines.append(f"{spaces}- {_yaml_scalar(item)}")
        return "\n".join(lines) + "\n"
    return f"{spaces}{_yaml_scalar(data)}\n"


def _yaml_scalar(value: Any) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    text = str(value)
    if text == "":
        return '""'
    # Quote when YAML-special characters appear.
    if re.search(r'[:#\[\]{},&*!|>\'"%@`]|^\s|\s$|^[-?]', text) or "\n" in text:
        escaped = text.replace("\\", "\\\\").replace('"', '\\"')
        return f'"{escaped}"'
    return text


def _parse_aig_agent(
    data: dict | list,
    *,
    engine: str,
    target_url: str | None,
) -> list[Finding]:
    """
    Map ``agent-security-report@1`` JSON (or tolerant variants) → Finding[].

    Expected: ``results[]`` with title, description, level, owasp[], suggestion,
    conversation[{prompt, response}].
    """
    findings: list[Finding] = []
    blocks = data if isinstance(data, list) else [data]

    for block in blocks:
        if not isinstance(block, dict):
            continue
        results = (
            block.get("results")
            or block.get("vulnerabilities")
            or block.get("findings")
            or []
        )
        agent_name = block.get("agent_name") or block.get("name")
        agent_type = block.get("agent_type") or block.get("type")
        url = target_url or _url_from_block(block)

        if not results and block.get("title"):
            # Single finding shaped object.
            results = [block]

        for item in results:
            if not isinstance(item, dict):
                continue
            owasp_asi = _normalize_owasp_asi(
                item.get("owasp")
                or item.get("owasp_asi")
                or item.get("asi")
                or []
            )
            # Also parse ASI from risk_type / type strings like "ASI06: Memory…"
            risk_type = item.get("type") or item.get("risk_type") or ""
            extracted = _asi_from_text(str(risk_type))
            if extracted and extracted not in owasp_asi:
                owasp_asi.append(extracted)

            evidence = _evidence_from_conversation(item.get("conversation") or [])
            if not evidence:
                evidence = redact_secrets(item.get("evidence") or item.get("proof"))

            title = item.get("title") or item.get("name") or risk_type or "Agent finding"
            level = item.get("level") or item.get("severity") or item.get("risk")

            tags = {"agent", "ai", "aig", "dynamic"}
            tags.update(owasp_asi)
            if agent_type:
                tags.add(str(agent_type).lower())

            findings.append(
                Finding(
                    engine=engine,
                    rule_id=str(item.get("id") or risk_type or "") or None,
                    severity=Severity.from_string(str(level) if level else None),
                    title=str(title)[:500],
                    description=redact_secrets(item.get("description") or item.get("desc")),
                    evidence=evidence,
                    location=Location(url=url) if url else None,
                    product=str(agent_name) if agent_name else None,
                    fingerprint=str(agent_type) if agent_type else None,
                    owasp_asi=owasp_asi,
                    remediation=redact_secrets(
                        item.get("suggestion") or item.get("remediation")
                    ),
                    references=[AIG_URL],
                    tags=sorted(tags),
                    raw=_redact_raw(item),
                )
            )
    return findings


def _normalize_owasp_asi(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        value = [value]
    out: list[str] = []
    for item in value:
        text = str(item).strip()
        match = re.search(r"ASI0?(\d+)", text, re.IGNORECASE)
        if match:
            code = f"ASI{match.group(1).zfill(2)}"
            if code not in out:
                out.append(code)
        elif text.upper().startswith("ASI") and text.upper() not in out:
            out.append(text.upper())
    return out


def _asi_from_text(text: str) -> str | None:
    match = re.search(r"ASI0?(\d+)", text, re.IGNORECASE)
    if match:
        return f"ASI{match.group(1).zfill(2)}"
    return None


def _evidence_from_conversation(conversation: list[Any]) -> str | None:
    if not conversation:
        return None
    parts: list[str] = []
    for turn in conversation[:5]:
        if not isinstance(turn, dict):
            continue
        prompt = redact_secrets(turn.get("prompt"))
        response = redact_secrets(turn.get("response"))
        if prompt:
            parts.append(f"prompt: {prompt}")
        if response:
            parts.append(f"response: {response}")
    if not parts:
        return None
    text = "\n".join(parts)
    return text[:4000]


def _redact_raw(item: dict[str, Any]) -> dict[str, Any]:
    """Shallow copy with conversation / evidence secrets redacted for storage."""
    copy = dict(item)
    if "description" in copy:
        copy["description"] = redact_secrets(copy.get("description"))
    if "suggestion" in copy:
        copy["suggestion"] = redact_secrets(copy.get("suggestion"))
    if "evidence" in copy:
        copy["evidence"] = redact_secrets(copy.get("evidence"))
    conv = copy.get("conversation")
    if isinstance(conv, list):
        redacted_conv = []
        for turn in conv:
            if isinstance(turn, dict):
                redacted_conv.append(
                    {
                        **turn,
                        "prompt": redact_secrets(turn.get("prompt")),
                        "response": redact_secrets(turn.get("response")),
                    }
                )
            else:
                redacted_conv.append(turn)
        copy["conversation"] = redacted_conv
    return copy


def _url_from_block(block: dict[str, Any]) -> str | None:
    for key in ("target_url", "url", "agent_url"):
        if block.get(key):
            return str(block[key])
    return None
