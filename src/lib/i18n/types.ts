/**
 * Core locale types and allowlist validation for the i18n system.
 * Designed so additional languages can be added cleanly later.
 */

export type Locale = "de" | "en";

export const SUPPORTED_LOCALES: readonly Locale[] = ["de", "en"] as const;

export const LOCALE_LABELS: Record<Locale, { short: string; native: string }> = {
  de: { short: "DE", native: "Deutsch" },
  en: { short: "EN", native: "English" },
};

export const LOCALE_STORAGE_KEY = "kopf_locale_v1";

/** Cookie mirroring the active locale so server routes can localize their responses. */
export const LOCALE_COOKIE_NAME = "kopf_locale";

/** Safely normalizes untrusted input (URL query, DB, browser) to a supported locale. */
export function normalizeLocale(input: unknown, fallback: Locale = "de"): Locale {
  if (typeof input !== "string") return fallback;
  const lower = input.trim().toLowerCase();
  if (lower === "en" || lower.startsWith("en-") || lower.startsWith("en_")) {
    return "en";
  }
  if (lower === "de" || lower.startsWith("de-") || lower.startsWith("de_")) {
    return "de";
  }
  return fallback;
}

/** Picks a value from a locale map with full compile-time exhaustiveness. */
export function pickLocale<T>(locale: Locale, map: Record<Locale, T>): T {
  return map[locale] ?? map.de;
}

/** Concise inline translator helper for DE/EN UI strings. */
export function translate(locale: Locale, de: string, en: string): string {
  return locale === "en" ? en : de;
}
