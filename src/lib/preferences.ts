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

export interface UserPreferences {
  timeline?: Partial<TimelinePreferences>;
  activityLogFilter?: "all" | "doctor" | "security" | "diary";
  historyMode?: HistoryDisplayMode;
  diarySubView?: DiarySubView;
  locale?: Locale;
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
