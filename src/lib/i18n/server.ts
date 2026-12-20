/**
 * Server-only locale resolution helpers.
 *
 * Route handlers cannot read the client's localStorage, so the active locale is
 * mirrored into a cookie (`kopf_locale`) by the I18nProvider. This module turns
 * an incoming request into a supported Locale, falling back to the
 * `Accept-Language` header and finally to German.
 *
 * Keep this file server-only (it imports `next/headers`) and import it directly
 * via `@/lib/i18n/server` — it must not be re-exported from `@/lib/i18n`, which
 * is pulled into the client bundle.
 */

import { cookies } from "next/headers";
import {
  LOCALE_COOKIE_NAME,
  normalizeLocale,
  type Locale,
} from "./types";

function localeFromCookieHeader(cookieHeader: string | null): Locale | null {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(
    new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE_NAME}=([^;]+)`)
  );
  if (!match) return null;
  return normalizeLocale(decodeURIComponent(match[1]), "de");
}

/** Resolves the locale for an incoming Request (query → cookie → Accept-Language). */
export function getRequestLocale(req: Request, fallback: Locale = "de"): Locale {
  try {
    const lang = new URL(req.url).searchParams.get("lang");
    if (lang) return normalizeLocale(lang, fallback);
  } catch {
    // Malformed URL – fall through to header-based detection.
  }

  const fromCookie = localeFromCookieHeader(req.headers.get("cookie"));
  if (fromCookie) return fromCookie;

  const acceptLanguage = req.headers.get("accept-language");
  if (acceptLanguage) {
    return normalizeLocale(acceptLanguage.split(",")[0], fallback);
  }
  return fallback;
}

/** Resolves the locale from the request-scoped cookie store (server components). */
export async function getServerLocale(fallback: Locale = "de"): Promise<Locale> {
  const store = await cookies();
  return normalizeLocale(store.get(LOCALE_COOKIE_NAME)?.value, fallback);
}
