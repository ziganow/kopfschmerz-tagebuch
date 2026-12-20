import type { TimelineAnalyticsResult } from "./episodes-service";
import { translate, type Locale } from "./i18n/types";

export interface DoctorSharePermissions {
  /** Zugriff auf KI-Kausalitätsanalyse (Anzeige, eigene Abfrage & PDF-Anhang) */
  allowAiAnalysis: boolean;
  /** Zugriff auf Ernährung & persönliche Auslöser (Tags, Marker, Korrelationen & PDF) */
  allowNutritionAndTriggers: boolean;
  /** Zugriff auf Standort, Ortsnamen, GPS & Geo-Heatmap (auch im PDF) */
  allowLocationAndGeo: boolean;
  /** Zugriff auf persönliche Freitext-Notizen bei Episoden & Ereignissen */
  allowPersonalNotes: boolean;
  /** Anzeige des Geburtsdatums im Kopfbereich des Arzt-PDFs */
  allowBirthDate: boolean;
}

export const DEFAULT_DOCTOR_PERMISSIONS: DoctorSharePermissions = {
  allowAiAnalysis: true,
  allowNutritionAndTriggers: true,
  allowLocationAndGeo: true,
  allowPersonalNotes: true,
  allowBirthDate: true,
};

export const DOCTOR_PERMISSION_ITEMS: Array<{
  key: keyof DoctorSharePermissions;
  label: string;
  labelEn: string;
  shortLabel: string;
  shortLabelEn: string;
  description: string;
  descriptionEn: string;
}> = [
  {
    key: "allowAiAnalysis",
    label: "KI-Agenten-Auswertung",
    labelEn: "AI agent analysis",
    shortLabel: "KI-Agent",
    shortLabelEn: "AI agent",
    description:
      "Gespeicherte KI-Kausalitätsberichte, eigene KI-Abfragen im Arzt-Portal und KI-Anhang im PDF.",
    descriptionEn:
      "Saved AI causality reports, own AI queries in the doctor portal and AI appendix in the PDF.",
  },
  {
    key: "allowNutritionAndTriggers",
    label: "Ernährung & Auslöser",
    labelEn: "Nutrition & triggers",
    shortLabel: "Ernährung/Trigger",
    shortLabelEn: "Nutrition/triggers",
    description:
      "Ernährungs- und Auslöser-Tags, Zeitstrahl-Marker sowie 24h-Trigger-Korrelationen.",
    descriptionEn:
      "Nutrition and trigger tags, timeline markers as well as 24h trigger correlations.",
  },
  {
    key: "allowLocationAndGeo",
    label: "Standort, GPS & Geo-Heatmap",
    labelEn: "Location, GPS & geo heatmap",
    shortLabel: "Ort/GPS/Karte",
    shortLabelEn: "Location/GPS/map",
    description:
      "Ortsnamen, GPS-Koordinaten und Geo-Heatmap-Karte (anonyme Höhenmeter ü. NN bleiben für die Korrelation erhalten).",
    descriptionEn:
      "Location names, GPS coordinates and geo heatmap (anonymous altitude above sea level is retained for correlation).",
  },
  {
    key: "allowPersonalNotes",
    label: "Persönliche Notizen",
    labelEn: "Personal notes",
    shortLabel: "Notizen",
    shortLabelEn: "Notes",
    description: "Eigene Freitext-Notizen an Episoden und Tageseinträgen.",
    descriptionEn: "Own free-text notes on episodes and daily entries.",
  },
  {
    key: "allowBirthDate",
    label: "Geburtsdatum im PDF",
    labelEn: "Date of birth in PDF",
    shortLabel: "Geburtsdatum",
    shortLabelEn: "Date of birth",
    description: "Geburtsdatum im Kopfbereich des exportierten Arzt-PDFs.",
    descriptionEn: "Date of birth in the header of the exported doctor PDF.",
  },
];

export function parseDoctorPermissions(
  raw: string | null | undefined
): DoctorSharePermissions {
  if (!raw) return { ...DEFAULT_DOCTOR_PERMISSIONS };
  try {
    const obj = JSON.parse(raw) as Partial<DoctorSharePermissions>;
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return { ...DEFAULT_DOCTOR_PERMISSIONS };
    }
    return {
      allowAiAnalysis:
        typeof obj.allowAiAnalysis === "boolean"
          ? obj.allowAiAnalysis
          : DEFAULT_DOCTOR_PERMISSIONS.allowAiAnalysis,
      allowNutritionAndTriggers:
        typeof obj.allowNutritionAndTriggers === "boolean"
          ? obj.allowNutritionAndTriggers
          : DEFAULT_DOCTOR_PERMISSIONS.allowNutritionAndTriggers,
      allowLocationAndGeo:
        typeof obj.allowLocationAndGeo === "boolean"
          ? obj.allowLocationAndGeo
          : DEFAULT_DOCTOR_PERMISSIONS.allowLocationAndGeo,
      allowPersonalNotes:
        typeof obj.allowPersonalNotes === "boolean"
          ? obj.allowPersonalNotes
          : DEFAULT_DOCTOR_PERMISSIONS.allowPersonalNotes,
      allowBirthDate:
        typeof obj.allowBirthDate === "boolean"
          ? obj.allowBirthDate
          : DEFAULT_DOCTOR_PERMISSIONS.allowBirthDate,
    };
  } catch {
    return { ...DEFAULT_DOCTOR_PERMISSIONS };
  }
}

/** True when at least one optional area is withheld in the given permissions. */
export function hasBlockedPermissions(perms: DoctorSharePermissions): boolean {
  return DOCTOR_PERMISSION_ITEMS.some((item) => !perms[item.key]);
}

export function formatBlockedPermissionsSummary(
  perms: DoctorSharePermissions,
  locale: Locale = "de"
): string {
  const blocked = DOCTOR_PERMISSION_ITEMS.filter((item) => !perms[item.key]).map(
    (item) => translate(locale, item.shortLabel, item.shortLabelEn)
  );
  return blocked.length === 0
    ? translate(locale, "Alle optionalen Bereiche freigegeben", "All optional areas shared")
    : `${translate(locale, "Gesperrt", "Blocked")}: ${blocked.join(", ")}`;
}

/**
 * Erzwingt serverseitig die pro Arzt-Freigabe konfigurierten Einschränkungen.
 * Normale klinische Einträge (Attacken, NRS, Kopfbereiche, Begleitsymptome,
 * Akutmedikation/Prophylaxe/Hilfen, Wetter & Luftdruck) bleiben immer erhalten.
 */
export function applyDoctorSharePermissions(
  analytics: TimelineAnalyticsResult,
  perms: DoctorSharePermissions
): TimelineAnalyticsResult {
  const isEventAllowed = (category: string) => {
    if (
      !perms.allowNutritionAndTriggers &&
      (category === "nutrition" || category === "trigger")
    ) {
      return false;
    }
    return true;
  };

  const filteredEvents = analytics.events
    .filter((ev) => isEventAllowed(ev.category))
    .map((ev) =>
      perms.allowPersonalNotes ? ev : { ...ev, notes: null }
    );

  const filteredEpisodes = analytics.episodes.map((ep) => {
    const nextReadings = ep.readings.map((r) =>
      perms.allowLocationAndGeo
        ? r
        : {
            ...r,
            latitude: null,
            longitude: null,
            locationLabel: null,
          }
    );

    const nextStartWeather =
      ep.startWeather && !perms.allowLocationAndGeo
        ? {
            ...ep.startWeather,
            latitude: 0,
            longitude: 0,
            locationLabel: null,
          }
        : ep.startWeather;

    const nextEvents = ep.events
      .filter((ev) => isEventAllowed(ev.category))
      .map((ev) =>
        perms.allowPersonalNotes ? ev : { ...ev, notes: null }
      );

    return {
      ...ep,
      notes: perms.allowPersonalNotes ? ep.notes : null,
      startWeather: nextStartWeather,
      readings: nextReadings,
      events: nextEvents,
    };
  });

  const nextPatternInsights = analytics.stats.patternInsights
    ? {
        ...analytics.stats.patternInsights,
        triggerCorrelations: perms.allowNutritionAndTriggers
          ? analytics.stats.patternInsights.triggerCorrelations
          : [],
      }
    : undefined;

  const nextRegionMatrix = analytics.stats.regionInfluenceMatrix
    ? {
        ...analytics.stats.regionInfluenceMatrix,
        groups: {
          ...analytics.stats.regionInfluenceMatrix.groups,
          triggers: perms.allowNutritionAndTriggers
            ? analytics.stats.regionInfluenceMatrix.groups.triggers
            : { columns: [], cells: {} },
        },
      }
    : undefined;

  const nextProphylaxis = analytics.prophylaxis
    ? analytics.prophylaxis.map((p) =>
        perms.allowPersonalNotes
          ? p
          : {
              ...p,
              notes: null,
              dosesInRange: p.dosesInRange.map((d) => ({ ...d, notes: null })),
            }
      )
    : undefined;

  return {
    ...analytics,
    episodes: filteredEpisodes,
    events: filteredEvents,
    prophylaxis: nextProphylaxis,
    stats: {
      ...analytics.stats,
      topTriggersAndNutrition: perms.allowNutritionAndTriggers
        ? analytics.stats.topTriggersAndNutrition
        : [],
      patternInsights: nextPatternInsights,
      regionInfluenceMatrix: nextRegionMatrix,
    },
  };
}
