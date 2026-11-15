import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function keyBytes(): Buffer {
  const raw = process.env.PENTEST_VAULT_KEY ?? "";
  if (raw.length >= 32) return Buffer.from(raw.slice(0, 32), "utf8");
  const fallback = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "defentra-dev-vault-key-not-for-prod";
  return Buffer.from(fallback.slice(0, 32).padEnd(32, "0"), "utf8");
}

export function encryptSecret(plain: string): { ciphertext: string; nonce: string } {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyBytes(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: Buffer.concat([enc, tag]).toString("base64"),
    nonce: iv.toString("base64"),
  };
}

export function decryptSecret(ciphertext: string, nonce: string): string {
  const buf = Buffer.from(ciphertext, "base64");
  const iv = Buffer.from(nonce, "base64");
  const tag = buf.subarray(buf.length - 16);
  const data = buf.subarray(0, buf.length - 16);
  const decipher = createDecipheriv("aes-256-gcm", keyBytes(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
