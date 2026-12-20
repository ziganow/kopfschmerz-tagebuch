"use client";

import { useState } from "react";
import { Lock, MapPin, ShieldCheck } from "lucide-react";
import type { UserProfile } from "@/lib/client-types";
import { formatDateTimeLoc, LanguageToggle, ThemeToggle, useI18n } from "@/lib/i18n";
import { APP_BUILD_DATE, APP_VERSION } from "@/lib/app-info";
import { ViewHelpButton } from "./ViewHelpButton";
import { BrandLogo } from "./BrandLogo";

interface AuthGateProps {
  initialized: boolean;
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthGate({ initialized, onAuthenticated }: AuthGateProps) {
  const { tr, locale } = useI18n();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [cityQuery, setCityQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState<{
    name: string;
    lat: number;
    lon: number;
  } | null>(null);
  const [cityError, setCityError] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = initialized ? "/api/auth/login" : "/api/auth/setup";
      const payload = initialized
        ? { username, password }
        : {
            username,
            displayName: displayName || username,
            password,
            defaultLocationName:
              selectedCity?.name || cityQuery.trim() || undefined,
            defaultLat: selectedCity?.lat,
            defaultLon: selectedCity?.lon,
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error || tr("Anmeldung fehlgeschlagen.", "Sign-in failed.")
        );
        return;
      }
      onAuthenticated(data.user);
    } catch {
      setError(tr("Server nicht erreichbar.", "Server unreachable."));
    } finally {
      setLoading(false);
    }
  }

  async function detectGpsForSetup() {
    setCityError("");
    if (!("geolocation" in navigator)) {
      setCityError(
        tr(
          "Browser unterstützt keine Geolocation.",
          "Browser does not support geolocation."
        )
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSelectedCity({
          name:
            cityQuery.trim() ||
            `${tr("Standort", "Location")} (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
      },
      () =>
        setCityError(
          tr(
            "Standort konnte nicht abgefragt werden (später in den Einstellungen setzbar).",
            "Could not fetch location (can be set later in Settings)."
          )
        ),
      { timeout: 6000 }
    );
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-4 p-4">
      <div className="card w-full max-w-md p-6 sm:p-8 shadow-2xl">
        <div className="flex items-start justify-between gap-2 mb-6">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="lg" className="shadow-md shrink-0" />
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight truncate">
                {tr("Kopfschmerztagebuch", "Headache Diary")}
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                {initialized
                  ? tr(
                      "Bitte mit deinem Konto anmelden",
                      "Please sign in to your account"
                    )
                  : tr(
                      "Ersteinrichtung – Admin-Konto anlegen",
                      "Initial setup – Create admin account"
                    )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeToggle compact />
            <LanguageToggle compact />
            <ViewHelpButton view="auth" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              {tr("Benutzername oder E-Mail", "Username or email")}
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={tr(
                "z. B. alexey oder name@domain.de",
                "e.g. demo or name@domain.com"
              )}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
            />
          </div>

          {!initialized && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                {tr(
                  "Anzeigename (erscheint im PDF-Bericht)",
                  "Display name (shown in PDF report)"
                )}
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={tr("z. B. Max Mustermann", "e.g. Jane Doe")}
                className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              {tr("Passwort", "Password")}{" "}
              {!initialized && tr("(mind. 8 Zeichen)", "(min. 8 characters)")}
            </label>
            <input
              type="password"
              required
              minLength={initialized ? 1 : 8}
              autoComplete={initialized ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
            />
          </div>

          {!initialized && (
            <div className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[var(--brand)]" />
                  {tr(
                    "Standard-Ort für Wetter (optional)",
                    "Default weather location (optional)"
                  )}
                </span>
                <button
                  type="button"
                  onClick={detectGpsForSetup}
                  className="text-[var(--brand)] hover:underline font-medium"
                >
                  {tr("GPS nutzen", "Use GPS")}
                </button>
              </div>
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => {
                  setCityQuery(e.target.value);
                  setSelectedCity(null);
                }}
                placeholder={tr(
                  "z. B. Nürnberg (wird automatisch aufgelöst)",
                  "e.g. Munich or London (resolved automatically)"
                )}
                className="w-full rounded-lg px-2.5 py-1.5 text-xs bg-[var(--surface)] border border-[var(--border)]"
              />
              {selectedCity && (
                <p className="text-[11px] text-emerald-400">
                  {tr("GPS gesetzt:", "GPS set:")} {selectedCity.name} (
                  {selectedCity.lat.toFixed(2)}, {selectedCity.lon.toFixed(2)})
                </p>
              )}
              {cityError && (
                <p className="text-[11px] text-amber-400">{cityError}</p>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl px-3.5 py-2.5 text-xs font-medium bg-red-500/15 border border-red-500/40 text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full rounded-xl py-3 px-4 font-semibold text-sm bg-[var(--brand)] text-slate-950 hover:opacity-95 disabled:opacity-50 transition flex items-center justify-center gap-2"
          >
            {initialized ? (
              <>
                <Lock className="w-4 h-4" />
                {loading
                  ? tr("Wird geprüft…", "Checking…")
                  : tr("Anmelden", "Sign in")}
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                {loading
                  ? tr("Wird eingerichtet…", "Setting up…")
                  : tr("Konto erstellen & starten", "Create account & start")}
              </>
            )}
          </button>
        </form>
      </div>
      <p className="text-[11px] text-[var(--text-muted)] text-center">
        {tr("Version", "Version")} {APP_VERSION}
        {APP_BUILD_DATE
          ? ` · ${tr("Build", "Build")} ${formatDateTimeLoc(APP_BUILD_DATE, locale)}`
          : ""}
      </p>
    </div>
  );
}
