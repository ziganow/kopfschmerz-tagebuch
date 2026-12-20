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
import { requestBrowserLocation } from "@/lib/client-types";
import { formatDateTimeLoc, translateTagNameLoc, useI18n } from "@/lib/i18n";
import { APP_BUILD_DATE, APP_VERSION } from "@/lib/app-info";
import type { HistoryDisplayMode, ViewMode } from "@/lib/preferences";
import {
  DEFAULT_DOCTOR_PERMISSIONS,
  DOCTOR_PERMISSION_ITEMS,
  type DoctorSharePermissions,
} from "@/lib/doctor-permissions";
import { ViewHelpButton } from "./ViewHelpButton";
import { ViewModeSwitch } from "./ViewModeSwitch";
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
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onUserUpdated: (user: UserProfile) => void;
  onRefreshAll: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export function SettingsView({
  user,
  tags,
  viewMode,
  onViewModeChange,
  onUserUpdated,
  onRefreshAll,
  onLogout,
}: SettingsViewProps) {
  const { tr, locale } = useI18n();
  // Theme (3-state: system / dark / light per Modern Web Guidance)
  const [theme, setTheme] = useState<"system" | "dark" | "light">("system");
  const [historyMode, setHistoryMode] = useState<HistoryDisplayMode>(
    user.preferences?.historyMode ?? "list"
  );
  const [historyModeMsg, setHistoryModeMsg] = useState("");

  // Diary wizard: pre-select frequent & recently used tags (opt-in)
  const [prefillTags, setPrefillTags] = useState(
    user.preferences?.prefillTags === true
  );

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

  useEffect(() => {
    setPrefillTags(user.preferences?.prefillTags === true);
  }, [user.preferences?.prefillTags]);

  async function handleTogglePrefillTags(next: boolean) {
    setPrefillTags(next);
    try {
      const raw = localStorage.getItem("kopf_prefs_v1");
      const parsed = raw ? JSON.parse(raw) : {};
      localStorage.setItem(
        "kopf_prefs_v1",
        JSON.stringify({ ...parsed, prefillTags: next })
      );
    } catch {
      // ignorieren
    }
    const res = await fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferences: { prefillTags: next } }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.user) onUserUpdated(data.user);
    }
  }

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
          ? tr(
              "Tagebuch-Modus aktiviert (Monat · Woche · Tag · Liste im Tab „Tagebuch“).",
              "Diary mode activated (Month · Week · Day · List in the “Diary” tab)."
            )
          : tr(
              "Klassische Listen-Ansicht aktiviert.",
              "Classic list view activated."
            )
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
      setLocMsg(
        tr(`Standard-Ort gespeichert: ${name}`, `Default location saved: ${name}`)
      );
    }
  }

  async function useCurrentGps() {
    setLocMsg(tr("Suche GPS…", "Searching GPS…"));
    const coords = await requestBrowserLocation(6000);
    if (!coords) {
      setLocMsg(
        tr(
          "GPS nicht verfügbar. Bitte Ort über die Suche wählen.",
          "GPS unavailable. Please choose a location via search."
        )
      );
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
      setUserMsg(data.error || tr("Fehler beim Anlegen.", "Failed to create."));
      return;
    }
    setNewUsername("");
    setNewDisplayName("");
    setNewPassword("");
    setUserMsg(
      tr(
        `Patienten-Konto "${data.user.displayName}" angelegt.`,
        `Patient account "${data.user.displayName}" created.`
      )
    );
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
      setProfileMsg(data.error || tr("Fehler beim Speichern.", "Failed to save."));
      return;
    }
    if (data.user) onUserUpdated(data.user);
    setProfileMsg(
      tr(
        "Patientendaten gespeichert (erscheinen im Arzt-PDF).",
        "Patient data saved (will appear in the doctor PDF)."
      )
    );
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
      setPwMsg(data.error || tr("Fehler beim Ändern.", "Failed to change."));
      return;
    }
    setCurPw("");
    setNextPw("");
    setPwMsg(tr("Passwort erfolgreich geändert.", "Password changed successfully."));
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-5 w-full min-w-0 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">
            {tr("Einstellungen & Arzt-Freigaben", "Settings & Doctor Sharing")}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {tr("Angemeldet als", "Signed in as")}{" "}
            <strong>{user.displayName}</strong> (@{user.username})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLogout}
            className="rounded-xl px-3.5 py-2 text-xs font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-red-500/50 hover:text-red-400 transition inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{tr("Abmelden", "Sign out")}</span>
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
            <h3 className="text-sm font-bold">
              {tr(
                "Arzt-Zugang (Nur-Lesen per Link & PIN)",
                "Doctor access (read-only via link & PIN)"
              )}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {tr(
                "Erzeuge einen zeitlich begrenzten Link. Der Arzt sieht ausschließlich Auswertungen, Zeitstrahl und PDF-Export – keine Bearbeitung möglich.",
                "Create a time-limited link. The doctor sees only analytics, timeline and PDF export – no editing possible."
              )}
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateShare} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            required
            value={shareLabel}
            onChange={(e) => setShareLabel(e.target.value)}
            placeholder={tr("z. B. Dr. Müller (Neurologie)", "e.g. Dr. Smith (Neurology)")}
            className="sm:col-span-2 rounded-xl px-3 py-2 text-sm bg-[var(--surface-elevated)] border border-[var(--border)]"
          />
          <select
            value={shareExpiryDays}
            onChange={(e) => setShareExpiryDays(Number(e.target.value))}
            aria-label={tr("Gültigkeitsdauer", "Validity period")}
            className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
          >
            <option value={1}>{tr("Gültig: 24 Std", "Valid: 24 hours")}</option>
            <option value={7}>{tr("Gültig: 7 Tage", "Valid: 7 days")}</option>
            <option value={14}>{tr("Gültig: 14 Tage", "Valid: 14 days")}</option>
            <option value={30}>{tr("Gültig: 30 Tage", "Valid: 30 days")}</option>
            <option value={90}>{tr("Gültig: 90 Tage", "Valid: 90 days")}</option>
          </select>
          <select
            value={shareRangeDays}
            onChange={(e) => setShareRangeDays(e.target.value)}
            aria-label={tr("Sichtbarer Datenzeitraum", "Visible data range")}
            className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
          >
            <option value="30">{tr("Daten: letzte 30 Tage", "Data: last 30 days")}</option>
            <option value="90">{tr("Daten: letzte 90 Tage", "Data: last 90 days")}</option>
            <option value="365">{tr("Daten: letztes Jahr", "Data: last year")}</option>
            <option value="">{tr("Daten: gesamter Zeitraum", "Data: entire period")}</option>
          </select>
          <div className="sm:col-span-4 rounded-xl p-3 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-2">
            <div>
              <div className="text-xs font-bold">
                {tr(
                  "Optionale & persönliche Bereiche für diese Freigabe",
                  "Optional & personal areas for this share"
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {tr(
                  "Standard (immer freigegeben): Attacken, Schmerzstärke, Kopfbereiche, Begleitsymptome, Akutmedikation/Prophylaxe/Hilfen sowie Wetter & Luftdruck. Folgende persönliche Bereiche kannst du gezielt verwehren:",
                  "Default (always shared): attacks, pain intensity, head regions, accompanying symptoms, acute medication/prophylaxis/aids as well as weather & air pressure. You can specifically withhold the following personal areas:"
                )}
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
                        <span>{tr(item.label, item.labelEn)}</span>
                        <span
                          className={`text-[10px] font-bold ${
                            checked ? "text-emerald-300" : "text-red-300"
                          }`}
                        >
                          {checked ? tr("Erlaubt", "Allowed") : tr("Gesperrt", "Blocked")}
                        </span>
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] leading-snug">
                        {tr(item.description, item.descriptionEn)}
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
            {tr("Neuen Arzt-Link + PIN erzeugen", "Create new doctor link + PIN")}
          </button>
        </form>

        {/* Einmalige Anzeige der neu erzeugten PIN */}
        {createdShare && (
          <div className="rounded-xl p-4 bg-emerald-500/15 border border-emerald-500/45 flex flex-col gap-2 text-xs">
            <div className="font-bold text-emerald-300">
              {tr(
                `Freigabe für „${createdShare.label}“ erstellt – PIN bitte jetzt notieren (wird nur einmal angezeigt):`,
                `Share for “${createdShare.label}” created – please note down the PIN now (shown only once):`
              )}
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
                {tr("Link", "Link")}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span>{tr("PIN:", "PIN:")}</span>
              <code className="px-3 py-1 rounded-lg bg-black/25 text-base font-bold tracking-widest">
                {createdShare.pin}
              </code>
              <button
                type="button"
                onClick={() => copyText("pin", createdShare.pin)}
                className="rounded-lg px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border)] inline-flex items-center gap-1"
              >
                {copiedField === "pin" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {tr("PIN kopieren", "Copy PIN")}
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
                          {s.revokedAt
                            ? tr("Widerrufen", "Revoked")
                            : expired
                              ? tr("Abgelaufen", "Expired")
                              : tr("Aktiv", "Active")}
                        </span>
                      </div>
                      <div className="text-[var(--text-muted)] mt-0.5">
                        {tr("Gültig bis", "Valid until")} {formatDateTimeLoc(s.expiresAt, locale)} · {tr("Zugriffe:", "Accesses:")} {s.accessCount}
                        {s.lastAccessedAt
                          ? tr(
                              ` (zuletzt ${formatDateTimeLoc(s.lastAccessedAt, locale)})`,
                              ` (last ${formatDateTimeLoc(s.lastAccessedAt, locale)})`
                            )
                          : ""}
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
                          {tr("Link", "Link")}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevokeShare(s.id)}
                          className="rounded-lg px-2.5 py-1.5 bg-red-500/15 border border-red-500/35 text-red-300 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {tr("Widerrufen", "Revoke")}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Live-Berechtigungs-Schalter pro aktivem Arzt-Zugang */}
                  {active && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border)]/60">
                      <span className="text-[10px] text-[var(--text-muted)] mr-0.5">
                        {tr("Freigaben (Klick zum Ändern):", "Shares (click to change):")}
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
                            title={tr(item.description, item.descriptionEn)}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border transition disabled:opacity-50 ${
                              allowed
                                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                                : "bg-red-500/15 border-red-500/40 text-red-300 line-through"
                            }`}
                          >
                            {allowed ? "✓ " : "✕ "}
                            {tr(item.shortLabel, item.shortLabelEn)}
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
          <h3 className="text-sm font-bold">
            {tr("Patientendaten für den Arzt-Bericht (PDF)", "Patient data for the doctor report (PDF)")}
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            {tr(
              "Name und optionales Geburtsdatum erscheinen im Kopfbereich des exportierten Arzt-PDFs zur eindeutigen Zuordnung in der Patientenakte.",
              "Name and optional date of birth appear in the header of the exported doctor PDF for clear assignment in the patient record."
            )}
          </p>
        </div>
        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">
              {tr("Anzeigename / Patientenname", "Display name / patient name")}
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
              {tr("Geburtsdatum (optional)", "Date of birth (optional)")}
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
            {tr("Patientendaten speichern", "Save patient data")}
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
              <h3 className="text-sm font-bold">
                {tr("Standard-Ort (Wetter-Fallback & Zeitstrahl)", "Default location (weather fallback & timeline)")}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {tr("Aktuell:", "Current:")}{" "}
                <strong>
                  {user.defaultLocationName || tr("Nicht gesetzt", "Not set")}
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
            {tr("GPS übernehmen", "Use GPS")}
          </button>
        </div>

        <form onSubmit={handleSearchCity} className="flex gap-2">
          <input
            type="text"
            value={cityQuery}
            onChange={(e) => setCityQuery(e.target.value)}
            placeholder={tr(
              "Stadt suchen (z. B. München, Berlin, Hamburg…)",
              "Search city (e.g. London, Berlin, Hamburg…)"
            )}
            className="flex-1 rounded-xl px-3 py-2 text-sm bg-[var(--surface-elevated)] border border-[var(--border)]"
          />
          <button
            type="submit"
            className="rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950 inline-flex items-center gap-1"
          >
            <Search className="w-3.5 h-3.5" />
            {tr("Suchen", "Search")}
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
          <h3 className="text-sm font-bold">
            {tr("Ansicht für Verlauf / Tagebuch", "View for history / diary")}
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            {tr(
              "Wähle zwischen der klassischen chronologischen Liste oder einem strukturierten Kopfschmerz-Tagebuch mit Monats-, Wochen- und Tagesübersicht.",
              "Choose between the classic chronological list or a structured headache diary with monthly, weekly and daily overview."
            )}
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
              <div className="text-xs font-bold">{tr("Klassisch (Liste)", "Classic (list)")}</div>
              <div className="text-[11px] opacity-80 mt-0.5">
                {tr(
                  "Bisherige chronologische Episoden-Liste, unverändert.",
                  "Existing chronological episode list, unchanged."
                )}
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
              <div className="text-xs font-bold">
                {tr("Tagebuch (Stunden-Tag & Wochen-Buch)", "Diary (hour-day & week book)")}
              </div>
              <div className="text-[11px] opacity-80 mt-0.5">
                {tr(
                  "Stunden-Tagesansicht + Wochen-Doppelseite (links Mo–Mi, rechts Do–So) mit intelligentem Doppelklick-Assistenten (inkl. Schädel-Bereiche).",
                  "Hourly day view + weekly double page (Mon–Wed left, Thu–Sun right) with smart double-click assistant (incl. skull regions)."
                )}
              </div>
            </div>
          </button>
        </div>
        {historyModeMsg && (
          <p className="text-xs text-emerald-400">{historyModeMsg}</p>
        )}
      </section>

      {/* BEDIEN-ANSICHT (EINFACH / ERWEITERT / PROFI) */}
      <section className="card p-5 flex flex-col gap-3">
        <h3 className="text-sm font-bold">{tr("Bedienung", "Usability")}</h3>
        <p className="text-xs text-[var(--text-muted)]">
          {tr(
            "Einfach führt dich Schritt für Schritt durch die Erfassung. Erweitert und Profi zeigen mehr Details. Die Daten bleiben in allen Ansichten identisch.",
            "Simple guides you step by step through logging. Advanced and Pro show more detail. The data stays identical across all views."
          )}
        </p>
        <ViewModeSwitch value={viewMode} onChange={onViewModeChange} variant="full" className="self-start" />

        <button
          type="button"
          onClick={() => handleTogglePrefillTags(!prefillTags)}
          aria-pressed={prefillTags}
          className={`mt-1 flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left border transition ${
            prefillTags
              ? "bg-[var(--brand-soft)] border-[var(--brand)]"
              : "bg-[var(--surface-elevated)] border-[var(--border)]"
          }`}
        >
          <span className="min-w-0">
            <span className="block text-xs font-bold">
              {tr(
                "Häufige & zuletzt genutzte Tags vorauswählen",
                "Pre-select frequent & recent tags"
              )}
            </span>
            <span className="block text-[11px] opacity-80 mt-0.5">
              {tr(
                "Im Assistenten sind die häufigsten und zuletzt gewählten Einträge bereits markiert – du kannst sie jederzeit abwählen.",
                "In the wizard, the most frequent and most recently chosen entries are already ticked – you can untick them anytime."
              )}
            </span>
          </span>
          <span
            className={`shrink-0 w-10 h-6 rounded-full relative transition ${
              prefillTags ? "bg-[var(--brand)]" : "bg-[var(--border)]"
            }`}
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                prefillTags ? "left-[1.125rem]" : "left-0.5"
              }`}
            />
          </span>
        </button>
      </section>

      {/* ERSCHEINUNGSBILD (3-STATE COLOR SCHEME) */}
      <section className="card p-5 flex flex-col gap-3">
        <h3 className="text-sm font-bold">{tr("Erscheinungsbild", "Appearance")}</h3>
        <p className="text-xs text-[var(--text-muted)]">
          {tr(
            "Der dunkle Modus ist besonders augenschonend bei akuten Kopfschmerzen oder Lichtempfindlichkeit.",
            "Dark mode is especially easy on the eyes during acute headaches or light sensitivity."
          )}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "system" as const, label: tr("System", "System"), icon: <Monitor className="w-4 h-4" /> },
            { id: "dark" as const, label: tr("Dunkel", "Dark"), icon: <Moon className="w-4 h-4" /> },
            { id: "light" as const, label: tr("Hell", "Light"), icon: <Sun className="w-4 h-4" /> },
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
        <h3 className="text-sm font-bold">
          {tr(
            "Gespeicherte Medikamente, Hilfen, Ernährung & Auslöser",
            "Saved medications, aids, nutrition & triggers"
          )}
        </h3>
        <p className="text-xs text-[var(--text-muted)]">
          {tr(
            "Klicke auf einen Eintrag, um ihn auszublenden (archivieren) oder wieder einzublenden.",
            "Click an entry to hide (archive) it or show it again."
          )}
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
              {translateTagNameLoc(t.name, locale)} ({t.usageCount}×)
            </button>
          ))}
        </div>
      </section>

      {/* PASSWORT ÄNDERN */}
      <section className="card p-5 flex flex-col gap-3">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[var(--brand)]" />
          {tr("Passwort ändern", "Change password")}
        </h3>
        <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="password"
            required
            value={curPw}
            onChange={(e) => setCurPw(e.target.value)}
            placeholder={tr("Aktuelles Passwort", "Current password")}
            className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
          />
          <input
            type="password"
            required
            minLength={8}
            value={nextPw}
            onChange={(e) => setNextPw(e.target.value)}
            placeholder={tr("Neues Passwort (mind. 8 Zeichen)", "New password (min. 8 characters)")}
            className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
          />
          <button
            type="submit"
            className="rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
          >
            {tr("Passwort speichern", "Save password")}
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
              <h3 className="text-sm font-bold">{tr("Patienten-Konten (Admin)", "Patient accounts (admin)")}</h3>
              <p className="text-xs text-[var(--text-muted)]">
                {tr(
                  "Weitere Konten (z. B. für Familienmitglieder) anlegen – jeder hat sein eigenes geschütztes Tagebuch.",
                  "Create additional accounts (e.g. for family members) – each has its own protected diary."
                )}
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder={tr("Benutzername", "Username")}
              className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
            />
            <input
              type="text"
              required
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              placeholder={tr("Anzeigename", "Display name")}
              className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={tr("Passwort (mind. 8)", "Password (min. 8)")}
              className="rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
            />
            <button
              type="submit"
              className="rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950"
            >
              {tr("Konto anlegen", "Create account")}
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

      {/* ABOUT: VERSION & BUILD */}
      <section className="card p-5 flex flex-col gap-1">
        <h3 className="text-sm font-bold">{tr("Über die App", "About the app")}</h3>
        <p className="text-xs text-[var(--text-muted)]">
          {tr("Version", "Version")} {APP_VERSION}
          {APP_BUILD_DATE
            ? ` · ${tr("Build", "Build")} ${formatDateTimeLoc(APP_BUILD_DATE, locale)}`
            : ""}
        </p>
      </section>
    </div>
  );
}
