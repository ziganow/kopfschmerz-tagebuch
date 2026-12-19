import type {
  HeadacheType,
  ImpairmentLevel,
  ProphylaxisCategory,
  TagCategory,
} from "./constants";
import type { UserPreferences } from "./preferences";
import type { DoctorSharePermissions } from "./doctor-permissions";

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  birthDate?: string | null;
  role: "admin" | "patient";
  defaultLat: number | null;
  defaultLon: number | null;
  defaultLocationName: string | null;
  preferences?: UserPreferences;
}

export interface WeatherSnapshotDto {
  id: string;
  capturedAt: string;
  latitude: number;
  longitude: number;
  elevationM?: number | null;
  locationLabel: string | null;
  temperatureC: number | null;
  humidityPct: number | null;
  pressureHpa: number | null;
  pressureDelta3h: number | null;
  pressureDelta24h: number | null;
  pressureSystem: "high" | "normal" | "low" | null;
  precipitationMm: number | null;
  windSpeedKmh: number | null;
  weatherCode: number | null;
  condition: string | null;
  conditionLabel: string | null;
}

export interface PainReadingDto {
  id: string;
  episodeId: string;
  recordedAt: string;
  intensity: number;
  regions: string[];
  regionLevels: Record<string, number>;
  latitude: number | null;
  longitude: number | null;
  elevationM?: number | null;
  locationLabel: string | null;
  weatherSnapshotId: string | null;
  weather: WeatherSnapshotDto | null;
}

export interface ContextEventDto {
  id: string;
  userId: string;
  episodeId: string | null;
  tagId: string | null;
  category: TagCategory;
  label: string;
  dosage: string | null;
  occurredAt: string;
  notes: string | null;
  createdAt: string;
}

export interface EpisodeDto {
  id: string;
  userId: string;
  startedAt: string;
  endedAt: string | null;
  headacheType: HeadacheType;
  peakIntensity: number;
  notes: string | null;
  symptoms?: string[];
  impairment?: ImpairmentLevel | null;
  createdAt: string;
  updatedAt: string;
  readings: PainReadingDto[];
  events: ContextEventDto[];
  latestIntensity: number;
  durationMinutes: number;
  allRegions: string[];
  regionLevels: Record<string, number>;
  startWeather: WeatherSnapshotDto | null;
}

export interface ProphylaxisDoseDto {
  id: string;
  planId: string;
  takenAt: string;
  dosage: string | null;
  injectionSite: string | null;
  notes: string | null;
}

export interface ProphylaxisPlanDto {
  id: string;
  userId: string;
  name: string;
  category: ProphylaxisCategory;
  dosage: string | null;
  intervalDays: number | null;
  intervalLabel: string | null;
  startedAt: string;
  endedAt: string | null;
  notes: string | null;
  doses: ProphylaxisDoseDto[];
  lastDoseAt: string | null;
  nextDueAt: string | null;
  daysUntilDue: number | null;
}

export interface ProphylaxisAnalyticsDto {
  id: string;
  name: string;
  category: ProphylaxisCategory;
  dosage: string | null;
  intervalDays: number | null;
  intervalLabel: string | null;
  startedAt: string;
  endedAt: string | null;
  active: boolean;
  notes: string | null;
  totalDoses: number;
  dosesInRange: ProphylaxisDoseDto[];
  lastDoseAt: string | null;
  nextDueAt: string | null;
  daysUntilDue: number | null;
  efficacy: {
    beforeDaysObserved: number;
    duringDaysObserved: number;
    beforeHeadacheDaysPer30: number | null;
    duringHeadacheDaysPer30: number | null;
    beforeMigraineDaysPer30: number | null;
    duringMigraineDaysPer30: number | null;
    migraineReductionPct: number | null;
    headacheReductionPct: number | null;
    isResponder50: boolean;
  };
  wearingOff: {
    cyclesEvaluated: number;
    earlyPhaseEpisodesPerWeek: number | null;
    latePhaseEpisodesPerWeek: number | null;
    ratio: number | null;
    detected: boolean;
    summary: string;
  } | null;
}

export interface HeadacheTypeBreakdownDto {
  headache: { episodes: number; days: number; daysPer30: number | null; avgIntensity: number };
  migraineAll: { episodes: number; days: number; daysPer30: number | null; avgIntensity: number };
  migraineOnly: { episodes: number; days: number; avgIntensity: number };
  migraineAura: { episodes: number; days: number; avgIntensity: number };
  cluster: { episodes: number; days: number; daysPer30: number | null; avgIntensity: number };
}

export interface RegionInfluenceCellDto {
  count: number;
  regionPct: number;
  influencePct: number;
  avgIntensity: number;
}

export interface RegionInfluenceMatrixDto {
  regions: Array<{ regionId: string; label: string; totalEpisodes: number }>;
  groups: {
    weather: {
      columns: Array<{ id: string; label: string; shortLabel: string; totalEpisodes: number }>;
      cells: Record<string, Record<string, RegionInfluenceCellDto>>;
    };
    typeAndAltitude: {
      columns: Array<{ id: string; label: string; shortLabel: string; totalEpisodes: number }>;
      cells: Record<string, Record<string, RegionInfluenceCellDto>>;
    };
    triggers: {
      columns: Array<{ id: string; label: string; shortLabel: string; totalEpisodes: number }>;
      cells: Record<string, Record<string, RegionInfluenceCellDto>>;
    };
  };
}

export interface TagDto {
  id: string;
  userId: string;
  category: TagCategory;
  name: string;
  defaultDosage: string | null;
  usageCount: number;
  lastUsedAt: string | null;
  archived: boolean;
}

export interface WeatherHourlyDto {
  id: string;
  hourIso: string;
  temperatureC: number | null;
  humidityPct: number | null;
  pressureHpa: number | null;
  precipitationMm: number | null;
  weatherCode: number | null;
  condition: string | null;
  conditionLabel: string | null;
}

export interface MonthlyBreakdownDto {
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

export interface TimelineAnalyticsDto {
  fromIso: string;
  toIso: string;
  headacheTypeFilter?: "all" | "headache" | "migraine" | "cluster";
  episodes: EpisodeDto[];
  events: ContextEventDto[];
  weatherHourly: WeatherHourlyDto[];
  prophylaxis?: ProphylaxisAnalyticsDto[];
  stats: {
    rangeDays?: number;
    episodeCount: number;
    closedEpisodeCount?: number;
    openEpisodeCount?: number;
    headacheDays: number;
    headacheDaysPer30?: number | null;
    medicationDays: number;
    medicationDaysPer30?: number | null;
    triptanComboDays?: number;
    triptanComboDaysPer30?: number | null;
    simpleAnalgesicDays?: number;
    simpleAnalgesicDaysPer30?: number | null;
    prophylaxisDays?: number;
    mohRisk?: "none" | "triptan_combo" | "simple_analgesic" | "mixed";
    avgPeakIntensity: number;
    maxIntensity: number;
    avgDurationMinutes: number;
    medianDurationMinutes?: number;
    regionCounts: Array<{
      regionId: string;
      label: string;
      count: number;
      avgLevel?: number | null;
      maxLevel?: number | null;
    }>;
    topSymptoms?: Array<{ id: string; label: string; group: string; count: number }>;
    impairmentCounts?: {
      none: number;
      mild: number;
      severe: number;
      unspecified: number;
    };
    topMedications: Array<{ label: string; count: number; mohClass?: string }>;
    topProphylaxis?: Array<{ label: string; count: number }>;
    topReliefs?: Array<{ label: string; count: number }>;
    topTriggersAndNutrition: Array<{
      label: string;
      category: string;
      count: number;
    }>;
    monthlyBreakdown?: MonthlyBreakdownDto[];
    pressureDistribution: {
      high: number;
      normal: number;
      low: number;
      dropping: number;
    };
    conditionDistribution: Array<{
      condition: string;
      label: string;
      count: number;
    }>;
    elevationStats?: {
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
    patternInsights?: {
      sampleEpisodes: number;
      baselineHours: number;
      sufficientSample: boolean;
      signals: Array<{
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
      }>;
      altitudeEffect: {
        bandsWithData: number;
        lowestBandLabel: string | null;
        lowestBandAvg: number | null;
        highestBandLabel: string | null;
        highestBandAvg: number | null;
        deltaNrs: number | null;
        status: "elevated" | "normal" | "insufficient";
        summary: string;
      };
      medicationEfficacy?: Array<{
        label: string;
        category: "medication" | "relief";
        totalUses: number;
        evaluatedUses: number;
        avgDeltaNrs: number | null;
        reliefRatePct: number | null;
        painFree2hPct: number | null;
      }>;
      timeOfDayDistribution?: Array<{
        id: "night" | "morning" | "afternoon" | "evening";
        label: string;
        count: number;
        pct: number;
        avgIntensity: number;
      }>;
      triggerCorrelations?: Array<{
        label: string;
        category: string;
        totalLogs: number;
        standaloneLogs: number;
        followedByAttack: number;
        hitRatePct: number;
        avgPeakIntensity: number;
      }>;
      matrixByTrend: Record<
        string,
        Record<string, { count: number; avgIntensity: number; maxIntensity: number }>
      >;
      matrixBySystem: Record<
        string,
        Record<string, { count: number; avgIntensity: number; maxIntensity: number }>
      >;
    };
    typeBreakdown?: HeadacheTypeBreakdownDto;
    regionInfluenceMatrix?: RegionInfluenceMatrixDto;
  };
  doctorPermissions?: DoctorSharePermissions;
}

export function formatDuration(minutes: number): string {
  if (minutes < 1) return "< 1 Min.";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} Min.`;
  if (m === 0) return `${h} Std.`;
  return `${h} Std. ${m} Min.`;
}

export function formatDateTimeDe(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTimeDe(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDateDe(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
  });
}

export function toLocalDateTimeInputValue(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function localDateTimeInputToIso(val: string): string {
  return new Date(val).toISOString();
}

export interface BrowserCoords {
  latitude: number;
  longitude: number;
  altitude?: number | null;
}

export function requestBrowserLocation(
  timeoutMs = 5000,
  fresh = true
): Promise<BrowserCoords | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          altitude:
            typeof pos.coords.altitude === "number" &&
            Number.isFinite(pos.coords.altitude)
              ? Math.round(pos.coords.altitude)
              : null,
        });
      },
      () => resolve(null),
      {
        enableHighAccuracy: fresh,
        timeout: timeoutMs,
        maximumAge: fresh ? 0 : 5 * 60 * 1000,
      }
    );
  });
}
