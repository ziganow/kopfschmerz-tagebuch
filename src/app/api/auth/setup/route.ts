import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { count } from "drizzle-orm";
import { z } from "zod";
import { getDb, seedDefaultTagsForUser } from "@/db";
import { users } from "@/db/schema";
import { hashSecret, setPatientSessionCookie } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { searchLocations } from "@/lib/weather";

const setupSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, "Benutzername / E-Mail: mindestens 2 Zeichen erforderlich.")
    .max(120, "Benutzername / E-Mail: maximal 120 Zeichen.")
    .regex(
      /^[a-zA-Z0-9._@+-]+$/,
      "Benutzername / E-Mail: nur Buchstaben, Zahlen sowie @ . _ + - erlaubt (keine Leerzeichen)."
    ),
  displayName: z
    .string()
    .trim()
    .min(2, "Anzeigename: mindestens 2 Zeichen erforderlich.")
    .max(80, "Anzeigename: maximal 80 Zeichen."),
  password: z
    .string()
    .min(8, "Passwort: mindestens 8 Zeichen erforderlich.")
    .max(128, "Passwort: maximal 128 Zeichen."),
  defaultLocationName: z.string().trim().max(120).optional(),
  defaultLat: z.number().min(-90).max(90).optional(),
  defaultLon: z.number().min(-180).max(180).optional(),
});

export async function POST(req: Request) {
  const db = await getDb();
  const [row] = await db.select({ value: count() }).from(users);
  const total = Number(row?.value ?? 0);
  if (total > 0) {
    return NextResponse.json(
      { error: "Die App wurde bereits eingerichtet." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = setupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben" },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const userId = crypto.randomUUID();
  const usernameLower = parsed.data.username.toLowerCase();

  let defaultLat = parsed.data.defaultLat ?? null;
  let defaultLon = parsed.data.defaultLon ?? null;
  let defaultLocationName = parsed.data.defaultLocationName || null;

  // Falls nur ein Ortsname (z.B. "Nürnberg") eingegeben wurde, automatisch per Open-Meteo auflösen
  if (defaultLocationName && (defaultLat == null || defaultLon == null)) {
    const matches = await searchLocations(defaultLocationName);
    if (matches.length > 0) {
      defaultLat = matches[0].latitude;
      defaultLon = matches[0].longitude;
      defaultLocationName = matches[0].displayLabel;
    }
  }

  await db.insert(users).values({
    id: userId,
    username: usernameLower,
    displayName: parsed.data.displayName,
    passwordHash: hashSecret(parsed.data.password),
    role: "admin",
    defaultLat,
    defaultLon,
    defaultLocationName,
    createdAt: now,
  });

  await seedDefaultTagsForUser(userId);
  await setPatientSessionCookie(userId, "admin");

  await logActivity({
    req,
    ownerUserId: userId,
    actorType: "admin",
    actorLabel: `${parsed.data.displayName} (${usernameLower})`,
    action: "auth.setup",
    severity: "security",
    summary: `Ersteinrichtung abgeschlossen: Admin-Konto „${parsed.data.displayName}“ angelegt`,
    details: { username: usernameLower, defaultLocationName },
  });

  return NextResponse.json({
    ok: true,
    user: {
      id: userId,
      username: usernameLower,
      displayName: parsed.data.displayName,
      role: "admin",
      defaultLat,
      defaultLon,
      defaultLocationName,
    },
  });
}
