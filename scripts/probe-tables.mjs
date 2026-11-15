import fs from "fs";
import path from "path";

function loadEnv(file) {
  const text = fs.readFileSync(file, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (!process.env[key]) process.env[key] = val;
  }
}
loadEnv(path.join(process.cwd(), ".env"));
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const headers = { apikey: key, Authorization: `Bearer ${key}` };
for (const t of ["profiles", "user_roles", "user_credits", "credit_transactions", "scans", "platform_owners", "target_verifications"]) {
  const r = await fetch(`${url}/rest/v1/${t}?select=*&limit=1`, { headers });
  const body = (await r.text()).slice(0, 220);
  console.log(t, r.status, body);
}
{
  const r = await fetch(`${url}/rest/v1/scans?select=compliance_framework,ip_address,user_agent&limit=1`, { headers });
  console.log("scans.cols", r.status, (await r.text()).slice(0, 220));
}
