import crypto from "node:crypto";
import { and, asc, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  contextEvents,
  episodes,
  painReadings,
  tags,
  users,
  weatherSnapshots,
  type ContextEvent,
  type Episode,
  type PainReading,
  type WeatherHourly,
  type WeatherSnapshot,
} from "@/db/schema";
import { fetchElevations, getHourlyWeatherRange } from "@/lib/weather";
import {
  CLINICAL_SYMPTOM_MAP,
  HEAD_REGION_MAP,
  classifyMedicationMoh,
  isMigraineType,
  normalizeHeadacheType,
  parseCustomSymptomId,
  type ImpairmentLevel,
  type TagCategory,
} from "@/lib/constants";
import type {
  HeadacheTypeBreakdownDto,
  ProphylaxisAnalyticsDto,
  RegionInfluenceMatrixDto,
} from "@/lib/client-types";
import {
  buildRegionInfluenceMatrix,
  computeProphylaxisAnalytics,
} from "./clinical-analytics";
import type { Locale } from "@/lib/i18n/types";
import { getWeatherConditionLabelLoc } from "@/lib/i18n/clinical";

const LOCAL_TZ = process.env.TZ || "Europe/Berlin";
const LOCAL_DAY_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: LOCAL_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const LOCAL_MONTH_FMT_BY_LOCALE: Record<Locale, Intl.DateTimeFormat> = {
  de: new Intl.DateTimeFormat("de-DE", {
    timeZone: LOCAL_TZ,
    month: "short",
    year: "numeric",
  }),
  en: new Intl.DateTimeFormat("en-GB", {
    timeZone: LOCAL_TZ,
    month: "short",
    year: "numeric",
  }),
};

const LOCAL_HOUR_FMT = new Intl.DateTimeFormat("de-DE", {
  timeZone: LOCAL_TZ,
  hour: "2-digit",
  hour12: false,
});

function getLocalHour(iso: string): number {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 12;
  const h = Number(LOCAL_HOUR_FMT.format(d));
  return Number.isFinite(h) ? h % 24 : 12;
}

export function toLocalDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return "";
  return LOCAL_DAY_FMT.format(d);
}

function nextLocalDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function formatMonthLabel(monthKey: string, locale: Locale = "de"): string {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 15, 12, 0, 0));
  return LOCAL_MONTH_FMT_BY_LOCALE[locale].format(dt).replace(".", "");
}

function isProphylaxisEntry(label: string, category: string): boolean {
  if (category === "prophylaxis") return true;
  if (category !== "medication") return false;
  return /magnesium|riboflavin|vitamin\s*b2|coenzym\s*q10|\bq10\b|topiramat|propranolol|metoprolol|amitriptylin|flunarizin|cgrp|aimovig|ajovy|emgality|vyepti|botox/i.test(
    label
  );
}

export interface EnrichedPainReading
  extends Omit<PainReading, "regionsJson" | "regionLevelsJson"> {
  regions: string[];
  regionLevels: Record<string, number>;
  weather: WeatherSnapshot | null;
}

export interface EnrichedEpisode extends Episode {
  readings: EnrichedPainReading[];
  events: ContextEvent[];
  symptoms: string[];
  impairment: ImpairmentLevel | null;
  latestIntensity: number;
  durationMinutes: number;
  allRegions: string[];
  regionLevels: Record<string, number>;
  startWeather: WeatherSnapshot | null;
}

export function parseStringArray(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const arr = JSON.parse(json);
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function parseRegions(regionsJson: string | null | undefined): string[] {
  return parseStringArray(regionsJson);
}

export function parseRegionLevels(
  regionLevelsJson: string | null | undefined,
  fallbackRegions: string[],
  fallbackIntensity: number
): Record<string, number> {
  if (regionLevelsJson) {
    try {
      const obj = JSON.parse(regionLevelsJson);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        const clean: Record<string, number> = {};
        for (const [k, v] of Object.entries(obj)) {
          if (typeof v === "number" && Number.isFinite(v) && v >= 1 && v <= 10) {
            clean[k] = Math.round(v);
          }
        }
        return clean;
      }
    } catch {
      // Fallback unten nutzen
    }
  }
  const fallback: Record<string, number> = {};
  const lvl = Math.max(1, Math.min(10, Math.round(fallbackIntensity || 5)));
  for (const reg of fallbackRegions) {
    fallback[reg] = lvl;
  }
  return fallback;
}

export async function hydrateEpisodes(rawEpisodes: Episode[]): Promise<EnrichedEpisode[]> {
  if (rawEpisodes.length === 0) return [];
  const db = await getDb();
  const episodeIds = rawEpisodes.map((e) => e.id);

  const allReadings = await db
    .select()
    .from(painReadings)
    .where(inArray(painReadings.episodeId, episodeIds))
    .orderBy(asc(painReadings.recordedAt));

  const weatherIds = Array.from(
    new Set(
      allReadings
        .map((r) => r.weatherSnapshotId)
        .filter((id): id is string => Boolean(id))
    )
  );

  const ownerUserIds = Array.from(new Set(rawEpisodes.map((e) => e.userId)));

  const weatherList =
    weatherIds.length > 0
      ? await db
          .select()
          .from(weatherSnapshots)
          .where(
            and(
              inArray(weatherSnapshots.userId, ownerUserIds),
              inArray(weatherSnapshots.id, weatherIds)
            )
          )
      : [];
  const weatherById = new Map<string, WeatherSnapshot>(
    weatherList.map((w) => [w.id, w])
  );

  const allEvents = await db
    .select()
    .from(contextEvents)
    .where(inArray(contextEvents.episodeId, episodeIds))
    .orderBy(asc(contextEvents.occurredAt));

  const readingsByEp = new Map<string, EnrichedPainReading[]>();
  for (const r of allReadings) {
    const arr = readingsByEp.get(r.episodeId) ?? [];
    const parsedRegs = parseRegions(r.regionsJson);
    const parsedLevels = parseRegionLevels(
      r.regionLevelsJson,
      parsedRegs,
      r.intensity
    );
    const mergedRegions = Array.from(
      new Set([...parsedRegs, ...Object.keys(parsedLevels)])
    );
    const snap = r.weatherSnapshotId ? weatherById.get(r.weatherSnapshotId) ?? null : null;
    arr.push({
      id: r.id,
      episodeId: r.episodeId,
      recordedAt: r.recordedAt,
      intensity: r.intensity,
      regions: mergedRegions,
      regionLevels: parsedLevels,
      latitude: r.latitude,
      longitude: r.longitude,
      elevationM: r.elevationM ?? snap?.elevationM ?? null,
      locationLabel: r.locationLabel,
      weatherSnapshotId: r.weatherSnapshotId,
      weather: snap,
    });
    readingsByEp.set(r.episodeId, arr);
  }

  const eventsByEp = new Map<string, ContextEvent[]>();
  for (const ev of allEvents) {
    if (!ev.episodeId) continue;
    const arr = eventsByEp.get(ev.episodeId) ?? [];
    arr.push(ev);
    eventsByEp.set(ev.episodeId, arr);
  }

  const nowMs = Date.now();
  return rawEpisodes.map((ep) => {
    const epReadings = readingsByEp.get(ep.id) ?? [];
    const epEvents = eventsByEp.get(ep.id) ?? [];
    const startMs = new Date(ep.startedAt).getTime();
    const endMs = ep.endedAt ? new Date(ep.endedAt).getTime() : nowMs;
    const durationMinutes = Math.max(0, Math.round((endMs - startMs) / 60000));
    const latestIntensity =
      epReadings.length > 0
        ? epReadings[epReadings.length - 1].intensity
        : ep.peakIntensity;
    const regionSet = new Set<string>();
    const episodeRegionLevels: Record<string, number> = {};
    for (const r of epReadings) {
      for (const reg of r.regions) regionSet.add(reg);
      for (const [reg, lvl] of Object.entries(r.regionLevels)) {
        regionSet.add(reg);
        episodeRegionLevels[reg] = Math.max(episodeRegionLevels[reg] ?? 0, lvl);
      }
    }
    const startWeather =
      epReadings.find((r) => r.weather !== null)?.weather ?? null;
    const symptoms = parseStringArray(ep.symptomsJson);
    const impairment: ImpairmentLevel | null =
      ep.impairment === "none" ||
      ep.impairment === "mild" ||
      ep.impairment === "severe"
        ? ep.impairment
        : null;

    return {
      ...ep,
      readings: epReadings,
      events: epEvents,
      symptoms,
      impairment,
      latestIntensity,
      durationMinutes,
      allRegions: Array.from(regionSet),
      regionLevels: episodeRegionLevels,
      startWeather,
    };
  });
}

export async function getActiveEpisode(userId: string): Promise<EnrichedEpisode | null> {
  const db = await getDb();
  const active = await db
    .select()
    .from(episodes)
    .where(and(eq(episodes.userId, userId), isNull(episodes.endedAt)))
    .orderBy(desc(episodes.startedAt))
    .limit(1);
  if (active.length === 0) return null;
  const hydrated = await hydrateEpisodes(active);
  return hydrated[0] ?? null;
}

export async function getEnrichedEpisodes(
  userId: string,
  opts?: { fromIso?: string; toIso?: string; limit?: number }
): Promise<EnrichedEpisode[]> {
  const db = await getDb();
  const conditions = [eq(episodes.userId, userId)];
  if (opts?.fromIso) {
    conditions.push(gte(episodes.startedAt, opts.fromIso));
  }
  if (opts?.toIso) {
    conditions.push(lte(episodes.startedAt, opts.toIso));
  }

  const baseQuery = db
    .select()
    .from(episodes)
    .where(and(...conditions))
    .orderBy(desc(episodes.startedAt));

  const rows = opts?.limit ? await baseQuery.limit(opts.limit) : await baseQuery;
  return hydrateEpisodes(rows);
}

export async function recalcEpisodePeak(episodeId: string) {
  const db = await getDb();
  const readings = await db
    .select({ intensity: painReadings.intensity })
    .from(painReadings)
    .where(eq(painReadings.episodeId, episodeId));
  const maxIntensity = readings.reduce((acc, r) => Math.max(acc, r.intensity), 0);
  await db
    .update(episodes)
    .set({
      peakIntensity: maxIntensity,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(episodes.id, episodeId));
}

export interface ContextEventInput {
  tagId?: string | null;
  category: TagCategory;
  label: string;
  dosage?: string | null;
  occurredAt?: string;
  notes?: string | null;
}

export async function insertContextEvents(
  userId: string,
  episodeId: string | null,
  items: ContextEventInput[]
): Promise<ContextEvent[]> {
  if (items.length === 0) return [];
  const db = await getDb();
  const now = new Date().toISOString();
  const created: ContextEvent[] = [];

  for (const item of items) {
    let resolvedTagId = item.tagId ?? null;
    let resolvedLabel = item.label.trim();
    let resolvedCategory = item.category;
    let resolvedDosage = item.dosage?.trim() || null;

    if (resolvedTagId) {
      const [tagRow] = await db
        .select()
        .from(tags)
        .where(and(eq(tags.id, resolvedTagId), eq(tags.userId, userId)))
        .limit(1);
      if (tagRow) {
        resolvedLabel = tagRow.name;
        resolvedCategory = tagRow.category;
        if (resolvedDosage === null) resolvedDosage = tagRow.defaultDosage;
        await db
          .update(tags)
          .set({
            usageCount: sql`${tags.usageCount} + 1`,
            lastUsedAt: now,
          })
          .where(eq(tags.id, tagRow.id));
      } else {
        resolvedTagId = null;
      }
    }

    const row: ContextEvent = {
      id: crypto.randomUUID(),
      userId,
      episodeId,
      tagId: resolvedTagId,
      category: resolvedCategory,
      label: resolvedLabel,
      dosage: resolvedDosage,
      occurredAt: item.occurredAt || now,
      notes: item.notes?.trim() || null,
      createdAt: now,
    };
    await db.insert(contextEvents).values(row);
    created.push(row);
  }

  return created;
}

export interface MonthlyBreakdownRow {
  monthKey: string;
  monthLabel: string;
  headacheDays: number;
  migraineDays: number;
  tensionHeadacheDays: number;
  clusterDays: number;
  episodeCount: number;
  medicationDays: number;
  triptanComboDays: number;
  simpleAnalgesicDays: number;
  avgPeakIntensity: number;
  maxIntensity: number;
}

export type MohRiskLevel = "none" | "triptan_combo" | "simple_analgesic" | "mixed";

export interface CausalitySignal {
  id:
    | "pressure_drop_12h"
    | "pressure_swing_24h"
    | "low_pressure"
    | "high_pressure"
    | "temp_swing_24h"
    | "high_humidity"
    | "precipitation";
  label: string;
  episodeCount: number;
  episodePct: number;
  baselinePct: number | null;
  riskRatio: number | null;
  status: "elevated" | "moderate" | "normal" | "insufficient";
  summary: string;
}

export interface MedicationEfficacyRow {
  label: string;
  category: "medication" | "relief";
  totalUses: number;
  evaluatedUses: number;
  avgDeltaNrs: number | null;
  reliefRatePct: number | null;
  painFree2hPct: number | null;
}

export interface TimeOfDayRow {
  id: "night" | "morning" | "afternoon" | "evening";
  label: string;
  count: number;
  pct: number;
  avgIntensity: number;
}

export interface TriggerCorrelationRow {
  label: string;
  category: string;
  totalLogs: number;
  standaloneLogs: number;
  followedByAttack: number;
  hitRatePct: number;
  avgPeakIntensity: number;
}

export interface AltitudeIntensitySignal {
  bandsWithData: number;
  lowestBandLabel: string | null;
  lowestBandAvg: number | null;
  highestBandLabel: string | null;
  highestBandAvg: number | null;
  deltaNrs: number | null;
  status: "elevated" | "normal" | "insufficient";
  summary: string;
}

export interface HeatmapMatrixCell {
  count: number;
  avgIntensity: number;
  maxIntensity: number;
}

/**
 * Weather-sensitivity with a lead time (1–3 days): some headaches begin
 * before a weather change arrives. Two complementary figures are computed:
 * a lead-time risk ratio (episode → change within 1–3 days) and a "hit rate"
 * (change → how often an episode started in the 1–3 days beforehand).
 */
export interface WeatherLeadTimeInsight {
  /** Length of the forward look-ahead window in days (1–3). */
  leadWindowDays: number;
  sampleEpisodes: number;
  episodesWithFollowingChange: number;
  episodePct: number;
  baselinePct: number | null;
  riskRatio: number | null;
  status: "elevated" | "moderate" | "normal" | "insufficient";
  changeEventCount: number;
  eventsWithPrecedingEpisode: number;
  hitRatePct: number | null;
  byLeadDay: Array<{ days: 1 | 2 | 3; episodes: number }>;
  summary: string;
}

export interface PatternInsights {
  sampleEpisodes: number;
  baselineHours: number;
  sufficientSample: boolean;
  signals: CausalitySignal[];
  altitudeEffect: AltitudeIntensitySignal;
  medicationEfficacy: MedicationEfficacyRow[];
  timeOfDayDistribution: TimeOfDayRow[];
  triggerCorrelations: TriggerCorrelationRow[];
  matrixByTrend: Record<string, Record<string, HeatmapMatrixCell>>;
  matrixBySystem: Record<string, Record<string, HeatmapMatrixCell>>;
  weatherLeadTime: WeatherLeadTimeInsight;
}

interface HourPoint {
  ts: number;
  p: number | null;
  temp: number | null;
  hum: number | null;
  precip: number | null;
  cond: string | null;
  delta3h: number | null;
  delta24h: number | null;
  tempDelta24h: number | null;
}

/**
 * Sorts the hourly weather series and derives per-hour pressure (3h & 24h) and
 * 24h temperature deltas. Shared by the base-rate weather signals and the
 * lead-time (weather-sensitivity) analysis.
 */
function computeHourlyDeltas(weatherHourly: WeatherHourly[]): HourPoint[] {
  const sorted = [...weatherHourly]
    .map((w) => ({
      ts: new Date(w.hourIso).getTime(),
      p: w.pressureHpa,
      temp: w.temperatureC,
      hum: w.humidityPct,
      precip: w.precipitationMm,
      cond: w.condition,
    }))
    .filter((w) => Number.isFinite(w.ts))
    .sort((a, b) => a.ts - b.ts);

  return sorted.map((w, idx) => {
    let delta3h: number | null = null;
    let delta24h: number | null = null;
    let tempDelta24h: number | null = null;
    for (let j = idx - 1; j >= 0; j--) {
      const diffH = (w.ts - sorted[j].ts) / 3_600_000;
      if (
        delta3h == null &&
        diffH >= 2.5 &&
        diffH <= 4.5 &&
        w.p != null &&
        sorted[j].p != null
      ) {
        delta3h = Number((w.p - sorted[j].p!).toFixed(1));
      }
      if (diffH >= 22 && diffH <= 26) {
        if (delta24h == null && w.p != null && sorted[j].p != null) {
          delta24h = Number((w.p - sorted[j].p!).toFixed(1));
        }
        if (tempDelta24h == null && w.temp != null && sorted[j].temp != null) {
          tempDelta24h = Number((w.temp - sorted[j].temp!).toFixed(1));
        }
        break;
      }
      if (diffH > 26) break;
    }
    return { ...w, delta3h, delta24h, tempDelta24h };
  });
}

/** Forward look-ahead window (days) used by the weather lead-time analysis. */
const WEATHER_LEAD_WINDOW_DAYS = 3;
const WEATHER_LEAD_WINDOW_MS = WEATHER_LEAD_WINDOW_DAYS * 24 * 3_600_000;
/** Two qualifying hours belong to the same weather-change event if closer than this. */
const WEATHER_CHANGE_EVENT_GAP_MS = 12 * 3_600_000;

/**
 * A "weather-change event" is a pressure swing (24h ≥ 6 hPa), a temperature swing
 * (24h ≥ 6 °C) or precipitation — i.e. the tried-and-tested combination of
 * pressure + temperature + rain. Consecutive qualifying hours are collapsed into
 * a single event keyed by the first qualifying hour.
 */
function collectWeatherChangeEvents(
  hourly: HourPoint[],
  isPrecipWeather: (precip: number | null, cond: string | null) => boolean
): number[] {
  const events: number[] = [];
  let lastTs: number | null = null;
  for (const w of hourly) {
    const isChange =
      (w.delta24h != null && Math.abs(w.delta24h) >= 6) ||
      (w.tempDelta24h != null && Math.abs(w.tempDelta24h) >= 6) ||
      isPrecipWeather(w.precip, w.cond);
    if (!isChange) continue;
    if (lastTs == null || w.ts - lastTs > WEATHER_CHANGE_EVENT_GAP_MS) {
      events.push(w.ts);
    }
    lastTs = w.ts;
  }
  return events;
}

/** Day (1–3) of the first weather-change event starting within the lead window after `startTs`, else null. */
function leadDayToNextChange(changeEventTs: number[], startTs: number): 1 | 2 | 3 | null {
  for (const ts of changeEventTs) {
    const diff = ts - startTs;
    if (diff < 0) continue;
    if (diff > WEATHER_LEAD_WINDOW_MS) break;
    return (Math.min(3, Math.floor(diff / (24 * 3_600_000)) + 1) as 1 | 2 | 3);
  }
  return null;
}

function computeWeatherLeadTimeInsight(args: {
  hourlyWithDelta: HourPoint[];
  inWindowWeather: HourPoint[];
  enrichedEpisodes: EnrichedEpisode[];
  baselineHours: number;
  sufficientSample: boolean;
  isPrecipWeather: (precip: number | null, cond: string | null) => boolean;
}): WeatherLeadTimeInsight {
  const { hourlyWithDelta, inWindowWeather, enrichedEpisodes, baselineHours, sufficientSample, isPrecipWeather } = args;

  const changeEventTs = collectWeatherChangeEvents(hourlyWithDelta, isPrecipWeather);
  const episodeStarts = enrichedEpisodes
    .map((ep) => new Date(ep.startedAt).getTime())
    .filter((ts) => Number.isFinite(ts))
    .sort((a, b) => a - b);

  // (a) Lead-time risk: how many episodes precede a change within 1–3 days.
  let episodesWithFollowingChange = 0;
  const byLeadDayMap: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
  for (const startTs of episodeStarts) {
    const leadDay = leadDayToNextChange(changeEventTs, startTs);
    if (leadDay != null) {
      episodesWithFollowingChange += 1;
      byLeadDayMap[leadDay] += 1;
    }
  }

  // Baseline: share of hours (in window) followed by a change within the lead window.
  let hoursWithFollowingChange = 0;
  for (const w of inWindowWeather) {
    if (leadDayToNextChange(changeEventTs, w.ts) != null) hoursWithFollowingChange += 1;
  }

  // (b) Hit rate: how many change events were preceded by an episode 1–3 days earlier.
  let eventsWithPrecedingEpisode = 0;
  for (const ts of changeEventTs) {
    const windowStart = ts - WEATHER_LEAD_WINDOW_MS;
    if (episodeStarts.some((s) => s >= windowStart && s < ts)) {
      eventsWithPrecedingEpisode += 1;
    }
  }

  const sampleEpisodes = episodeStarts.length;
  const changeEventCount = changeEventTs.length;
  const episodePct =
    sampleEpisodes > 0 ? Math.round((episodesWithFollowingChange / sampleEpisodes) * 100) : 0;
  const baselinePct =
    baselineHours > 0 ? Math.round((hoursWithFollowingChange / baselineHours) * 100) : null;
  const riskRatio =
    baselinePct != null && baselinePct > 0 && sampleEpisodes > 0
      ? Number(
          (episodesWithFollowingChange / sampleEpisodes / (hoursWithFollowingChange / baselineHours)).toFixed(1)
        )
      : null;
  const hitRatePct =
    changeEventCount > 0
      ? Math.round((eventsWithPrecedingEpisode / changeEventCount) * 100)
      : null;

  const insufficient =
    !sufficientSample || sampleEpisodes < 5 || baselineHours < 24 || changeEventCount === 0;

  const status: WeatherLeadTimeInsight["status"] = insufficient
    ? "insufficient"
    : riskRatio != null && riskRatio >= 1.8
    ? "elevated"
    : riskRatio != null && riskRatio >= 1.3
    ? "moderate"
    : "normal";

  const byLeadDay = ([1, 2, 3] as const).map((days) => ({
    days,
    episodes: byLeadDayMap[days],
  }));

  const summary = insufficient
    ? changeEventCount === 0
      ? "Im Zeitraum wurde kein klarer Wetterumschwung (Druck-, Temperatur- oder Regenwechsel) registriert."
      : `Noch zu wenig Daten für eine Vorlauf-Aussage (${sampleEpisodes} Attacken, ${changeEventCount} Wetterumschwünge).`
    : status === "elevated" || status === "moderate"
    ? `Wetterfühligkeit mit Vorlauf: Bei ${episodePct}% der Attacken folgte innerhalb von 1–3 Tagen ein Wetterumschwung (${riskRatio}× häufiger als im Durchschnitt). Die Vorhersage traf bei ${hitRatePct}% der Wetterumschwünge zu.`
    : `Kein ausgeprägter Vorlauf (${episodePct}% der Attacken vs. ${baselinePct}% der Zeit). Die Vorhersage traf bei ${hitRatePct}% der Wetterumschwünge zu.`;

  return {
    leadWindowDays: WEATHER_LEAD_WINDOW_DAYS,
    sampleEpisodes,
    episodesWithFollowingChange,
    episodePct,
    baselinePct,
    riskRatio,
    status,
    changeEventCount,
    eventsWithPrecedingEpisode,
    hitRatePct,
    byLeadDay,
    summary,
  };
}

export interface TimelineAnalyticsResult {
  fromIso: string;
  toIso: string;
  headacheTypeFilter?: "all" | "headache" | "migraine" | "cluster";
  episodes: EnrichedEpisode[];
  events: ContextEvent[];
  weatherHourly: WeatherHourly[];
  prophylaxis?: ProphylaxisAnalyticsDto[];
  stats: {
    rangeDays: number;
    episodeCount: number;
    closedEpisodeCount: number;
    openEpisodeCount: number;
    headacheDays: number;
    headacheDaysPer30: number | null;
    medicationDays: number;
    medicationDaysPer30: number | null;
    triptanComboDays: number;
    triptanComboDaysPer30: number | null;
    simpleAnalgesicDays: number;
    simpleAnalgesicDaysPer30: number | null;
    prophylaxisDays: number;
    mohRisk: MohRiskLevel;
    avgPeakIntensity: number;
    maxIntensity: number;
    avgDurationMinutes: number;
    medianDurationMinutes: number;
    regionCounts: Array<{
      regionId: string;
      label: string;
      count: number;
      avgLevel: number | null;
      maxLevel: number | null;
    }>;
    topSymptoms: Array<{ id: string; label: string; group: string; count: number }>;
    impairmentCounts: {
      none: number;
      mild: number;
      severe: number;
      unspecified: number;
    };
    topMedications: Array<{ label: string; count: number; mohClass: string }>;
    topProphylaxis: Array<{ label: string; count: number }>;
    topReliefs: Array<{ label: string; count: number }>;
    topTriggersAndNutrition: Array<{ label: string; category: string; count: number }>;
    monthlyBreakdown: MonthlyBreakdownRow[];
    pressureDistribution: {
      high: number;
      normal: number;
      low: number;
      dropping: number;
    };
    conditionDistribution: Array<{ condition: string; label: string; count: number }>;
    elevationStats: {
      minM: number | null;
      avgM: number | null;
      maxM: number | null;
      sampleCount: number;
      bands: Array<{
        id: string;
        label: string;
        episodeCount: number;
        readingCount: number;
        avgIntensity: number;
        maxIntensity: number;
      }>;
    };
    patternInsights?: PatternInsights;
    typeBreakdown?: HeadacheTypeBreakdownDto;
    regionInfluenceMatrix?: RegionInfluenceMatrixDto;
  };
}

export function computeTimelineStats(
  enrichedEpisodes: EnrichedEpisode[],
  rangeEvents: ContextEvent[],
  fromIso?: string,
  toIso?: string,
  weatherHourly: WeatherHourly[] = [],
  locale: Locale = "de"
): TimelineAnalyticsResult["stats"] {
  const nowTs = Date.now();
  const parsedFrom = fromIso ? new Date(fromIso).getTime() : NaN;
  const parsedTo = toIso ? new Date(toIso).getTime() : NaN;
  const hasExplicitBounds = !Number.isNaN(parsedFrom) && !Number.isNaN(parsedTo);

  const rangeDays = hasExplicitBounds
    ? Math.max(1, Math.round((parsedTo - parsedFrom) / (24 * 60 * 60 * 1000)))
    : 30;

  const fromDayKey = hasExplicitBounds ? toLocalDateKey(new Date(parsedFrom)) : null;
  const toDayKey = hasExplicitBounds ? toLocalDateKey(new Date(parsedTo)) : null;

  interface MonthAcc {
    headacheDays: Set<string>;
    migraineDays: Set<string>;
    tensionHeadacheDays: Set<string>;
    clusterDays: Set<string>;
    episodeCount: number;
    medDays: Set<string>;
    triptanComboDays: Set<string>;
    simpleAnalgesicDays: Set<string>;
    peakSum: number;
    maxIntensity: number;
  }
  const monthMap = new Map<string, MonthAcc>();
  const getMonthAcc = (monthKey: string): MonthAcc => {
    let acc = monthMap.get(monthKey);
    if (!acc) {
      acc = {
        headacheDays: new Set(),
        migraineDays: new Set(),
        tensionHeadacheDays: new Set(),
        clusterDays: new Set(),
        episodeCount: 0,
        medDays: new Set(),
        triptanComboDays: new Set(),
        simpleAnalgesicDays: new Set(),
        peakSum: 0,
        maxIntensity: 0,
      };
      monthMap.set(monthKey, acc);
    }
    return acc;
  };

  const headacheDaySet = new Set<string>();
  const typeDaySets = {
    headache: new Set<string>(),
    migraineAll: new Set<string>(),
    migraineOnly: new Set<string>(),
    migraineAura: new Set<string>(),
    cluster: new Set<string>(),
  };
  const typeEpStats = {
    headache: { count: 0, nrsSum: 0 },
    migraineAll: { count: 0, nrsSum: 0 },
    migraineOnly: { count: 0, nrsSum: 0 },
    migraineAura: { count: 0, nrsSum: 0 },
    cluster: { count: 0, nrsSum: 0 },
  };
  const regionMap = new Map<
    string,
    { count: number; levelSum: number; levelSamples: number; maxLevel: number }
  >();
  const symptomMap = new Map<string, number>();
  const impairmentCounts = { none: 0, mild: 0, severe: 0, unspecified: 0 };
  const conditionMap = new Map<string, { label: string; count: number }>();
  const pressureDist = { high: 0, normal: 0, low: 0, dropping: 0 };

  let peakSum = 0;
  let maxIntensity = 0;
  const closedDurations: number[] = [];
  let openEpisodeCount = 0;

  for (const ep of enrichedEpisodes) {
    const epStartTs = new Date(ep.startedAt).getTime();
    const epEndTs = ep.endedAt
      ? new Date(ep.endedAt).getTime()
      : Math.min(nowTs, hasExplicitBounds ? parsedTo : nowTs);

    const clippedStartTs = hasExplicitBounds ? Math.max(epStartTs, parsedFrom) : epStartTs;
    const clippedEndTs = hasExplicitBounds ? Math.min(epEndTs, parsedTo) : epEndTs;

    const startKey = toLocalDateKey(new Date(clippedStartTs));
    const endKey = toLocalDateKey(new Date(Math.max(clippedStartTs, clippedEndTs)));

    const epType = normalizeHeadacheType(ep.headacheType);
    const isMig = isMigraineType(epType);

    if (epType === "migraine") {
      typeEpStats.migraineOnly.count += 1;
      typeEpStats.migraineOnly.nrsSum += ep.peakIntensity;
      typeEpStats.migraineAll.count += 1;
      typeEpStats.migraineAll.nrsSum += ep.peakIntensity;
    } else if (epType === "migraine_aura") {
      typeEpStats.migraineAura.count += 1;
      typeEpStats.migraineAura.nrsSum += ep.peakIntensity;
      typeEpStats.migraineAll.count += 1;
      typeEpStats.migraineAll.nrsSum += ep.peakIntensity;
    } else if (epType === "cluster") {
      typeEpStats.cluster.count += 1;
      typeEpStats.cluster.nrsSum += ep.peakIntensity;
    } else {
      typeEpStats.headache.count += 1;
      typeEpStats.headache.nrsSum += ep.peakIntensity;
    }

    if (startKey) {
      let curKey = startKey;
      let guard = 0;
      while (curKey && curKey <= endKey && guard < 366) {
        if (
          (!fromDayKey || curKey >= fromDayKey) &&
          (!toDayKey || curKey <= toDayKey)
        ) {
          headacheDaySet.add(curKey);
          const mAccDay = getMonthAcc(curKey.slice(0, 7));
          mAccDay.headacheDays.add(curKey);
          if (isMig) {
            typeDaySets.migraineAll.add(curKey);
            mAccDay.migraineDays.add(curKey);
            if (epType === "migraine_aura") typeDaySets.migraineAura.add(curKey);
            else typeDaySets.migraineOnly.add(curKey);
          } else if (epType === "cluster") {
            typeDaySets.cluster.add(curKey);
            mAccDay.clusterDays.add(curKey);
          } else {
            typeDaySets.headache.add(curKey);
            mAccDay.tensionHeadacheDays.add(curKey);
          }
        }
        if (curKey === endKey) break;
        curKey = nextLocalDateKey(curKey);
        guard += 1;
      }
    }

    const epStartDayKey = toLocalDateKey(ep.startedAt);
    if (epStartDayKey) {
      const mAcc = getMonthAcc(epStartDayKey.slice(0, 7));
      mAcc.episodeCount += 1;
      mAcc.peakSum += ep.peakIntensity;
      if (ep.peakIntensity > mAcc.maxIntensity) mAcc.maxIntensity = ep.peakIntensity;
    }

    peakSum += ep.peakIntensity;
    if (ep.peakIntensity > maxIntensity) maxIntensity = ep.peakIntensity;

    if (ep.endedAt) {
      closedDurations.push(ep.durationMinutes);
    } else {
      openEpisodeCount += 1;
    }

    for (const reg of ep.allRegions) {
      const prev = regionMap.get(reg) ?? {
        count: 0,
        levelSum: 0,
        levelSamples: 0,
        maxLevel: 0,
      };
      prev.count += 1;
      const lvl = ep.regionLevels?.[reg];
      if (typeof lvl === "number" && lvl > 0) {
        prev.levelSum += lvl;
        prev.levelSamples += 1;
        if (lvl > prev.maxLevel) prev.maxLevel = lvl;
      }
      regionMap.set(reg, prev);
    }

    for (const sym of ep.symptoms ?? []) {
      symptomMap.set(sym, (symptomMap.get(sym) ?? 0) + 1);
    }

    if (ep.impairment === "none") impairmentCounts.none += 1;
    else if (ep.impairment === "mild") impairmentCounts.mild += 1;
    else if (ep.impairment === "severe") impairmentCounts.severe += 1;
    else impairmentCounts.unspecified += 1;

    if (ep.startWeather) {
      const sys = ep.startWeather.pressureSystem;
      if (sys === "high") pressureDist.high += 1;
      else if (sys === "low") pressureDist.low += 1;
      else pressureDist.normal += 1;

      if (
        ep.startWeather.pressureDelta3h != null &&
        ep.startWeather.pressureDelta3h <= -1
      ) {
        pressureDist.dropping += 1;
      }

      if (ep.startWeather.condition) {
        const prev = conditionMap.get(ep.startWeather.condition);
        conditionMap.set(ep.startWeather.condition, {
          label: getWeatherConditionLabelLoc(
            ep.startWeather.condition,
            ep.startWeather.conditionLabel || ep.startWeather.condition,
            locale
          ),
          count: (prev?.count ?? 0) + 1,
        });
      }
    }
  }

  const medDaySet = new Set<string>();
  const triptanComboDaySet = new Set<string>();
  const simpleAnalgesicDaySet = new Set<string>();
  const prophylaxisDaySet = new Set<string>();

  const medCounts = new Map<string, { count: number; mohClass: string }>();
  const prophylaxisCounts = new Map<string, number>();
  const reliefCounts = new Map<string, number>();
  const triggerCounts = new Map<string, { category: string; count: number }>();

  for (const ev of rangeEvents) {
    const evDayKey = toLocalDateKey(ev.occurredAt);
    if (isProphylaxisEntry(ev.label, ev.category)) {
      if (evDayKey) prophylaxisDaySet.add(evDayKey);
      prophylaxisCounts.set(ev.label, (prophylaxisCounts.get(ev.label) ?? 0) + 1);
    } else if (ev.category === "medication") {
      const mohClass = classifyMedicationMoh(ev.label, ev.category);
      const prev = medCounts.get(ev.label);
      medCounts.set(ev.label, {
        count: (prev?.count ?? 0) + 1,
        mohClass,
      });
      if (evDayKey && mohClass !== "non_moh") {
        medDaySet.add(evDayKey);
        const mAcc = getMonthAcc(evDayKey.slice(0, 7));
        mAcc.medDays.add(evDayKey);
        if (mohClass === "triptan_combo") {
          triptanComboDaySet.add(evDayKey);
          mAcc.triptanComboDays.add(evDayKey);
        } else if (mohClass === "simple_analgesic") {
          simpleAnalgesicDaySet.add(evDayKey);
          mAcc.simpleAnalgesicDays.add(evDayKey);
        }
      }
    } else if (ev.category === "relief") {
      reliefCounts.set(ev.label, (reliefCounts.get(ev.label) ?? 0) + 1);
    } else {
      const prev = triggerCounts.get(ev.label);
      triggerCounts.set(ev.label, {
        category: ev.category,
        count: (prev?.count ?? 0) + 1,
      });
    }
  }

  const elevBands = [
    { id: "low", label: "< 200 m (Tiefland)", min: -Infinity, max: 200, eps: new Set<string>(), count: 0, sum: 0, maxInt: 0 },
    { id: "hills", label: "200–500 m (Hügelland)", min: 200, max: 500, eps: new Set<string>(), count: 0, sum: 0, maxInt: 0 },
    { id: "mid", label: "500–1000 m (Mittelgebirge)", min: 500, max: 1000, eps: new Set<string>(), count: 0, sum: 0, maxInt: 0 },
    { id: "high", label: "> 1000 m (Gebirge)", min: 1000, max: Infinity, eps: new Set<string>(), count: 0, sum: 0, maxInt: 0 },
  ];
  let elevMin = Infinity;
  let elevMax = -Infinity;
  let elevSum = 0;
  let elevCount = 0;

  for (const ep of enrichedEpisodes) {
    for (const r of ep.readings) {
      if (r.elevationM == null || r.intensity <= 0) continue;
      elevMin = Math.min(elevMin, r.elevationM);
      elevMax = Math.max(elevMax, r.elevationM);
      elevSum += r.elevationM;
      elevCount += 1;
      const band = elevBands.find((b) => r.elevationM! >= b.min && r.elevationM! < b.max);
      if (band) {
        band.eps.add(ep.id);
        band.count += 1;
        band.sum += r.intensity;
        band.maxInt = Math.max(band.maxInt, r.intensity);
      }
    }
  }

  const count = enrichedEpisodes.length;
  const closedCount = closedDurations.length;
  const avgDurationMinutes =
    closedCount > 0
      ? Math.round(closedDurations.reduce((a, b) => a + b, 0) / closedCount)
      : 0;
  let medianDurationMinutes = 0;
  if (closedCount > 0) {
    const sorted = [...closedDurations].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    medianDurationMinutes =
      sorted.length % 2 === 1
        ? sorted[mid]
        : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }

  const canNormalize30 = rangeDays >= 14;
  const scale30 = 30 / rangeDays;
  const headacheDaysPer30 = canNormalize30
    ? Number((headacheDaySet.size * scale30).toFixed(1))
    : null;
  const medicationDaysPer30 = canNormalize30
    ? Number((medDaySet.size * scale30).toFixed(1))
    : null;
  const triptanComboDaysPer30 = canNormalize30
    ? Number((triptanComboDaySet.size * scale30).toFixed(1))
    : null;
  const simpleAnalgesicDaysPer30 = canNormalize30
    ? Number((simpleAnalgesicDaySet.size * scale30).toFixed(1))
    : null;

  const monthlyBreakdown: MonthlyBreakdownRow[] = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, m]) => ({
      monthKey,
      monthLabel: formatMonthLabel(monthKey, locale),
      headacheDays: m.headacheDays.size,
      migraineDays: m.migraineDays.size,
      tensionHeadacheDays: m.tensionHeadacheDays.size,
      clusterDays: m.clusterDays.size,
      episodeCount: m.episodeCount,
      medicationDays: m.medDays.size,
      triptanComboDays: m.triptanComboDays.size,
      simpleAnalgesicDays: m.simpleAnalgesicDays.size,
      avgPeakIntensity:
        m.episodeCount > 0 ? Number((m.peakSum / m.episodeCount).toFixed(1)) : 0,
      maxIntensity: m.maxIntensity,
    }));

  const anyMonthTriptanRisk = monthlyBreakdown.some((m) => m.triptanComboDays >= 10);
  const anyMonthSimpleRisk = monthlyBreakdown.some((m) => m.simpleAnalgesicDays >= 15);
  const anyMonthMixedRisk = monthlyBreakdown.some(
    (m) =>
      (m.medicationDays >= 10 && m.triptanComboDays > 0) || m.medicationDays >= 15
  );

  const triptanRisk =
    anyMonthTriptanRisk ||
    (triptanComboDaysPer30 != null && triptanComboDaysPer30 >= 10);
  const simpleRisk =
    anyMonthSimpleRisk ||
    (simpleAnalgesicDaysPer30 != null && simpleAnalgesicDaysPer30 >= 15);
  const mixedRisk =
    anyMonthMixedRisk ||
    (medicationDaysPer30 != null &&
      ((medicationDaysPer30 >= 10 && triptanComboDaySet.size > 0) ||
        medicationDaysPer30 >= 15));

  let mohRisk: MohRiskLevel = "none";
  if (triptanRisk && simpleRisk) mohRisk = "mixed";
  else if (triptanRisk) mohRisk = "triptan_combo";
  else if (simpleRisk) mohRisk = "simple_analgesic";
  else if (mixedRisk) mohRisk = "mixed";

  // Basisraten-bereinigte Wetter- & Höhen-Muster (Auffälligkeits-Faktor vs. Gesamtwetter)
  const elevBandsSummary = elevBands.map((b) => ({
    id: b.id,
    label: b.label,
    episodeCount: b.eps.size,
    readingCount: b.count,
    avgIntensity: b.count > 0 ? Number((b.sum / b.count).toFixed(1)) : 0,
    maxIntensity: b.maxInt,
  }));

  const isPrecipWeather = (precip: number | null, cond: string | null): boolean =>
    (precip != null && precip >= 0.2) ||
    cond === "rain" ||
    cond === "snow" ||
    cond === "storm";

  // Für jede Stunde 3h-Druckänderung, 24h-Druckänderung & 24h-Temperaturumschwung berechnen
  const hourlyWithDelta = computeHourlyDeltas(weatherHourly);

  const inWindowWeather = hasExplicitBounds
    ? hourlyWithDelta.filter((w) => w.ts >= parsedFrom && w.ts <= parsedTo)
    : hourlyWithDelta;

  const hadDropInPrev12h = (targetTs: number): boolean => {
    for (let i = hourlyWithDelta.length - 1; i >= 0; i--) {
      const w = hourlyWithDelta[i];
      if (w.ts > targetTs) continue;
      if (targetTs - w.ts > 12 * 3_600_000) break;
      if (w.delta3h != null && w.delta3h <= -1) return true;
    }
    return false;
  };

  const baselineHours = inWindowWeather.length;
  let baseDrop12hCount = 0;
  let baseSwing24hCount = 0;
  let baseLowCount = 0;
  let baseHighCount = 0;
  let baseTempSwingCount = 0;
  let baseHighHumCount = 0;
  let basePrecipCount = 0;

  for (const w of inWindowWeather) {
    if (w.p != null && w.p <= 1005) baseLowCount += 1;
    if (w.p != null && w.p >= 1020) baseHighCount += 1;
    if (hadDropInPrev12h(w.ts)) baseDrop12hCount += 1;
    if (w.delta24h != null && Math.abs(w.delta24h) >= 6) baseSwing24hCount += 1;
    if (w.tempDelta24h != null && Math.abs(w.tempDelta24h) >= 6) baseTempSwingCount += 1;
    if (w.hum != null && w.hum >= 80) baseHighHumCount += 1;
    if (isPrecipWeather(w.precip, w.cond)) basePrecipCount += 1;
  }

  let epDrop12hCount = 0;
  let epSwing24hCount = 0;
  let epLowCount = 0;
  let epHighCount = 0;
  let epTempSwingCount = 0;
  let epHighHumCount = 0;
  let epPrecipCount = 0;
  let epWithWeatherCount = 0;

  // Tageszeit-Verteilung bei Attackenbeginn (Europe/Berlin)
  const todBuckets: Array<{
    id: TimeOfDayRow["id"];
    label: string;
    count: number;
    sumInt: number;
  }> = [
    { id: "night", label: "Nacht (00–06 Uhr)", count: 0, sumInt: 0 },
    { id: "morning", label: "Morgen (06–12 Uhr)", count: 0, sumInt: 0 },
    { id: "afternoon", label: "Nachmittag (12–18 Uhr)", count: 0, sumInt: 0 },
    { id: "evening", label: "Abend (18–24 Uhr)", count: 0, sumInt: 0 },
  ];

  // 2D-Matrizen: Höhe x 3h-Drucktendenz & Höhe x Drucklage (MSLP)
  const matrixTrendAcc = new Map<
    string,
    Map<string, { count: number; sum: number; max: number }>
  >();
  const matrixSystemAcc = new Map<
    string,
    Map<string, { count: number; sum: number; max: number }>
  >();

  const addMatrixCell = (
    acc: Map<string, Map<string, { count: number; sum: number; max: number }>>,
    rowKey: string,
    colKey: string,
    intensity: number
  ) => {
    let row = acc.get(rowKey);
    if (!row) {
      row = new Map();
      acc.set(rowKey, row);
    }
    const cell = row.get(colKey) ?? { count: 0, sum: 0, max: 0 };
    cell.count += 1;
    cell.sum += intensity;
    cell.max = Math.max(cell.max, intensity);
    row.set(colKey, cell);
  };

  for (const ep of enrichedEpisodes) {
    const startTs = new Date(ep.startedAt).getTime();

    // Tageszeit-Bucket
    const localH = getLocalHour(ep.startedAt);
    const todIdx = localH < 6 ? 0 : localH < 12 ? 1 : localH < 18 ? 2 : 3;
    todBuckets[todIdx].count += 1;
    todBuckets[todIdx].sumInt += ep.peakIntensity;

    // Finde alle Wetterparameter aus startWeather oder nächster hourly-Messung
    let epPressure = ep.startWeather?.pressureHpa ?? null;
    let epDelta3h = ep.startWeather?.pressureDelta3h ?? null;
    let epDelta24h = ep.startWeather?.pressureDelta24h ?? null;
    let epTempDelta24h: number | null = null;
    let epHum = ep.startWeather?.humidityPct ?? null;
    let epPrecip = ep.startWeather?.precipitationMm ?? null;
    let epCond = ep.startWeather?.condition ?? null;

    if (hourlyWithDelta.length > 0) {
      let bestDist = Infinity;
      let nearest: (typeof hourlyWithDelta)[number] | null = null;
      for (const w of hourlyWithDelta) {
        const d = Math.abs(w.ts - startTs);
        if (d < bestDist && d <= 3 * 3_600_000) {
          bestDist = d;
          nearest = w;
        }
      }
      if (nearest) {
        if (epPressure == null) epPressure = nearest.p;
        if (epDelta3h == null) epDelta3h = nearest.delta3h;
        if (epDelta24h == null) epDelta24h = nearest.delta24h;
        epTempDelta24h = nearest.tempDelta24h;
        if (epHum == null) epHum = nearest.hum;
        if (epPrecip == null) epPrecip = nearest.precip;
        if (epCond == null) epCond = nearest.cond;
      }
    }

    const epHasDrop =
      (epDelta3h != null && epDelta3h <= -1) ||
      (hourlyWithDelta.length > 0 && hadDropInPrev12h(startTs));

    if (epPressure != null || epDelta3h != null || hourlyWithDelta.length > 0) {
      epWithWeatherCount += 1;
      if (epHasDrop) epDrop12hCount += 1;
      if (epDelta24h != null && Math.abs(epDelta24h) >= 6) epSwing24hCount += 1;
      if (epPressure != null && epPressure <= 1005) epLowCount += 1;
      if (epPressure != null && epPressure >= 1020) epHighCount += 1;
      if (epTempDelta24h != null && Math.abs(epTempDelta24h) >= 6) epTempSwingCount += 1;
      if (epHum != null && epHum >= 80) epHighHumCount += 1;
      if (isPrecipWeather(epPrecip, epCond)) epPrecipCount += 1;
    }

    // Höhe für diese Episode bestimmen
    const epElev =
      ep.readings.find((r) => r.elevationM != null)?.elevationM ??
      ep.startWeather?.elevationM ??
      null;
    const elevRowId =
      epElev == null
        ? "unknown"
        : epElev < 200
        ? "low"
        : epElev < 500
        ? "hills"
        : epElev < 1000
        ? "mid"
        : "high";

    if (epDelta3h != null) {
      const trendCol =
        epDelta3h <= -3
          ? "strong_drop"
          : epDelta3h <= -1
          ? "drop"
          : epDelta3h < 1
          ? "stable"
          : "rising";
      addMatrixCell(matrixTrendAcc, elevRowId, trendCol, ep.peakIntensity);
    }

    if (epPressure != null) {
      const sysCol =
        epPressure <= 1005 ? "low" : epPressure >= 1020 ? "high" : "normal";
      addMatrixCell(matrixSystemAcc, elevRowId, sysCol, ep.peakIntensity);
    }
  }

  const sufficientSample = epWithWeatherCount >= 5 && baselineHours >= 24;

  const buildSignal = (
    id: CausalitySignal["id"],
    label: string,
    epHits: number,
    baseHits: number
  ): CausalitySignal => {
    const epPct =
      epWithWeatherCount > 0
        ? Math.round((epHits / epWithWeatherCount) * 100)
        : 0;
    const basePct =
      baselineHours > 0 ? Math.round((baseHits / baselineHours) * 100) : null;
    const ratio =
      basePct != null && basePct > 0 && epWithWeatherCount > 0
        ? Number(((epHits / epWithWeatherCount) / (baseHits / baselineHours)).toFixed(1))
        : null;

    if (!sufficientSample || ratio == null) {
      return {
        id,
        label,
        episodeCount: epHits,
        episodePct: epPct,
        baselinePct: basePct,
        riskRatio: ratio,
        status: "insufficient",
        summary:
          epWithWeatherCount < 5
            ? `Noch zu wenig Episoden (${epWithWeatherCount}/5) für verlässliche Mustererkennung.`
            : basePct === 0
            ? "Im gewählten Zeitraum trat diese Wetterlage nicht auf."
            : "Nicht genügend Stunden-Wetterdaten für Basisraten-Vergleich.",
      };
    }

    const status: CausalitySignal["status"] =
      ratio >= 1.8 ? "elevated" : ratio >= 1.3 ? "moderate" : "normal";
    const summary =
      status === "elevated"
        ? `Auffällig: ${ratio}× häufiger als im Wetter-Durchschnitt (${epPct}% der Attacken vs. ${basePct}% der Zeit).`
        : status === "moderate"
        ? `Leicht erhöht: ${ratio}× häufiger als im Durchschnitt (${epPct}% vs. ${basePct}% der Zeit).`
        : `Kein auffälliger Zusammenhang (${epPct}% der Attacken vs. ${basePct}% der Zeit, Faktor ${ratio}×).`;

    return {
      id,
      label,
      episodeCount: epHits,
      episodePct: epPct,
      baselinePct: basePct,
      riskRatio: ratio,
      status,
      summary,
    };
  };

  const signals: CausalitySignal[] = [
    buildSignal(
      "pressure_drop_12h",
      "Luftdruckabfall (3h <= -1 hPa, 0–12h vorher)",
      epDrop12hCount,
      baseDrop12hCount
    ),
    buildSignal(
      "pressure_swing_24h",
      "24h-Druckumschwung (>= 6 hPa)",
      epSwing24hCount,
      baseSwing24hCount
    ),
    buildSignal("low_pressure", "Tiefdruck (<= 1005 hPa)", epLowCount, baseLowCount),
    buildSignal("high_pressure", "Hochdruck (>= 1020 hPa)", epHighCount, baseHighCount),
    buildSignal(
      "temp_swing_24h",
      "Temperatur-Umschwung (24h >= 6 °C)",
      epTempSwingCount,
      baseTempSwingCount
    ),
    buildSignal(
      "high_humidity",
      "Hohe Luftfeuchte (>= 80 %)",
      epHighHumCount,
      baseHighHumCount
    ),
    buildSignal(
      "precipitation",
      "Regen / Schnee / Gewitter",
      epPrecipCount,
      basePrecipCount
    ),
  ];

  // Wetter-Vorlauf (Wetterfühligkeit): Manche Attacken kündigen sich 1–3 Tage vor
  // einem Wetterumschwung an. Zwei komplementäre Kennzahlen:
  //  (a) Vorlauf-Risiko: Anteil der Attacken, auf die innerhalb von 1–3 Tagen ein
  //      signifikanter Wetterumschwung folgt, vs. Basisrate → riskRatio.
  //  (b) Trefferquote: Anteil der Wetterumschwünge, denen 1–3 Tage vorher eine
  //      Attacke vorausging (hitRatePct).
  const weatherLeadTime = computeWeatherLeadTimeInsight({
    hourlyWithDelta,
    inWindowWeather,
    enrichedEpisodes,
    baselineHours,
    sufficientSample,
    isPrecipWeather,
  });

  // Medikamenten- & Hilfen-Wirkungsanalyse (IHS 2h-Endpunkt: Schmerz vor Einnahme vs. 20 Min.–2,5 Std. danach)
  const epById = new Map<string, EnrichedEpisode>(
    enrichedEpisodes.map((ep) => [ep.id, ep])
  );
  const efficacyMap = new Map<
    string,
    {
      label: string;
      category: "medication" | "relief";
      totalUses: number;
      evaluatedUses: number;
      deltaSum: number;
      reliefHits: number;
      painFreeHits: number;
    }
  >();

  for (const ev of rangeEvents) {
    if (isProphylaxisEntry(ev.label, ev.category)) continue;
    if (ev.category !== "medication" && ev.category !== "relief") continue;

    const key = `${ev.category}:${ev.label}`;
    let acc = efficacyMap.get(key);
    if (!acc) {
      acc = {
        label: ev.label,
        category: ev.category,
        totalUses: 0,
        evaluatedUses: 0,
        deltaSum: 0,
        reliefHits: 0,
        painFreeHits: 0,
      };
      efficacyMap.set(key, acc);
    }
    acc.totalUses += 1;

    const evTs = new Date(ev.occurredAt).getTime();
    let targetEp = ev.episodeId ? epById.get(ev.episodeId) ?? null : null;
    if (!targetEp) {
      targetEp =
        enrichedEpisodes.find((ep) => {
          const s = new Date(ep.startedAt).getTime();
          const e = ep.endedAt ? new Date(ep.endedAt).getTime() : nowTs;
          return evTs >= s - 15 * 60_000 && evTs <= e + 15 * 60_000;
        }) ?? null;
    }
    if (!targetEp || targetEp.readings.length === 0) continue;

    // Baseline-Schmerz zum Zeitpunkt der Einnahme (letzter Messpunkt <= evTs + 10 Min.)
    const sortedReadings = [...targetEp.readings].sort(
      (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
    );
    let baseline: number | null = null;
    for (const r of sortedReadings) {
      const rTs = new Date(r.recordedAt).getTime();
      if (rTs <= evTs + 10 * 60_000 && r.intensity > 0) {
        baseline = r.intensity;
      }
    }
    if (baseline == null) {
      const firstPos = sortedReadings.find((r) => r.intensity > 0);
      if (firstPos && Math.abs(new Date(firstPos.recordedAt).getTime() - evTs) <= 30 * 60_000) {
        baseline = firstPos.intensity;
      }
    }
    if (baseline == null || baseline <= 0) continue;

    // Follow-up im klinischen 2h-Fenster (20 Min. bis 150 Min. nach Einnahme)
    let followUp: number | null = null;
    for (const r of sortedReadings) {
      const rTs = new Date(r.recordedAt).getTime();
      const diffMin = (rTs - evTs) / 60_000;
      if (diffMin >= 20 && diffMin <= 150) {
        followUp = followUp == null ? r.intensity : Math.min(followUp, r.intensity);
      }
    }
    if (targetEp.endedAt) {
      const endDiffMin = (new Date(targetEp.endedAt).getTime() - evTs) / 60_000;
      if (endDiffMin >= 15 && endDiffMin <= 150) {
        followUp = 0;
      }
    }

    if (followUp != null) {
      const delta = followUp - baseline; // negativ = Besserung
      acc.evaluatedUses += 1;
      acc.deltaSum += delta;
      if (followUp === 0) acc.painFreeHits += 1;
      if (followUp === 0 || baseline - followUp >= 2 || (baseline - followUp) / baseline >= 0.3) {
        acc.reliefHits += 1;
      }
    }
  }

  const medicationEfficacy: MedicationEfficacyRow[] = Array.from(efficacyMap.values())
    .map((v) => ({
      label: v.label,
      category: v.category,
      totalUses: v.totalUses,
      evaluatedUses: v.evaluatedUses,
      avgDeltaNrs:
        v.evaluatedUses > 0
          ? Number((v.deltaSum / v.evaluatedUses).toFixed(1))
          : null,
      reliefRatePct:
        v.evaluatedUses > 0
          ? Math.round((v.reliefHits / v.evaluatedUses) * 100)
          : null,
      painFree2hPct:
        v.evaluatedUses > 0
          ? Math.round((v.painFreeHits / v.evaluatedUses) * 100)
          : null,
    }))
    .sort((a, b) => b.evaluatedUses - a.evaluatedUses || b.totalUses - a.totalUses)
    .slice(0, 10);

  // Tageszeit-Verteilung
  const timeOfDayDistribution: TimeOfDayRow[] = todBuckets.map((b) => ({
    id: b.id,
    label: b.label,
    count: b.count,
    pct: count > 0 ? Math.round((b.count / count) * 100) : 0,
    avgIntensity: b.count > 0 ? Number((b.sumInt / b.count).toFixed(1)) : 0,
  }));

  // Trigger- & Ernährungs-Trefferquote (0–24h Vorlauf vor Attacke)
  const triggerAcc = new Map<
    string,
    {
      label: string;
      category: string;
      totalLogs: number;
      standaloneLogs: number;
      followedByAttack: number;
      peakSum: number;
    }
  >();

  for (const ev of rangeEvents) {
    if (ev.category !== "trigger" && ev.category !== "nutrition") continue;
    let acc = triggerAcc.get(ev.label);
    if (!acc) {
      acc = {
        label: ev.label,
        category: ev.category,
        totalLogs: 0,
        standaloneLogs: 0,
        followedByAttack: 0,
        peakSum: 0,
      };
      triggerAcc.set(ev.label, acc);
    }
    acc.totalLogs += 1;
    if (!ev.episodeId) acc.standaloneLogs += 1;

    const evTs = new Date(ev.occurredAt).getTime();
    let matchedEp = ev.episodeId ? epById.get(ev.episodeId) ?? null : null;
    if (!matchedEp) {
      matchedEp =
        enrichedEpisodes.find((ep) => {
          const epStart = new Date(ep.startedAt).getTime();
          return epStart >= evTs - 30 * 60_000 && epStart <= evTs + 24 * 3_600_000;
        }) ?? null;
    }
    if (matchedEp) {
      acc.followedByAttack += 1;
      acc.peakSum += matchedEp.peakIntensity;
    }
  }

  const triggerCorrelations: TriggerCorrelationRow[] = Array.from(triggerAcc.values())
    .map((v) => ({
      label: v.label,
      category: v.category,
      totalLogs: v.totalLogs,
      standaloneLogs: v.standaloneLogs,
      followedByAttack: v.followedByAttack,
      hitRatePct:
        v.totalLogs > 0 ? Math.round((v.followedByAttack / v.totalLogs) * 100) : 0,
      avgPeakIntensity:
        v.followedByAttack > 0
          ? Number((v.peakSum / v.followedByAttack).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.totalLogs - a.totalLogs || b.hitRatePct - a.hitRatePct)
    .slice(0, 8);

  // Höhen-Effekt auf Schmerzstärke (nur zwischen Höhenstufen mit Daten vergleichen!)
  const activeElevBands = elevBandsSummary.filter((b) => b.readingCount > 0);
  let altitudeEffect: AltitudeIntensitySignal;
  if (activeElevBands.length < 2) {
    altitudeEffect = {
      bandsWithData: activeElevBands.length,
      lowestBandLabel: activeElevBands[0]?.label ?? null,
      lowestBandAvg: activeElevBands[0]?.avgIntensity ?? null,
      highestBandLabel: null,
      highestBandAvg: null,
      deltaNrs: null,
      status: "insufficient",
      summary:
        activeElevBands.length === 1
          ? `Alle bisherigen Messungen liegen auf 1 Höhenstufe (${activeElevBands[0].label}). Vergleich erst ab 2 verschiedenen Höhen möglich.`
          : "Noch keine Höhendaten im Zeitraum vorhanden.",
    };
  } else {
    const lowBand = activeElevBands[0];
    const highBand = activeElevBands[activeElevBands.length - 1];
    const deltaNrs = Number((highBand.avgIntensity - lowBand.avgIntensity).toFixed(1));
    const isElevated = Math.abs(deltaNrs) >= 1.5 && count >= 4;
    altitudeEffect = {
      bandsWithData: activeElevBands.length,
      lowestBandLabel: lowBand.label,
      lowestBandAvg: lowBand.avgIntensity,
      highestBandLabel: highBand.label,
      highestBandAvg: highBand.avgIntensity,
      deltaNrs,
      status: isElevated ? "elevated" : "normal",
      summary:
        deltaNrs >= 1.5
          ? `Auf ${highBand.label} im Schnitt +${deltaNrs} NRS stärker als auf ${lowBand.label} (ohne 24/7-Aufenthaltszeit-Basisrate).`
          : deltaNrs <= -1.5
          ? `Auf ${lowBand.label} im Schnitt +${Math.abs(deltaNrs)} NRS stärker als auf ${highBand.label}.`
          : `Ähnliche Schmerzstärke zwischen ${lowBand.label} (Ø ${lowBand.avgIntensity}) und ${highBand.label} (Ø ${highBand.avgIntensity}).`,
    };
  }

  const finalizeMatrix = (
    acc: Map<string, Map<string, { count: number; sum: number; max: number }>>
  ): Record<string, Record<string, HeatmapMatrixCell>> => {
    const out: Record<string, Record<string, HeatmapMatrixCell>> = {};
    for (const [rKey, cols] of acc.entries()) {
      out[rKey] = {};
      for (const [cKey, val] of cols.entries()) {
        out[rKey][cKey] = {
          count: val.count,
          avgIntensity: Number((val.sum / val.count).toFixed(1)),
          maxIntensity: val.max,
        };
      }
    }
    return out;
  };

  return {
    rangeDays,
    episodeCount: count,
    closedEpisodeCount: closedCount,
    openEpisodeCount,
    headacheDays: headacheDaySet.size,
    headacheDaysPer30,
    medicationDays: medDaySet.size,
    medicationDaysPer30,
    triptanComboDays: triptanComboDaySet.size,
    triptanComboDaysPer30,
    simpleAnalgesicDays: simpleAnalgesicDaySet.size,
    simpleAnalgesicDaysPer30,
    prophylaxisDays: prophylaxisDaySet.size,
    mohRisk,
    avgPeakIntensity: count > 0 ? Number((peakSum / count).toFixed(1)) : 0,
    maxIntensity,
    avgDurationMinutes,
    medianDurationMinutes,
    regionCounts: Array.from(regionMap.entries())
      .map(([regionId, v]) => ({
        regionId,
        label: HEAD_REGION_MAP[regionId]?.label ?? regionId,
        count: v.count,
        avgLevel:
          v.levelSamples > 0
            ? Number((v.levelSum / v.levelSamples).toFixed(1))
            : null,
        maxLevel: v.levelSamples > 0 ? v.maxLevel : null,
      }))
      .sort((a, b) => b.count - a.count || (b.avgLevel ?? 0) - (a.avgLevel ?? 0)),
    topSymptoms: Array.from(symptomMap.entries())
      .map(([id, c]) => ({
        id,
        label:
          CLINICAL_SYMPTOM_MAP[id]?.label ?? parseCustomSymptomId(id)?.text ?? id,
        group:
          CLINICAL_SYMPTOM_MAP[id]?.group ??
          parseCustomSymptomId(id)?.group ??
          "associated",
        count: c,
      }))
      .sort((a, b) => b.count - a.count),
    impairmentCounts,
    topMedications: Array.from(medCounts.entries())
      .map(([label, v]) => ({ label, count: v.count, mohClass: v.mohClass }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    topProphylaxis: Array.from(prophylaxisCounts.entries())
      .map(([label, c]) => ({ label, count: c }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    topReliefs: Array.from(reliefCounts.entries())
      .map(([label, c]) => ({ label, count: c }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    topTriggersAndNutrition: Array.from(triggerCounts.entries())
      .map(([label, v]) => ({ label, category: v.category, count: v.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
    monthlyBreakdown,
    pressureDistribution: pressureDist,
    conditionDistribution: Array.from(conditionMap.entries())
      .map(([condition, v]) => ({ condition, label: v.label, count: v.count }))
      .sort((a, b) => b.count - a.count),
    elevationStats: {
      minM: elevCount > 0 ? Math.round(elevMin) : null,
      avgM: elevCount > 0 ? Math.round(elevSum / elevCount) : null,
      maxM: elevCount > 0 ? Math.round(elevMax) : null,
      sampleCount: elevCount,
      bands: elevBandsSummary,
    },
    patternInsights: {
      sampleEpisodes: epWithWeatherCount,
      baselineHours,
      sufficientSample,
      signals,
      altitudeEffect,
      medicationEfficacy,
      timeOfDayDistribution,
      triggerCorrelations,
      matrixByTrend: finalizeMatrix(matrixTrendAcc),
      matrixBySystem: finalizeMatrix(matrixSystemAcc),
      weatherLeadTime,
    },
    typeBreakdown: {
      headache: {
        episodes: typeEpStats.headache.count,
        days: typeDaySets.headache.size,
        daysPer30: canNormalize30
          ? Number((typeDaySets.headache.size * scale30).toFixed(1))
          : null,
        avgIntensity:
          typeEpStats.headache.count > 0
            ? Number((typeEpStats.headache.nrsSum / typeEpStats.headache.count).toFixed(1))
            : 0,
      },
      migraineAll: {
        episodes: typeEpStats.migraineAll.count,
        days: typeDaySets.migraineAll.size,
        daysPer30: canNormalize30
          ? Number((typeDaySets.migraineAll.size * scale30).toFixed(1))
          : null,
        avgIntensity:
          typeEpStats.migraineAll.count > 0
            ? Number(
                (typeEpStats.migraineAll.nrsSum / typeEpStats.migraineAll.count).toFixed(1)
              )
            : 0,
      },
      migraineOnly: {
        episodes: typeEpStats.migraineOnly.count,
        days: typeDaySets.migraineOnly.size,
        avgIntensity:
          typeEpStats.migraineOnly.count > 0
            ? Number(
                (typeEpStats.migraineOnly.nrsSum / typeEpStats.migraineOnly.count).toFixed(1)
              )
            : 0,
      },
      migraineAura: {
        episodes: typeEpStats.migraineAura.count,
        days: typeDaySets.migraineAura.size,
        avgIntensity:
          typeEpStats.migraineAura.count > 0
            ? Number(
                (typeEpStats.migraineAura.nrsSum / typeEpStats.migraineAura.count).toFixed(1)
              )
            : 0,
      },
      cluster: {
        episodes: typeEpStats.cluster.count,
        days: typeDaySets.cluster.size,
        daysPer30: canNormalize30
          ? Number((typeDaySets.cluster.size * scale30).toFixed(1))
          : null,
        avgIntensity:
          typeEpStats.cluster.count > 0
            ? Number((typeEpStats.cluster.nrsSum / typeEpStats.cluster.count).toFixed(1))
            : 0,
      },
    },
    regionInfluenceMatrix: buildRegionInfluenceMatrix(
      enrichedEpisodes,
      rangeEvents,
      Array.from(triggerCounts.entries())
        .map(([label, v]) => ({ label, category: v.category, count: v.count }))
        .sort((a, b) => b.count - a.count)
    ),
  };
}

export async function buildTimelineAnalytics(
  userId: string,
  opts: {
    fromIso: string;
    toIso: string;
    headacheTypeFilter?: "all" | "headache" | "migraine" | "cluster";
    locale?: Locale;
  }
): Promise<TimelineAnalyticsResult> {
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const typeFilter = opts.headacheTypeFilter ?? "all";

  const epRows = (
    await db
      .select()
      .from(episodes)
      .where(and(eq(episodes.userId, userId), lte(episodes.startedAt, opts.toIso)))
      .orderBy(asc(episodes.startedAt))
  ).filter((ep) => {
    if (ep.endedAt && ep.endedAt < opts.fromIso) return false;
    if (typeFilter === "all") return true;
    const t = normalizeHeadacheType(ep.headacheType);
    if (typeFilter === "migraine") return isMigraineType(t);
    return t === typeFilter;
  });

  const enrichedEpisodes = await hydrateEpisodes(epRows);

  // Bestehende Messpunkte mit GPS aber ohne elevationM einmalig über Open-Meteo nachladen & persistieren
  const missingElevReadings: Array<{
    reading: EnrichedPainReading;
    lat: number;
    lon: number;
  }> = [];
  for (const ep of enrichedEpisodes) {
    for (const r of ep.readings) {
      if (r.elevationM == null && r.latitude != null && r.longitude != null) {
        missingElevReadings.push({ reading: r, lat: r.latitude, lon: r.longitude });
      }
    }
  }
  if (missingElevReadings.length > 0) {
    const uniqueCoordMap = new Map<string, { lat: number; lon: number }>();
    for (const item of missingElevReadings) {
      const k = `${item.lat.toFixed(3)},${item.lon.toFixed(3)}`;
      if (!uniqueCoordMap.has(k)) {
        uniqueCoordMap.set(k, { lat: item.lat, lon: item.lon });
      }
    }
    const keys = Array.from(uniqueCoordMap.keys()).slice(0, 50);
    const elevValues = await fetchElevations(keys.map((k) => uniqueCoordMap.get(k)!));
    const elevByKey = new Map<string, number>();
    keys.forEach((k, i) => {
      if (elevValues[i] != null) elevByKey.set(k, elevValues[i]!);
    });
    for (const item of missingElevReadings) {
      const k = `${item.lat.toFixed(3)},${item.lon.toFixed(3)}`;
      const elev = elevByKey.get(k);
      if (elev != null) {
        item.reading.elevationM = elev;
        await db
          .update(painReadings)
          .set({ elevationM: elev })
          .where(eq(painReadings.id, item.reading.id));
      }
    }
  }

  const rangeEvents = await db
    .select()
    .from(contextEvents)
    .where(
      and(
        eq(contextEvents.userId, userId),
        gte(contextEvents.occurredAt, opts.fromIso),
        lte(contextEvents.occurredAt, opts.toIso)
      )
    )
    .orderBy(asc(contextEvents.occurredAt));

  let lat: number | null = null;
  let lon: number | null = null;
  for (let i = enrichedEpisodes.length - 1; i >= 0; i--) {
    const r = enrichedEpisodes[i].readings.find(
      (x) => x.latitude != null && x.longitude != null
    );
    if (r && r.latitude != null && r.longitude != null) {
      lat = r.latitude;
      lon = r.longitude;
      break;
    }
  }
  if (lat == null || lon == null) {
    lat = user?.defaultLat ?? null;
    lon = user?.defaultLon ?? null;
  }

  let hourlyWeather: WeatherHourly[] = [];
  if (lat != null && lon != null) {
    // ±2 Stunden Puffer, damit auch bei kurzem Zoom (< 1 Std.) eine durchgehende Luftdruck-Linie gezeichnet werden kann
    const paddedFrom = new Date(
      new Date(opts.fromIso).getTime() - 2 * 60 * 60 * 1000
    ).toISOString();
    const paddedTo = new Date(
      Math.min(Date.now(), new Date(opts.toIso).getTime() + 2 * 60 * 60 * 1000)
    ).toISOString();
    hourlyWeather = await getHourlyWeatherRange({
      userId,
      lat,
      lon,
      fromIso: paddedFrom,
      toIso: paddedTo,
    });
  }

  const prophylaxis = await computeProphylaxisAnalytics(
    userId,
    opts.fromIso,
    opts.toIso
  );

  return {
    fromIso: opts.fromIso,
    toIso: opts.toIso,
    headacheTypeFilter: typeFilter,
    episodes: enrichedEpisodes,
    events: rangeEvents,
    weatherHourly: hourlyWeather,
    prophylaxis,
    stats: computeTimelineStats(
      enrichedEpisodes,
      rangeEvents,
      opts.fromIso,
      opts.toIso,
      hourlyWeather,
      opts.locale ?? "de"
    ),
  };
}
