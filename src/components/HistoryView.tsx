"use client";

import { useState } from "react";
import {
  useTranslations,
  useI18n,
  formatDateTimeLoc,
  formatDurationLoc,
  formatTimeLoc,
  getHeadRegionLabelLoc,
  getHeadacheTypeLoc,
  getImpairmentLabelLoc,
  getPainLevelInfoLoc,
  getSymptomLabelLoc,
  translateTagNameLoc,
} from "@/lib/i18n";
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
  localDateTimeInputToIso,
  requestBrowserLocation,
  toLocalDateTimeInputValue,
} from "@/lib/client-types";
import {
  getPainLevelInfo,
  HEADACHE_TYPES,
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
  /** Pre-select frequent & recently used tags in the smart entry assistant. */
  prefillTags?: boolean;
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
  prefillTags = false,
}: HistoryViewProps) {
  const { t } = useTranslations();
  const { tr, locale } = useI18n();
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
              ? t("history.diaryTitle")
              : t("history.title")}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {historyMode === "diary"
              ? t("history.diaryDesc")
              : t("history.historyDesc")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openRetroDialog()}
            className="rounded-xl px-4 py-2.5 text-xs font-semibold bg-[var(--brand)] text-slate-950 hover:opacity-95 transition flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{t("history.addAttack")}</span>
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
          prefillTags={prefillTags}
        />
      )}

      {/* Klassische Episoden-Liste (Standard oder wenn im Tagebuch „Liste“ gewählt ist) */}
      {showClassicList && (
        <>
          {episodes.length === 0 ? (
        <div className="card p-8 text-center text-sm text-[var(--text-muted)]">
          {t("history.noEpisodesFound")}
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
                        <span>{formatDateTimeLoc(ep.startedAt, locale)}</span>
                        {(() => {
                          const ht = getHeadacheTypeLoc(normalizeHeadacheType(ep.headacheType), locale);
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
                            {t("history.ongoing")}
                          </span>
                        ) : (
                          <span className="text-xs font-normal text-[var(--text-muted)] flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDurationLoc(ep.durationMinutes, locale)}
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
                              {formatTimeLoc(r.recordedAt, locale)} ({r.intensity})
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
                      aria-label={t("history.edit")}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteEpisode(ep.id)}
                      className="rounded-lg p-2 text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 transition"
                      aria-label={t("history.delete")}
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
                        <span>{getHeadRegionLabelLoc(reg, locale)}</span>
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
                        {getImpairmentLabelLoc(ep.impairment, locale)}
                      </span>
                    )}
                    {(ep.symptoms ?? []).map((symId) => (
                      <span
                        key={symId}
                        className="rounded-full px-2.5 py-0.5 text-[11px] bg-violet-500/15 border border-violet-400/35 text-violet-200"
                      >
                        {getSymptomLabelLoc(symId, locale)}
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
                        <span>{formatTimeLoc(ev.occurredAt, locale)}</span>
                        <strong>{translateTagNameLoc(ev.label, locale)}</strong>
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
                {tr("Eigenständige Begleitinfos (erscheinen ebenfalls im Zeitstrahl)", "Standalone context entries (also shown in the timeline)")}
              </h3>
              <div className="card divide-y divide-[var(--border)]">
                {standaloneEvents.slice(0, 20).map((ev) => (
                  <div
                    key={ev.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[var(--text-muted)]">
                        {formatDateTimeLoc(ev.occurredAt, locale)}
                      </span>
                      <span className="font-semibold">{translateTagNameLoc(ev.label, locale)}</span>
                      {ev.dosage && <span className="opacity-75">({ev.dosage})</span>}
                      {ev.notes && <span className="text-[var(--text-muted)]">– {ev.notes}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteEvent(ev.id)}
                      className="p-1 text-[var(--text-muted)] hover:text-red-400"
                      aria-label={tr("Begleitinfo löschen", "Delete context entry")}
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
                {tr("Beginn", "Start")}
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
                {tr("Ende (leer = läuft noch)", "End (empty = still ongoing)")}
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
            <span className="text-xs text-[var(--text-muted)]">{tr("Kopfschmerzart", "Headache type")}</span>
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
                    {getHeadacheTypeLoc(ht.id, locale).shortLabel}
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
            label={tr("Schmerzstärke (NRS 1–10)", "Pain intensity (NRS 1–10)")}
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
              headacheType={retroHeadacheType}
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
              {tr("Notizen", "Notes")}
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
            <span>{tr("Aktuellen GPS-Standort für diesen Nachtrag verwenden (sonst Standard-Ort)", "Use current GPS location for this entry (otherwise default location)")}</span>
          </label>

          <p className="text-[11px] text-[var(--text-muted)]">
            {tr("Historisches Wetter & Meereshöhen-Luftdruck werden automatisch für den angegebenen Zeitraum nachgeladen.", "Historical weather & altitude-adjusted air pressure are loaded automatically for the specified period.")}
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
        title={tr("Episode bearbeiten & ergänzen", "Edit & complete episode")}
      >
        {editingEp && (
          <div className="flex flex-col gap-5">
            {/* Zeitraum, Kopfbereiche & Notiz */}
            <div className="flex flex-col gap-3">
              <div className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    {tr("Schmerzbereich & Level am Kopf (Bereich anklicken für Slider)", "Pain region & level on the head (click a region for the slider)")}
                  </span>
                  {Object.keys(editRegionLevels).length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEditRegionLevels({})}
                      className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
                    >
                      {tr("Zurücksetzen", "Reset")}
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
                <span className="text-xs text-[var(--text-muted)]">{tr("Kopfschmerzart", "Headache type")}</span>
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
                        {getHeadacheTypeLoc(ht.id, locale).shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    {tr("Startzeit", "Start time")}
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
                    {tr("Endzeit (leer = aktiv)", "End time (empty = active)")}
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
                  headacheType={editHeadacheType}
                  compact
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">
                  {tr("Notizen", "Notes")}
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
                <span>{tr("Gespeicherten GPS-Standort mit aktuellem GPS überschreiben", "Overwrite stored GPS location with current GPS")}</span>
              </label>

              <button
                type="button"
                disabled={saving}
                onClick={handleSaveEpisodeMeta}
                className="self-end rounded-xl px-3.5 py-2 text-xs font-semibold bg-[var(--brand)] text-slate-950 disabled:opacity-50"
              >
                {saving ? tr("Speichere…", "Saving…") : tr("Bereiche, Symptome, Zeiten & Notiz speichern", "Save regions, symptoms, times & note")}
              </button>
            </div>

            {/* Verlaufspunkte */}
            <div className="pt-4 border-t border-[var(--border)] flex flex-col gap-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {tr("Schmerzverlauf (Messpunkte)", "Pain progression (readings)")}
              </h2>
              <div className="flex flex-col gap-1.5">
                {editingEp.readings.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-[var(--surface-elevated)]"
                  >
                    <span>
                      {formatDateTimeLoc(r.recordedAt, locale)} ·{" "}
                      <strong>
                        {r.intensity}/10 ({getPainLevelInfoLoc(r.intensity, locale).label})
                      </strong>
                      {r.regions.length > 0 && (
                        <span className="text-[var(--text-muted)]">
                          {" "}
                          ·{" "}
                          {r.regions
                            .map((id) => {
                              const name = getHeadRegionLabelLoc(id, locale);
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
                        aria-label={tr("Messpunkt löschen", "Delete reading")}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-2.5">
                <span className="text-xs font-semibold">
                  {tr("Zwischen-Level nachtragen (z. B. nach Medikament)", "Add intermediate level (e.g. after medication)")}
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
                  label={tr("Level zu diesem Zeitpunkt", "Level at this time")}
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
                  {tr("Messpunkt hinzufügen", "Add reading")}
                </button>
              </div>
            </div>

            {/* Nachträgliche Medikamente, Hilfen & Auslöser */}
            <div className="pt-4 border-t border-[var(--border)] flex flex-col gap-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {tr("Medikamente, Hilfen & Auslöser dieser Episode", "Medication, remedies & triggers of this episode")}
              </h2>
              {editingEp.events.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {editingEp.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-[var(--surface-elevated)]"
                    >
                      <span>
                        {formatTimeLoc(ev.occurredAt, locale)} · <strong>{translateTagNameLoc(ev.label, locale)}</strong>
                        {ev.dosage ? ` (${ev.dosage})` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev.id)}
                        className="text-[var(--text-muted)] hover:text-red-400"
                        aria-label={tr("Eintrag löschen", "Delete entry")}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{tr("Nachträglich hinzufügen", "Add afterwards")}</span>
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
                    {tr("Auswahl zur Episode speichern", "Save selection to episode")}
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
