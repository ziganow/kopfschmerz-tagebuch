"use client";

import { useState } from "react";
import { Lock, MapPin, ShieldCheck } from "lucide-react";
import type { UserProfile } from "@/lib/client-types";
import { ViewHelpButton } from "./ViewHelpButton";
import { BrandLogo } from "./BrandLogo";

interface AuthGateProps {
  initialized: boolean;
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthGate({ initialized, onAuthenticated }: AuthGateProps) {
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
        setError(data.error || "Anmeldung fehlgeschlagen.");
        return;
      }
      onAuthenticated(data.user);
    } catch {
      setError("Server nicht erreichbar.");
    } finally {
      setLoading(false);
    }
  }

  async function detectGpsForSetup() {
    setCityError("");
    if (!("geolocation" in navigator)) {
      setCityError("Browser unterstützt keine Geolocation.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSelectedCity({
          name:
            cityQuery.trim() ||
            `Standort (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
      },
      () => setCityError("Standort konnte nicht abgefragt werden (später in den Einstellungen setzbar)."),
      { timeout: 6000 }
    );
  }

  return (
    <div className="min-h-dvh flex items-center justify-center p-4">
      <div className="card w-full max-w-md p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <BrandLogo size="lg" className="shadow-md" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">Kopfschmerztagebuch</h1>
              <p className="text-xs text-[var(--text-muted)]">
                {initialized
                  ? "Bitte mit deinem Konto anmelden"
                  : "Ersteinrichtung – Admin-Konto anlegen"}
              </p>
            </div>
          </div>
          <ViewHelpButton view="auth" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Benutzername oder E-Mail
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="z. B. alexey oder name@domain.de"
              className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
            />
          </div>

          {!initialized && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Anzeigename (erscheint im PDF-Bericht)
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="z. B. Alexey Ziganow"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Passwort {!initialized && "(mind. 8 Zeichen)"}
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
                  Standard-Ort für Wetter (optional)
                </span>
                <button
                  type="button"
                  onClick={detectGpsForSetup}
                  className="text-[var(--brand)] hover:underline font-medium"
                >
                  GPS nutzen
                </button>
              </div>
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => {
                  setCityQuery(e.target.value);
                  setSelectedCity(null);
                }}
                placeholder="z. B. Nürnberg (wird automatisch aufgelöst)"
                className="w-full rounded-lg px-2.5 py-1.5 text-xs bg-[var(--surface)] border border-[var(--border)]"
              />
              {selectedCity && (
                <p className="text-[11px] text-emerald-400">
                  GPS gesetzt: {selectedCity.name} ({selectedCity.lat.toFixed(2)}, {selectedCity.lon.toFixed(2)})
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
                {loading ? "Wird geprüft…" : "Anmelden"}
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                {loading ? "Wird eingerichtet…" : "Konto erstellen & starten"}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
