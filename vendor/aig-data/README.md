# AIG fingerprint / advisory data (optional overlay)

Defentra’s `aig-infra` engine wraps the **official** Tencent CLI:

```bash
pip install aig-infra-scan
aig-infra-scan -t https://example.com --json --lang en -o infra.json
```

The published wheel ships bundled rules. To reuse or extend upstream YAML
from [Tencent/AI-Infra-Guard](https://github.com/Tencent/AI-Infra-Guard)
(`data/fingerprints`, `data/vuln_en`), clone or sync those directories here
(or elsewhere) and pass them through:

```bash
defentra scan --url https://lab.example --engine aig-infra \
  --fps vendor/aig-data/fingerprints \
  --vul vendor/aig-data/vuln_en
```

## Layout (mirror upstream)

```
vendor/aig-data/
  fingerprints/   # YAML product fingerprints (~161 upstream)
  vuln_en/        # English advisories (~2.7k upstream)
```

Do **not** vendor Autumn-27’s stale AIG fork. Prefer Tencent `main` /
release tags under Apache-2.0.

## Attribution

Any redistribution of AIG data or binaries must retain Apache-2.0 terms and
state: **Based on Tencent Zhuque Lab AI-Infra-Guard** — see `/NOTICE`.

This directory intentionally ships empty placeholders only; sync data in CI
or locally as needed.
