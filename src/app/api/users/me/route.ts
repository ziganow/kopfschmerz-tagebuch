import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser, hashSecret, verifySecret } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { parsePreferencesJson } from "@/lib/preferences";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate, type Locale } from "@/lib/i18n/types";

const timelinePrefsSchema = z.object({
  rangeMode: z.enum(["preset", "custom"]).optional(),
  days: z.number().int().min(1).max(365).optional(),
  customFrom: z.string().max(20).optional(),
  customTo: z.string().max(20).optional(),
  showWeather: z.boolean().optional(),
  showMeds: z.boolean().optional(),
  showTriggers: z.boolean().optional(),
  altitudeChartMode: z.enum(["scatter", "line"]).optional(),
  patternHeatmapMode: z.enum(["tracks", "matrix"]).optional(),
});

function makeUpdateProfileSchema(locale: Locale) {
  return z.object({
    displayName: z.string().trim().min(2).max(80).optional(),
    birthDate: z
      .string()
      .regex(
        /^\d{4}-\d{2}-\d{2}$/,
        translate(
          locale,
          "Geburtsdatum bitte im Format JJJJ-MM-TT angeben",
          "Please enter date of birth in YYYY-MM-DD format"
        )
      )
      .nullable()
      .optional(),
    defaultLat: z.number().min(-90).max(90).nullable().optional(),
    defaultLon: z.number().min(-180).max(180).nullable().optional(),
    defaultLocationName: z.string().trim().max(120).nullable().optional(),
    currentPassword: z.string().optional(),
    newPassword: z.string().min(8).max(128).optional(),
    preferences: z
      .object({
        timeline: timelinePrefsSchema.optional(),
        activityLogFilter: z.enum(["all", "doctor", "security", "diary"]).optional(),
        historyMode: z.enum(["list", "diary"]).optional(),
        diarySubView: z.enum(["day", "week", "month", "year", "list"]).optional(),
        viewMode: z.enum(["simple", "advanced", "pro"]).optional(),
        prefillTags: z.boolean().optional(),
      })
      .optional(),
  });
}

export async function PATCH(req: Request) {
  const locale = getRequestLocale(req);
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = makeUpdateProfileSchema(locale).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          translate(locale, "Ungültige Eingaben", "Invalid input"),
      },
      { status: 400 }
    );
  }

  const updates: Partial<typeof users.$inferInsert> = {};
  if (parsed.data.displayName !== undefined) {
    updates.displayName = parsed.data.displayName;
  }
  if (parsed.data.birthDate !== undefined) {
    updates.birthDate = parsed.data.birthDate;
  }
  if (parsed.data.defaultLat !== undefined) {
    updates.defaultLat = parsed.data.defaultLat;
  }
  if (parsed.data.defaultLon !== undefined) {
    updates.defaultLon = parsed.data.defaultLon;
  }
  if (parsed.data.defaultLocationName !== undefined) {
    updates.defaultLocationName = parsed.data.defaultLocationName;
  }
  if (parsed.data.preferences !== undefined) {
    const currentPrefs = parsePreferencesJson(me.preferencesJson);
    const mergedPrefs = {
      ...currentPrefs,
      ...parsed.data.preferences,
      timeline: parsed.data.preferences.timeline
        ? {
            ...(currentPrefs.timeline ?? {}),
            ...parsed.data.preferences.timeline,
          }
        : currentPrefs.timeline,
    };
    updates.preferencesJson = JSON.stringify(mergedPrefs);
  }
  if (parsed.data.newPassword) {
    if (
      !parsed.data.currentPassword ||
      !verifySecret(parsed.data.currentPassword, me.passwordHash)
    ) {
      return NextResponse.json(
        {
          error: translate(
            locale,
            "Aktuelles Passwort stimmt nicht.",
            "Current password is incorrect."
          ),
        },
        { status: 400 }
      );
    }
    updates.passwordHash = hashSecret(parsed.data.newPassword);
  }

  const db = await getDb();
  if (Object.keys(updates).length > 0) {
    await db.update(users).set(updates).where(eq(users.id, me.id));
    const onlyPrefsChanged =
      Object.keys(updates).length === 1 && "preferencesJson" in updates;
    if (!onlyPrefsChanged) {
      await logActivity({
        req,
        ownerUserId: me.id,
        actorType: me.role,
        actorLabel: `${me.displayName} (${me.username})`,
        action: parsed.data.newPassword
          ? "user.password.changed"
          : "user.profile.updated",
        severity: parsed.data.newPassword ? "security" : "info",
        summary: parsed.data.newPassword
          ? "Passwort geändert"
          : `Profil / Standard-Ort aktualisiert${
              parsed.data.defaultLocationName
                ? ` (${parsed.data.defaultLocationName})`
                : ""
            }`,
        details: {
          changedFields: Object.keys(updates).filter(
            (k) => k !== "passwordHash" && k !== "preferencesJson"
          ),
          passwordChanged: Boolean(parsed.data.newPassword),
          defaultLocationName: parsed.data.defaultLocationName ?? undefined,
        },
      });
    }
  }

  const [updated] = await db.select().from(users).where(eq(users.id, me.id)).limit(1);
  return NextResponse.json({
    user: {
      id: updated.id,
      username: updated.username,
      displayName: updated.displayName,
      birthDate: updated.birthDate ?? null,
      role: updated.role,
      defaultLat: updated.defaultLat,
      defaultLon: updated.defaultLon,
      defaultLocationName: updated.defaultLocationName,
      preferences: parsePreferencesJson(updated.preferencesJson),
    },
  });
}
