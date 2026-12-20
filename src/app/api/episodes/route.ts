import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { episodes, painReadings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import {
  getActiveEpisode,
  getEnrichedEpisodes,
  hydrateEpisodes,
  insertContextEvents,
} from "@/lib/episodes-service";
import { fetchAndStoreWeatherSnapshot, reverseGeocodeLabel } from "@/lib/weather";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

const eventItemSchema = z.object({
  tagId: z.string().nullable().optional(),
  category: z.enum(["medication", "prophylaxis", "relief", "nutrition", "trigger"]),
  label: z.string().trim().min(1).max(80),
  dosage: z.string().trim().max(40).nullable().optional(),
  occurredAt: z.string().datetime().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

const createEpisodeSchema = z.object({
  startedAt: z.string().datetime().optional(),
  endedAt: z.string().datetime().nullable().optional(),
  headacheType: z
    .enum(["headache", "migraine", "migraine_aura", "cluster"])
    .default("headache"),
  intensity: z.number().int().min(1).max(10).default(5),
  regions: z.array(z.string()).default([]),
  regionLevels: z.record(z.string(), z.number().int().min(1).max(10)).optional(),
  symptoms: z.array(z.string().max(64)).max(20).default([]),
  impairment: z.enum(["none", "mild", "severe"]).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  elevationM: z.number().min(-500).max(9000).nullable().optional(),
  locationLabel: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  events: z.array(eventItemSchema).default([]),
});

export async function GET(req: Request) {
  const locale = getRequestLocale(req);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  const limitParam = searchParams.get("limit");
  const limit = limitParam ? Math.min(500, Math.max(1, Number(limitParam))) : 100;

  const [list, active] = await Promise.all([
    getEnrichedEpisodes(user.id, { fromIso: from, toIso: to, limit }),
    getActiveEpisode(user.id),
  ]);

  return NextResponse.json({ episodes: list, activeEpisode: active });
}

export async function POST(req: Request) {
  const locale = getRequestLocale(req);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = createEpisodeSchema.safeParse(body);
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
  const startedAt = parsed.data.startedAt ?? now;
  const endedAt = parsed.data.endedAt ?? null;

  if (!endedAt) {
    const existingActive = await getActiveEpisode(user.id);
    if (existingActive) {
      return NextResponse.json(
        {
          error: translate(
            locale,
            "Es läuft bereits eine aktive Kopfschmerz-Episode.",
            "There is already an active headache episode."
          ),
          activeEpisode: existingActive,
        },
        { status: 409 }
      );
    }
  }

  const lat = parsed.data.latitude ?? user.defaultLat ?? null;
  const lon = parsed.data.longitude ?? user.defaultLon ?? null;
  let locationLabel = parsed.data.locationLabel ?? null;
  if (!locationLabel && lat != null && lon != null) {
    if (parsed.data.latitude != null && parsed.data.longitude != null) {
      locationLabel =
        (await reverseGeocodeLabel(lat, lon, locale)) ??
        `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
    } else {
      locationLabel =
        user.defaultLocationName ?? `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
    }
  }

  let weatherSnapshotId: string | null = null;
  let resolvedElevationM: number | null = parsed.data.elevationM ?? null;
  if (lat != null && lon != null) {
    const snap = await fetchAndStoreWeatherSnapshot({
      userId: user.id,
      lat,
      lon,
      timestampIso: startedAt,
      locationLabel,
      fallbackElevationM: resolvedElevationM,
    });
    weatherSnapshotId = snap?.id ?? null;
    if (snap?.elevationM != null) resolvedElevationM = snap.elevationM;
  }

  const regionLevelsMap: Record<string, number> = parsed.data.regionLevels
    ? { ...parsed.data.regionLevels }
    : Object.fromEntries(
        parsed.data.regions.map((r) => [r, parsed.data.intensity])
      );
  const resolvedRegions = Array.from(
    new Set([...parsed.data.regions, ...Object.keys(regionLevelsMap)])
  );
  const maxRegionLevel = Object.values(regionLevelsMap).reduce(
    (acc, v) => Math.max(acc, v),
    0
  );
  const effectiveIntensity =
    maxRegionLevel > 0 ? Math.max(parsed.data.intensity, maxRegionLevel) : parsed.data.intensity;

  const db = await getDb();
  const episodeId = crypto.randomUUID();
  const newEpisode = {
    id: episodeId,
    userId: user.id,
    startedAt,
    endedAt,
    headacheType: parsed.data.headacheType,
    peakIntensity: effectiveIntensity,
    notes: parsed.data.notes ?? null,
    symptomsJson:
      parsed.data.symptoms.length > 0
        ? JSON.stringify(Array.from(new Set(parsed.data.symptoms)))
        : null,
    impairment: parsed.data.impairment ?? null,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(episodes).values(newEpisode);

  await db.insert(painReadings).values({
    id: crypto.randomUUID(),
    episodeId,
    recordedAt: startedAt,
    intensity: effectiveIntensity,
    regionsJson: JSON.stringify(resolvedRegions),
    regionLevelsJson:
      Object.keys(regionLevelsMap).length > 0
        ? JSON.stringify(regionLevelsMap)
        : null,
    latitude: lat,
    longitude: lon,
    elevationM: resolvedElevationM,
    locationLabel,
    weatherSnapshotId,
  });

  if (endedAt) {
    await db.insert(painReadings).values({
      id: crypto.randomUUID(),
      episodeId,
      recordedAt: endedAt,
      intensity: 0,
      regionsJson: "[]",
      latitude: lat,
      longitude: lon,
      elevationM: resolvedElevationM,
      locationLabel,
      weatherSnapshotId: null,
    });
  }

  if (parsed.data.events.length > 0) {
    await insertContextEvents(
      user.id,
      episodeId,
      parsed.data.events.map((ev) => ({
        ...ev,
        occurredAt: ev.occurredAt ?? startedAt,
      }))
    );
  }

  const [hydrated] = await hydrateEpisodes([newEpisode]);
  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: endedAt ? "episode.created_retro" : "episode.started",
    severity: "info",
    summary: endedAt
      ? `Vergangene Episode nachgetragen (Stärke ${effectiveIntensity}/10)`
      : `Kopfschmerz-Episode gestartet (Stärke ${effectiveIntensity}/10)`,
    details: {
      episodeId,
      startedAt,
      endedAt,
      intensity: effectiveIntensity,
      regionLevels: regionLevelsMap,
      location: locationLabel,
      elevationM: resolvedElevationM,
      eventsCount: parsed.data.events.length,
    },
  });
  return NextResponse.json({ episode: hydrated }, { status: 201 });
}
