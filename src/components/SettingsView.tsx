"use client";

import { useEffect, useState } from "react";
import {
  MapPin,
  Stethoscope,
  Copy,
  Check,
  Trash2,
  Users,
  Sun,
  Moon,
  Monitor,
  LogOut,
  Search,
  KeyRound,
  CalendarDays,
  List,
} from "lucide-react";
import type { TagDto, UserProfile } from "@/lib/client-types";
import { formatDateTimeDe, requestBrowserLocation } from "@/lib/client-types";
import type { HistoryDisplayMode } from "@/lib/preferences";
import {
  DEFAULT_DOCTOR_PERMISSIONS,
  DOCTOR_PERMISSION_ITEMS,
  type DoctorSharePermissions,
} from "@/lib/doctor-permissions";
import { ViewHelpButton } from "./ViewHelpButton";
import { ActivityLogPanel } from "./ActivityLogPanel";
import { AiSettingsCard } from "./AiSettingsCard";
import { ProphylaxisCard } from "./ProphylaxisCard";

interface DoctorShareRow {
  id: string;
  token: string;
  label: string;
  rangeDays: number | null;
  permissions: DoctorSharePermissions;
  expiresAt: string;
  revokedAt: string | null;
  lastAccessedAt: string | null;
  accessCount: number;
  createdAt: string;
}

interface SettingsViewProps {
  user: UserProfile;
  tags: TagDto[];
  onUserUpdated: (user: UserProfile) => void;
  onRefreshAll: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export function SettingsView({
  user,
  tags,
  onUserUpdated,
  onRefreshAll,
  onLogout,
}: SettingsViewProps) {
  // Theme (3-state: system / dark / light per Modern Web Guidance)
  const [theme, setTheme] = useState<"system" | "dark" | "light">("system");
  const [historyMode, setHistoryMode] = useState<HistoryDisplayMode>(
    user.preferences?.historyMode ?? "list"
  );
  const [historyModeMsg, setHistoryModeMsg] = useState("");

  // Default Location
  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<
    Array<{ displayLabel: string; latitude: number; longitude: number }>
  >([]);
  const [locMsg, setLocMsg] = useState("");

  // Doctor shares
  const [shares, setShares] = useState<DoctorShareRow[]>([]);
  const [appOrigin, setAppOrigin] = useState("");
  const [shareLabel, setShareLabel] = useState("");
  const [shareExpiryDays, setShareExpiryDays] = useState(14);
  const [shareRangeDays, setShareRangeDays] = useState<string>("90");
  const [sharePerms, setSharePerms] = useState<DoctorSharePermissions>({
    ...DEFAULT_DOCTOR_PERMISSIONS,
  });
  const [updatingSharePermKey, setUpdatingSharePermKey] = useState<string | null>(null);
  const [createdShare, setCreatedShare] = useState<{
    url: string;
    pin: string;
    label: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Admin: users
  const [userList, setUserList] = useState<
    Array<{ id: string; username: string; displayName: string; role: string }>
  >([]);
  const [newUsername, setNewUsername] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [userMsg, setUserMsg] = useState("");

  // Profile (Anzeigename + optionales Geburtsdatum für den Arzt-PDF-Bericht)
  const [profileDisplayName, setProfileDisplayName] = useState(user.displayName);
  const [profileBirthDate, setProfileBirthDate] = useState(user.birthDate ?? "");
  const [profileMsg, setProfileMsg] = useState("");

  // Password change
  const [curPw, setCurPw] = useState("");
  const [nextPw, setNextPw] = useState("");
  const [pwMsg, setPwMsg] = useState("");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("color-scheme");
      if (stored === "dark" || stored === "light") setTheme(stored);
      else setTheme("system");
    } catch {
      setTheme("system");
    }
    loadShares();
    if (user.role === "admin") loadUsers();
  }, [user.role]);

  useEffect(() => {
    setHistoryMode(user.preferences?.historyMode ?? "list");
  }, [user.preferences?.historyMode]);

  async function handleChangeHistoryMode(next: HistoryDisplayMode) {
    setHistoryMode(next);
    setHistoryModeMsg("");
    try {
      const raw = localStorage.getItem("kopf_prefs_v1");
      const parsed = raw ? JSON.parse(raw) : {};
      localStorage.setItem(
        "kopf_prefs_v1",
        JSON.stringify({ ...parsed, historyMode: next })
      );
    } catch {
      // ignorieren
    }
    const res = await fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferences: { historyMode: next } }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.user) onUserUpdated(data.user);
      setHistoryModeMsg(
        next === "diary"
          ? "Tagebuch-Modus aktiviert (Monat · Woche · Tag · Liste im Tab „Tagebuch“)."
          : "Klassische Listen-Ansicht aktiviert."
      );
    }
  }

  function applyTheme(next: "system" | "dark" | "light") {
    setTheme(next);
    const meta = document.querySelector('meta[name="color-scheme"]');
    try {
      if (next === "system") {
        localStorage.removeItem("color-scheme");
        meta?.setAttribute("content", "light dark");
      } else {
        localStorage.setItem("color-scheme", next);
        meta?.setAttribute("content", next);
      }
    } catch {
      meta?.setAttribute("content", next === "system" ? "light dark" : next);
    }
  }

  async function loadShares() {
    const res = await fetch("/api/doctor-shares");
    if (res.ok) {
      const data = await res.json();
      setShares(data.shares || []);
      setAppOrigin(data.appOrigin || "");
    }
  }

  async function loadUsers() {
    const res = await fetch("/api/users");
    if (res.ok) {
      const data = await res.json();
      setUserList(data.users || []);
    }
  }

  async function handleSearchCity(e: React.FormEvent) {
    e.preventDefault();
    if (cityQuery.trim().length < 2) return;
    const res = await fetch(
      `/api/weather/geocode?q=${encodeURIComponent(cityQuery.trim())}`
    );
    if (res.ok) {
      const data = await res.json();
      setCityResults(data.results || []);
    }
  }

  async function saveLocation(name: string, lat: number, lon: number) {
    setLocMsg("");
    const res = await fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        defaultLocationName: name,
        defaultLat: lat,
        defaultLon: lon,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      onUserUpdated(data.user);
      setCityResults([]);
      setCityQuery("");
      setLocMsg(`Standard-Ort gespeichert: ${name}`);
    }
  }

  async function useCurrentGps() {
    setLocMsg("Suche GPS…");
    const coords = await requestBrowserLocation(6000);
    if (!coords) {
      setLocMsg("GPS nicht verfügbar. Bitte Ort über die Suche wählen.");
      return;
    }
    await saveLocation(
      `GPS (${coords.latitude.toFixed(2)}, ${coords.longitude.toFixed(2)})`,
      coords.latitude,
      coords.longitude
    );
  }

  async function handleCreateShare(e: React.FormEvent) {
    e.preventDefault();
    if (!shareLabel.trim()) return;
    const res = await fetch("/api/doctor-shares", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: shareLabel.trim(),
        expiresInDays: shareExpiryDays,
        rangeDays: shareRangeDays ? Number(shareRangeDays) : null,
        permissions: sharePerms,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const base =
        appOrigin ||
        (typeof window !== "undefined" ? window.location.origin : "");
      setCreatedShare({
        url: `${base}${data.sharePath}`,
        pin: data.pin,
        label: shareLabel.trim(),
      });
      setShareLabel("");
      await loadShares();
    }
  }

  async function handleRevokeShare(id: string) {
    const res = await fetch(`/api/doctor-shares?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) await loadShares();
  }

  async function handleToggleSharePermission(
    share: DoctorShareRow,
    key: keyof DoctorSharePermissions
  ) {
    const nextVal = !share.permissions[key];
    const busyKey = `${share.id}:${key}`;
    setUpdatingSharePermKey(busyKey);
    try {
      const res = await fetch("/api/doctor-shares", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: share.id,
          permissions: { [key]: nextVal },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setShares((prev) =>
          prev.map((row) =>
            row.id === share.id
              ? { ...row, permissions: data.permissions as DoctorSharePermissions }
              : row
          )
        );
      }
    } finally {
      setUpdatingSharePermKey(null);
    }
  }

  async function copyText(key: string, text: string) {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 2000);
  }

  async function handleArchiveTag(tag: TagDto) {
    await fetch("/api/tags", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: tag.id, archived: !tag.archived }),
    });
    await onRefreshAll();
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setUserMsg("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newUsername,
        displayName: newDisplayName,
        password: newPassword,
        role: "patient",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setUserMsg(data.error || "Fehler beim Anlegen.");
      return;
    }
    setNewUsername("");
    setNewDisplayName("");
    setNewPassword("");
    setUserMsg(`Patienten-Konto "${data.user.displayName}" angelegt.`);
    await loadUsers();
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg("");
    const res = await fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: profileDisplayName.trim(),
        birthDate: profileBirthDate.trim() || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setProfileMsg(data.error || "Fehler beim Speichern.");
      return;
    }
    if (data.user) onUserUpdated(data.user);
    setProfileMsg("Patientendaten gespeichert (erscheinen im Arzt-PDF).");
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg("");
    const res = await fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: curPw, newPassword: nextPw }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPwMsg(data.error || "Fehler beim Ändern.");
      return;
    }
    setCurPw("");
    setNextPw("");
    setPwMsg("Passwort erfolgreich geändert.");
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-5 w-full min-w-0 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">Einstellungen & Arzt-Freigaben</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Angemeldet als <strong>{user.displayName}</strong> (@{user.username})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLogout}
            className="rounded-xl px-3.5 py-2 text-xs font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-red-500/50 hover:text-red-400 transition inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Abmelden</span>
          </button>
          <ViewHelpButton view="settings" />
        </div>
      </div>

      {/* LANGZEIT-PROPHYLAXE & ANTI-MIGRÄNE-SPRITZE (Z. B. AIMOVIG) */}
      <ProphylaxisCard mode="settings" onChanged={onRefreshAll} />

      {/* ARZT-FREIGABEN (READ-ONLY LINK + PIN) */}
      <section className="card p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Stethoscope className="w-5 h-5 text-[var(--brand)]" />
          <div>
            <h3 className="text-sm font-bold">Arzt-Zugang (Nur-Lesen per Link & PIN)</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Erzeuge einen zeitlich begrenzten Link. Der Arzt sieht ausschließlich Auswertungen, Zeitstrahl und PDF-Export – keine Bearbeitung möglich.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateShare} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            required
            value={shareLabel}
            onChange={(e) => setShareLabel(e.target.value)}
            placeholder="z. B. Dr. Müller (Neurologie)"
            className="sm:col-span-2 rounded-xl px-3 py-2 text-sm bg-[var(--surface-elevated)] border border-[var(--border)]"
          />
          <select
            value={shareExpiryDays}
            onChange={(e) => setShareExpiryDays(Number(e.target.value))}
            aria-label="Gültigkeitsdauer"
            className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
          >
            <option value={1}>Gültig: 24 Std</option>
            <option value={7}>Gültig: 7 Tage</option>
            <option value={14}>Gültig: 14 Tage</option>
            <option value={30}>Gültig: 30 Tage</option>
            <option value={90}>Gültig: 90 Tage</option>
          </select>
          <select
            value={shareRangeDays}
            onChange={(e) => setShareRangeDays(e.target.value)}
            aria-label="Sichtbarer Datenzeitraum"
            className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
          >
            <option value="30">Daten: letzte 30 Tage</option>
            <option value="90">Daten: letzte 90 Tage</option>
            <option value="365">Daten: letztes Jahr</option>
            <option value="">Daten: gesamter Zeitraum</option>
          </select>
          <div className="sm:col-span-4 rounded-xl p-3 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-2">
            <div>
              <div className="text-xs font-bold">
                Optionale &amp; persönliche Bereiche für diese Freigabe
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Standard (immer freigegeben): Attacken, Schmerzstärke, Kopfbereiche, Begleitsymptome, Akutmedikation/Prophylaxe/Hilfen sowie Wetter &amp; Luftdruck. Folgende persönliche Bereiche kannst du gezielt verwehren:
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {DOCTOR_PERMISSION_ITEMS.map((item) => {
                const checked = sharePerms[item.key];
                return (
                  <label
                    key={item.key}
                    className={`rounded-lg px-2.5 py-2 border cursor-pointer flex items-start gap-2 text-xs transition ${
                      checked
                        ? "bg-emerald-500/10 border-emerald-500/35"
                        : "bg-red-500/10 border-red-500/35"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSharePerms((prev) => ({
                          ...prev,
                          [item.key]: e.target.checked,
                        }))
                      }
                      className="mt-0.5 accent-[var(--brand)]"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold flex items-center gap-1.5">
                        <span>{item.label}</span>
                        <span
                          className={`text-[10px] font-bold ${
                            checked ? "text-emerald-300" : "text-red-300"
                          }`}
                        >
                          {checked ? "Erlaubt" : "Gesperrt"}
                        </span>
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] leading-snug">
                        {item.description}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="sm:col-span-4 rounded-xl py-2.5 px-4 text-xs font-semibold bg-[var(--brand)] text-slate-950 hover:opacity-95"
          >
            Neuen Arzt-Link + PIN erzeugen
          </button>
        </form>

        {/* Einmalige Anzeige der neu erzeugten PIN */}
        {createdShare && (
          <div className="rounded-xl p-4 bg-emerald-500/15 border border-emerald-500/45 flex flex-col gap-2 text-xs">
            <div className="font-bold text-emerald-300">
              Freigabe für „{createdShare.label}“ erstellt – PIN bitte jetzt notieren (wird nur einmal angezeigt):
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg bg-black/25 break-all">
                {createdShare.url}
              </code>
              <button
                type="button"
                onClick={() => copyText("url", createdShare.url)}
                className="rounded-lg px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border)] inline-flex items-center gap-1"
              >
                {copiedField === "url" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                Link
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span>PIN:</span>
              <code className="px-3 py-1 rounded-lg bg-black/25 text-base font-bold tracking-widest">
                {createdShare.pin}
              </code>
              <button
                type="button"
                onClick={() => copyText("pin", createdShare.pin)}
                className="rounded-lg px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border)] inline-flex items-center gap-1"
              >
                {copiedField === "pin" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                PIN kopieren
              </button>
            </div>
          </div>
        )}

        {/* Bestehende Freigaben */}
        {shares.length > 0 && (
          <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-xl">
            {shares.map((s) => {
              const expired = new Date(s.expiresAt).getTime() < Date.now();
              const active = !s.revokedAt && !expired;
              const fullUrl = `${appOrigin || (typeof window !== "undefined" ? window.location.origin : "")}/arzt/${s.token}`;
              return (
                <div
                  key={s.id}
                  className="p-3 flex flex-col gap-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold flex items-center gap-2">
                        <span>{s.label}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            active
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-slate-500/20 text-[var(--text-muted)]"
                          }`}
                        >
                          {s.revokedAt ? "Widerrufen" : expired ? "Abgelaufen" : "Aktiv"}
                        </span>
                      </div>
                      <div className="text-[var(--text-muted)] mt-0.5">
                        Gültig bis {formatDateTimeDe(s.expiresAt)} · Zugriffe: {s.accessCount}
                        {s.lastAccessedAt ? ` (zuletzt ${formatDateTimeDe(s.lastAccessedAt)})` : ""}
                      </div>
                    </div>
                    {active && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyText(s.id, fullUrl)}
                          className="rounded-lg px-2.5 py-1.5 bg-[var(--surface-elevated)] border border-[var(--border)] inline-flex items-center gap-1"
                        >
                          {copiedField === s.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          Link
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevokeShare(s.id)}
                          className="rounded-lg px-2.5 py-1.5 bg-red-500/15 border border-red-500/35 text-red-300 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Widerrufen
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Live-Berechtigungs-Schalter pro aktivem Arzt-Zugang */}
                  {active && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border)]/60">
                      <span className="text-[10px] text-[var(--text-muted)] mr-0.5">
                        Freigaben (Klick zum Ändern):
                      </span>
                      {DOCTOR_PERMISSION_ITEMS.map((item) => {
                        const allowed = s.permissions?.[item.key] ?? true;
                        const busy = updatingSharePermKey === `${s.id}:${item.key}`;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleSharePermission(s, item.key)}
                            title={item.description}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border transition disabled:opacity-50 ${
                              allowed
                                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                                : "bg-red-500/15 border-red-500/40 text-red-300 line-through"
                            }`}
                          >
                            {allowed ? "✓ " : "✕ "}
                            {item.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* KI-KAUSALITÄTS-AGENT (OLLAMA / GEMINI / ANTHROPIC / CHATGPT) */}
      <AiSettingsCard />

      {/* AKTIVITÄTS- & ARZT-ZUGRIFFSPROTOKOLL */}
      <ActivityLogPanel />

      {/* PATIENTENDATEN FÜR ARZT-BERICHT / PDF */}
      <section className="card p-5 flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-bold">Patientendaten für den Arzt-Bericht (PDF)</h3>
          <p className="text-xs text-[var(--text-muted)]">
            Name und optionales Geburtsdatum erscheinen im Kopfbereich des exportierten Arzt-PDFs zur eindeutigen Zuordnung in der Patientenakte.
          </p>
        </div>
        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">
              Anzeigename / Patientenname
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={profileDisplayName}
              onChange={(e) => setProfileDisplayName(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">
              Geburtsdatum (optional)
            </label>
            <input
              type="date"
              value={profileBirthDate}
              onChange={(e) => setProfileBirthDate(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950 hover:opacity-95"
          >
            Patientendaten speichern
          </button>
        </form>
        {profileMsg && <p className="text-xs text-emerald-400">{profileMsg}</p>}
      </section>

      {/* STANDARD-ORT FÜR WETTER */}
      <section className="card p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[var(--brand)]" />
            <div>
              <h3 className="text-sm font-bold">Standard-Ort (Wetter-Fallback & Zeitstrahl)</h3>
              <p className="text-xs text-[var(--text-muted)]">
                Aktuell:{" "}
                <strong>
                  {user.defaultLocationName || "Nicht gesetzt"}
                </strong>
                {user.defaultLat != null && user.defaultLon != null
                  ? ` (${user.defaultLat.toFixed(2)}, ${user.defaultLon.toFixed(2)})`
                  : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={useCurrentGps}
            className="rounded-xl px-3 py-1.5 text-xs font-medium bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
          >
            GPS übernehmen
          </button>
        </div>

        <form onSubmit={handleSearchCity} className="flex gap-2">
          <input
            type="text"
            value={cityQuery}
            onChange={(e) => setCityQuery(e.target.value)}
            placeholder="Stadt suchen (z. B. München, Berlin, Hamburg…)"
            className="flex-1 rounded-xl px-3 py-2 text-sm bg-[var(--surface-elevated)] border border-[var(--border)]"
          />
          <button
            type="submit"
            className="rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950 inline-flex items-center gap-1"
          >
            <Search className="w-3.5 h-3.5" />
            Suchen
          </button>
        </form>

        {cityResults.length > 0 && (
          <div className="flex flex-col gap-1">
            {cityResults.map((c) => (
              <button
                key={`${c.latitude}-${c.longitude}`}
                type="button"
                onClick={() => saveLocation(c.displayLabel, c.latitude, c.longitude)}
                className="text-left rounded-lg px-3 py-2 text-xs bg-[var(--surface-elevated)] hover:border-[var(--brand)] border border-[var(--border)]"
              >
                {c.displayLabel} ({c.latitude.toFixed(2)}, {c.longitude.toFixed(2)})
              </button>
            ))}
          </div>
        )}
        {locMsg && <p className="text-xs text-emerald-400">{locMsg}</p>}
      </section>

      {/* VERLAUF / TAGEBUCH-MODUS (KLASSISCH VS. KALENDER-TAGEBUCH) */}
      <section className="card p-5 flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-bold">Ansicht für Verlauf / Tagebuch</h3>
          <p className="text-xs text-[var(--text-muted)]">
            Wähle zwischen der klassischen chronologischen Liste oder einem strukturierten Kopfschmerz-Tagebuch mit Monats-, Wochen- und Tagesübersicht.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleChangeHistoryMode("list")}
            aria-pressed={historyMode === "list"}
            className={`rounded-xl p-3 text-left border flex items-start gap-2.5 transition ${
              historyMode === "list"
                ? "bg-[var(--brand-soft)] border-[var(--brand)] text-[var(--text)]"
                : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <List className="w-4 h-4 mt-0.5 shrink-0 text-[var(--brand)]" />
            <div className="min-w-0">
              <div className="text-xs font-bold">Klassisch (Liste)</div>
              <div className="text-[11px] opacity-80 mt-0.5">
                Bisherige chronologische Episoden-Liste, unverändert.
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleChangeHistoryMode("diary")}
            aria-pressed={historyMode === "diary"}
            className={`rounded-xl p-3 text-left border flex items-start gap-2.5 transition ${
              historyMode === "diary"
                ? "bg-[var(--brand-soft)] border-[var(--brand)] text-[var(--text)]"
                : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <CalendarDays className="w-4 h-4 mt-0.5 shrink-0 text-[var(--brand)]" />
            <div className="min-w-0">
              <div className="text-xs font-bold">Tagebuch (Stunden-Tag &amp; Wochen-Buch)</div>
              <div className="text-[11px] opacity-80 mt-0.5">
                Stunden-Tagesansicht + Wochen-Doppelseite (links Mo–Mi, rechts Do–So) mit intelligentem Doppelklick-Assistenten (inkl. Schädel-Bereiche).
              </div>
            </div>
          </button>
        </div>
        {historyModeMsg && (
          <p className="text-xs text-emerald-400">{historyModeMsg}</p>
        )}
      </section>

      {/* ERSCHEINUNGSBILD (3-STATE COLOR SCHEME) */}
      <section className="card p-5 flex flex-col gap-3">
        <h3 className="text-sm font-bold">Erscheinungsbild</h3>
        <p className="text-xs text-[var(--text-muted)]">
          Der dunkle Modus ist besonders augenschonend bei akuten Kopfschmerzen oder Lichtempfindlichkeit.
        </p>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "system" as const, label: "System", icon: <Monitor className="w-4 h-4" /> },
            { id: "dark" as const, label: "Dunkel", icon: <Moon className="w-4 h-4" /> },
            { id: "light" as const, label: "Hell", icon: <Sun className="w-4 h-4" /> },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => applyTheme(opt.id)}
              aria-pressed={theme === opt.id}
              className={`rounded-xl py-2.5 px-3 text-xs font-semibold border flex items-center justify-center gap-2 transition ${
                theme === opt.id
                  ? "bg-[var(--brand-soft)] border-[var(--brand)] text-[var(--text)]"
                  : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)]"
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* TAGS VERWALTEN */}
      <section className="card p-5 flex flex-col gap-3">
        <h3 className="text-sm font-bold">Gespeicherte Medikamente, Hilfen, Ernährung & Auslöser</h3>
        <p className="text-xs text-[var(--text-muted)]">
          Klicke auf einen Eintrag, um ihn auszublenden (archivieren) oder wieder einzublenden.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleArchiveTag(t)}
              className={`rounded-full px-2.5 py-1 text-xs border transition ${
                t.archived
                  ? "opacity-45 line-through bg-transparent border-[var(--border)]"
                  : "bg-[var(--surface-elevated)] border-[var(--border)] hover:border-amber-400/60"
              }`}
            >
              {t.name} ({t.usageCount}×)
            </button>
          ))}
        </div>
      </section>

      {/* PASSWORT ÄNDERN */}
      <section className="card p-5 flex flex-col gap-3">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[var(--brand)]" />
          Passwort ändern
        </h3>
        <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="password"
            required
            value={curPw}
            onChange={(e) => setCurPw(e.target.value)}
            placeholder="Aktuelles Passwort"
            className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
          />
          <input
            type="password"
            required
            minLength={8}
            value={nextPw}
            onChange={(e) => setNextPw(e.target.value)}
            placeholder="Neues Passwort (mind. 8 Zeichen)"
            className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
          />
          <button
            type="submit"
            className="rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
          >
            Passwort speichern
          </button>
        </form>
        {pwMsg && <p className="text-xs text-[var(--brand)]">{pwMsg}</p>}
      </section>

      {/* ADMIN: WEITERE PATIENTEN ANLEGEN */}
      {user.role === "admin" && (
        <section className="card p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[var(--brand)]" />
            <div>
              <h3 className="text-sm font-bold">Patienten-Konten (Admin)</h3>
              <p className="text-xs text-[var(--text-muted)]">
                Weitere Konten (z. B. für Familienmitglieder) anlegen – jeder hat sein eigenes geschütztes Tagebuch.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="Benutzername"
              className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
            />
            <input
              type="text"
              required
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              placeholder="Anzeigename"
              className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Passwort (mind. 8)"
              className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
            />
            <button
              type="submit"
              className="rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950"
            >
              Konto anlegen
            </button>
          </form>
          {userMsg && <p className="text-xs text-emerald-400">{userMsg}</p>}

          {userList.length > 0 && (
            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-xl text-xs">
              {userList.map((u) => (
                <div key={u.id} className="px-3 py-2 flex items-center justify-between">
                  <span>
                    <strong>{u.displayName}</strong> (@{u.username})
                  </span>
                  <span className="rounded-full px-2 py-0.5 text-[10px] bg-[var(--surface-elevated)] border border-[var(--border)] uppercase">
                    {u.role}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
