import type { Locale } from "./types";

/**
 * Locale-aware date, time, duration, and month formatters.
 * Safe for both browser and Node/PDF rendering environments.
 */

function intlTag(locale: Locale): string {
  return locale === "en" ? "en-GB" : "de-DE";
}

export function formatDurationLoc(minutes: number, locale: Locale): string {
  if (minutes < 1) return locale === "en" ? "< 1 min" : "< 1 Min.";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (locale === "en") {
    if (h === 0) return `${m} min`;
    if (m === 0) return `${h} hr`;
    return `${h} hr ${m} min`;
  }
  if (h === 0) return `${m} Min.`;
  if (m === 0) return `${h} Std.`;
  return `${h} Std. ${m} Min.`;
}

export function formatDateTimeLoc(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(intlTag(locale), {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDateLoc(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(intlTag(locale), {
    day: "2-digit",
    month: "2-digit",
  });
}

export function formatFullDateLoc(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(intlTag(locale), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatTimeLoc(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(intlTag(locale), {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatMonthKeyLoc(monthKey: string, locale: Locale): string {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 15).toLocaleDateString(intlTag(locale), {
    month: "short",
    year: "numeric",
  });
}
