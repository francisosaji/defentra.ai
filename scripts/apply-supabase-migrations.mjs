import fs from "fs";
import path from "path";

const dir = path.join("supabase", "migrations");
const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const bundled = files
  .map((f) => `-- ===== ${f} =====\n${fs.readFileSync(path.join(dir, f), "utf8")}`)
  .join("\n\n");

const out = path.join("supabase", "bootstrap-all.sql");
fs.writeFileSync(out, bundled);
console.log(`Wrote ${out} (${files.length} migrations, ${bundled.length} chars)`);
console.log("Apply in Supabase SQL editor for project vwbycoedyvmmzczcktcc, in one run or file-by-file.");
