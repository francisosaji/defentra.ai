"""Deliberate flaws for SAST fixture verification. Do not use in production."""

API_KEY = "sk_live_fixture_key_DO_NOT_USE_ab"


def lookup_user(user_id: str, db):
    # Intentional SQL injection pattern for Semgrep owasp-top-ten.
    query = "SELECT * FROM users WHERE id = '" + user_id + "'"
    return db.execute(query)
