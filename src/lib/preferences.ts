import type { Locale } from "@/lib/i18n/types";

export interface TimelinePreferences {
  rangeMode: "preset" | "custom";
  days: number;
  customFrom?: string;
  customTo?: string;
  showWeather: boolean;
  showMeds: boolean;
  showTriggers: boolean;
  altitudeChartMode?: "scatter" | "line";
  patternHeatmapMode?: "tracks" | "matrix";
}

export type HistoryDisplayMode = "list" | "diary";
export type DiarySubView = "day" | "week" | "month" | "year" | "list";

/**
 * Presentation-only view mode. All modes write to the same endpoints and
 * tables, so switching a mode never changes or loses any recorded data.
 */
export type ViewMode = "simple" | "advanced" | "pro";

export const DEFAULT_VIEW_MODE: ViewMode = "simple";

export function normalizeViewMode(value: unknown): ViewMode {
  return value === "advanced" || value === "pro" ? value : "simple";
}

export interface UserPreferences {
  timeline?: Partial<TimelinePreferences>;
  activityLogFilter?: "all" | "doctor" | "security" | "diary";
  historyMode?: HistoryDisplayMode;
  diarySubView?: DiarySubView;
  viewMode?: ViewMode;
  locale?: Locale;
  /** Pre-select frequently & recently used tags in the diary wizard (opt-in). */
  prefillTags?: boolean;
}

export const DEFAULT_TIMELINE_PREFS: TimelinePreferences = {
  rangeMode: "preset",
  days: 30,
  showWeather: true,
  showMeds: true,
  showTriggers: true,
  altitudeChartMode: "line",
  patternHeatmapMode: "tracks",
};

export function parsePreferencesJson(raw: string | null | undefined): UserPreferences {
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw);
    return obj && typeof obj === "object" && !Array.isArray(obj)
      ? (obj as UserPreferences)
      : {};
  } catch {
    return {};
  }
}

export function loadLocalPreferences(storageKey: string): UserPreferences {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(storageKey);
    return parsePreferencesJson(raw);
  } catch {
    return {};
  }
}

export function saveLocalPreferences(storageKey: string, prefs: UserPreferences) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(prefs));
  } catch {
    // Ignorieren, falls localStorage blockiert ist
  }
}
