import crypto from "node:crypto";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { weatherHourly, weatherSnapshots, type WeatherHourly, type WeatherSnapshot } from "@/db/schema";
import { classifyPressure, interpretWmoCode } from "@/lib/constants";
import type { Locale } from "@/lib/i18n/types";

const FETCH_TIMEOUT_MS = 8000;

function roundCoordKey(val: number): string {
  return val.toFixed(2);
}

function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function toHourIso(rawTime: string): string {
  // Open-Meteo returns "YYYY-MM-DDTHH:MM" in GMT when timezone=UTC
  if (rawTime.endsWith("Z")) return new Date(rawTime).toISOString();
  return new Date(`${rawTime}:00.000Z`).toISOString();
}

interface OpenMeteoHourlyResponse {
  elevation?: number;
  hourly?: {
    time: string[];
    temperature_2m?: (number | null)[];
    relative_humidity_2m?: (number | null)[];
    pressure_msl?: (number | null)[];
    precipitation?: (number | null)[];
    weather_code?: (number | null)[];
    wind_speed_10m?: (number | null)[];
  };
}

interface ParsedHourRow {
  hourIso: string;
  temperatureC: number | null;
  humidityPct: number | null;
  pressureHpa: number | null;
  precipitationMm: number | null;
  weatherCode: number | null;
  windSpeedKmh: number | null;
  condition: string;
  conditionLabel: string;
}

async function fetchJsonWithTimeout<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function parseOpenMeteoHourly(data: OpenMeteoHourlyResponse | null): ParsedHourRow[] {
  const h = data?.hourly;
  if (!h || !Array.isArray(h.time)) return [];
  const rows: ParsedHourRow[] = [];
  for (let i = 0; i < h.time.length; i++) {
    const wmo = h.weather_code?.[i] ?? null;
    const info = interpretWmoCode(wmo);
    rows.push({
      hourIso: toHourIso(h.time[i]),
      temperatureC: h.temperature_2m?.[i] ?? null,
      humidityPct: h.relative_humidity_2m?.[i] ?? null,
      pressureHpa: h.pressure_msl?.[i] ?? null,
      precipitationMm: h.precipitation?.[i] ?? null,
      weatherCode: wmo,
      windSpeedKmh: h.wind_speed_10m?.[i] ?? null,
      condition: info.condition,
      conditionLabel: info.label,
    });
  }
  return rows;
}

async function fetchOpenMeteoChunk(
  lat: number,
  lon: number,
  startDate: string,
  endDate: string,
  useArchive: boolean
): Promise<{ rows: ParsedHourRow[]; elevationM: number | null }> {
  const base = useArchive
    ? "https://archive-api.open-meteo.com/v1/archive"
    : "https://api.open-meteo.com/v1/forecast";
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    start_date: startDate,
    end_date: endDate,
    hourly:
      "temperature_2m,relative_humidity_2m,pressure_msl,precipitation,weather_code,wind_speed_10m",
    timezone: "UTC",
  });
  const json = await fetchJsonWithTimeout<OpenMeteoHourlyResponse>(`${base}?${params.toString()}`);
  const elev =
    typeof json?.elevation === "number" && Number.isFinite(json.elevation)
      ? Math.round(json.elevation)
      : null;
  return { rows: parseOpenMeteoHourly(json), elevationM: elev };
}

async function upsertHourlyRows(
  userId: string,
  lat: number,
  lon: number,
  rows: ParsedHourRow[]
) {
  if (rows.length === 0) return;
  const db = await getDb();
  const latKey = roundCoordKey(lat);
  const lonKey = roundCoordKey(lon);

  for (const r of rows) {
    await db
      .insert(weatherHourly)
      .values({
        id: crypto.randomUUID(),
        userId,
        latKey,
        lonKey,
        hourIso: r.hourIso,
        temperatureC: r.temperatureC,
        humidityPct: r.humidityPct,
        pressureHpa: r.pressureHpa,
        precipitationMm: r.precipitationMm,
        weatherCode: r.weatherCode,
        condition: r.condition,
        conditionLabel: r.conditionLabel,
      })
      .onConflictDoUpdate({
        target: [
          weatherHourly.userId,
          weatherHourly.latKey,
          weatherHourly.lonKey,
          weatherHourly.hourIso,
        ],
        set: {
          temperatureC: r.temperatureC,
          humidityPct: r.humidityPct,
          pressureHpa: r.pressureHpa,
          precipitationMm: r.precipitationMm,
          weatherCode: r.weatherCode,
          condition: r.condition,
          conditionLabel: r.conditionLabel,
        },
      });
  }
}

async function fetchOpenMeteoRange(
  lat: number,
  lon: number,
  from: Date,
  to: Date
): Promise<{ rows: ParsedHourRow[]; elevationM: number | null }> {
  const now = new Date();
  const clampedTo = to.getTime() > now.getTime() ? now : to;
  if (from.getTime() > clampedTo.getTime()) return { rows: [], elevationM: null };

  // Open-Meteo Forecast API deckt die letzten ~5 Tage bis heute ab; ältere Daten kommen aus der Archive API.
  const archiveCutoff = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000);
  const results: ParsedHourRow[] = [];
  let elevationM: number | null = null;

  if (from < archiveCutoff) {
    const archiveEnd = clampedTo < archiveCutoff ? clampedTo : archiveCutoff;
    const chunk = await fetchOpenMeteoChunk(
      lat,
      lon,
      toDateStr(from),
      toDateStr(archiveEnd),
      true
    );
    results.push(...chunk.rows);
    if (chunk.elevationM != null) elevationM = chunk.elevationM;
  }

  if (clampedTo >= archiveCutoff) {
    const forecastStart = from > archiveCutoff ? from : archiveCutoff;
    const chunk = await fetchOpenMeteoChunk(
      lat,
      lon,
      toDateStr(forecastStart),
      toDateStr(clampedTo),
      false
    );
    results.push(...chunk.rows);
    if (chunk.elevationM != null) elevationM = chunk.elevationM;
  }

  const byHour = new Map<string, ParsedHourRow>();
  for (const r of results) {
    byHour.set(r.hourIso, r);
  }
  return {
    rows: Array.from(byHour.values()).sort((a, b) => a.hourIso.localeCompare(b.hourIso)),
    elevationM,
  };
}

export async function fetchElevations(
  coords: Array<{ lat: number; lon: number }>
): Promise<Array<number | null>> {
  if (coords.length === 0) return [];
  const params = new URLSearchParams({
    latitude: coords.map((c) => c.lat.toFixed(4)).join(","),
    longitude: coords.map((c) => c.lon.toFixed(4)).join(","),
  });
  const json = await fetchJsonWithTimeout<{ elevation?: number[] }>(
    `https://api.open-meteo.com/v1/elevation?${params.toString()}`
  );
  if (!json?.elevation || !Array.isArray(json.elevation)) {
    return coords.map(() => null);
  }
  return coords.map((_, i) => {
    const v = json.elevation?.[i];
    return typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null;
  });
}

export async function fetchAndStoreWeatherSnapshot(input: {
  userId: string;
  lat: number;
  lon: number;
  timestampIso: string;
  locationLabel?: string | null;
  fallbackElevationM?: number | null;
}): Promise<WeatherSnapshot | null> {
  const targetDate = new Date(input.timestampIso);
  if (Number.isNaN(targetDate.getTime())) return null;

  const from = new Date(targetDate.getTime() - 26 * 60 * 60 * 1000);
  const to = new Date(targetDate.getTime() + 2 * 60 * 60 * 1000);

  const { rows, elevationM } = await fetchOpenMeteoRange(input.lat, input.lon, from, to);
  if (rows.length === 0) return null;

  await upsertHourlyRows(input.userId, input.lat, input.lon, rows);

  // Nächstgelegene Stunde zum Zielzeitpunkt finden
  const targetMs = targetDate.getTime();
  let closestIdx = 0;
  let minDiff = Infinity;
  for (let i = 0; i < rows.length; i++) {
    const diff = Math.abs(new Date(rows[i].hourIso).getTime() - targetMs);
    if (diff < minDiff) {
      minDiff = diff;
      closestIdx = i;
    }
  }

  const current = rows[closestIdx];
  const row3hAgo = closestIdx >= 3 ? rows[closestIdx - 3] : null;
  const row24hAgo = closestIdx >= 24 ? rows[closestIdx - 24] : null;

  const pressureDelta3h =
    current.pressureHpa != null && row3hAgo?.pressureHpa != null
      ? Number((current.pressureHpa - row3hAgo.pressureHpa).toFixed(1))
      : null;

  const pressureDelta24h =
    current.pressureHpa != null && row24hAgo?.pressureHpa != null
      ? Number((current.pressureHpa - row24hAgo.pressureHpa).toFixed(1))
      : null;

  const { system } = classifyPressure(current.pressureHpa);

  const snapshot: WeatherSnapshot = {
    id: crypto.randomUUID(),
    userId: input.userId,
    capturedAt: input.timestampIso,
    latitude: Number(input.lat.toFixed(4)),
    longitude: Number(input.lon.toFixed(4)),
    elevationM: elevationM ?? input.fallbackElevationM ?? null,
    locationLabel: input.locationLabel ?? null,
    temperatureC: current.temperatureC,
    humidityPct: current.humidityPct,
    pressureHpa: current.pressureHpa,
    pressureDelta3h,
    pressureDelta24h,
    pressureSystem: system,
    precipitationMm: current.precipitationMm,
    windSpeedKmh: current.windSpeedKmh,
    weatherCode: current.weatherCode,
    condition: current.condition,
    conditionLabel: current.conditionLabel,
    source: "open-meteo",
  };

  const db = await getDb();
  await db.insert(weatherSnapshots).values(snapshot);
  return snapshot;
}

export async function getHourlyWeatherRange(input: {
  userId: string;
  lat: number;
  lon: number;
  fromIso: string;
  toIso: string;
}): Promise<WeatherHourly[]> {
  const db = await getDb();
  const latKey = roundCoordKey(input.lat);
  const lonKey = roundCoordKey(input.lon);
  const fromDate = new Date(input.fromIso);
  const toDate = new Date(input.toIso);
  const now = new Date();
  const effectiveTo = toDate > now ? now : toDate;

  const cached = await db
    .select()
    .from(weatherHourly)
    .where(
      and(
        eq(weatherHourly.userId, input.userId),
        eq(weatherHourly.latKey, latKey),
        eq(weatherHourly.lonKey, lonKey),
        gte(weatherHourly.hourIso, fromDate.toISOString()),
        lte(weatherHourly.hourIso, effectiveTo.toISOString())
      )
    )
    .orderBy(asc(weatherHourly.hourIso));

  const expectedHours = Math.max(
    1,
    Math.floor((effectiveTo.getTime() - fromDate.getTime()) / (60 * 60 * 1000))
  );

  // Nachladen, wenn nutzereigener Cache weniger als 80% abdeckt
  if (cached.length < expectedHours * 0.8) {
    const { rows: fetched } = await fetchOpenMeteoRange(input.lat, input.lon, fromDate, effectiveTo);
    if (fetched.length > 0) {
      await upsertHourlyRows(input.userId, input.lat, input.lon, fetched);
      return db
        .select()
        .from(weatherHourly)
        .where(
          and(
            eq(weatherHourly.userId, input.userId),
            eq(weatherHourly.latKey, latKey),
            eq(weatherHourly.lonKey, lonKey),
            gte(weatherHourly.hourIso, fromDate.toISOString()),
            lte(weatherHourly.hourIso, effectiveTo.toISOString())
          )
        )
        .orderBy(asc(weatherHourly.hourIso));
    }
  }

  return cached;
}

export interface GeocodeResult {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  displayLabel: string;
}

export async function searchLocations(
  query: string,
  locale: Locale = "de"
): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const params = new URLSearchParams({
    name: trimmed,
    count: "6",
    language: locale,
    format: "json",
  });
  const data = await fetchJsonWithTimeout<{
    results?: Array<{
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
  }>(`https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`);

  if (!data?.results) return [];
  return data.results.map((r) => ({
    name: r.name,
    admin1: r.admin1,
    country: r.country,
    latitude: r.latitude,
    longitude: r.longitude,
    displayLabel: [r.name, r.admin1, r.country].filter(Boolean).join(", "),
  }));
}

export async function reverseGeocodeLabel(
  lat: number,
  lon: number,
  locale: Locale = "de"
): Promise<string | null> {
  const params = new URLSearchParams({
    lat: lat.toFixed(4),
    lon: lon.toFixed(4),
    format: "json",
    zoom: "12",
    "accept-language": locale,
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
      {
        signal: controller.signal,
        headers: {
          "User-Agent": "Kopfschmerztagebuch-PWA/1.0 (self-hosted)",
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      address?: {
        city?: string;
        town?: string;
        village?: string;
        municipality?: string;
        suburb?: string;
      };
    };
    const addr = json.address;
    if (!addr) return null;
    const city = addr.city || addr.town || addr.village || addr.municipality;
    if (city && addr.suburb && addr.suburb !== city) {
      return `${city} (${addr.suburb})`;
    }
    return city ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
