import crypto from "node:crypto";
import { getDb } from "@/db";
import { activityLogs } from "@/db/schema";

export type AuditActorType = "patient" | "admin" | "doctor" | "anonymous";
export type AuditSeverity = "info" | "warning" | "security";

export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
  deviceSummary: string | null;
}

export function summarizeUserAgent(ua: string | null): string | null {
  if (!ua) return null;
  const lower = ua.toLowerCase();
  const browser = lower.includes("edg/")
    ? "Edge"
    : lower.includes("firefox/")
    ? "Firefox"
    : lower.includes("chrome/") && !lower.includes("chromium")
    ? "Chrome"
    : lower.includes("safari/") && !lower.includes("chrome/")
    ? "Safari"
    : lower.includes("curl")
    ? "curl"
    : "Browser";

  const os = lower.includes("iphone")
    ? "iPhone (iOS)"
    : lower.includes("ipad")
    ? "iPad (iPadOS)"
    : lower.includes("android")
    ? "Android"
    : lower.includes("mac os") || lower.includes("macintosh")
    ? "macOS"
    : lower.includes("windows")
    ? "Windows"
    : lower.includes("linux")
    ? "Linux"
    : "Unbekanntes Gerät";

  return `${browser} · ${os}`;
}

export function extractRequestMeta(req: Request): RequestMeta {
  const forwarded = req.headers.get("x-forwarded-for");
  const ipRaw =
    forwarded?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("cf-connecting-ip")?.trim() ||
    null;
  const uaRaw = req.headers.get("user-agent")?.trim() || null;
  const userAgent = uaRaw ? uaRaw.slice(0, 320) : null;

  return {
    ipAddress: ipRaw ? ipRaw.slice(0, 80) : null,
    userAgent,
    deviceSummary: summarizeUserAgent(userAgent),
  };
}

export interface LogActivityInput {
  req?: Request;
  ownerUserId?: string | null;
  actorType: AuditActorType;
  actorLabel: string;
  action: string;
  severity?: AuditSeverity;
  summary: string;
  details?: Record<string, unknown> | null;
  shareId?: string | null;
}

export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    const db = await getDb();
    const meta = input.req ? extractRequestMeta(input.req) : null;
    const now = new Date().toISOString();
    const mergedDetails =
      input.details || meta?.deviceSummary
        ? {
            ...(meta?.deviceSummary ? { geraet: meta.deviceSummary } : {}),
            ...(input.details ?? {}),
          }
        : null;

    await db.insert(activityLogs).values({
      id: crypto.randomUUID(),
      createdAt: now,
      ownerUserId: input.ownerUserId ?? null,
      actorType: input.actorType,
      actorLabel: input.actorLabel,
      action: input.action,
      severity: input.severity ?? "info",
      summary: input.summary,
      detailsJson: mergedDetails ? JSON.stringify(mergedDetails) : null,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent ?? null,
      shareId: input.shareId ?? null,
    });
  } catch (err) {
    // Audit-Log darf produktive Kernfunktionen niemals zum Absturz bringen
    console.error("[audit] Schreibfehler:", err);
  }
}
