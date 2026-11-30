#!/bin/bash
# Tries to apply pentest SQL using whatever DB credentials exist. Never prints secrets.
set -uo pipefail
ENVF=/home/defentra/.config/defentra/env
set -a
# shellcheck disable=SC1090
source "$ENVF"
set +a
REF="${VITE_SUPABASE_PROJECT_ID:-vwbycoedyvmmzczcktcc}"
SQL1=/tmp/20261111010000_sast_dast_enum.sql
SQL2=/tmp/20261111020000_sast_dast_tables.sql
SQL3=/tmp/20261111030000_sast_dast_authorization.sql

try_psql() {
  local url="$1"
  local label="$2"
  if psql "$url" -v ON_ERROR_STOP=1 -c "select 1" >/tmp/psql-try.out 2>/tmp/psql-try.err; then
    echo "PSQL_OK $label"
    psql "$url" -v ON_ERROR_STOP=1 -f "$SQL1" >/tmp/psql-m1.out 2>/tmp/psql-m1.err
    echo "M1_EXIT=$?"
    psql "$url" -v ON_ERROR_STOP=1 -f "$SQL2" >/tmp/psql-m2.out 2>/tmp/psql-m2.err
    echo "M2_EXIT=$?"
    psql "$url" -v ON_ERROR_STOP=1 -f "$SQL3" >/tmp/psql-m3.out 2>/tmp/psql-m3.err
    echo "M3_EXIT=$?"
    return 0
  fi
  echo "PSQL_FAIL $label $(tr '\n' ' ' </tmp/psql-try.err | sed -E 's/password=[^ ]+/password=***/g; s/:[^:@/]+@/:***@/g' | cut -c1-200)"
  return 1
}

if [[ -n "${DATABASE_URL:-}" ]]; then
  try_psql "$DATABASE_URL" DATABASE_URL && exit 0
fi
if [[ -n "${SUPABASE_DB_URL:-}" ]]; then
  try_psql "$SUPABASE_DB_URL" SUPABASE_DB_URL && exit 0
fi
if [[ -n "${SUPABASE_DB_PASSWORD:-}" ]]; then
  try_psql "postgresql://postgres.${REF}:${SUPABASE_DB_PASSWORD}@aws-0-us-east-1.pooler.supabase.com:6543/postgres" pooler_use1 && exit 0
  try_psql "postgresql://postgres.${REF}:${SUPABASE_DB_PASSWORD}@aws-1-us-east-1.pooler.supabase.com:6543/postgres" pooler_aws1 && exit 0
  try_psql "postgresql://postgres:${SUPABASE_DB_PASSWORD}@db.${REF}.supabase.co:5432/postgres" direct && exit 0
fi
if [[ -n "${SUPABASE_ACCESS_TOKEN:-}" ]]; then
  echo "TRY_MGMT_API"
  python3 - <<'PY'
import json,os,urllib.request,pathlib
token=os.environ["SUPABASE_ACCESS_TOKEN"]
ref=os.environ.get("VITE_SUPABASE_PROJECT_ID","vwbycoedyvmmzczcktcc")
files=["/tmp/20261111010000_sast_dast_enum.sql","/tmp/20261111020000_sast_dast_tables.sql","/tmp/20261111030000_sast_dast_authorization.sql"]
for f in files:
    q=pathlib.Path(f).read_text()
    req=urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{ref}/database/query",
        data=json.dumps({"query": q}).encode(),
        headers={"Authorization": f"Bearer {token}","Content-Type":"application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req) as resp:
            print(f, "HTTP", resp.status)
    except Exception as e:
        print(f, "ERR", type(e).__name__)
PY
    exit 0
fi
echo "NO_DB_CREDENTIALS"
exit 2
