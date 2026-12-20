import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { episodes, painReadings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { hydrateEpisodes, recalcEpisodePeak } from "@/lib/episodes-service";
import {
  fetchAndStoreWeatherSnapshot,
  fetchElevations,
  reverseGeocodeLabel,
} from "@/lib/weather";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

const patchEpisodeSchema = z.object({
  action: z.enum(["stop", "update"]).default("update"),
  startedAt: z.string().datetime().optional(),
  endedAt: z.string().datetime().nullable().optional(),
  headacheType: z
    .enum(["headache", "migraine", "migraine_aura", "cluster"])
    .optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  symptoms: z.array(z.string().max(64)).max(20).optional(),
  impairment: z.enum(["none", "mild", "severe"]).nullable().optional(),
  regions: z.array(z.string()).optional(),
  regionLevels: z.record(z.string(), z.number().int().min(1).max(10)).optional(),
  finalIntensity: z.number().int().min(0).max(10).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  elevationM: z.number().min(-500).max(9000).nullable().optional(),
  locationLabel: z.string().trim().max(120).nullable().optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const locale = getRequestLocale(req);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }
  const { id } = await context.params;
  const db = await getDb();
  const [row] = await db
    .select()
    .from(episodes)
    .where(and(eq(episodes.id, id), eq(episodes.userId, user.id)))
    .limit(1);
  if (!row) {
    return NextResponse.json(
      { error: translate(locale, "Episode nicht gefunden.", "Episode not found.") },
      { status: 404 }
    );
  }
  const [hydrated] = await hydrateEpisodes([row]);
  return NextResponse.json({ episode: hydrated });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const locale = getRequestLocale(req);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }
  const { id } = await context.params;
  const db = await getDb();
  const [existing] = await db
    .select()
    .from(episodes)
    .where(and(eq(episodes.id, id), eq(episodes.userId, user.id)))
    .limit(1);
  if (!existing) {
    return NextResponse.json(
      { error: translate(locale, "Episode nicht gefunden.", "Episode not found.") },
      { status: 404 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = patchEpisodeSchema.safeParse(body);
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

  const now = new Date().toISOString();
  const updates: Partial<typeof episodes.$inferInsert> = {
    updatedAt: now,
  };

  if (parsed.data.startedAt !== undefined) updates.startedAt = parsed.data.startedAt;
  if (parsed.data.headacheType !== undefined) {
    updates.headacheType = parsed.data.headacheType;
  }
  if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;
  if (parsed.data.symptoms !== undefined) {
    updates.symptomsJson =
      parsed.data.symptoms.length > 0
        ? JSON.stringify(Array.from(new Set(parsed.data.symptoms)))
        : null;
  }
  if (parsed.data.impairment !== undefined) {
    updates.impairment = parsed.data.impairment;
  }

  // Kopfbereiche & Bereichs-Level aktualisieren:
  // - bei action="update": explizite Bearbeitung (z.B. aus Verlauf -> Bearbeiten)
  // - bei action="stop": nur nachfüllen, falls in der Episode bisher noch gar keine Bereiche gespeichert wurden
  if (parsed.data.regionLevels !== undefined || parsed.data.regions !== undefined) {
    const existingReadings = await db
      .select()
      .from(painReadings)
      .where(eq(painReadings.episodeId, existing.id))
      .orderBy(asc(painReadings.recordedAt));

    const hasAnyRegions = existingReadings.some((r) => {
      try {
        const arr = JSON.parse(r.regionsJson);
        return Array.isArray(arr) && arr.length > 0;
      } catch {
        return false;
      }
    });

    if (parsed.data.action === "update" || !hasAnyRegions) {
      const targetReading =
        [...existingReadings].reverse().find((r) => r.intensity > 0) ??
        existingReadings[0];

      if (targetReading) {
        const levelsMap: Record<string, number> =
          parsed.data.regionLevels !== undefined
            ? { ...parsed.data.regionLevels }
            : Object.fromEntries(
                (parsed.data.regions ?? []).map((reg) => [
                  reg,
                  Math.max(1, targetReading.intensity),
                ])
              );
        const regList = Array.from(
          new Set([...(parsed.data.regions ?? []), ...Object.keys(levelsMap)])
        );
        const maxLvl = Object.values(levelsMap).reduce(
          (acc, v) => Math.max(acc, v),
          0
        );
        await db
          .update(painReadings)
          .set({
            regionsJson: JSON.stringify(regList),
            regionLevelsJson:
              Object.keys(levelsMap).length > 0
                ? JSON.stringify(levelsMap)
                : null,
            ...(maxLvl > 0 && parsed.data.action === "update"
              ? { intensity: maxLvl }
              : {}),
          })
          .where(eq(painReadings.id, targetReading.id));
        if (maxLvl > 0 && parsed.data.action === "update") {
          await recalcEpisodePeak(existing.id);
        }
      }
    }
  }

  // Falls beim Bearbeiten (action="update") frische GPS-Daten mitgeschickt wurden,
  // aktualisieren wir Standort & ggf. Wetter auf dem letzten aktiven Messpunkt (falls dort noch kein GPS war oder aktualisiert wird)
  if (
    parsed.data.action === "update" &&
    parsed.data.latitude != null &&
    parsed.data.longitude != null
  ) {
    const existingReadings = await db
      .select()
      .from(painReadings)
      .where(eq(painReadings.episodeId, existing.id))
      .orderBy(asc(painReadings.recordedAt));
    const targetReading =
      [...existingReadings].reverse().find((r) => r.intensity > 0) ??
      existingReadings[0];
    if (targetReading) {
      const resolvedLabel =
        parsed.data.locationLabel ||
        (await reverseGeocodeLabel(parsed.data.latitude, parsed.data.longitude, locale)) ||
        `${parsed.data.latitude.toFixed(2)}°, ${parsed.data.longitude.toFixed(2)}°`;
      const [elev] = await fetchElevations([
        { lat: parsed.data.latitude, lon: parsed.data.longitude },
      ]);
      await db
        .update(painReadings)
        .set({
          latitude: parsed.data.latitude,
          longitude: parsed.data.longitude,
          elevationM: elev ?? parsed.data.elevationM ?? targetReading.elevationM,
          locationLabel: resolvedLabel,
        })
        .where(eq(painReadings.id, targetReading.id));
    }
  }

  if (parsed.data.action === "stop") {
    const stopTime = parsed.data.endedAt ?? now;
    updates.endedAt = stopTime;

    const lat = parsed.data.latitude ?? user.defaultLat ?? null;
    const lon = parsed.data.longitude ?? user.defaultLon ?? null;
    let locationLabel = parsed.data.locationLabel ?? null;
    if (!locationLabel && lat != null && lon != null) {
      locationLabel =
        parsed.data.latitude != null
          ? (await reverseGeocodeLabel(lat, lon, locale)) ??
            `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`
          : user.defaultLocationName ?? `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
    }

    let weatherSnapshotId: string | null = null;
    let resolvedElevationM: number | null = parsed.data.elevationM ?? null;
    if (lat != null && lon != null) {
      const snap = await fetchAndStoreWeatherSnapshot({
        userId: user.id,
        lat,
        lon,
        timestampIso: stopTime,
        locationLabel,
        fallbackElevationM: resolvedElevationM,
      });
      weatherSnapshotId = snap?.id ?? null;
      if (snap?.elevationM != null) resolvedElevationM = snap.elevationM;
    }

    await db.insert(painReadings).values({
      id: crypto.randomUUID(),
      episodeId: existing.id,
      recordedAt: stopTime,
      intensity: parsed.data.finalIntensity ?? 0,
      regionsJson: "[]",
      latitude: lat,
      longitude: lon,
      elevationM: resolvedElevationM,
      locationLabel,
      weatherSnapshotId,
    });
  } else if (parsed.data.endedAt !== undefined) {
    updates.endedAt = parsed.data.endedAt;
  }

  await db.update(episodes).set(updates).where(eq(episodes.id, existing.id));
  const [updated] = await db
    .select()
    .from(episodes)
    .where(eq(episodes.id, existing.id))
    .limit(1);
  const [hydrated] = await hydrateEpisodes([updated]);
  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: parsed.data.action === "stop" ? "episode.stopped" : "episode.updated",
    severity: "info",
    summary:
      parsed.data.action === "stop"
        ? `Kopfschmerz-Episode beendet (Dauer: ${hydrated.durationMinutes} Min., Spitze: ${hydrated.peakIntensity}/10)`
        : `Episode aktualisiert (Spitze: ${hydrated.peakIntensity}/10)`,
    details: {
      episodeId: existing.id,
      action: parsed.data.action,
      endedAt: hydrated.endedAt,
      regionLevels: parsed.data.regionLevels ?? undefined,
      latitude: parsed.data.latitude ?? undefined,
      longitude: parsed.data.longitude ?? undefined,
    },
  });
  return NextResponse.json({ episode: hydrated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const locale = getRequestLocale(req);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }
  const { id } = await context.params;
  const db = await getDb();
  const [existing] = await db
    .select({ id: episodes.id, startedAt: episodes.startedAt })
    .from(episodes)
    .where(and(eq(episodes.id, id), eq(episodes.userId, user.id)))
    .limit(1);
  if (!existing) {
    return NextResponse.json(
      { error: translate(locale, "Episode nicht gefunden.", "Episode not found.") },
      { status: 404 }
    );
  }
  await db.delete(episodes).where(eq(episodes.id, id));
  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: "episode.deleted",
    severity: "info",
    summary: `Episode gelöscht (Start: ${existing.startedAt})`,
    details: { episodeId: id, startedAt: existing.startedAt },
  });
  return NextResponse.json({ ok: true });
}
