from defentra.engines.aig_infra import _parse_aig_infra
from defentra.engines.trivy import _parse_trivy
from defentra.schema.finding import Severity


def test_parse_trivy_vulns():
    data = {
        "Results": [
            {
                "Target": "requirements.txt",
                "Vulnerabilities": [
                    {
                        "VulnerabilityID": "CVE-2024-0001",
                        "PkgName": "demo",
                        "InstalledVersion": "1.0.0",
                        "FixedVersion": "1.0.1",
                        "Severity": "HIGH",
                        "Title": "Demo vuln",
                        "Description": "Example",
                        "References": ["https://example.com"],
                    }
                ],
            }
        ]
    }
    findings = _parse_trivy(data, engine="trivy")
    assert len(findings) == 1
    assert findings[0].cve == ["CVE-2024-0001"]
    assert findings[0].severity is Severity.HIGH
    assert findings[0].location.path == "requirements.txt"


def test_parse_aig_infra_advisories():
    data = {
        "target_url": "https://lab.example",
        "fingerprint": "Ollama",
        "vulnerabilities": [
            {
                "cve": "CVE-2024-9999",
                "severity": "critical",
                "summary": "Ollama RCE",
                "details": "Details here",
                "security_advise": "Upgrade Ollama",
                "references": ["https://nvd.nist.gov"],
            }
        ],
    }
    findings = _parse_aig_infra(data, engine="aig-infra", target_url="https://lab.example")
    assert len(findings) == 1
    f = findings[0]
    assert f.engine == "aig-infra"
    assert f.product == "Ollama"
    assert f.cve == ["CVE-2024-9999"]
    assert f.severity is Severity.CRITICAL
    assert f.location.url == "https://lab.example"
    assert "Upgrade Ollama" in (f.remediation or "")


def test_parse_aig_fingerprint_only():
    data = {"target_url": "https://x", "fingerprint": "vLLM", "vulnerabilities": []}
    findings = _parse_aig_infra(data, engine="aig-infra", target_url="https://x")
    assert len(findings) == 1
    assert findings[0].severity is Severity.INFO
    assert findings[0].product == "vLLM"
