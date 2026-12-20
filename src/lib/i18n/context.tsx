"use client";

import { Sun, Moon, Monitor } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  LOCALE_COOKIE_NAME,
  LOCALE_LABELS,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  SUPPORTED_LOCALES,
  translate,
  type Locale,
} from "./types";
import { TRANSLATIONS, type TranslationKey } from "./translations";

/** Mirrors the active locale into a cookie so server routes can localize responses. */
function persistLocaleCookie(locale: Locale) {
  if (typeof document === "undefined") return;
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  tr: (de: string, en: string) => string;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "de",
  setLocale: () => {},
  tr: (de) => de,
  t: (key) => key,
});

function detectInitialLocale(): Locale {
  if (typeof window === "undefined") return "de";
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved) return normalizeLocale(saved, "de");
    const nav = navigator.language || "de";
    return normalizeLocale(nav, "de");
  } catch {
    return "de";
  }
}

export function I18nProvider({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale ?? "de");

  useEffect(() => {
    if (initialLocale) {
      setLocaleState(initialLocale);
      return;
    }
    const detected = detectInitialLocale();
    setLocaleState(detected);
    persistLocaleCookie(detected);
    if (typeof document !== "undefined") {
      document.documentElement.lang = detected;
    }
  }, [initialLocale]);

  const setLocale = useCallback((next: Locale) => {
    const safe = normalizeLocale(next, "de");
    setLocaleState(safe);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, safe);
    } catch {
      // Ignore blocked storage
    }
    persistLocaleCookie(safe);
    if (typeof document !== "undefined") {
      document.documentElement.lang = safe;
    }
  }, []);

  const tr = useCallback(
    (de: string, en: string) => translate(locale, de, en),
    [locale]
  );

  const t = useCallback(
    (key: TranslationKey) => TRANSLATIONS[locale][key],
    [locale]
  );

  const value = useMemo(
    () => ({ locale, setLocale, tr, t }),
    [locale, setLocale, tr, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export function useTranslations() {
  const { t, locale } = useContext(I18nContext);
  return { t, locale };
}

/** Icon-based DE | EN language toggle usable in Header, ProfileMenu, Settings. */
export function LanguageToggle({
  compact = false,
  onAfterChange,
}: {
  compact?: boolean;
  onAfterChange?: (next: Locale) => void;
}) {
  const { locale, setLocale } = useI18n();

  const options: Array<{
    id: Locale;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "de",
      label: "Deutsch",
      icon: <span className="text-sm font-bold">🇩🇪</span>,
    },
    {
      id: "en",
      label: "English",
      icon: <span className="text-sm font-bold">🇬🇧</span>,
    },
  ];

  return (
    <div
      role="group"
      aria-label="Language / Sprache"
      className="inline-flex rounded-xl p-0.5 bg-[var(--surface-elevated)] border border-[var(--border)] shrink-0"
    >
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          aria-pressed={locale === opt.id}
          title={opt.label}
          onClick={() => {
            setLocale(opt.id);
            onAfterChange?.(opt.id);
          }}
          className={`rounded-lg font-semibold transition ${
            compact ? "p-1.5" : "px-2.5 py-1.5"
          } ${
            locale === opt.id
              ? "bg-[var(--brand)] text-slate-950 shadow-sm"
              : "text-[var(--text-muted)] hover:text-[var(--text)]"
          }`}
        >
          {opt.icon}
        </button>
      ))}
    </div>
  );
}

/** Icon-based theme toggle for Light / Dark / System. */
export function ThemeToggle({ compact = false }: { compact?: boolean } = {}) {
  const { tr } = useI18n();
  const [theme, setTheme] = useState<"light" | "dark" | "system">("system");

  useEffect(() => {
    const stored = localStorage.getItem("color-scheme");
    if (stored === "light" || stored === "dark") {
      setTheme(stored);
    }
  }, []);

  const handleThemeChange = useCallback((next: "light" | "dark" | "system") => {
    setTheme(next);
    if (next === "system") {
      localStorage.removeItem("color-scheme");
    } else {
      localStorage.setItem("color-scheme", next);
    }
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute(
        "content",
        next === "system" ? "light dark" : next
      );
    }
  }, []);

  const options: Array<{
    id: "light" | "dark" | "system";
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "light",
      label: tr("Hell", "Light"),
      icon: <Sun className="w-4 h-4" />,
    },
    {
      id: "dark",
      label: tr("Dunkel", "Dark"),
      icon: <Moon className="w-4 h-4" />,
    },
    {
      id: "system",
      label: tr("System", "System"),
      icon: <Monitor className="w-4 h-4" />,
    },
  ];

  return (
    <div
      role="group"
      aria-label="Theme / Design"
      className="inline-flex rounded-xl p-0.5 bg-[var(--surface-elevated)] border border-[var(--border)] shrink-0"
    >
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          aria-pressed={theme === opt.id}
          title={opt.label}
          onClick={() => handleThemeChange(opt.id)}
          className={`rounded-lg font-semibold transition ${
            compact ? "p-1.5" : "p-2"
          } ${
            theme === opt.id
              ? "bg-[var(--brand)] text-slate-950 shadow-sm"
              : "text-[var(--text-muted)] hover:text-[var(--text)]"
          }`}
        >
          {opt.icon}
        </button>
      ))}
    </div>
  );
}
