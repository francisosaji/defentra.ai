# SAST known-flaws fixture

Contains three deliberate issues the Code Scan engines must report:

1. Hard-coded API key in `app.py` (`sk_live_…`) — Gitleaks / Semgrep secrets (CWE-798).
2. SQL concatenation in `lookup_user` — Semgrep OWASP injection (CWE-89).
3. `Django==2.2.0` in `requirements.txt` — Trivy SCA (CWE-1104 / known CVEs).
