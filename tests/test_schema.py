from defentra.schema.finding import Finding, Location, Severity
from defentra.schema.sarif import findings_to_sarif, sarif_to_findings


def test_severity_aliases():
    assert Severity.from_string("HIGH") is Severity.HIGH
    assert Severity.from_string("warning") is Severity.MEDIUM
    assert Severity.from_string("note") is Severity.LOW
    assert Severity.from_string(None) is Severity.UNKNOWN


def test_sarif_roundtrip():
    original = Finding(
        engine="semgrep",
        rule_id="python.lang.security.audit.foo",
        severity=Severity.HIGH,
        title="Unsafe eval",
        description="Do not use eval",
        location=Location(path="app.py", start_line=10, end_line=10),
        remediation="Use ast.literal_eval",
        tags=["sast"],
    )
    doc = findings_to_sarif([original])
    assert doc["version"] == "2.1.0"
    assert len(doc["runs"][0]["results"]) == 1

    back = sarif_to_findings(doc)
    assert len(back) == 1
    assert back[0].rule_id == original.rule_id
    assert back[0].location is not None
    assert back[0].location.path == "app.py"
    assert back[0].location.start_line == 10
