"use client";

import { useEffect, useState } from "react";
import {
  Play,
  Square,
  RefreshCw,
  PlusCircle,
  Clock,
  CheckCircle2,
  MapPin,
  Sliders,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Stethoscope,
} from "lucide-react";
import type {
  EpisodeDto,
  TagDto,
  UserProfile,
  WeatherSnapshotDto,
} from "@/lib/client-types";
import type { ViewMode } from "@/lib/preferences";
import { requestBrowserLocation } from "@/lib/client-types";
import {
  HEADACHE_TYPES,
  normalizeHeadacheType,
  type HeadacheType,
  type ImpairmentLevel,
} from "@/lib/constants";
import {
  formatDurationLoc,
  formatTimeLoc,
  getHeadacheTypeLoc,
  getHeadRegionLabelLoc,
  getImpairmentLabelLoc,
  getPainLevelInfoLoc,
  getSymptomLabelLoc,
  useI18n,
} from "@/lib/i18n";
import { HeadMap } from "./HeadMap";
import { PainSlider } from "./PainSlider";
import { SymptomsSelector } from "./SymptomsSelector";
import { TagMultiSelect, type SelectedTagItem } from "./TagMultiSelect";
import { WeatherBadge } from "./WeatherBadge";
import { ViewHelpButton } from "./ViewHelpButton";
import { ProphylaxisCard } from "./ProphylaxisCard";

interface QuickLogViewProps {
  user: UserProfile;
  activeEpisode: EpisodeDto | null;
  tags: TagDto[];
  /**
   * Presentation mode:
   * - "advanced": compact core logging only (type, intensity, head areas,
   *   medication/relief chips, start/stop).
   * - "pro": additionally shows notes, the ICHD-3 symptoms section and
   *   standalone context entries.
   */
  viewMode?: ViewMode;
  onRefreshAll: () => Promise<void>;
  onTagCreated: (tag: TagDto) => void;
}

export function QuickLogView({
  user,
  activeEpisode,
  tags,
  viewMode = "pro",
  onRefreshAll,
  onTagCreated,
}: QuickLogViewProps) {
  const { t, tr, locale } = useI18n();
  const [intensity, setIntensity] = useState<number>(5);
  const [headacheType, setHeadacheType] = useState<HeadacheType>("headache");
  const [regionLevels, setRegionLevels] = useState<Record<string, number>>({});
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [impairment, setImpairment] = useState<ImpairmentLevel | null>(null);
  const [symptomsOpen, setSymptomsOpen] = useState(false);
  const [selectedTags, setSelectedTags] = useState<SelectedTagItem[]>([]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [liveWeather, setLiveWeather] = useState<WeatherSnapshotDto | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "locating" | "ready" | "fallback">("idle");
  const [coords, setCoords] = useState<{
    latitude: number;
    longitude: number;
    altitude?: number | null;
  } | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());

  // Sync slider & regionLevels with latest reading of active episode (also after reloads/updates)
  const activeReadingCount = activeEpisode?.readings.length ?? 0;
  const activeUpdatedAt = activeEpisode?.updatedAt ?? "";
  useEffect(() => {
    if (activeEpisode) {
      const latest = activeEpisode.readings[activeEpisode.readings.length - 1];
      const latestWithRegions =
        [...activeEpisode.readings]
          .reverse()
          .find((r) => Object.keys(r.regionLevels || {}).length > 0) ?? null;

      if (latest) {
        setIntensity(latest.intensity);
      } else {
        setIntensity(activeEpisode.peakIntensity);
      }

      const syncedLevels =
        latest && Object.keys(latest.regionLevels || {}).length > 0
          ? latest.regionLevels
          : latestWithRegions?.regionLevels ?? activeEpisode.regionLevels ?? {};

      setRegionLevels({ ...syncedLevels });
      setHeadacheType(normalizeHeadacheType(activeEpisode.headacheType));
      setSymptoms(activeEpisode.symptoms ?? []);
      setImpairment(activeEpisode.impairment ?? null);
      setSelectedTags([]);
    }
  }, [activeEpisode?.id, activeReadingCount, activeUpdatedAt]);

  // Live timer while episode is active
  useEffect(() => {
    if (!activeEpisode) return;
    const t = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(t);
  }, [activeEpisode]);

  // Initial weather preview
  useEffect(() => {
    let cancelled = false;
    async function loadWeather() {
      setGpsStatus("locating");
      const loc = await requestBrowserLocation(4000);
      if (cancelled) return;
      if (loc) {
        setCoords(loc);
        setGpsStatus("ready");
      } else {
        setGpsStatus("fallback");
      }
      const qs = loc
        ? `?lat=${loc.latitude}&lon=${loc.longitude}`
        : "";
      const res = await fetch(`/api/weather/current${qs}`).catch(() => null);
      if (!cancelled && res?.ok) {
        const data = await res.json();
        if (data.weather) setLiveWeather(data.weather);
      }
    }
    loadWeather();
    return () => {
      cancelled = true;
    };
  }, [user.defaultLat, user.defaultLon]);

  function showFeedback(msg: string) {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  }

  function handleRegionLevelsChange(next: Record<string, number>) {
    setRegionLevels(next);
    const vals = Object.values(next);
    if (vals.length > 0) {
      setIntensity(Math.max(...vals));
    }
  }

  function handleOverallIntensityChange(nextVal: number) {
    setIntensity(nextVal);
    // Wenn genau ein Kopfbereich gewählt ist, synchronisiert der Haupt-Slider ihn farblich mit
    const keys = Object.keys(regionLevels);
    if (keys.length === 1) {
      setRegionLevels(nextVal <= 0 ? {} : { [keys[0]]: nextVal });
    }
  }

  async function resolveLatestCoords() {
    // Immer frische GPS-Daten bei jeder Episoden-Änderung anfordern (Fallback auf letzten bekannten Standort)
    const fresh = await requestBrowserLocation(5000, true);
    if (fresh) {
      setCoords(fresh);
      setGpsStatus("ready");
      return fresh;
    }
    return coords;
  }

  async function handleStartEpisode() {
    setBusy(true);
    try {
      const loc = await resolveLatestCoords();
      const res = await fetch("/api/episodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intensity: Math.max(1, intensity),
          headacheType,
          regions: Object.keys(regionLevels),
          regionLevels,
          symptoms,
          impairment,
          latitude: loc?.latitude ?? null,
          longitude: loc?.longitude ?? null,
          elevationM: loc?.altitude ?? null,
          notes: notes.trim() || null,
          events: selectedTags.map((s) => ({
            tagId: s.tagId,
            category: s.category,
            label: s.label,
            dosage: s.dosage,
          })),
        }),
      });
      if (res.ok) {
        setSelectedTags([]);
        setNotes("");
        setSymptomsOpen(false);
        await onRefreshAll();
        showFeedback(t("quicklog.started"));
      } else {
        const data = await res.json().catch(() => ({}));
        showFeedback(data.error || t("quicklog.startError"));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateLevel() {
    if (!activeEpisode) return;
    setBusy(true);
    try {
      const loc = await resolveLatestCoords();
      const res = await fetch(`/api/episodes/${activeEpisode.id}/readings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intensity,
          regions: Object.keys(regionLevels),
          regionLevels,
          latitude: loc?.latitude ?? null,
          longitude: loc?.longitude ?? null,
          elevationM: loc?.altitude ?? null,
          fetchWeather: true,
        }),
      });
      if (res.ok) {
        await onRefreshAll();
        showFeedback(t("quicklog.locating"));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleLogSelectedTags(episodeId: string | null) {
    if (selectedTags.length === 0) return;
    setBusy(true);
    try {
      const loc = episodeId ? await resolveLatestCoords() : null;
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          episodeId,
          items: selectedTags.map((s) => ({
            tagId: s.tagId,
            category: s.category,
            label: s.label,
            dosage: s.dosage,
            notes: !episodeId && notes.trim() ? notes.trim() : null,
          })),
        }),
      });
      if (res.ok) {
        if (episodeId && loc) {
          await fetch(`/api/episodes/${episodeId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "update",
              latitude: loc.latitude,
              longitude: loc.longitude,
            }),
          }).catch(() => {});
        }
        const count = selectedTags.length;
        setSelectedTags([]);
        if (!episodeId) setNotes("");
        await onRefreshAll();
        const msg = episodeId
          ? t("log.allActivities")
          : t("log.allActivities");
        showFeedback(`${count} ${msg}`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveActiveSymptoms() {
    if (!activeEpisode) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/episodes/${activeEpisode.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          symptoms,
          impairment,
        }),
      });
      if (res.ok) {
        await onRefreshAll();
        showFeedback(t("quicklog.symptomsUpdated"));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSelectHeadacheType(nextType: HeadacheType) {
    setHeadacheType(nextType);
    if (!activeEpisode) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/episodes/${activeEpisode.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          headacheType: nextType,
        }),
      });
      if (res.ok) {
        await onRefreshAll();
        const typeLabel = getHeadacheTypeLoc(nextType, locale).label;
        showFeedback(
          tr(
            `Kopfschmerzart auf „${typeLabel}“ geändert.`,
            `Headache type changed to "${typeLabel}".`
          )
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleStopEpisode() {
    if (!activeEpisode) return;
    setBusy(true);
    try {
      const loc = await resolveLatestCoords();
      // Falls noch Tags ausgewählt sind, vorher mitspeichern
      if (selectedTags.length > 0) {
        await fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            episodeId: activeEpisode.id,
            items: selectedTags.map((s) => ({
              tagId: s.tagId,
              category: s.category,
              label: s.label,
              dosage: s.dosage,
            })),
          }),
        });
      }
      const res = await fetch(`/api/episodes/${activeEpisode.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "stop",
          finalIntensity: 0,
          headacheType,
          regions: Object.keys(regionLevels).length > 0 ? Object.keys(regionLevels) : undefined,
          regionLevels: Object.keys(regionLevels).length > 0 ? regionLevels : undefined,
          symptoms,
          impairment,
          notes: notes.trim() || activeEpisode.notes || null,
          latitude: loc?.latitude ?? null,
          longitude: loc?.longitude ?? null,
          elevationM: loc?.altitude ?? null,
        }),
      });
      if (res.ok) {
        setSelectedTags([]);
        setRegionLevels({});
        setSymptoms([]);
        setImpairment(null);
        setSymptomsOpen(false);
        setIntensity(5);
        setHeadacheType("headache");
        setNotes("");
        await onRefreshAll();
        showFeedback(t("quicklog.ended"));
      }
    } finally {
      setBusy(false);
    }
  }

  const activeDurationMinutes = activeEpisode
    ? Math.max(
        0,
        Math.round((nowTick - new Date(activeEpisode.startedAt).getTime()) / 60000)
      )
    : 0;

  return (
    <div className="flex flex-col gap-4 sm:gap-5 w-full min-w-0 max-w-4xl mx-auto">
      {/* Feedback Toast */}
      {feedback && (
        <div
          role="status"
          className="rounded-xl px-4 py-3 text-sm font-medium bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Aktuelles Wetter & GPS-Status + Hilfe-Button */}
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          {liveWeather ? (
            <WeatherBadge weather={liveWeather} />
          ) : (
            <div className="card-elevated px-3.5 py-2.5 text-xs text-[var(--text-muted)] flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[var(--brand)]" />
                {gpsStatus === "locating"
                  ? tr(
                      "Standort & aktuelles Wetter werden ermittelt…",
                      "Determining location & current weather…"
                    )
                  : tr(
                      "Kein Standort gesetzt (Standard-Ort kann in den Einstellungen hinterlegt werden)",
                      "No location set (a default location can be configured in settings)"
                    )}
              </span>
            </div>
          )}
        </div>
        <ViewHelpButton view="now" className="mt-1" />
      </div>

      {/* Langzeit-Prophylaxe / Anti-Migräne-Spritze (z. B. Aimovig) Schnell-Log */}
      <ProphylaxisCard mode="quick" onChanged={onRefreshAll} />

      {/* Red-Flag Warnhinweis (SNOOP10 / Status migraenosus) */}
      {(intensity >= 9 || activeDurationMinutes >= 72 * 60) && (
        <div
          role="alert"
          className="rounded-2xl p-4 bg-rose-500/15 border border-rose-500/50 text-xs flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            <strong className="text-rose-200 text-sm">
              {activeDurationMinutes >= 72 * 60
                ? tr(
                    "Hinweis: Kopfschmerz dauert bereits über 72 Stunden an",
                    "Note: headache has already lasted more than 72 hours"
                  )
                : tr(
                    "Medizinischer Warnhinweis bei sehr starken Schmerzen (9–10/10)",
                    "Medical warning for very severe pain (9–10/10)"
                  )}
            </strong>
            <p className="text-[var(--text)] leading-relaxed">
              {tr("Bei ", "For ")}
              <strong>{tr("schlagartig einsetzendem Vernichtungskopfschmerz", "sudden-onset thunderclap headache")}</strong>
              {tr(" (Maximum in unter 1 Minute), ", " (maximum within under 1 minute), ")}
              <strong>{tr("Fieber/Nackensteifigkeit", "fever / neck stiffness")}</strong>
              {tr(", ", ", ")}
              <strong>{tr("Lähmungen", "paralysis")}</strong>
              {tr(", ", ", ")}
              <strong>{tr("Sprach- oder Sehstörungen", "speech or visual disturbances")}</strong>
              {tr(
                ", Bewusstseinsstörungen, nach einem Kopftrauma oder bei unbekannt heftigen Beschwerden bitte umgehend ärztliche Hilfe bzw. den ",
                ", impaired consciousness, after head trauma or with unknown severe symptoms, seek medical help immediately or contact "
              )}
              <strong>{tr("Notruf 112", "emergency number 112")}</strong>
              {tr(
                " kontaktieren. Bei Migräne-Attacken über 72 Stunden (Status migraenosus) ist eine zeitnahe ärztliche Abklärung sinnvoll.",
                ". For migraine attacks lasting over 72 hours (status migrainosus), prompt medical assessment is advisable."
              )}
            </p>
          </div>
        </div>
      )}

      {/* HAUPT-AKTION: START ODER AKTIVER STATUS + STOP */}
      {activeEpisode ? (
        <section className="card p-5 border-orange-500/50 bg-gradient-to-br from-orange-500/10 via-[var(--surface)] to-[var(--surface)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-400">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse" />
                {tr("Kopfschmerz aktiv", "Headache active")}
              </div>
              <div className="text-2xl font-bold flex items-center gap-2">
                <Clock className="w-5 h-5 text-orange-400" />
                <span>{formatDurationLoc(activeDurationMinutes, locale)}</span>
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {tr("Gestartet um", "Started at")}{" "}
                {formatTimeLoc(activeEpisode.startedAt, locale)} ·{" "}
                {tr("Aktuell:", "Current:")}{" "}
                <strong style={{ color: getPainLevelInfoLoc(activeEpisode.latestIntensity, locale).color }}>
                  {activeEpisode.latestIntensity}/10 (
                  {getPainLevelInfoLoc(activeEpisode.latestIntensity, locale).label})
                </strong>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleStopEpisode}
              className="w-full sm:w-auto rounded-2xl px-6 py-4 font-bold text-base bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20 disabled:opacity-50 transition flex items-center justify-center gap-2.5"
            >
              <Square className="w-5 h-5 fill-current" />
              <span>{busy ? tr("Speichere…", "Saving…") : tr("Kopfschmerz beendet (Stop)", "Headache ended (Stop)")}</span>
            </button>
          </div>

          {/* 1-Tipp Kopfschmerzart-Auswahl während laufender Episode */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">
              {tr("Art:", "Type:")}
            </span>
            {HEADACHE_TYPES.map((ht) => {
              const active = headacheType === ht.id;
              return (
                <button
                  key={ht.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handleSelectHeadacheType(ht.id)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold border transition ${
                    active
                      ? "text-white shadow-sm"
                      : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                  style={
                    active
                      ? { backgroundColor: ht.color, borderColor: ht.color }
                      : undefined
                  }
                >
                  {getHeadacheTypeLoc(ht.id, locale).shortLabel}
                </button>
              );
            })}
          </div>

          {/* Farbliche Kennzeichnung der letzten gespeicherten Kopfbereiche + Verlauf */}
          {(() => {
            const lastWithRegions =
              [...activeEpisode.readings]
                .reverse()
                .find((r) => Object.keys(r.regionLevels || {}).length > 0) ?? null;
            const lastLevels =
              lastWithRegions?.regionLevels ?? activeEpisode.regionLevels ?? {};
            const lastEntries = Object.entries(lastLevels).filter(
              ([, lvl]) => lvl > 0
            );
            return (
              <div className="mt-4 pt-4 border-t border-[var(--border)] flex flex-col gap-2.5 text-xs">
                {lastEntries.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[var(--text-muted)] font-medium">
                      {tr("Letzte Kopfbereiche:", "Last head areas:")}
                    </span>
                    {lastEntries.map(([regId, lvl]) => {
                      const info = getPainLevelInfoLoc(lvl, locale);
                      return (
                        <span
                          key={`last-${regId}`}
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium border"
                          style={{
                            backgroundColor: `${info.color}28`,
                            borderColor: info.color,
                          }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: info.color }}
                          />
                          <span>{getHeadRegionLabelLoc(regId, locale)}</span>
                          <strong style={{ color: info.color }}>{lvl}/10</strong>
                        </span>
                      );
                    })}
                  </div>
                )}

                {(activeEpisode.readings.length > 0 ||
                  activeEpisode.events.length > 0) && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[var(--text-muted)] font-medium">
                      {tr("Bisheriger Verlauf:", "Previous course:")}
                    </span>
                    {activeEpisode.readings.map((r) => (
                      <span
                        key={r.id}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 border font-medium"
                        style={{
                          backgroundColor: `${getPainLevelInfoLoc(r.intensity, locale).color}22`,
                          borderColor: `${getPainLevelInfoLoc(r.intensity, locale).color}70`,
                        }}
                      >
                        {formatTimeLoc(r.recordedAt, locale)} ·{" "}
                        <strong>{r.intensity}/10</strong>
                        {r.regions.length > 0 && (
                          <span className="opacity-85">
                            (
                            {r.regions
                              .map((id) => {
                                const name = getHeadRegionLabelLoc(id, locale);
                                const rl = r.regionLevels?.[id];
                                return rl ? `${name} ${rl}` : name;
                              })
                              .join(", ")}
                            )
                          </span>
                        )}
                      </span>
                    ))}
                    {activeEpisode.events.map((ev) => (
                      <span
                        key={ev.id}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 bg-sky-500/15 border border-sky-500/40 text-sky-300"
                      >
                        {formatTimeLoc(ev.occurredAt, locale)} · {ev.label}
                        {ev.dosage ? ` (${ev.dosage})` : ""}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      ) : (
        <section className="card p-5 flex flex-col gap-3.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">{tr("Schnell-Erfassung", "Quick log")}</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {tr(
                  "Ein Knopfdruck startet die Attacke und sichert automatisch Zeit, Standort & Wetter/Luftdruck.",
                  "One tap starts the episode and automatically records time, location & weather/air pressure."
                )}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleStartEpisode}
              className="rounded-2xl px-6 py-4 font-bold text-base bg-gradient-to-r from-orange-500 to-rose-500 hover:opacity-95 text-white shadow-lg shadow-rose-500/25 disabled:opacity-50 transition flex items-center justify-center gap-2.5 shrink-0"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>
                {busy
                  ? tr("Starte…", "Starting…")
                  : tr(
                      `${getHeadacheTypeLoc(headacheType, locale).shortLabel} starten`,
                      `Start ${getHeadacheTypeLoc(headacheType, locale).shortLabel}`
                    )}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border)]/70">
            <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">
              {tr("Kopfschmerzart:", "Headache type:")}
            </span>
            {HEADACHE_TYPES.map((ht) => {
              const active = headacheType === ht.id;
              return (
                <button
                  key={ht.id}
                  type="button"
                  onClick={() => setHeadacheType(ht.id)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold border transition ${
                    active
                      ? "text-white shadow-sm"
                      : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                  style={
                    active
                      ? { backgroundColor: ht.color, borderColor: ht.color }
                      : undefined
                  }
                >
                  {getHeadacheTypeLoc(ht.id, locale).shortLabel}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* INTERAKTIVER KOPF + SCHMERZ-SLIDER */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <section className="card p-4 sm:p-5 flex flex-col gap-3 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">{tr("Schmerzbereich am Kopf", "Pain area on head")}</h3>
            {Object.keys(regionLevels).length > 0 && (
              <button
                type="button"
                onClick={() => setRegionLevels({})}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                {tr("Zurücksetzen", "Reset")}
              </button>
            )}
          </div>
          <HeadMap
            regionLevels={regionLevels}
            onChangeRegionLevels={handleRegionLevelsChange}
            defaultLevel={intensity}
          />
        </section>

        <section className="card p-4 sm:p-5 flex flex-col justify-between gap-5 min-w-0">
          <PainSlider
            value={activeEpisode ? intensity : Math.max(1, intensity)}
            onChange={handleOverallIntensityChange}
            min={activeEpisode ? 0 : 1}
            max={10}
            label={
              activeEpisode
                ? tr("Gesamt-Schmerzlevel anpassen (NRS 0–10)", "Adjust overall pain level (NRS 0–10)")
                : tr("Gesamt-Schmerzlevel (NRS 1–10)", "Overall pain level (NRS 1–10)")
            }
          />

          {activeEpisode ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleUpdateLevel}
              className="w-full rounded-xl py-3 px-4 font-semibold text-sm bg-[var(--brand)] text-slate-950 hover:opacity-95 disabled:opacity-50 transition flex items-center justify-center gap-2"
            >
              <Sliders className="w-4 h-4" />
              <span>
                {busy
                  ? tr("Speichere…", "Saving…")
                  : tr(
                      `Neuen Messpunkt (${intensity}/10${
                        Object.keys(regionLevels).length > 0
                          ? ` · ${Object.keys(regionLevels).length} Bereich(e)`
                          : ""
                      }) speichern`,
                      `Save new reading (${intensity}/10${
                        Object.keys(regionLevels).length > 0
                          ? ` · ${Object.keys(regionLevels).length} area(s)`
                          : ""
                      })`
                    )}
              </span>
            </button>
          ) : viewMode === "pro" ? (
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-[var(--text-muted)]">
                {tr("Notiz (optional)", "Note (optional)")}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={tr(
                  "z. B. pochend, Lichtempfindlichkeit, Aura…",
                  "e.g. throbbing, light sensitivity, aura…"
                )}
                className="w-full rounded-xl px-3 py-2 text-sm bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)] resize-none"
              />
            </div>
          ) : null}
        </section>
      </div>

      {/* OPTIONAL: ICHD-3 BEGLEITSYMPTOME, CHARAKTER & BEEINTRÄCHTIGUNG (nur im Profi-Modus) */}
      {viewMode === "pro" && (
      <section className="card p-4 flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setSymptomsOpen((v) => !v)}
          className="flex items-center justify-between gap-2 text-left w-full"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Stethoscope className="w-4 h-4 text-violet-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold flex flex-wrap items-center gap-2">
                <span>{tr("Begleitsymptome, Charakter & Beeinträchtigung (optional)", "Associated symptoms, character & impairment (optional)")}</span>
                {(symptoms.length > 0 || impairment) && (
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-violet-500/20 border border-violet-400/50 text-violet-200">
                    {tr(
                      `${symptoms.length + (impairment ? 1 : 0)} gewählt`,
                      `${symptoms.length + (impairment ? 1 : 0)} selected`
                    )}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {tr(
                  "Hilft Ärzt:innen bei der Einordnung nach ICHD-3 (z. B. Migräne, Aura, Spannung, Cluster)",
                  "Helps clinicians classify according to ICHD-3 (e.g. migraine, aura, tension, cluster)"
                )}
              </p>
            </div>
          </div>
          {symptomsOpen ? (
            <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {!symptomsOpen && (symptoms.length > 0 || impairment) && (
          <div className="flex flex-wrap gap-1.5">
            {impairment && (
              <span className="rounded-full px-2.5 py-0.5 text-[11px] bg-amber-500/15 border border-amber-400/40 text-amber-200">
                {getImpairmentLabelLoc(impairment, locale)}
              </span>
            )}
            {symptoms.map((id) => (
              <span
                key={id}
                className="rounded-full px-2.5 py-0.5 text-[11px] bg-violet-500/15 border border-violet-400/40 text-violet-200"
              >
                {getSymptomLabelLoc(id, locale)}
              </span>
            ))}
          </div>
        )}

        {symptomsOpen && (
          <div className="pt-2 border-t border-[var(--border)] flex flex-col gap-3">
            <SymptomsSelector
              symptoms={symptoms}
              onChangeSymptoms={setSymptoms}
              impairment={impairment}
              onChangeImpairment={setImpairment}
              headacheType={headacheType}
              compact
            />
            {activeEpisode && (
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveActiveSymptoms}
                className="self-end rounded-xl px-4 py-2 text-xs font-semibold bg-violet-500/25 border border-violet-400/60 text-violet-100 hover:bg-violet-500/35 disabled:opacity-50"
              >
                {tr("Symptome zur laufenden Attacke speichern", "Save symptoms to the current episode")}
              </button>
            )}
          </div>
        )}
      </section>
      )}

      {/* MULTISELECT: MEDIKAMENTE, PROPHYLAXE, HILFEN, ERNÄHRUNG & AUSLÖSER */}
      <section className="card p-4 sm:p-5 flex flex-col gap-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">
              {tr("Akutmedikation, Prophylaxe, Hilfen, Ernährung & Auslöser (optional)", "Acute medication, prophylaxis, aids, nutrition & triggers (optional)")}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {tr(
                "Die am häufigsten genutzten Einträge stehen automatisch ganz vorne. Prophylaxe wird getrennt von Akutmedikamenten gezählt.",
                "The most frequently used entries automatically appear first. Prophylaxis is counted separately from acute medication."
              )}
            </p>
          </div>
        </div>

        <TagMultiSelect
          tags={tags}
          selected={selectedTags}
          onChange={setSelectedTags}
          onTagCreated={onTagCreated}
        />

        {selectedTags.length > 0 && (
          <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-end gap-2">
            {activeEpisode ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleLogSelectedTags(activeEpisode.id)}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold bg-[var(--brand)] text-slate-950 hover:opacity-95 disabled:opacity-50 flex items-center gap-2"
              >
                <PlusCircle className="w-4 h-4" />
                <span>
                  {tr(
                    `${selectedTags.length} Auswahl jetzt zur Attacke hinzufügen`,
                    `Add ${selectedTags.length} selection(s) to the episode now`
                  )}
                </span>
              </button>
            ) : (
              <>
                {viewMode === "pro" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleLogSelectedTags(null)}
                    className="rounded-xl px-4 py-2.5 text-xs font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] transition flex items-center gap-1.5"
                  >
                    <PlusCircle className="w-4 h-4 text-[var(--brand)]" />
                    <span>{tr("Nur als Begleitinfo speichern (ohne Kopfschmerz)", "Save as accompanying info only (without headache)")}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleStartEpisode}
                  className="rounded-xl px-4 py-2.5 text-xs font-semibold bg-orange-500 text-white hover:bg-orange-400 transition flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{tr("Mit Auswahl Kopfschmerz starten", "Start headache with selection")}</span>
                </button>
              </>
            )}
          </div>
        )}
      </section>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => onRefreshAll()}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{tr("Aktualisieren", "Refresh")}</span>
        </button>
      </div>
    </div>
  );
}
