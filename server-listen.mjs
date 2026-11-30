import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url));
process.chdir(root);

const clientRoot = path.resolve(root, "dist/client");
const { default: app } = await import("./dist/server/server.js");
const port = Number(process.env.PORT || 3010);
const host = process.env.HOST || "127.0.0.1";

const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "script-src 'self' 'unsafe-inline' https://js.stripe.com",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.stripe.com https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://*.stripe.com https://accounts.google.com https://*.googleapis.com https://*.gstatic.com https://*.lovable.dev",
  "frame-src https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://accounts.google.com",
  "upgrade-insecure-requests",
].join("; ");

function applySecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Content-Security-Policy", CSP);
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
}

const MIME = {
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".wasm": "application/wasm",
};

function safeClientPath(urlPath) {
  const raw = decodeURIComponent((urlPath || "/").split("?")[0]);
  if (!raw.startsWith("/") || raw.includes("\0")) return null;
  const parts = raw.split("/").filter(Boolean);
  if (parts.some((seg) => seg.startsWith("."))) return null;
  const resolved = path.resolve(clientRoot, `.${raw}`);
  if (resolved !== clientRoot && !resolved.startsWith(clientRoot + path.sep)) return null;
  return resolved;
}

async function tryStatic(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  const filePath = safeClientPath(req.url || "/");
  if (!filePath) return false;
  let info;
  try {
    info = await stat(filePath);
  } catch {
    return false;
  }
  if (!info.isFile()) return false;
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const shortCache = ext === ".xml" || ext === ".txt";
  res.statusCode = 200;
  applySecurityHeaders(res);
  res.setHeader("Content-Type", type);
  res.setHeader("Content-Length", String(info.size));
  res.setHeader("Cache-Control", shortCache ? "public, max-age=3600" : "public, max-age=31536000, immutable");
  if (req.method === "HEAD") {
    res.end();
    return true;
  }
  createReadStream(filePath).pipe(res);
  return true;
}

const server = createServer(async (req, res) => {
  try {
    const incomingHost = String(req.headers.host || "").split(":")[0].toLowerCase();
    if (incomingHost === "www.defentra.ai") {
      const loc = `https://defentra.ai${req.url || "/"}`;
      applySecurityHeaders(res);
      res.statusCode = 301;
      res.setHeader("Location", loc);
      res.end();
      return;
    }
    if (await tryStatic(req, res)) return;
    const hostHeader = req.headers.host || "127.0.0.1";
    const url = `http://${hostHeader}${req.url || "/"}`;
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    }
    const method = req.method || "GET";
    const hasBody = method !== "GET" && method !== "HEAD";
    const request = new Request(url, {
      method,
      headers,
      body: hasBody ? Readable.toWeb(req) : undefined,
      duplex: hasBody ? "half" : undefined,
    });
    const response = await app.fetch(request);
    res.statusCode = response.status;
    applySecurityHeaders(res);
    const cookies =
      typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : [];
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() === "set-cookie") return;
      res.setHeader(key, value);
    });
    applySecurityHeaders(res);
    if (cookies.length) res.setHeader("set-cookie", cookies);
    if (!response.body) {
      res.end();
      return;
    }
    Readable.fromWeb(response.body).pipe(res);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.end("Internal Server Error");
    }
  }
});

server.listen(port, host, () => {
  console.log(`defentra listening on http://${host}:${port}`);
});
