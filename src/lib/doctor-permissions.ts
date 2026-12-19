import type { TimelineAnalyticsResult } from "./episodes-service";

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
  shortLabel: string;
  description: string;
}> = [
  {
    key: "allowAiAnalysis",
    label: "KI-Agenten-Auswertung",
    shortLabel: "KI-Agent",
    description:
      "Gespeicherte KI-Kausalitätsberichte, eigene KI-Abfragen im Arzt-Portal und KI-Anhang im PDF.",
  },
  {
    key: "allowNutritionAndTriggers",
    label: "Ernährung & Auslöser",
    shortLabel: "Ernährung/Trigger",
    description:
      "Ernährungs- und Auslöser-Tags, Zeitstrahl-Marker sowie 24h-Trigger-Korrelationen.",
  },
  {
    key: "allowLocationAndGeo",
    label: "Standort, GPS & Geo-Heatmap",
    shortLabel: "Ort/GPS/Karte",
    description:
      "Ortsnamen, GPS-Koordinaten und Geo-Heatmap-Karte (anonyme Höhenmeter ü. NN bleiben für die Korrelation erhalten).",
  },
  {
    key: "allowPersonalNotes",
    label: "Persönliche Notizen",
    shortLabel: "Notizen",
    description: "Eigene Freitext-Notizen an Episoden und Tageseinträgen.",
  },
  {
    key: "allowBirthDate",
    label: "Geburtsdatum im PDF",
    shortLabel: "Geburtsdatum",
    description: "Geburtsdatum im Kopfbereich des exportierten Arzt-PDFs.",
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

export function formatBlockedPermissionsSummary(
  perms: DoctorSharePermissions
): string {
  const blocked = DOCTOR_PERMISSION_ITEMS.filter((item) => !perms[item.key]).map(
    (item) => item.shortLabel
  );
  return blocked.length === 0
    ? "Alle optionalen Bereiche freigegeben"
    : `Gesperrt: ${blocked.join(", ")}`;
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
