import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  checkRateLimit,
  resetRateLimit,
  setPatientSessionCookie,
  verifySecret,
} from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { parsePreferencesJson } from "@/lib/preferences";

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";

  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Bitte Benutzername und Passwort eingeben." },
      { status: 400 }
    );
  }

  const usernameLower = parsed.data.username.toLowerCase();
  const limitKey = `login:${ip}:${usernameLower}`;
  const db = await getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.username, usernameLower))
    .limit(1);

  if (!checkRateLimit(limitKey, 10, 15 * 60 * 1000)) {
    await logActivity({
      req,
      ownerUserId: user?.id ?? null,
      actorType: "anonymous",
      actorLabel: usernameLower,
      action: "auth.login.rate_limited",
      severity: "warning",
      summary: `Anmeldung blockiert (Rate-Limit) für „${usernameLower}“`,
      details: { username: usernameLower },
    });
    return NextResponse.json(
      { error: "Zu viele Anmeldeversuche. Bitte in 15 Minuten erneut versuchen." },
      { status: 429 }
    );
  }

  if (!user || !verifySecret(parsed.data.password, user.passwordHash)) {
    await logActivity({
      req,
      ownerUserId: user?.id ?? null,
      actorType: "anonymous",
      actorLabel: usernameLower,
      action: "auth.login.failed",
      severity: "warning",
      summary: `Fehlgeschlagener Login-Versuch für „${usernameLower}“`,
      details: { username: usernameLower, userExists: Boolean(user) },
    });
    return NextResponse.json(
      { error: "Benutzername oder Passwort falsch." },
      { status: 401 }
    );
  }

  resetRateLimit(limitKey);
  await setPatientSessionCookie(user.id, user.role);

  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: "auth.login.success",
    severity: "security",
    summary: `Erfolgreich angemeldet (${user.displayName})`,
  });

  return NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      birthDate: user.birthDate ?? null,
      role: user.role,
      defaultLat: user.defaultLat,
      defaultLon: user.defaultLon,
      defaultLocationName: user.defaultLocationName,
      preferences: parsePreferencesJson(user.preferencesJson),
    },
  });
}
