import crypto from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users, doctorShares } from "@/db/schema";

export const PATIENT_COOKIE_NAME = "kopf_session";
export const DOCTOR_COOKIE_NAME = "kopf_doctor_session";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 Tage
const DOCTOR_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 Stunden

function getSecret(): string {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length >= 16) return envSecret;
  // Fallback für lokale Dev-Umgebung (in Produktion immer per .env setzen)
  return "dev-only-kopfschmerz-session-secret-change-in-prod";
}

export function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifySecret(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hex] = parts;
  const derived = crypto.scryptSync(plain, salt, 64);
  const expected = Buffer.from(hex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

interface PatientSessionPayload {
  kind: "patient";
  userId: string;
  role: "admin" | "patient";
  exp: number;
}

interface DoctorSessionPayload {
  kind: "doctor";
  shareId: string;
  token: string;
  userId: string;
  exp: number;
}

type SessionPayload = PatientSessionPayload | DoctorSessionPayload;

function signPayload(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken<T extends SessionPayload>(token: string | undefined, expectedKind: T["kind"]): T | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
    if (parsed.kind !== expectedKind) return null;
    if (typeof parsed.exp !== "number" || Date.now() / 1000 > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function shouldUseSecureCookies(): boolean {
  if (process.env.SECURE_COOKIES === "true") return true;
  if (process.env.SECURE_COOKIES === "false") return false;
  return process.env.NODE_ENV === "production";
}

export async function setPatientSessionCookie(userId: string, role: "admin" | "patient") {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const token = signPayload({ kind: "patient", userId, role, exp });
  const cookieStore = await cookies();
  cookieStore.set(PATIENT_COOKIE_NAME, token, {
    httpOnly: true,
    secure: shouldUseSecureCookies(),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearPatientSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(PATIENT_COOKIE_NAME);
}

export async function setDoctorSessionCookie(shareId: string, shareToken: string, userId: string) {
  const exp = Math.floor(Date.now() / 1000) + DOCTOR_SESSION_TTL_SECONDS;
  const signed = signPayload({
    kind: "doctor",
    shareId,
    token: shareToken,
    userId,
    exp,
  });
  const cookieStore = await cookies();
  cookieStore.set(DOCTOR_COOKIE_NAME, signed, {
    httpOnly: true,
    secure: shouldUseSecureCookies(),
    sameSite: "lax",
    path: "/",
    maxAge: DOCTOR_SESSION_TTL_SECONDS,
  });
}

export async function clearDoctorSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(DOCTOR_COOKIE_NAME);
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(PATIENT_COOKIE_NAME)?.value;
  const payload = verifyToken<PatientSessionPayload>(raw, "patient");
  if (!payload) return null;
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, payload.userId)).limit(1);
  return user ?? null;
}

export async function getActiveDoctorShare(expectedShareToken?: string) {
  const cookieStore = await cookies();
  const raw = cookieStore.get(DOCTOR_COOKIE_NAME)?.value;
  const payload = verifyToken<DoctorSessionPayload>(raw, "doctor");
  if (!payload) return null;
  if (expectedShareToken && payload.token !== expectedShareToken) return null;

  const db = await getDb();
  const [share] = await db
    .select()
    .from(doctorShares)
    .where(eq(doctorShares.id, payload.shareId))
    .limit(1);
  if (!share) return null;
  if (share.revokedAt) return null;
  if (new Date(share.expiresAt).getTime() < Date.now()) return null;

  const [patient] = await db.select().from(users).where(eq(users.id, share.userId)).limit(1);
  if (!patient) return null;

  return { share, patient };
}

// Einfaches In-Memory Rate-Limiting gegen Brute-Force auf Login & Arzt-PIN
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxAttempts = 10, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function resetRateLimit(key: string) {
  rateLimitMap.delete(key);
}

export function generateShareToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function generatePin(): string {
  return String(crypto.randomInt(100000, 999999));
}
