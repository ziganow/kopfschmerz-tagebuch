import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { episodes, painReadings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { hydrateEpisodes, recalcEpisodePeak } from "@/lib/episodes-service";
import { fetchAndStoreWeatherSnapshot, reverseGeocodeLabel } from "@/lib/weather";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

const addReadingSchema = z.object({
  recordedAt: z.string().datetime().optional(),
  intensity: z.number().int().min(0).max(10),
  regions: z.array(z.string()).default([]),
  regionLevels: z.record(z.string(), z.number().int().min(1).max(10)).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  elevationM: z.number().min(-500).max(9000).nullable().optional(),
  locationLabel: z.string().trim().max(120).nullable().optional(),
  fetchWeather: z.boolean().default(true),
});

export async function POST(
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
  const parsed = addReadingSchema.safeParse(body);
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

  const recordedAt = parsed.data.recordedAt ?? new Date().toISOString();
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
  if (parsed.data.fetchWeather && lat != null && lon != null) {
    const snap = await fetchAndStoreWeatherSnapshot({
      userId: user.id,
      lat,
      lon,
      timestampIso: recordedAt,
      locationLabel,
      fallbackElevationM: resolvedElevationM,
    });
    weatherSnapshotId = snap?.id ?? null;
    if (snap?.elevationM != null) resolvedElevationM = snap.elevationM;
  }

  const levelsMap: Record<string, number> = parsed.data.regionLevels
    ? { ...parsed.data.regionLevels }
    : Object.fromEntries(
        parsed.data.regions.map((r) => [r, Math.max(1, parsed.data.intensity)])
      );
  const resolvedRegions = Array.from(
    new Set([...parsed.data.regions, ...Object.keys(levelsMap)])
  );

  await db.insert(painReadings).values({
    id: crypto.randomUUID(),
    episodeId: existing.id,
    recordedAt,
    intensity: parsed.data.intensity,
    regionsJson: JSON.stringify(resolvedRegions),
    regionLevelsJson:
      Object.keys(levelsMap).length > 0 ? JSON.stringify(levelsMap) : null,
    latitude: lat,
    longitude: lon,
    elevationM: resolvedElevationM,
    locationLabel,
    weatherSnapshotId,
  });

  await recalcEpisodePeak(existing.id);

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
    action: "reading.added",
    severity: "info",
    summary: `Neuer Messpunkt gespeichert (${parsed.data.intensity}/10${
      resolvedRegions.length > 0 ? `, ${resolvedRegions.length} Kopfbereich(e)` : ""
    })`,
    details: {
      episodeId: existing.id,
      intensity: parsed.data.intensity,
      regionLevels: levelsMap,
      location: locationLabel,
      elevationM: resolvedElevationM,
    },
  });
  return NextResponse.json({ episode: hydrated }, { status: 201 });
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
  const { searchParams } = new URL(req.url);
  const readingId = searchParams.get("readingId");
  if (!readingId) {
    return NextResponse.json(
      { error: translate(locale, "readingId fehlt.", "readingId is missing.") },
      { status: 400 }
    );
  }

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

  await db
    .delete(painReadings)
    .where(and(eq(painReadings.id, readingId), eq(painReadings.episodeId, id)));
  await recalcEpisodePeak(id);

  const [updated] = await db
    .select()
    .from(episodes)
    .where(eq(episodes.id, id))
    .limit(1);
  const [hydrated] = await hydrateEpisodes([updated]);
  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: "reading.deleted",
    severity: "info",
    summary: "Messpunkt aus Episode gelöscht",
    details: { episodeId: id, readingId },
  });
  return NextResponse.json({ episode: hydrated });
}
