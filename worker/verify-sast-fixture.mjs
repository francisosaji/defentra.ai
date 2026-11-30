/** Run engines against fixtures/sast-known-flaws when tools are on PATH. */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "fixtures", "sast-known-flaws");

function run(cmd, args) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d) => { stdout += d; });
    child.stderr?.on("data", (d) => { stderr += d; });
    child.on("error", (e) => resolve({ code: 127, stdout, stderr: String(e) }));
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

const sem = await run("semgrep", ["scan", "--config", "p/owasp-top-ten", "--config", "p/secrets", "--json", "--quiet", "--metrics", "off", root]);
const gitl = await run("gitleaks", ["detect", "--source", root, "--no-git", "--report-format", "json", "--exit-code", "0"]);
const triv = await run("trivy", ["fs", "--quiet", "--format", "json", root]);

const report = {
  semgrep_installed: sem.code !== 127,
  gitleaks_installed: gitl.code !== 127,
  trivy_installed: triv.code !== 127,
  sqli: false,
  secret: false,
  cve: false,
};

try {
  const json = JSON.parse(sem.stdout || "{}");
  for (const r of json.results ?? []) {
    const id = String(r.check_id || "") + String(r.extra?.message || "");
    const cwe = JSON.stringify(r.extra?.metadata?.cwe || "");
    if (id.toLowerCase().includes("sql") || cwe.includes("89")) report.sqli = true;
    if (id.toLowerCase().includes("secret") || cwe.includes("798")) report.secret = true;
  }
} catch { /* engine missing */ }

try {
  const arr = JSON.parse(gitl.stdout || "[]");
  if (Array.isArray(arr) && arr.some((x) => /sk_live|secret|key/i.test(JSON.stringify(x)))) report.secret = true;
} catch { /* */ }

try {
  const json = JSON.parse(triv.stdout || "{}");
  for (const res of json.Results ?? []) {
    if ((res.Vulnerabilities ?? []).some((v) => v.PkgName?.toLowerCase() === "django")) report.cve = true;
  }
} catch { /* */ }

console.log(JSON.stringify(report, null, 2));
if (!report.semgrep_installed && !report.gitleaks_installed && !report.trivy_installed) {
  console.log("Engines not installed on this machine — worker will fail SAST jobs honestly until Semgrep/Gitleaks/Trivy are on PATH.");
  process.exit(0);
}
