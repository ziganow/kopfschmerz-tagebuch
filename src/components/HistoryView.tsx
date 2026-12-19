"use client";

import { useState } from "react";
import { useTranslations, useI18n } from "@/lib/i18n";
import {
  Plus,
  Trash2,
  Edit3,
  Clock,
  Pill,
  ShieldPlus,
  HeartHandshake,
  Utensils,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import type { ContextEventDto, EpisodeDto, TagDto } from "@/lib/client-types";
import {
  formatDateTimeDe,
  formatDuration,
  formatTimeDe,
  localDateTimeInputToIso,
  requestBrowserLocation,
  toLocalDateTimeInputValue,
} from "@/lib/client-types";
import {
  CLINICAL_SYMPTOM_MAP,
  getPainLevelInfo,
  HEAD_REGION_MAP,
  HEADACHE_TYPE_MAP,
  HEADACHE_TYPES,
  IMPAIRMENT_LABELS,
  normalizeHeadacheType,
  type HeadacheType,
  type ImpairmentLevel,
} from "@/lib/constants";
import { WeatherBadge } from "./WeatherBadge";
import { NativeDialog } from "./NativeDialog";
import { HeadMap } from "./HeadMap";
import { PainSlider } from "./PainSlider";
import { SymptomsSelector } from "./SymptomsSelector";
import { TagMultiSelect, type SelectedTagItem } from "./TagMultiSelect";
import { ViewHelpButton } from "./ViewHelpButton";
import { DiaryCalendarSection } from "./DiaryCalendarSection";
import type { DiarySubView, HistoryDisplayMode } from "@/lib/preferences";

interface HistoryViewProps {
  episodes: EpisodeDto[];
  standaloneEvents: ContextEventDto[];
  tags: TagDto[];
  historyMode?: HistoryDisplayMode;
  initialDiarySubView?: DiarySubView;
  onChangeDiarySubView?: (next: DiarySubView) => void;
  onRefreshAll: () => Promise<void>;
  onTagCreated: (tag: TagDto) => void;
}

export function HistoryView({
  episodes,
  standaloneEvents,
  tags,
  historyMode = "list",
  initialDiarySubView = "day",
  onChangeDiarySubView,
  onRefreshAll,
  onTagCreated,
}: HistoryViewProps) {
  const { t } = useTranslations();
  const { tr } = useI18n();
  const [diarySubView, setDiarySubView] = useState<DiarySubView>(initialDiarySubView);
  const [retroOpen, setRetroOpen] = useState(false);
  const [editingEp, setEditingEp] = useState<EpisodeDto | null>(null);

  // Retroactive Episode form state
  const [retroStart, setRetroStart] = useState(toLocalDateTimeInputValue());
  const [retroEnd, setRetroEnd] = useState(toLocalDateTimeInputValue());
  const [retroHeadacheType, setRetroHeadacheType] = useState<HeadacheType>("headache");
  const [retroIntensity, setRetroIntensity] = useState(6);
  const [retroRegionLevels, setRetroRegionLevels] = useState<Record<string, number>>({});
  const [retroSymptoms, setRetroSymptoms] = useState<string[]>([]);
  const [retroImpairment, setRetroImpairment] = useState<ImpairmentLevel | null>(null);
  const [retroTags, setRetroTags] = useState<SelectedTagItem[]>([]);
  const [retroNotes, setRetroNotes] = useState("");
  const [retroUseCurrentGps, setRetroUseCurrentGps] = useState(false);
  const [saving, setSaving] = useState(false);

  // Edit Episode form state
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [editHeadacheType, setEditHeadacheType] = useState<HeadacheType>("headache");
  const [editNotes, setEditNotes] = useState("");
  const [editRegionLevels, setEditRegionLevels] = useState<Record<string, number>>({});
  const [editSymptoms, setEditSymptoms] = useState<string[]>([]);
  const [editImpairment, setEditImpairment] = useState<ImpairmentLevel | null>(null);
  const [editOverwriteGps, setEditOverwriteGps] = useState(false);
  const [newReadingTime, setNewReadingTime] = useState("");
  const [newReadingLevel, setNewReadingLevel] = useState(3);
  const [newReadingRegionLevels, setNewReadingRegionLevels] = useState<Record<string, number>>({});
  const [newEventTime, setNewEventTime] = useState("");
  const [newEventTags, setNewEventTags] = useState<SelectedTagItem[]>([]);

  function handleDiarySubViewChange(next: DiarySubView) {
    setDiarySubView(next);
    if (onChangeDiarySubView) onChangeDiarySubView(next);
  }

  function openRetroDialog(presetDateKey?: string) {
    if (presetDateKey) {
      setRetroStart(`${presetDateKey}T10:00`);
      setRetroEnd(`${presetDateKey}T12:00`);
    } else {
      const now = new Date();
      const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
      setRetroStart(toLocalDateTimeInputValue(twoHoursAgo.toISOString()));
      setRetroEnd(toLocalDateTimeInputValue(now.toISOString()));
    }
    setRetroHeadacheType("headache");
    setRetroIntensity(6);
    setRetroRegionLevels({});
    setRetroSymptoms([]);
    setRetroImpairment(null);
    setRetroTags([]);
    setRetroNotes("");
    setRetroUseCurrentGps(false);
    setRetroOpen(true);
  }

  function openEditDialog(ep: EpisodeDto) {
    setEditingEp(ep);
    setEditStart(toLocalDateTimeInputValue(ep.startedAt));
    setEditEnd(ep.endedAt ? toLocalDateTimeInputValue(ep.endedAt) : "");
    setEditHeadacheType(normalizeHeadacheType(ep.headacheType));
    setEditNotes(ep.notes ?? "");
    setEditRegionLevels(ep.regionLevels || {});
    setEditSymptoms(ep.symptoms ?? []);
    setEditImpairment(ep.impairment ?? null);
    setEditOverwriteGps(false);
    const mid = new Date(new Date(ep.startedAt).getTime() + 30 * 60 * 1000);
    setNewReadingTime(toLocalDateTimeInputValue(mid.toISOString()));
    setNewReadingLevel(Math.max(1, ep.latestIntensity - 2));
    setNewReadingRegionLevels({});
    setNewEventTime(toLocalDateTimeInputValue(ep.startedAt));
    setNewEventTags([]);
  }

  async function handleCreateRetro(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const loc = retroUseCurrentGps ? await requestBrowserLocation(4000, true) : null;
      const startedIso = localDateTimeInputToIso(retroStart);
      const endedIso = retroEnd ? localDateTimeInputToIso(retroEnd) : null;
      const res = await fetch("/api/episodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startedAt: startedIso,
          endedAt: endedIso,
          headacheType: retroHeadacheType,
          intensity: Math.max(1, retroIntensity),
          regions: Object.keys(retroRegionLevels),
          regionLevels: retroRegionLevels,
          symptoms: retroSymptoms,
          impairment: retroImpairment,
          latitude: loc?.latitude ?? null,
          longitude: loc?.longitude ?? null,
          elevationM: loc?.altitude ?? null,
          notes: retroNotes.trim() || null,
          events: retroTags.map((t) => ({
            tagId: t.tagId,
            category: t.category,
            label: t.label,
            dosage: t.dosage,
            occurredAt: startedIso,
          })),
        }),
      });
      if (res.ok) {
        setRetroOpen(false);
        await onRefreshAll();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEpisodeMeta() {
    if (!editingEp) return;
    setSaving(true);
    try {
      const loc = editOverwriteGps ? await requestBrowserLocation(4000, true) : null;
      const res = await fetch(`/api/episodes/${editingEp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          startedAt: localDateTimeInputToIso(editStart),
          endedAt: editEnd ? localDateTimeInputToIso(editEnd) : null,
          headacheType: editHeadacheType,
          notes: editNotes.trim() || null,
          regions: Object.keys(editRegionLevels),
          regionLevels: editRegionLevels,
          symptoms: editSymptoms,
          impairment: editImpairment,
          ...(loc
            ? {
                latitude: loc.latitude,
                longitude: loc.longitude,
                elevationM: loc.altitude ?? null,
              }
            : {}),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setEditingEp(data.episode);
        setEditRegionLevels(data.episode.regionLevels || {});
        setEditSymptoms(data.episode.symptoms ?? []);
        setEditImpairment(data.episode.impairment ?? null);
        setEditOverwriteGps(false);
        await onRefreshAll();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAddRetroReading() {
    if (!editingEp || !newReadingTime) return;
    setSaving(true);
    try {
      // Historischen Standort der Episode beibehalten statt aktuellen GPS-Standort zu überschreiben
      const refReading = editingEp.readings.find(
        (r) => r.latitude != null && r.longitude != null
      );
      const res = await fetch(`/api/episodes/${editingEp.id}/readings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recordedAt: localDateTimeInputToIso(newReadingTime),
          intensity: newReadingLevel,
          regions: Object.keys(newReadingRegionLevels),
          regionLevels: newReadingRegionLevels,
          latitude: refReading?.latitude ?? null,
          longitude: refReading?.longitude ?? null,
          elevationM: refReading?.elevationM ?? null,
          locationLabel: refReading?.locationLabel ?? null,
          fetchWeather: true,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setEditingEp(data.episode);
        setNewReadingRegionLevels({});
        await onRefreshAll();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteReading(readingId: string) {
    if (!editingEp) return;
    const res = await fetch(
      `/api/episodes/${editingEp.id}/readings?readingId=${encodeURIComponent(readingId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      const data = await res.json();
      setEditingEp(data.episode);
      await onRefreshAll();
    }
  }

  async function handleAddRetroEvents() {
    if (!editingEp || newEventTags.length === 0) return;
    setSaving(true);
    try {
      const occurredAt = localDateTimeInputToIso(newEventTime);
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          episodeId: editingEp.id,
          items: newEventTags.map((t) => ({
            tagId: t.tagId,
            category: t.category,
            label: t.label,
            dosage: t.dosage,
            occurredAt,
          })),
        }),
      });
      if (res.ok) {
        setNewEventTags([]);
        await onRefreshAll();
        const fresh = await fetch(`/api/episodes/${editingEp.id}`);
        if (fresh.ok) {
          const data = await fresh.json();
          setEditingEp(data.episode);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteEvent(eventId: string) {
    const res = await fetch(`/api/events/${eventId}`, { method: "DELETE" });
    if (res.ok) {
      await onRefreshAll();
      if (editingEp) {
        const fresh = await fetch(`/api/episodes/${editingEp.id}`);
        if (fresh.ok) {
          const data = await fresh.json();
          setEditingEp(data.episode);
        }
      }
    }
  }

  async function handleDeleteEpisode(epId: string) {
    if (!confirm(tr("Diese Kopfschmerz-Episode wirklich löschen?", "Really delete this headache episode?"))) return;
    const res = await fetch(`/api/episodes/${epId}`, { method: "DELETE" });
    if (res.ok) {
      if (editingEp?.id === epId) setEditingEp(null);
      await onRefreshAll();
    }
  }

  const showClassicList = historyMode === "list" || diarySubView === "list";

  return (
    <div className="flex flex-col gap-4 sm:gap-5 w-full min-w-0 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">
            {historyMode === "diary"
              ? "Kopfschmerz-Tagebuch"
              : "Verlauf & Nachtragen"}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {historyMode === "diary"
              ? "Monats-, Wochen-, Tages- und Listenansicht (umschaltbar in den Einstellungen)."
              : "Alle Kopfschmerz-Attacken und Begleitinfos – nachträglich anpassbar inkl. Zwischen-Level & Medikamenten."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openRetroDialog()}
            className="rounded-xl px-4 py-2.5 text-xs font-semibold bg-[var(--brand)] text-slate-950 hover:opacity-95 transition flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Attacke nachtragen</span>
          </button>
          <ViewHelpButton view="history" />
        </div>
      </div>

      {/* Optionaler Tagebuch-Kalender (wenn in Einstellungen aktiviert) */}
      {historyMode === "diary" && (
        <DiaryCalendarSection
          episodes={episodes}
          standaloneEvents={standaloneEvents}
          tags={tags}
          subView={diarySubView}
          onChangeSubView={handleDiarySubViewChange}
          onEditEpisode={openEditDialog}
          onDeleteEpisode={handleDeleteEpisode}
          onDeleteEvent={handleDeleteEvent}
          onRefreshAll={onRefreshAll}
          onTagCreated={onTagCreated}
        />
      )}

      {/* Klassische Episoden-Liste (Standard oder wenn im Tagebuch „Liste“ gewählt ist) */}
      {showClassicList && (
        <>
          {episodes.length === 0 ? (
        <div className="card p-8 text-center text-sm text-[var(--text-muted)]">
          Noch keine Kopfschmerz-Episoden erfasst. Starte unter <strong>Jetzt</strong> oder trage eine vergangene Attacke nach.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {episodes.map((ep) => {
            const peakInfo = getPainLevelInfo(ep.peakIntensity);
            const isOngoing = !ep.endedAt;
            return (
              <article key={ep.id} className="card p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className="w-11 h-11 rounded-xl flex flex-col items-center justify-center font-bold border shrink-0"
                      style={{
                        backgroundColor: `${peakInfo.color}24`,
                        borderColor: `${peakInfo.color}70`,
                        color: peakInfo.color,
                      }}
                    >
                      <span className="text-base leading-none">{ep.peakIntensity}</span>
                      <span className="text-[9px] opacity-80">/10</span>
                    </div>
                    <div>
                      <div className="font-semibold text-sm flex flex-wrap items-center gap-2">
                        <span>{formatDateTimeDe(ep.startedAt)}</span>
                        {(() => {
                          const ht = HEADACHE_TYPE_MAP[normalizeHeadacheType(ep.headacheType)];
                          return (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-bold border"
                              style={{
                                backgroundColor: `${ht.color}22`,
                                borderColor: `${ht.color}65`,
                                color: ht.color,
                              }}
                            >
                              {ht.shortLabel}
                            </span>
                          );
                        })()}
                        {isOngoing ? (
                          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-orange-500/20 text-orange-300 border border-orange-500/40">
                            Läuft noch
                          </span>
                        ) : (
                          <span className="text-xs font-normal text-[var(--text-muted)] flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDuration(ep.durationMinutes)}
                          </span>
                        )}
                      </div>

                      {/* Verlaufspunkte (z.B. 7 -> 3 -> 0) */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-xs">
                        <TrendingDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        {ep.readings.map((r, idx) => (
                          <span key={r.id} className="inline-flex items-center gap-1">
                            {idx > 0 && <span className="opacity-40">→</span>}
                            <span
                              className="rounded px-1.5 py-0.5 font-medium"
                              style={{
                                backgroundColor: `${getPainLevelInfo(r.intensity).color}20`,
                              }}
                            >
                              {formatTimeDe(r.recordedAt)} ({r.intensity})
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditDialog(ep)}
                      className="rounded-lg p-2 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] transition"
                      aria-label="Episode bearbeiten"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteEpisode(ep.id)}
                      className="rounded-lg p-2 text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 transition"
                      aria-label="Episode löschen"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Kopfbereiche (farbig + Ziffer) & Wetter */}
                <div className="flex flex-wrap items-center gap-2">
                  {ep.allRegions.map((reg) => {
                    const regLvl = ep.regionLevels?.[reg];
                    const regInfo = regLvl ? getPainLevelInfo(regLvl) : null;
                    return (
                      <span
                        key={reg}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border"
                        style={
                          regInfo
                            ? {
                                backgroundColor: `${regInfo.color}22`,
                                borderColor: `${regInfo.color}75`,
                              }
                            : {
                                backgroundColor: "var(--surface-elevated)",
                                borderColor: "var(--border)",
                              }
                        }
                      >
                        <span>{HEAD_REGION_MAP[reg]?.label ?? reg}</span>
                        {regLvl && (
                          <strong style={{ color: regInfo?.color }}>
                            {regLvl}
                          </strong>
                        )}
                      </span>
                    );
                  })}
                  {ep.startWeather && <WeatherBadge weather={ep.startWeather} compact />}
                </div>

                {/* Begleitsymptome & Alltags-Beeinträchtigung */}
                {((ep.symptoms && ep.symptoms.length > 0) || ep.impairment) && (
                  <div className="flex flex-wrap gap-1.5">
                    {ep.impairment && (
                      <span className="rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-amber-500/15 border border-amber-400/40 text-amber-200">
                        {IMPAIRMENT_LABELS[ep.impairment]}
                      </span>
                    )}
                    {(ep.symptoms ?? []).map((symId) => (
                      <span
                        key={symId}
                        className="rounded-full px-2.5 py-0.5 text-[11px] bg-violet-500/15 border border-violet-400/35 text-violet-200"
                      >
                        {CLINICAL_SYMPTOM_MAP[symId]?.label ?? symId}
                      </span>
                    ))}
                  </div>
                )}

                {/* Medikamente, Prophylaxe, Hilfen, Ernährung & Auslöser */}
                {ep.events.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ep.events.map((ev) => (
                      <span
                        key={ev.id}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs border ${
                          ev.category === "medication"
                            ? "bg-sky-500/15 border-sky-500/35 text-sky-300"
                            : ev.category === "prophylaxis"
                            ? "bg-teal-500/15 border-teal-500/35 text-teal-300"
                            : ev.category === "relief"
                            ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                            : ev.category === "nutrition"
                            ? "bg-amber-500/15 border-amber-500/35 text-amber-300"
                            : "bg-violet-500/15 border-violet-500/35 text-violet-300"
                        }`}
                      >
                        {ev.category === "medication" ? (
                          <Pill className="w-3 h-3" />
                        ) : ev.category === "prophylaxis" ? (
                          <ShieldPlus className="w-3 h-3" />
                        ) : ev.category === "relief" ? (
                          <HeartHandshake className="w-3 h-3" />
                        ) : ev.category === "nutrition" ? (
                          <Utensils className="w-3 h-3" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        <span>{formatTimeDe(ev.occurredAt)}</span>
                        <strong>{ev.label}</strong>
                        {ev.dosage && <span className="opacity-80">{ev.dosage}</span>}
                      </span>
                    ))}
                  </div>
                )}

                {ep.notes && (
                  <p className="text-xs text-[var(--text-muted)] bg-[var(--surface-elevated)] rounded-lg px-3 py-2">
                    {ep.notes}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

          {/* Eigenständige Begleitinfos (ohne direkte Episode, z.B. Vorabend Alkohol / schlecht geschlafen) */}
          {standaloneEvents.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-bold text-[var(--text-muted)]">
                Eigenständige Begleitinfos (erscheinen ebenfalls im Zeitstrahl)
              </h3>
              <div className="card divide-y divide-[var(--border)]">
                {standaloneEvents.slice(0, 20).map((ev) => (
                  <div
                    key={ev.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[var(--text-muted)]">
                        {formatDateTimeDe(ev.occurredAt)}
                      </span>
                      <span className="font-semibold">{ev.label}</span>
                      {ev.dosage && <span className="opacity-75">({ev.dosage})</span>}
                      {ev.notes && <span className="text-[var(--text-muted)]">– {ev.notes}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteEvent(ev.id)}
                      className="p-1 text-[var(--text-muted)] hover:text-red-400"
                      aria-label="Begleitinfo löschen"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* DIALOG: VERGANGENE ATTACKE NACHTRAGEN */}
      <NativeDialog
        open={retroOpen}
        onClose={() => setRetroOpen(false)}
        title={t("history.addPast")}
      >
        <form onSubmit={handleCreateRetro} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">
                Beginn
              </label>
              <input
                type="datetime-local"
                required
                value={retroStart}
                onChange={(e) => setRetroStart(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-sm bg-[var(--surface-elevated)] border border-[var(--border)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">
                Ende (leer = läuft noch)
              </label>
              <input
                type="datetime-local"
                value={retroEnd}
                onChange={(e) => setRetroEnd(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-sm bg-[var(--surface-elevated)] border border-[var(--border)]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-[var(--text-muted)]">Kopfschmerzart</span>
            <div className="flex flex-wrap gap-1.5">
              {HEADACHE_TYPES.map((ht) => {
                const active = retroHeadacheType === ht.id;
                return (
                  <button
                    key={ht.id}
                    type="button"
                    onClick={() => setRetroHeadacheType(ht.id)}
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
                    {ht.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <PainSlider
            value={Math.max(1, retroIntensity)}
            onChange={setRetroIntensity}
            min={1}
            max={10}
            label="Schmerzstärke (NRS 1–10)"
          />

          <HeadMap
            compact
            regionLevels={retroRegionLevels}
            defaultLevel={retroIntensity}
            onChangeRegionLevels={(next) => {
              setRetroRegionLevels(next);
              const vals = Object.values(next);
              if (vals.length > 0) setRetroIntensity(Math.max(...vals));
            }}
          />

          <div className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
            <SymptomsSelector
              symptoms={retroSymptoms}
              onChangeSymptoms={setRetroSymptoms}
              impairment={retroImpairment}
              onChangeImpairment={setRetroImpairment}
              compact
            />
          </div>

          <TagMultiSelect
            tags={tags}
            selected={retroTags}
            onChange={setRetroTags}
            onTagCreated={onTagCreated}
          />

          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">
              Notizen
            </label>
            <textarea
              rows={2}
              value={retroNotes}
              onChange={(e) => setRetroNotes(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-sm bg-[var(--surface-elevated)] border border-[var(--border)]"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={retroUseCurrentGps}
              onChange={(e) => setRetroUseCurrentGps(e.target.checked)}
              className="rounded"
            />
            <span>Aktuellen GPS-Standort für diesen Nachtrag verwenden (sonst Standard-Ort)</span>
          </label>

          <p className="text-[11px] text-[var(--text-muted)]">
            Historisches Wetter & Meereshöhen-Luftdruck werden automatisch für den angegebenen Zeitraum nachgeladen.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRetroOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-medium bg-[var(--surface-elevated)] border border-[var(--border)]"
            >
              {t("ui.cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl px-4 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950 disabled:opacity-50"
            >
              {saving ? t("ui.loading") : t("history.addPast")}
            </button>
          </div>
        </form>
      </NativeDialog>

      {/* DIALOG: EPISODE BEARBEITEN / ZWISCHENLEVEL & MEDIKAMENTE NACHTRAGEN */}
      <NativeDialog
        open={Boolean(editingEp)}
        onClose={() => setEditingEp(null)}
        title="Episode bearbeiten & ergänzen"
      >
        {editingEp && (
          <div className="flex flex-col gap-5">
            {/* Zeitraum, Kopfbereiche & Notiz */}
            <div className="flex flex-col gap-3">
              <div className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    Schmerzbereich & Level am Kopf (Bereich anklicken für Slider)
                  </span>
                  {Object.keys(editRegionLevels).length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEditRegionLevels({})}
                      className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
                    >
                      Zurücksetzen
                    </button>
                  )}
                </div>
                <HeadMap
                  compact
                  regionLevels={editRegionLevels}
                  defaultLevel={editingEp.peakIntensity}
                  onChangeRegionLevels={setEditRegionLevels}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-[var(--text-muted)]">Kopfschmerzart</span>
                <div className="flex flex-wrap gap-1.5">
                  {HEADACHE_TYPES.map((ht) => {
                    const active = editHeadacheType === ht.id;
                    return (
                      <button
                        key={ht.id}
                        type="button"
                        onClick={() => setEditHeadacheType(ht.id)}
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
                        {ht.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    Startzeit
                  </label>
                  <input
                    type="datetime-local"
                    value={editStart}
                    onChange={(e) => setEditStart(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    Endzeit (leer = aktiv)
                  </label>
                  <input
                    type="datetime-local"
                    value={editEnd}
                    onChange={(e) => setEditEnd(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
                  />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
                <SymptomsSelector
                  symptoms={editSymptoms}
                  onChangeSymptoms={setEditSymptoms}
                  impairment={editImpairment}
                  onChangeImpairment={setEditImpairment}
                  compact
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">
                  Notizen
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={editOverwriteGps}
                  onChange={(e) => setEditOverwriteGps(e.target.checked)}
                  className="rounded"
                />
                <span>Gespeicherten GPS-Standort mit aktuellem GPS überschreiben</span>
              </label>

              <button
                type="button"
                disabled={saving}
                onClick={handleSaveEpisodeMeta}
                className="self-end rounded-xl px-3.5 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950 disabled:opacity-50"
              >
                {saving ? "Speichere…" : "Bereiche, Symptome, Zeiten & Notiz speichern"}
              </button>
            </div>

            {/* Verlaufspunkte */}
            <div className="pt-4 border-t border-[var(--border)] flex flex-col gap-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Schmerzverlauf (Messpunkte)
              </h2>
              <div className="flex flex-col gap-1.5">
                {editingEp.readings.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-[var(--surface-elevated)]"
                  >
                    <span>
                      {formatDateTimeDe(r.recordedAt)} ·{" "}
                      <strong>
                        {r.intensity}/10 ({getPainLevelInfo(r.intensity).label})
                      </strong>
                      {r.regions.length > 0 && (
                        <span className="text-[var(--text-muted)]">
                          {" "}
                          ·{" "}
                          {r.regions
                            .map((id) => {
                              const name = HEAD_REGION_MAP[id]?.label ?? id;
                              const rl = r.regionLevels?.[id];
                              return rl ? `${name} (${rl})` : name;
                            })
                            .join(", ")}
                        </span>
                      )}
                    </span>
                    {editingEp.readings.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteReading(r.id)}
                        className="text-[var(--text-muted)] hover:text-red-400"
                        aria-label="Messpunkt löschen"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-2.5">
                <span className="text-xs font-semibold">
                  Zwischen-Level nachtragen (z. B. nach Medikament)
                </span>
                <input
                  type="datetime-local"
                  value={newReadingTime}
                  onChange={(e) => setNewReadingTime(e.target.value)}
                  className="rounded-lg px-2.5 py-1.5 text-xs bg-[var(--surface)] border border-[var(--border)]"
                />
                <PainSlider
                  value={newReadingLevel}
                  onChange={setNewReadingLevel}
                  min={0}
                  max={10}
                  label="Level zu diesem Zeitpunkt"
                />
                <HeadMap
                  compact
                  regionLevels={newReadingRegionLevels}
                  defaultLevel={Math.max(1, newReadingLevel)}
                  onChangeRegionLevels={(next) => {
                    setNewReadingRegionLevels(next);
                    const vals = Object.values(next);
                    if (vals.length > 0) setNewReadingLevel(Math.max(...vals));
                  }}
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleAddRetroReading}
                  className="self-end rounded-lg px-3 py-1.5 text-xs font-semibold bg-[var(--brand)] text-slate-950"
                >
                  Messpunkt hinzufügen
                </button>
              </div>
            </div>

            {/* Nachträgliche Medikamente, Hilfen & Auslöser */}
            <div className="pt-4 border-t border-[var(--border)] flex flex-col gap-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Medikamente, Hilfen & Auslöser dieser Episode
              </h2>
              {editingEp.events.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {editingEp.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-[var(--surface-elevated)]"
                    >
                      <span>
                        {formatTimeDe(ev.occurredAt)} · <strong>{ev.label}</strong>
                        {ev.dosage ? ` (${ev.dosage})` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev.id)}
                        className="text-[var(--text-muted)] hover:text-red-400"
                        aria-label="Eintrag löschen"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">Nachträglich hinzufügen</span>
                  <input
                    type="datetime-local"
                    value={newEventTime}
                    onChange={(e) => setNewEventTime(e.target.value)}
                    className="rounded-lg px-2 py-1 text-xs bg-[var(--surface)] border border-[var(--border)]"
                  />
                </div>
                <TagMultiSelect
                  tags={tags}
                  selected={newEventTags}
                  onChange={setNewEventTags}
                  onTagCreated={onTagCreated}
                />
                {newEventTags.length > 0 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleAddRetroEvents}
                    className="self-end rounded-lg px-3 py-1.5 text-xs font-semibold bg-[var(--brand)] text-slate-950"
                  >
                    Auswahl zur Episode speichern
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </NativeDialog>
    </div>
  );
}
