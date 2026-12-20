import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { doctorShares, users } from "@/db/schema";
import {
  checkRateLimit,
  getActiveDoctorShare,
  resetRateLimit,
  setDoctorSessionCookie,
  verifySecret,
} from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { parseDoctorPermissions } from "@/lib/doctor-permissions";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

const pinSchema = z.object({
  pin: z.string().trim().min(4).max(16),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const db = await getDb();
  const [share] = await db
    .select()
    .from(doctorShares)
    .where(eq(doctorShares.token, token))
    .limit(1);

  if (!share || share.revokedAt || new Date(share.expiresAt).getTime() < Date.now()) {
    await logActivity({
      req,
      ownerUserId: share?.userId ?? null,
      actorType: "doctor",
      actorLabel: share ? `Arzt: ${share.label}` : "Arzt (ungültiger Link)",
      action: "doctor.link.rejected",
      severity: "warning",
      summary: share
        ? `Zugriffsversuch auf ${
            share.revokedAt ? "widerrufene" : "abgelaufene"
          } Arzt-Freigabe „${share.label}“`
        : `Zugriffsversuch auf unbekannten Arzt-Link (${token.slice(0, 8)}…)`,
      shareId: share?.id ?? null,
      details: {
        tokenPrefix: token.slice(0, 8),
        reason: !share ? "not_found" : share.revokedAt ? "revoked" : "expired",
      },
    });
    return NextResponse.json({ valid: false, authenticated: false });
  }

  const active = await getActiveDoctorShare(token);
  if (active) {
    return NextResponse.json({
      valid: true,
      authenticated: true,
      label: share.label,
      expiresAt: share.expiresAt,
      rangeDays: share.rangeDays,
      patientName: active.patient.displayName,
      permissions: parseDoctorPermissions(share.permissionsJson),
    });
  }

  await logActivity({
    req,
    ownerUserId: share.userId,
    actorType: "doctor",
    actorLabel: `Arzt: ${share.label}`,
    action: "doctor.link.opened",
    severity: "security",
    summary: `Arzt-Freigabe-Link „${share.label}“ geöffnet (PIN-Abfrage angezeigt)`,
    shareId: share.id,
    details: { label: share.label, tokenPrefix: token.slice(0, 8) },
  });

  return NextResponse.json({
    valid: true,
    authenticated: false,
    label: share.label,
    expiresAt: share.expiresAt,
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const locale = getRequestLocale(req);
  const { token } = await context.params;
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";

  const db = await getDb();
  const [share] = await db
    .select()
    .from(doctorShares)
    .where(eq(doctorShares.token, token))
    .limit(1);

  const limitKey = `doctor:${ip}:${token.slice(0, 12)}`;
  if (!checkRateLimit(limitKey, 8, 15 * 60 * 1000)) {
    await logActivity({
      req,
      ownerUserId: share?.userId ?? null,
      actorType: "doctor",
      actorLabel: share ? `Arzt: ${share.label}` : "Arzt (unbekannt)",
      action: "doctor.pin.rate_limited",
      severity: "warning",
      summary: `Arzt-PIN-Prüfung blockiert (Rate-Limit) für „${
        share?.label ?? token.slice(0, 8)
      }“`,
      shareId: share?.id ?? null,
    });
    return NextResponse.json(
      {
        error: translate(
          locale,
          "Zu viele Fehlversuche. Bitte später erneut versuchen.",
          "Too many failed attempts. Please try again later."
        ),
      },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = pinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: translate(locale, "Bitte gültige PIN eingeben.", "Please enter a valid PIN.") },
      { status: 400 }
    );
  }

  if (!share || share.revokedAt || new Date(share.expiresAt).getTime() < Date.now()) {
    await logActivity({
      req,
      ownerUserId: share?.userId ?? null,
      actorType: "doctor",
      actorLabel: share ? `Arzt: ${share.label}` : "Arzt (ungültiger Link)",
      action: "doctor.pin.rejected",
      severity: "warning",
      summary: `PIN-Eingabe auf ungültige/abgelaufene Freigabe abgelehnt`,
      shareId: share?.id ?? null,
    });
    return NextResponse.json(
      {
        error: translate(
          locale,
          "Dieser Freigabe-Link ist ungültig oder abgelaufen.",
          "This share link is invalid or expired."
        ),
      },
      { status: 404 }
    );
  }

  if (!verifySecret(parsed.data.pin, share.pinHash)) {
    await logActivity({
      req,
      ownerUserId: share.userId,
      actorType: "doctor",
      actorLabel: `Arzt: ${share.label}`,
      action: "doctor.pin.failed",
      severity: "warning",
      summary: `Falsche Arzt-PIN eingegeben für Freigabe „${share.label}“`,
      shareId: share.id,
      details: { label: share.label },
    });
    return NextResponse.json(
      { error: translate(locale, "PIN ist nicht korrekt.", "PIN is incorrect.") },
      { status: 401 }
    );
  }

  resetRateLimit(limitKey);

  const now = new Date().toISOString();
  await db
    .update(doctorShares)
    .set({
      lastAccessedAt: now,
      accessCount: sql`${doctorShares.accessCount} + 1`,
    })
    .where(eq(doctorShares.id, share.id));

  const [patient] = await db
    .select()
    .from(users)
    .where(eq(users.id, share.userId))
    .limit(1);
  if (!patient) {
    return NextResponse.json(
      { error: translate(locale, "Patient nicht gefunden.", "Patient not found.") },
      { status: 404 }
    );
  }

  await setDoctorSessionCookie(share.id, share.token, share.userId);

  await logActivity({
    req,
    ownerUserId: share.userId,
    actorType: "doctor",
    actorLabel: `Arzt: ${share.label}`,
    action: "doctor.pin.success",
    severity: "security",
    summary: `Arzt-Zugang „${share.label}“ per PIN freigeschaltet (Zugriff Nr. ${
      share.accessCount + 1
    })`,
    shareId: share.id,
    details: {
      label: share.label,
      accessNumber: share.accessCount + 1,
      rangeDaysLimit: share.rangeDays ?? "unbegrenzt",
      expiresAt: share.expiresAt,
    },
  });

  return NextResponse.json({
    ok: true,
    patientName: patient.displayName,
    label: share.label,
    expiresAt: share.expiresAt,
    rangeDays: share.rangeDays,
    permissions: parseDoctorPermissions(share.permissionsJson),
  });
}
