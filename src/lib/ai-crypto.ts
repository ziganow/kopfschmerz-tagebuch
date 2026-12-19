import crypto from "node:crypto";

const PREFIX = "enc:v1:";

function deriveAesKey(): Buffer {
  const secret =
    process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
      ? process.env.SESSION_SECRET
      : "dev-only-kopfschmerz-session-secret-change-in-prod";
  return crypto.scryptSync(secret, "kopf-ai-key-v1-salt", 32);
}

/**
 * Verschlüsselt sensible API-Keys mit AES-256-GCM vor dem Speichern in PostgreSQL.
 */
export function encryptSecret(plain: string): string {
  const key = deriveAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Entschlüsselt einen mit `encryptSecret` gespeicherten API-Key.
 */
export function decryptSecret(stored: string | null | undefined): string | null {
  if (!stored) return null;
  if (!stored.startsWith(PREFIX)) return null;
  const parts = stored.slice(PREFIX.length).split(":");
  if (parts.length !== 3) return null;
  const [ivHex, tagHex, dataHex] = parts;
  try {
    const key = deriveAesKey();
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Maskiert einen API-Key für die sichere Anzeige im Frontend (niemals den echten Key zurückgeben).
 */
export function maskApiKey(plain: string | null | undefined): string | null {
  if (!plain) return null;
  const trimmed = plain.trim();
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 4)}…${trimmed.slice(-4)}`;
}
