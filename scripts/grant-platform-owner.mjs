import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

const OWNERS = [{ email: "donfrancis89@gmail.com", credits: 100_000 }];

function loadEnv(file) {
  const text = fs.readFileSync(file, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv(path.join(process.cwd(), ".env"));

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function findUserByEmail(email) {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const found = data.users.find((u) => (u.email ?? "").toLowerCase() === email);
    if (found) return found;
    if (data.users.length < 200) return null;
  }
  return null;
}

for (const owner of OWNERS) {
  const user = await findUserByEmail(owner.email);
  if (!user) {
    console.log(`${owner.email}: not signed up yet — will become super admin on first signup/login.`);
    continue;
  }

  const { error: roleErr } = await supabase.from("user_roles").insert({ user_id: user.id, role: "admin" });
  if (roleErr && !String(roleErr.message).toLowerCase().includes("duplicate") && roleErr.code !== "23505") {
    throw roleErr;
  }

  const { data: row, error: credErr } = await supabase
    .from("user_credits")
    .select("balance")
    .eq("user_id", user.id)
    .maybeSingle();
  if (credErr) throw credErr;

  if (!row) {
    const { error: insErr } = await supabase.from("user_credits").insert({ user_id: user.id, balance: owner.credits });
    if (insErr) throw insErr;
    console.log(`${owner.email}: admin + ${owner.credits} credits (new row)`);
    continue;
  }

  const delta = owner.credits - (row.balance ?? 0);
  if (delta > 0) {
    const { error: txErr } = await supabase.from("credit_transactions").insert({
      user_id: user.id,
      delta,
      reason: "grant",
      notes: "Platform owner seed",
    });
    if (txErr) throw txErr;
  }
  const { data: after } = await supabase.from("user_credits").select("balance").eq("user_id", user.id).maybeSingle();
  console.log(`${owner.email}: admin, balance ${after?.balance ?? "?"}`);
}
