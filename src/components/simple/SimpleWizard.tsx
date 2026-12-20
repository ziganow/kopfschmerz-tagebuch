"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Ban,
  CheckCircle2,
  Clock,
  HeartHandshake,
  MapPin,
  NotebookPen,
  Pill,
  Play,
  Square,
  Smile,
  Utensils,
} from "lucide-react";
import type {
  EpisodeDto,
  TagDto,
  UserProfile,
  WeatherSnapshotDto,
} from "@/lib/client-types";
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
  getPainLevelInfoLoc,
  useI18n,
} from "@/lib/i18n";
import { HeadMap } from "../HeadMap";
import { PainSlider } from "../PainSlider";
import { SymptomsSelector } from "../SymptomsSelector";
import { TagMultiSelect, buildPrefilledTagSelection, type SelectedTagItem } from "../TagMultiSelect";
import { WeatherBadge } from "../WeatherBadge";
import { ViewHelpButton } from "../ViewHelpButton";
import { WizardShell } from "./WizardShell";

interface SimpleWizardProps {
  user: UserProfile;
  activeEpisode: EpisodeDto | null;
  tags: TagDto[];
  onRefreshAll: () => Promise<void>;
  onTagCreated: (tag: TagDto) => void;
}

type WizardStep =
  | "start-idle"
  | "start-type"
  | "start-location"
  | "start-symptoms"
  | "start-wellbeing"
  | "start-note"
  | "start-influences"
  | "menu"
  | "reading"
  | "meds"
  | "end-simple"
  | "end-intensity"
  | "end-reasons"
  | "end-confirm";

/** Number of guided steps in the start flow (type → location → symptoms → well-being → note → influences). */
const START_STEPS = 6;

/** Quick time anchors so reported medication/help can be back-dated. */
const TIME_OFFSETS: Array<{ minutes: number; de: string; en: string }> = [
  { minutes: 0, de: "Jetzt", en: "Now" },
  { minutes: 15, de: "vor 15 Min", en: "15 min ago" },
  { minutes: 30, de: "vor 30 Min", en: "30 min ago" },
  { minutes: 60, de: "vor 1 Std", en: "1 h ago" },
  { minutes: 120, de: "vor 2 Std", en: "2 h ago" },
];

/**
 * Simple view: a guided, step-by-step wizard covering the whole headache
 * lifecycle (start → during → end). It writes to exactly the same API endpoints
 * and tables as the advanced/pro views, so no data is lost when switching modes.
 */
export function SimpleWizard({
  user,
  activeEpisode,
  tags,
  onRefreshAll,
  onTagCreated,
}: SimpleWizardProps) {
  const { tr, locale } = useI18n();

  const [step, setStep] = useState<WizardStep>(activeEpisode ? "menu" : "start-idle");
  const [intensity, setIntensity] = useState(5);
  const [headacheType, setHeadacheType] = useState<HeadacheType>("headache");
  const [regionLevels, setRegionLevels] = useState<Record<string, number>>({});
  const [startSymptoms, setStartSymptoms] = useState<string[]>([]);
  const [startImpairment, setStartImpairment] = useState<ImpairmentLevel | null>(null);
  const [startNotes, setStartNotes] = useState("");
  const [startInfluences, setStartInfluences] = useState<SelectedTagItem[]>([]);
  const [selectedTags, setSelectedTags] = useState<SelectedTagItem[]>([]);
  const [endTags, setEndTags] = useState<SelectedTagItem[]>([]);
  const [endIntensity, setEndIntensity] = useState(0);
  const [occurredOffset, setOccurredOffset] = useState(0);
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

  // Keep the wizard on the right stage as the active episode appears/disappears.
  useEffect(() => {
    setStep((prev) => {
      if (activeEpisode && prev.startsWith("start")) return "menu";
      if (!activeEpisode && !prev.startsWith("start")) return "start-idle";
      return prev;
    });
  }, [activeEpisode?.id]);

  // Sync slider & head areas with the latest reading of the active episode.
  const activeReadingCount = activeEpisode?.readings.length ?? 0;
  const activeUpdatedAt = activeEpisode?.updatedAt ?? "";
  useEffect(() => {
    if (!activeEpisode) return;
    const latest = activeEpisode.readings[activeEpisode.readings.length - 1];
    const latestWithRegions =
      [...activeEpisode.readings]
        .reverse()
        .find((r) => Object.keys(r.regionLevels || {}).length > 0) ?? null;
    setIntensity(latest ? latest.intensity : activeEpisode.peakIntensity);
    const syncedLevels =
      latest && Object.keys(latest.regionLevels || {}).length > 0
        ? latest.regionLevels
        : latestWithRegions?.regionLevels ?? activeEpisode.regionLevels ?? {};
    setRegionLevels({ ...syncedLevels });
    setHeadacheType(normalizeHeadacheType(activeEpisode.headacheType));
    setSelectedTags([]);
  }, [activeEpisode?.id, activeReadingCount, activeUpdatedAt]);

  // Live duration timer while an episode is active.
  useEffect(() => {
    if (!activeEpisode) return;
    const timer = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [activeEpisode]);

  // Weather preview (GPS or default location).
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
      const qs = loc ? `?lat=${loc.latitude}&lon=${loc.longitude}` : "";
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

  // When enabled, pre-select the most frequent & most recently used tags as soon
  // as a tag step is opened (the patient can deselect any of them).
  const prefillTagsEnabled = user.preferences?.prefillTags === true;
  useEffect(() => {
    if (!prefillTagsEnabled) return;
    if (step === "start-influences") {
      setStartInfluences((prev) =>
        prev.length > 0
          ? prev
          : buildPrefilledTagSelection(tags, ["nutrition", "medication", "trigger"])
      );
    } else if (step === "meds") {
      setSelectedTags((prev) =>
        prev.length > 0 ? prev : buildPrefilledTagSelection(tags)
      );
    } else if (step === "end-reasons") {
      setEndTags((prev) =>
        prev.length > 0
          ? prev
          : buildPrefilledTagSelection(tags, ["medication", "relief", "nutrition", "trigger"])
      );
    }
  }, [step, prefillTagsEnabled, tags]);

  function showFeedback(msg: string) {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  }

  async function resolveLatestCoords() {
    const fresh = await requestBrowserLocation(5000, true);
    if (fresh) {
      setCoords(fresh);
      setGpsStatus("ready");
      return fresh;
    }
    return coords;
  }

  function handleRegionLevelsChange(next: Record<string, number>) {
    setRegionLevels(next);
    const vals = Object.values(next);
    if (vals.length > 0) setIntensity(Math.max(...vals));
  }

  function resetStartFlow() {
    setStartSymptoms([]);
    setStartImpairment(null);
    setStartNotes("");
    setStartInfluences([]);
    setRegionLevels({});
    setIntensity(5);
    setHeadacheType("headache");
  }

  // Abort the current step via the header X and return to the safe entry point.
  function handleWizardCancel() {
    if (step.startsWith("start")) {
      resetStartFlow();
      setStep("start-idle");
      return;
    }
    if (step === "meds") setSelectedTags([]);
    if (step.startsWith("end")) {
      setEndTags([]);
      setEndIntensity(0);
    }
    setStep(activeEpisode ? "menu" : "start-idle");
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
          symptoms: startSymptoms,
          impairment: startImpairment,
          notes: startNotes.trim() || null,
          latitude: loc?.latitude ?? null,
          longitude: loc?.longitude ?? null,
          elevationM: loc?.altitude ?? null,
          events: startInfluences.map((s) => ({
            tagId: s.tagId,
            category: s.category,
            label: s.label,
            dosage: s.dosage,
          })),
        }),
      });
      if (res.ok) {
        resetStartFlow();
        await onRefreshAll();
        showFeedback(tr("Kopfschmerz gestartet.", "Headache started."));
      } else {
        const data = await res.json().catch(() => ({}));
        showFeedback(data.error || tr("Start fehlgeschlagen.", "Start failed."));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveReading() {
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
        setStep("menu");
        await onRefreshAll();
        showFeedback(tr("Messpunkt gespeichert.", "Reading saved."));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveMeds() {
    if (!activeEpisode || selectedTags.length === 0) return;
    setBusy(true);
    try {
      const occurredAt = new Date(Date.now() - occurredOffset * 60000).toISOString();
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          episodeId: activeEpisode.id,
          items: selectedTags.map((s) => ({
            tagId: s.tagId,
            category: s.category,
            label: s.label,
            dosage: s.dosage,
            occurredAt,
          })),
        }),
      });
      if (res.ok) {
        const count = selectedTags.length;
        setSelectedTags([]);
        setOccurredOffset(0);
        setStep("menu");
        await onRefreshAll();
        showFeedback(
          tr(`${count} Eintrag(e) gespeichert.`, `${count} entry/entries saved.`)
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
      if (endTags.length > 0) {
        await fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            episodeId: activeEpisode.id,
            items: endTags.map((s) => ({
              tagId: s.tagId,
              category: s.category,
              label: s.label,
              dosage: s.dosage,
            })),
          }),
        }).catch(() => {});
      }
      const res = await fetch(`/api/episodes/${activeEpisode.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "stop",
          finalIntensity: endIntensity,
          latitude: loc?.latitude ?? null,
          longitude: loc?.longitude ?? null,
          elevationM: loc?.altitude ?? null,
        }),
      });
      if (res.ok) {
        setEndTags([]);
        setEndIntensity(0);
        setRegionLevels({});
        setIntensity(5);
        setHeadacheType("headache");
        await onRefreshAll();
        showFeedback(tr("Kopfschmerz beendet.", "Headache ended."));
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

  const weatherBlock = liveWeather ? (
    <WeatherBadge weather={liveWeather} />
  ) : (
    <div className="card-elevated px-3.5 py-2.5 text-xs text-[var(--text-muted)] flex items-center gap-1.5">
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
    </div>
  );

  const headacheTypePicker = (
    <div className="flex flex-wrap gap-1.5">
      {HEADACHE_TYPES.map((ht) => {
        const active = headacheType === ht.id;
        return (
          <button
            key={ht.id}
            type="button"
            onClick={() => setHeadacheType(ht.id)}
            aria-pressed={active}
            className={`rounded-full px-3.5 py-2 text-sm font-semibold border transition ${
              active
                ? "text-white shadow-sm"
                : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
            style={active ? { backgroundColor: ht.color, borderColor: ht.color } : undefined}
          >
            {getHeadacheTypeLoc(ht.id, locale).shortLabel}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="flex flex-col gap-4 w-full min-w-0 max-w-xl mx-auto">
      {feedback && (
        <div
          role="status"
          className="rounded-xl px-4 py-3 text-sm font-medium bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* IDLE: single big start button */}
      {step === "start-idle" && (
        <>
          <div className="flex items-start gap-2">
            <div className="flex-1 min-w-0">{weatherBlock}</div>
            <ViewHelpButton view="now" className="mt-1" />
          </div>
          <section className="card p-6 flex flex-col items-center gap-4 text-center">
            <div className="w-16 h-16 rounded-full bg-orange-500/15 border border-orange-500/40 flex items-center justify-center">
              <Activity className="w-8 h-8 text-orange-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold">
                {tr("Kopfschmerz starten", "Start headache")}
              </h2>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                {tr(
                  "Geführt in mehreren Schritten – jeder Zusatzschritt ist optional und überspringbar. Zeit, Standort & Wetter werden automatisch gespeichert.",
                  "Guided in several steps – every extra step is optional and skippable. Time, location & weather are recorded automatically."
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep("start-type")}
              className="w-full rounded-2xl px-6 py-5 font-bold text-lg bg-gradient-to-r from-orange-500 to-rose-500 hover:opacity-95 text-white shadow-lg shadow-rose-500/25 transition flex items-center justify-center gap-3"
            >
              <Play className="w-6 h-6 fill-current" />
              <span>{tr("Jetzt starten", "Start now")}</span>
            </button>
          </section>
        </>
      )}

      {/* START FLOW: 1/6 type */}
      {step === "start-type" && (
        <WizardShell
          title={tr("Was für ein Kopfschmerz?", "What kind of headache?")}
          subtitle={tr(
            "Wenn du unsicher bist, lass einfach „Kopfschmerz“ stehen.",
            "If unsure, just keep “Headache”."
          )}
          icon={<Activity className="w-5 h-5 text-orange-400" />}
          progress={{ current: 1, total: START_STEPS }}
          onBack={() => setStep("start-idle")}
          onCancel={handleWizardCancel}
          onNext={() => setStep("start-location")}
          nextLabel={tr("Weiter", "Continue")}
        >
          {headacheTypePicker}
        </WizardShell>
      )}

      {/* START FLOW: 2/6 location + intensity */}
      {step === "start-location" && (
        <WizardShell
          title={tr("Wo tut es weh und wie stark?", "Where does it hurt and how strong?")}
          subtitle={tr(
            "Tippe die Bereiche am Kopf an – die Stärke 0–10 stellst du darunter ein.",
            "Tap the areas on the head – set the intensity 0–10 below."
          )}
          icon={<MapPin className="w-5 h-5 text-orange-400" />}
          progress={{ current: 2, total: START_STEPS }}
          onBack={() => setStep("start-type")}
          onCancel={handleWizardCancel}
          onNext={() => setStep("start-symptoms")}
          nextLabel={tr("Weiter", "Continue")}
        >
          <HeadMap
            regionLevels={regionLevels}
            onChangeRegionLevels={handleRegionLevelsChange}
            defaultLevel={intensity}
          />
          <div className="pt-2 border-t border-[var(--border)]">
            <PainSlider value={Math.max(1, intensity)} onChange={setIntensity} min={1} max={10} />
          </div>
        </WizardShell>
      )}

      {/* START FLOW: 3/6 symptoms (type-adaptive) */}
      {step === "start-symptoms" && (
        <WizardShell
          title={tr("Zusatzangaben zur Episode", "Extra details for this episode")}
          subtitle={tr(
            "Optional: Die für diesen Kopfschmerztyp typischen Angaben stehen oben.",
            "Optional: the details typical for this headache type are shown first."
          )}
          icon={<Activity className="w-5 h-5 text-orange-400" />}
          progress={{ current: 3, total: START_STEPS }}
          onBack={() => setStep("start-location")}
          onCancel={handleWizardCancel}
          onNext={() => setStep("start-wellbeing")}
          onSkip={() => setStep("start-wellbeing")}
          nextLabel={tr("Weiter", "Continue")}
        >
          <SymptomsSelector
            symptoms={startSymptoms}
            onChangeSymptoms={setStartSymptoms}
            impairment={startImpairment}
            onChangeImpairment={setStartImpairment}
            headacheType={headacheType}
            groups={["quality", "associated", "aura", "autonomic"]}
            compact
          />
        </WizardShell>
      )}

      {/* START FLOW: 4/6 well-being */}
      {step === "start-wellbeing" && (
        <WizardShell
          title={tr("Wie fühlst du dich gerade?", "How do you feel right now?")}
          subtitle={tr(
            "Optional: körperlicher & emotionaler Zustand (z. B. Stress, Schlaf, Anstrengung).",
            "Optional: physical & emotional state (e.g. stress, sleep, exertion)."
          )}
          icon={<Smile className="w-5 h-5 text-orange-400" />}
          progress={{ current: 4, total: START_STEPS }}
          onBack={() => setStep("start-symptoms")}
          onCancel={handleWizardCancel}
          onNext={() => setStep("start-note")}
          onSkip={() => setStep("start-note")}
          nextLabel={tr("Weiter", "Continue")}
        >
          <SymptomsSelector
            symptoms={startSymptoms}
            onChangeSymptoms={setStartSymptoms}
            impairment={startImpairment}
            onChangeImpairment={setStartImpairment}
            groups={["wellbeing"]}
            showImpairment={false}
            compact
          />
        </WizardShell>
      )}

      {/* START FLOW: 5/6 note */}
      {step === "start-note" && (
        <WizardShell
          title={tr("Notiz", "Note")}
          subtitle={tr(
            "Optional: alles, was dir noch wichtig ist.",
            "Optional: anything else that matters to you."
          )}
          icon={<NotebookPen className="w-5 h-5 text-orange-400" />}
          progress={{ current: 5, total: START_STEPS }}
          onBack={() => setStep("start-wellbeing")}
          onCancel={handleWizardCancel}
          onNext={() => setStep("start-influences")}
          onSkip={() => setStep("start-influences")}
          nextLabel={tr("Weiter", "Continue")}
        >
          <textarea
            rows={4}
            value={startNotes}
            onChange={(e) => setStartNotes(e.target.value)}
            placeholder={tr(
              "z. B. pochend, Lichtempfindlichkeit, Aura…",
              "e.g. throbbing, light sensitivity, aura…"
            )}
            className="w-full rounded-xl px-3 py-2 text-sm bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)] resize-none"
          />
        </WizardShell>
      )}

      {/* START FLOW: 6/6 influences (food / medication / triggers) */}
      {step === "start-influences" && (
        <WizardShell
          title={tr("Gegessen, Medikamente, Einflüsse", "Food, medication, influences")}
          subtitle={tr(
            "Optional: Was war beteiligt? (Ernährung, Medikamente, mögliche Auslöser)",
            "Optional: what was involved? (nutrition, medication, possible triggers)"
          )}
          icon={<Utensils className="w-5 h-5 text-orange-400" />}
          progress={{ current: 6, total: START_STEPS }}
          onBack={() => setStep("start-note")}
          onCancel={handleWizardCancel}
          onNext={handleStartEpisode}
          onSkip={handleStartEpisode}
          nextLabel={tr("Kopfschmerz starten", "Start headache")}
          nextBusy={busy}
        >
          <TagMultiSelect
            tags={tags}
            selected={startInfluences}
            onChange={setStartInfluences}
            onTagCreated={onTagCreated}
            categories={["nutrition", "medication", "trigger"]}
          />
        </WizardShell>
      )}

      {/* DURING: action menu */}
      {step === "menu" && activeEpisode && (
        <>
          <section className="card p-5 border-orange-500/50 bg-gradient-to-br from-orange-500/10 via-[var(--surface)] to-[var(--surface)] flex flex-col gap-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-400">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse" />
              {tr("Kopfschmerz aktiv", "Headache active")}
            </div>
            <div className="text-2xl font-bold flex items-center gap-2">
              <Clock className="w-5 h-5 text-orange-400" />
              <span>{formatDurationLoc(activeDurationMinutes, locale)}</span>
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {tr("Art:", "Type:")}{" "}
              {getHeadacheTypeLoc(headacheType, locale).shortLabel} ·{" "}
              {tr("Aktuell:", "Current:")}{" "}
              <strong style={{ color: getPainLevelInfoLoc(activeEpisode.latestIntensity, locale).color }}>
                {activeEpisode.latestIntensity}/10 (
                {getPainLevelInfoLoc(activeEpisode.latestIntensity, locale).label})
              </strong>
            </div>
          </section>

          <section className="card p-5 flex flex-col gap-3">
            <h2 className="text-lg font-bold">
              {tr("Was möchtest du eintragen?", "What would you like to log?")}
            </h2>
            <p className="text-xs text-[var(--text-muted)] -mt-1">
              {tr(
                "Wähle eine Aktion – du kannst jederzeit weitere Einträge hinzufügen.",
                "Pick an action – you can add more entries at any time."
              )}
            </p>

            <button
              type="button"
              onClick={() => setStep("reading")}
              className="w-full rounded-2xl px-5 py-4 font-semibold text-left bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] transition flex items-center gap-3"
            >
              <Activity className="w-6 h-6 text-orange-400 shrink-0" />
              <span className="flex-1">
                <span className="block text-base font-bold">
                  {tr("Stärke erfassen", "Record intensity")}
                </span>
                <span className="block text-xs text-[var(--text-muted)]">
                  {tr("Neuen Messpunkt mit Schmerzstärke speichern", "Save a new reading with pain level")}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStep("meds")}
              className="w-full rounded-2xl px-5 py-4 font-semibold text-left bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] transition flex items-center gap-3"
            >
              <Pill className="w-6 h-6 text-sky-400 shrink-0" />
              <span className="flex-1">
                <span className="block text-base font-bold">
                  {tr("Medikament oder Hilfe eintragen", "Log medication or help")}
                </span>
                <span className="block text-xs text-[var(--text-muted)]">
                  {tr("Mit Zeitpunkt – auch rückwirkend für die letzten Stunden", "With time – also retroactively for the last hours")}
                </span>
              </span>
            </button>

            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setStep("end-simple")}
                className="w-full rounded-2xl px-5 py-4 font-semibold text-left bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 transition flex items-center gap-3"
              >
                <Square className="w-6 h-6 text-emerald-300 fill-current shrink-0" />
                <span className="flex-1">
                  <span className="block text-base font-bold text-emerald-200">
                    {tr("Einfach beenden", "Simply end")}
                  </span>
                  <span className="block text-xs text-emerald-200/70">
                    {tr("Nur Endstärke – in einem Schritt fertig", "Just final intensity – done in one step")}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStep("end-intensity")}
                className="w-full rounded-2xl px-5 py-4 font-semibold text-left bg-[var(--surface-elevated)] border border-emerald-500/40 hover:border-emerald-400 transition flex items-center gap-3"
              >
                <HeartHandshake className="w-6 h-6 text-emerald-300 shrink-0" />
                <span className="flex-1">
                  <span className="block text-base font-bold">
                    {tr("Beenden + Details", "End + details")}
                  </span>
                  <span className="block text-xs text-[var(--text-muted)]">
                    {tr("Was hat geholfen oder es beendet?", "What helped or ended it?")}
                  </span>
                </span>
              </button>
            </div>

            {(activeEpisode.readings.length > 0 || activeEpisode.events.length > 0) && (
              <div className="pt-3 mt-1 border-t border-[var(--border)] flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[var(--text-muted)] font-medium">
                  {tr("Bisheriger Verlauf:", "Previous course:")}
                </span>
                {activeEpisode.readings.map((r) => (
                  <span
                    key={r.id}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs border font-medium"
                    style={{
                      backgroundColor: `${getPainLevelInfoLoc(r.intensity, locale).color}22`,
                      borderColor: `${getPainLevelInfoLoc(r.intensity, locale).color}70`,
                    }}
                  >
                    {formatTimeLoc(r.recordedAt, locale)} · <strong>{r.intensity}/10</strong>
                  </span>
                ))}
                {activeEpisode.events.map((ev) => (
                  <span
                    key={ev.id}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs bg-sky-500/15 border border-sky-500/40 text-sky-300"
                  >
                    {formatTimeLoc(ev.occurredAt, locale)} · {ev.label}
                    {ev.dosage ? ` (${ev.dosage})` : ""}
                  </span>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* DURING: reading */}
      {step === "reading" && activeEpisode && (
        <WizardShell
          title={tr("Wie stark ist es jetzt?", "How strong is it now?")}
          subtitle={tr(
            "Passe die Stärke an und speichere einen neuen Messpunkt.",
            "Adjust the intensity and save a new reading."
          )}
          icon={<Activity className="w-5 h-5 text-orange-400" />}
          onBack={() => setStep("menu")}
          onCancel={handleWizardCancel}
          onNext={handleSaveReading}
          nextLabel={tr("Messpunkt speichern", "Save reading")}
          nextBusy={busy}
        >
          <PainSlider value={intensity} onChange={setIntensity} min={0} max={10} />
          <div className="pt-2 border-t border-[var(--border)]">
            <p className="text-xs font-semibold text-[var(--text-muted)] mb-2">
              {tr("Kopfbereich anpassen (optional)", "Adjust head area (optional)")}
            </p>
            <HeadMap
              regionLevels={regionLevels}
              onChangeRegionLevels={handleRegionLevelsChange}
              defaultLevel={intensity}
            />
          </div>
        </WizardShell>
      )}

      {/* DURING: medication / help */}
      {step === "meds" && activeEpisode && (
        <WizardShell
          title={tr("Medikament oder Hilfe", "Medication or help")}
          subtitle={tr(
            "Wähle aus, was du genommen oder getan hast, und wann.",
            "Select what you took or did, and when."
          )}
          icon={<Pill className="w-5 h-5 text-sky-400" />}
          onBack={() => setStep("menu")}
          onCancel={handleWizardCancel}
          onNext={handleSaveMeds}
          nextDisabled={selectedTags.length === 0}
          nextLabel={
            selectedTags.length > 0
              ? tr(`${selectedTags.length} Eintrag(e) speichern`, `Save ${selectedTags.length} entry/entries`)
              : tr("Speichern", "Save")
          }
          nextBusy={busy}
        >
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              {tr("Zeitpunkt", "Time")}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TIME_OFFSETS.map((off) => {
                const active = occurredOffset === off.minutes;
                return (
                  <button
                    key={off.minutes}
                    type="button"
                    onClick={() => setOccurredOffset(off.minutes)}
                    aria-pressed={active}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium border transition ${
                      active
                        ? "bg-[var(--brand-soft)] border-[var(--brand)] text-[var(--text)]"
                        : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {tr(off.de, off.en)}
                  </button>
                );
              })}
            </div>
          </div>
          <TagMultiSelect
            tags={tags}
            selected={selectedTags}
            onChange={setSelectedTags}
            onTagCreated={onTagCreated}
          />
        </WizardShell>
      )}

      {/* END (simple): just final intensity, one step */}
      {step === "end-simple" && activeEpisode && (
        <WizardShell
          title={tr("Einfach beenden", "Simply end")}
          subtitle={tr(
            "0 = keine Schmerzen. Danach ist der Kopfschmerz abgeschlossen.",
            "0 = no pain. The headache is then closed."
          )}
          icon={<Square className="w-5 h-5 text-emerald-300" />}
          onBack={() => setStep("menu")}
          onCancel={handleWizardCancel}
          onNext={handleStopEpisode}
          nextLabel={tr("Jetzt beenden", "End now")}
          nextBusy={busy}
        >
          <PainSlider value={endIntensity} onChange={setEndIntensity} min={0} max={10} />
        </WizardShell>
      )}

      {/* END (details): intensity */}
      {step === "end-intensity" && activeEpisode && (
        <WizardShell
          title={tr("Wie stark sind die Schmerzen jetzt?", "How strong is the pain now?")}
          subtitle={tr(
            "0 = keine Schmerzen. So wird der Abschlusswert gespeichert.",
            "0 = no pain. This value is saved as the final reading."
          )}
          icon={<Square className="w-5 h-5 text-emerald-300" />}
          progress={{ current: 1, total: 3 }}
          onBack={() => setStep("menu")}
          onCancel={handleWizardCancel}
          onNext={() => setStep("end-reasons")}
          nextLabel={tr("Weiter", "Continue")}
        >
          <PainSlider value={endIntensity} onChange={setEndIntensity} min={0} max={10} />
        </WizardShell>
      )}

      {/* END (details): causes / what helped */}
      {step === "end-reasons" && activeEpisode && (
        <WizardShell
          title={tr("Was hat geholfen oder es beendet?", "What helped or ended it?")}
          subtitle={tr(
            "Optional: Medikament, Ablenkung, Ruhe, Schlaf, Kälte/Wärme …",
            "Optional: medication, distraction, rest, sleep, cold/heat …"
          )}
          icon={<HeartHandshake className="w-5 h-5 text-emerald-300" />}
          progress={{ current: 2, total: 3 }}
          onBack={() => setStep("end-intensity")}
          onCancel={handleWizardCancel}
          onNext={() => setStep("end-confirm")}
          onSkip={() => {
            setEndTags([]);
            setStep("end-confirm");
          }}
          nextLabel={tr("Weiter", "Continue")}
        >
          <TagMultiSelect
            tags={tags}
            selected={endTags}
            onChange={setEndTags}
            onTagCreated={onTagCreated}
            categories={["medication", "relief", "nutrition", "trigger"]}
          />
        </WizardShell>
      )}

      {/* END (details): confirm */}
      {step === "end-confirm" && activeEpisode && (
        <WizardShell
          title={tr("Kopfschmerz beenden?", "End headache?")}
          icon={<Ban className="w-5 h-5 text-emerald-300" />}
          progress={{ current: 3, total: 3 }}
          onBack={() => setStep("end-reasons")}
          onCancel={handleWizardCancel}
          onNext={handleStopEpisode}
          nextLabel={tr("Jetzt beenden", "End now")}
          nextBusy={busy}
        >
          <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] p-4 flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">
                {tr("Dauer", "Duration")}
              </span>
              <strong>{formatDurationLoc(activeDurationMinutes, locale)}</strong>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">
                {tr("Endstärke", "End intensity")}
              </span>
              <strong style={{ color: getPainLevelInfoLoc(endIntensity, locale).color }}>
                {endIntensity}/10
              </strong>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-[var(--text-muted)]">
                {tr("Notiert", "Logged")}
              </span>
              <span className="text-right">
                {endTags.length > 0
                  ? endTags.map((s) => s.label).join(", ")
                  : tr("–", "–")}
              </span>
            </div>
          </div>
        </WizardShell>
      )}
    </div>
  );
}
