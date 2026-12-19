"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  Edit3,
  Trash2,
  Pill,
  ShieldPlus,
  HeartHandshake,
  Utensils,
  Sparkles,
  Calendar,
  CalendarRange,
  CalendarClock,
  CalendarDays,
  List,
  AlertTriangle,
  PenLine,
} from "lucide-react";
import type { ContextEventDto, EpisodeDto, TagDto } from "@/lib/client-types";
import { formatDuration, formatTimeDe } from "@/lib/client-types";
import {
  classifyMedicationMoh,
  CLINICAL_SYMPTOM_MAP,
  getPainLevelInfo,
  HEAD_REGION_MAP,
  HEADACHE_TYPE_MAP,
  IMPAIRMENT_LABELS,
  normalizeHeadacheType,
} from "@/lib/constants";
import type { DiarySubView } from "@/lib/preferences";
import { WeatherBadge } from "./WeatherBadge";
import { SmartDiaryEntryDialog } from "./SmartDiaryEntryDialog";

interface DiaryCalendarSectionProps {
  episodes: EpisodeDto[];
  standaloneEvents: ContextEventDto[];
  tags: TagDto[];
  subView: DiarySubView;
  onChangeSubView: (next: DiarySubView) => void;
  onEditEpisode: (ep: EpisodeDto) => void;
  onDeleteEpisode: (epId: string) => void;
  onDeleteEvent: (evId: string) => void;
  onRefreshAll: () => Promise<void>;
  onTagCreated: (tag: TagDto) => void;
}

interface DayBucket {
  dateKey: string;
  episodes: EpisodeDto[];
  standaloneEvents: ContextEventDto[];
  maxPain: number;
  hasAcuteMed: boolean;
  hasTriptanCombo: boolean;
  hasSimpleAnalgesic: boolean;
  hasProphylaxis: boolean;
  hasRelief: boolean;
  hasTriggerOrNutrition: boolean;
}

const WEEKDAYS_SHORT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const WEEKDAYS_LONG = [
  "Montag",
  "Dienstag",
  "Mittwoch",
  "Donnerstag",
  "Freitag",
  "Samstag",
  "Sonntag",
];

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toLocalDateKey(d);
}

function getMondayKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const dow = (d.getDay() + 6) % 7; // Mo=0 .. So=6
  d.setDate(d.getDate() - dow);
  return toLocalDateKey(d);
}

function getIsoWeekNumber(dateKey: string): number {
  const d = parseDateKey(dateKey);
  const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function formatDayHeadingDe(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString("de-DE", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatShortDayDe(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
  });
}

function formatMonthTitleDe(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 15).toLocaleDateString("de-DE", {
    month: "long",
    year: "numeric",
  });
}

function isProphylaxisEv(ev: ContextEventDto): boolean {
  if (ev.category === "prophylaxis") return true;
  if (ev.category !== "medication") return false;
  return /magnesium|riboflavin|vitamin\s*b2|coenzym\s*q10|\bq10\b/i.test(ev.label);
}

export function DiaryCalendarSection({
  episodes,
  standaloneEvents,
  tags,
  subView,
  onChangeSubView,
  onEditEpisode,
  onDeleteEpisode,
  onDeleteEvent,
  onRefreshAll,
  onTagCreated,
}: DiaryCalendarSectionProps) {
  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const currentHalfSlot = now.getHours() * 2 + (now.getMinutes() >= 30 ? 1 : 0);

  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [showFull24h, setShowFull24h] = useState(false);
  const [focusedSlotIdx, setFocusedSlotIdx] = useState<number | null>(null);
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>(() => ({
    year: now.getFullYear(),
    month: now.getMonth(),
  }));
  const [yearCursor, setYearCursor] = useState<number>(() => now.getFullYear());

  // Intelligenter, minimaler Eingabe-Assistent (öffnet per Doppelklick auf 30-Min.-Zeile oder Tag)
  const [smartEntry, setSmartEntry] = useState<{
    dateKey: string;
    hour: number;
    minute: number;
  } | null>(null);

  function openSmartEntry(dateKey: string, hour?: number, minute = 0) {
    const resolvedHour =
      hour !== undefined
        ? hour
        : dateKey === todayKey
        ? Math.max(0, new Date().getHours())
        : 10;
    setSelectedDateKey(dateKey);
    setFocusedSlotIdx(null);
    setSmartEntry({ dateKey, hour: resolvedHour, minute });
  }

  // Alle Episoden & Begleitinfos tagesgenau (lokale Kalendertage) indizieren
  const dayMap = useMemo(() => {
    const map = new Map<string, DayBucket>();
    const ensure = (key: string): DayBucket => {
      let b = map.get(key);
      if (!b) {
        b = {
          dateKey: key,
          episodes: [],
          standaloneEvents: [],
          maxPain: 0,
          hasAcuteMed: false,
          hasTriptanCombo: false,
          hasSimpleAnalgesic: false,
          hasProphylaxis: false,
          hasRelief: false,
          hasTriggerOrNutrition: false,
        };
        map.set(key, b);
      }
      return b;
    };

    const markEvent = (ev: ContextEventDto) => {
      const k = toLocalDateKey(new Date(ev.occurredAt));
      const b = ensure(k);
      if (isProphylaxisEv(ev)) {
        b.hasProphylaxis = true;
      } else if (ev.category === "medication") {
        const moh = classifyMedicationMoh(ev.label, ev.category);
        if (moh !== "non_moh") {
          b.hasAcuteMed = true;
          if (moh === "triptan_combo") b.hasTriptanCombo = true;
          else b.hasSimpleAnalgesic = true;
        }
      } else if (ev.category === "relief") {
        b.hasRelief = true;
      } else {
        b.hasTriggerOrNutrition = true;
      }
    };

    for (const ep of episodes) {
      const startKey = toLocalDateKey(new Date(ep.startedAt));
      const endKey = ep.endedAt
        ? toLocalDateKey(new Date(ep.endedAt))
        : todayKey;
      let cur = startKey;
      let guard = 0;
      while (cur <= endKey && guard < 31) {
        const b = ensure(cur);
        if (!b.episodes.some((x) => x.id === ep.id)) {
          b.episodes.push(ep);
        }
        if (ep.peakIntensity > b.maxPain) b.maxPain = ep.peakIntensity;
        if (cur === endKey) break;
        cur = addDays(cur, 1);
        guard += 1;
      }
      for (const ev of ep.events) {
        markEvent(ev);
      }
    }

    for (const ev of standaloneEvents) {
      const k = toLocalDateKey(new Date(ev.occurredAt));
      ensure(k).standaloneEvents.push(ev);
      markEvent(ev);
    }

    return map;
  }, [episodes, standaloneEvents, todayKey]);

  // 30-Minuten-Slots für den 2-Spalten-Tageskalender (links 06:00–14:30 | rechts 15:00–23:30 bzw. 24h)
  const { leftSlots, rightSlots, epsBySlot, eventsBySlot, selectedDayBucket } = useMemo(() => {
    const bucket = dayMap.get(selectedDateKey) ?? null;
    const epMap = new Map<number, EpisodeDto[]>();
    const evMap = new Map<number, ContextEventDto[]>();
    let hasNightEntry = false;

    for (const ep of bucket?.episodes ?? []) {
      const startD = new Date(ep.startedAt);
      const startKey = toLocalDateKey(startD);
      const slotIdx =
        startKey === selectedDateKey
          ? startD.getHours() * 2 + (startD.getMinutes() >= 30 ? 1 : 0)
          : 0;
      if (slotIdx < 12) hasNightEntry = true;
      const arr = epMap.get(slotIdx) ?? [];
      arr.push(ep);
      epMap.set(slotIdx, arr);
    }

    for (const ev of bucket?.standaloneEvents ?? []) {
      const d = new Date(ev.occurredAt);
      const slotIdx = d.getHours() * 2 + (d.getMinutes() >= 30 ? 1 : 0);
      if (slotIdx < 12) hasNightEntry = true;
      const arr = evMap.get(slotIdx) ?? [];
      arr.push(ev);
      evMap.set(slotIdx, arr);
    }

    const use24h = showFull24h || hasNightEntry;
    const left: number[] = [];
    const right: number[] = [];
    if (use24h) {
      // 00:00–11:30 (24 Slots) | 12:00–23:30 (24 Slots)
      for (let s = 0; s < 24; s++) left.push(s);
      for (let s = 24; s < 48; s++) right.push(s);
    } else {
      // Klassisches Kalenderpedia-Blatt: 06:00–14:30 (18 Slots) | 15:00–23:30 (18 Slots)
      for (let s = 12; s < 30; s++) left.push(s);
      for (let s = 30; s < 48; s++) right.push(s);
    }

    return {
      leftSlots: left,
      rightSlots: right,
      epsBySlot: epMap,
      eventsBySlot: evMap,
      selectedDayBucket: bucket,
    };
  }, [dayMap, selectedDateKey, showFull24h]);

  // Monatsraster (Mo..So)
  const { monthCells, monthStats } = useMemo(() => {
    const { year, month } = monthCursor;
    const firstOfMonth = new Date(year, month, 1, 12, 0, 0);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: Array<{
      dateKey: string;
      dayNum: number;
      inMonth: boolean;
      bucket: DayBucket | null;
    }> = [];

    let headacheDays = 0;
    let acuteMedDays = 0;
    let triptanComboDays = 0;
    let simpleAnalgesicDays = 0;
    const epIds = new Set<string>();
    let peakSum = 0;
    let maxPeak = 0;

    for (let i = 0; i < totalCells; i++) {
      const d = new Date(year, month, 1 - startOffset + i, 12, 0, 0);
      const key = toLocalDateKey(d);
      const inMonth = d.getMonth() === month;
      const bucket = dayMap.get(key) ?? null;
      cells.push({ dateKey: key, dayNum: d.getDate(), inMonth, bucket });

      if (inMonth && bucket) {
        if (bucket.episodes.length > 0) headacheDays += 1;
        if (bucket.hasAcuteMed) acuteMedDays += 1;
        if (bucket.hasTriptanCombo) triptanComboDays += 1;
        if (bucket.hasSimpleAnalgesic) simpleAnalgesicDays += 1;
        for (const ep of bucket.episodes) {
          if (!epIds.has(ep.id)) {
            epIds.add(ep.id);
            peakSum += ep.peakIntensity;
            if (ep.peakIntensity > maxPeak) maxPeak = ep.peakIntensity;
          }
        }
      }
    }

    const epCount = epIds.size;
    const mohWarn =
      triptanComboDays >= 10 ||
      simpleAnalgesicDays >= 15 ||
      (acuteMedDays >= 10 && triptanComboDays > 0);

    return {
      monthCells: cells,
      monthStats: {
        headacheDays,
        acuteMedDays,
        triptanComboDays,
        simpleAnalgesicDays,
        episodeCount: epCount,
        avgPeak: epCount > 0 ? Number((peakSum / epCount).toFixed(1)) : 0,
        maxPeak,
        mohWarn,
      },
    };
  }, [monthCursor, dayMap]);

  // Wochenraster (Links Mo–Mi | Rechts Do–So)
  const { weekDays, weekStats, weekNumber } = useMemo(() => {
    const monKey = getMondayKey(selectedDateKey);
    const list: Array<{
      dateKey: string;
      weekdayLong: string;
      bucket: DayBucket | null;
    }> = [];
    let headacheDays = 0;
    let acuteMedDays = 0;
    const epIds = new Set<string>();
    let peakSum = 0;

    for (let i = 0; i < 7; i++) {
      const k = addDays(monKey, i);
      const b = dayMap.get(k) ?? null;
      list.push({ dateKey: k, weekdayLong: WEEKDAYS_LONG[i], bucket: b });
      if (b) {
        if (b.episodes.length > 0) headacheDays += 1;
        if (b.hasAcuteMed) acuteMedDays += 1;
        for (const ep of b.episodes) {
          if (!epIds.has(ep.id)) {
            epIds.add(ep.id);
            peakSum += ep.peakIntensity;
          }
        }
      }
    }
    const epCount = epIds.size;
    return {
      weekDays: list,
      weekNumber: getIsoWeekNumber(monKey),
      weekStats: {
        headacheDays,
        acuteMedDays,
        episodeCount: epCount,
        avgPeak: epCount > 0 ? Number((peakSum / epCount).toFixed(1)) : 0,
      },
    };
  }, [selectedDateKey, dayMap]);

  // Jahresraster (12 Mini-Monate für yearCursor)
  const { yearMonths, yearStats } = useMemo(() => {
    const months: Array<{
      monthIndex: number;
      name: string;
      headacheDays: number;
      acuteMedDays: number;
      episodeCount: number;
      maxPain: number;
      days: Array<{
        dateKey: string;
        dayNum: number;
        inMonth: boolean;
        maxPain: number;
        hasAcuteMed: boolean;
      }>;
    }> = [];

    let totalHeadacheDays = 0;
    let totalAcuteMedDays = 0;
    const epIds = new Set<string>();
    let peakSum = 0;
    let maxPeak = 0;

    for (let m = 0; m < 12; m++) {
      const firstOfMonth = new Date(yearCursor, m, 1, 12, 0, 0);
      const daysInMonth = new Date(yearCursor, m + 1, 0).getDate();
      const startOffset = (firstOfMonth.getDay() + 6) % 7;
      const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

      const name = new Date(yearCursor, m, 15).toLocaleDateString("de-DE", {
        month: "long",
      });

      let mHeadacheDays = 0;
      let mAcuteMedDays = 0;
      const mEpIds = new Set<string>();
      let mMaxPain = 0;
      const days: Array<{
        dateKey: string;
        dayNum: number;
        inMonth: boolean;
        maxPain: number;
        hasAcuteMed: boolean;
      }> = [];

      for (let i = 0; i < totalCells; i++) {
        const d = new Date(yearCursor, m, 1 - startOffset + i, 12, 0, 0);
        const key = toLocalDateKey(d);
        const inMonth = d.getMonth() === m;
        const b = inMonth ? dayMap.get(key) ?? null : null;
        const pain = b?.maxPain ?? 0;
        const acute = Boolean(b?.hasAcuteMed);

        days.push({
          dateKey: key,
          dayNum: d.getDate(),
          inMonth,
          maxPain: pain,
          hasAcuteMed: acute,
        });

        if (inMonth && b) {
          if (b.episodes.length > 0) {
            mHeadacheDays += 1;
            totalHeadacheDays += 1;
          }
          if (acute) {
            mAcuteMedDays += 1;
            totalAcuteMedDays += 1;
          }
          if (pain > mMaxPain) mMaxPain = pain;
          for (const ep of b.episodes) {
            mEpIds.add(ep.id);
            if (!epIds.has(ep.id)) {
              epIds.add(ep.id);
              peakSum += ep.peakIntensity;
              if (ep.peakIntensity > maxPeak) maxPeak = ep.peakIntensity;
            }
          }
        }
      }

      months.push({
        monthIndex: m,
        name,
        headacheDays: mHeadacheDays,
        acuteMedDays: mAcuteMedDays,
        episodeCount: mEpIds.size,
        maxPain: mMaxPain,
        days,
      });
    }

    const totalEpisodes = epIds.size;
    return {
      yearMonths: months,
      yearStats: {
        headacheDays: totalHeadacheDays,
        acuteMedDays: totalAcuteMedDays,
        episodeCount: totalEpisodes,
        avgPeak:
          totalEpisodes > 0 ? Number((peakSum / totalEpisodes).toFixed(1)) : 0,
        maxPeak,
      },
    };
  }, [yearCursor, dayMap]);

  function shiftMonth(delta: number) {
    setMonthCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1, 12, 0, 0);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  function jumpToToday() {
    const d = new Date();
    setSelectedDateKey(todayKey);
    setMonthCursor({ year: d.getFullYear(), month: d.getMonth() });
    setYearCursor(d.getFullYear());
  }

  function renderEpisodeCard(ep: EpisodeDto, compact = false) {
    const peakInfo = getPainLevelInfo(ep.peakIntensity);
    const isOngoing = !ep.endedAt;
    return (
      <article
        key={ep.id}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onEditEpisode(ep);
        }}
        title="Doppelklick zum Bearbeiten"
        className={`rounded-xl ${
          compact ? "p-2.5" : "p-3"
        } bg-[var(--surface-elevated)]/90 border border-[var(--border)] hover:border-[var(--brand)]/60 transition flex flex-col gap-1.5 cursor-pointer`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-8 h-8 rounded-lg flex flex-col items-center justify-center font-bold border shrink-0"
              style={{
                backgroundColor: `${peakInfo.color}24`,
                borderColor: `${peakInfo.color}70`,
                color: peakInfo.color,
              }}
            >
              <span className="text-xs leading-none">{ep.peakIntensity}</span>
              <span className="text-[8px] opacity-80">/10</span>
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-xs flex flex-wrap items-center gap-1.5">
                <span>
                  {formatTimeDe(ep.startedAt)}
                  {ep.endedAt ? `–${formatTimeDe(ep.endedAt)}` : ""}
                </span>
                {(() => {
                  const ht = HEADACHE_TYPE_MAP[normalizeHeadacheType(ep.headacheType)];
                  return (
                    <span
                      className="rounded-full px-1.5 py-0.2 text-[10px] font-bold border"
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
                  <span className="rounded-full px-1.5 py-0.2 text-[10px] font-bold bg-orange-500/20 text-orange-300 border border-orange-500/40">
                    Aktiv
                  </span>
                ) : (
                  <span className="text-[11px] font-normal text-[var(--text-muted)] inline-flex items-center gap-0.5">
                    <Clock className="w-3 h-3" />
                    {formatDuration(ep.durationMinutes)}
                  </span>
                )}
              </div>
              {ep.allRegions.length > 0 && (
                <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                  {ep.allRegions
                    .map((id) => {
                      const lbl = HEAD_REGION_MAP[id]?.label ?? id;
                      const rl = ep.regionLevels?.[id];
                      return rl ? `${lbl} (${rl})` : lbl;
                    })
                    .join(", ")}
                </div>
              )}
            </div>
          </div>

          <div
            className="flex items-center gap-0.5 shrink-0"
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => onEditEpisode(ep)}
              className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)]"
              aria-label="Episode bearbeiten"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteEpisode(ep.id)}
              className="rounded-lg p-1 text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10"
              aria-label="Episode löschen"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {(ep.events.length > 0 ||
          (ep.symptoms && ep.symptoms.length > 0) ||
          ep.impairment ||
          (!compact && ep.startWeather)) && (
          <div className="flex flex-wrap items-center gap-1">
            {ep.impairment && (
              <span className="rounded-full px-2 py-0.2 text-[10px] font-medium bg-amber-500/15 border border-amber-400/40 text-amber-200">
                {IMPAIRMENT_LABELS[ep.impairment]}
              </span>
            )}
            {(ep.symptoms ?? []).slice(0, compact ? 2 : 5).map((symId) => (
              <span
                key={symId}
                className="rounded-full px-2 py-0.2 text-[10px] bg-violet-500/15 border border-violet-400/35 text-violet-200"
              >
                {CLINICAL_SYMPTOM_MAP[symId]?.label ?? symId}
              </span>
            ))}
            {ep.events.map((ev) => (
              <span
                key={ev.id}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.2 text-[10px] border ${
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
                  <Pill className="w-2.5 h-2.5" />
                ) : ev.category === "prophylaxis" ? (
                  <ShieldPlus className="w-2.5 h-2.5" />
                ) : ev.category === "relief" ? (
                  <HeartHandshake className="w-2.5 h-2.5" />
                ) : ev.category === "nutrition" ? (
                  <Utensils className="w-2.5 h-2.5" />
                ) : (
                  <Sparkles className="w-2.5 h-2.5" />
                )}
                <strong>{ev.label}</strong>
                {ev.dosage && <span className="opacity-80">{ev.dosage}</span>}
              </span>
            ))}
            {!compact && ep.startWeather && (
              <WeatherBadge weather={ep.startWeather} compact />
            )}
          </div>
        )}

        {ep.notes && (
          <p className="text-[11px] text-[var(--text-muted)] bg-[var(--surface)] rounded-lg px-2 py-1">
            {ep.notes}
          </p>
        )}
      </article>
    );
  }

  function renderBookDaySlot(wd: (typeof weekDays)[number]) {
    const isToday = wd.dateKey === todayKey;
    const pain = wd.bucket?.maxPain ?? 0;
    const painInfo = pain > 0 ? getPainLevelInfo(pain) : null;
    const eps = wd.bucket?.episodes ?? [];
    const standalones = wd.bucket?.standaloneEvents ?? [];

    return (
      <section
        key={wd.dateKey}
        onDoubleClick={() => openSmartEntry(wd.dateKey)}
        className={`flex-1 min-h-[120px] p-3 flex flex-col gap-2 transition select-none ${
          isToday ? "bg-[var(--brand-soft)]/30" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border)]/70">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSelectedDateKey(wd.dateKey);
                onChangeSubView("day");
              }}
              className="flex items-center gap-1.5 text-left hover:text-[var(--brand)] transition"
            >
              <span
                className={`text-xs font-bold ${
                  isToday ? "text-[var(--brand)]" : "text-[var(--text)]"
                }`}
              >
                {wd.weekdayLong}
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                {formatShortDayDe(wd.dateKey)}
              </span>
            </button>
            {isToday && (
              <span className="rounded-full px-1.5 py-0.2 text-[9px] font-bold bg-[var(--brand)] text-slate-950 uppercase">
                Heute
              </span>
            )}
            {painInfo && (
              <span
                className="rounded-full px-1.5 py-0.2 text-[10px] font-bold border"
                style={{
                  backgroundColor: `${painInfo.color}24`,
                  borderColor: `${painInfo.color}70`,
                  color: painInfo.color,
                }}
              >
                {pain}/10
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => openSmartEntry(wd.dateKey)}
            className="rounded-lg px-2 py-1 text-[11px] font-medium bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] inline-flex items-center gap-1 shrink-0"
          >
            <PenLine className="w-3 h-3 text-[var(--brand)]" />
            <span>Neu</span>
          </button>
        </div>

        {eps.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {eps.map((ep) => renderEpisodeCard(ep, true))}
          </div>
        )}

        {standalones.length > 0 && (
          <div className="flex flex-col gap-1">
            {standalones.map((ev) => (
              <div
                key={ev.id}
                onDoubleClick={(e) => e.stopPropagation()}
                className="rounded-lg px-2.5 py-1 bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="text-[var(--text-muted)]">
                    {formatTimeDe(ev.occurredAt)}
                  </span>
                  <strong className="truncate">{ev.label}</strong>
                  {ev.dosage && <span className="opacity-75">({ev.dosage})</span>}
                  {ev.notes && (
                    <span className="text-[var(--text-muted)]">– {ev.notes}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteEvent(ev.id)}
                  className="p-0.5 text-[var(--text-muted)] hover:text-red-400 shrink-0"
                  aria-label="Eintrag löschen"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {eps.length === 0 && standalones.length === 0 && (
          <button
            type="button"
            onClick={() => openSmartEntry(wd.dateKey)}
            className="flex-1 min-h-[48px] rounded-xl border border-dashed border-[var(--border)]/70 hover:border-[var(--brand)]/60 hover:bg-[var(--surface-elevated)]/30 transition flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]/70"
          >
            <Plus className="w-3.5 h-3.5 opacity-60" />
            <span>Doppelklick zum Eintragen</span>
          </button>
        )}
      </section>
    );
  }

  // Reihenfolge: Tag · Woche · Monat · Jahr (+ Liste)
  const SUB_VIEWS: Array<{ id: DiarySubView; label: string; icon: React.ReactNode }> = [
    { id: "day", label: "Tag", icon: <CalendarClock className="w-3.5 h-3.5" /> },
    { id: "week", label: "Woche", icon: <CalendarRange className="w-3.5 h-3.5" /> },
    { id: "month", label: "Monat", icon: <Calendar className="w-3.5 h-3.5" /> },
    { id: "year", label: "Jahr", icon: <CalendarDays className="w-3.5 h-3.5" /> },
    { id: "list", label: "Liste", icon: <List className="w-3.5 h-3.5" /> },
  ];

  const leftPageDays = weekDays.slice(0, 3); // Mo–Mi
  const rightPageDays = weekDays.slice(3, 7); // Do–So

  return (
    <div className="flex flex-col gap-3.5">
      {/* Ruhiger Sub-View Switcher: Tag | Woche | Monat | Jahr | Liste */}
      <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
        {SUB_VIEWS.map((v) => {
          const active = subView === v.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => onChangeSubView(v.id)}
              aria-pressed={active}
              className={`rounded-lg py-2 px-1 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                active
                  ? "bg-[var(--brand)] text-slate-950 shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {v.icon}
              <span>{v.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAGESANSICHT: KLASSISCHER 2-SPALTEN-TAGESKALENDER IM 30-MINUTEN-RASTER */}
      {subView === "day" && (
        <div className="card p-4 sm:p-5 flex flex-col gap-4">
          {/* Schlichte Kalenderblatt-Kopfzeile */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedDateKey(addDays(selectedDateKey, -1));
                  setFocusedSlotIdx(null);
                }}
                aria-label="Vorheriger Tag"
                className="rounded-lg p-1.5 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div>
                <h3 className="text-base sm:text-lg font-bold leading-tight">
                  Tageskalender · {formatDayHeadingDe(selectedDateKey)}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {(selectedDayBucket?.episodes.length ?? 0) === 0
                    ? "Doppelklick auf eine Uhrzeit zum Eintragen"
                    : `${selectedDayBucket?.episodes.length} Attacke(n) · Max ${selectedDayBucket?.maxPain}/10 · Doppelklick für neuen Eintrag`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedDateKey(addDays(selectedDateKey, 1));
                  setFocusedSlotIdx(null);
                }}
                aria-label="Nächster Tag"
                className="rounded-lg p-1.5 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {selectedDateKey !== todayKey && (
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="rounded-lg px-2.5 py-1 text-xs font-medium bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
                >
                  Heute
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowFull24h((v) => !v)}
                className="rounded-lg px-2.5 py-1 text-[11px] font-medium bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                {showFull24h ? "06:00–23:30" : "24 Std"}
              </button>
            </div>
          </div>

          {/* 2-Spalten-Linienblatt (Links 06:00–14:30 | Rechts 15:00–23:30) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-0">
            {[leftSlots, rightSlots].map((colSlots, colIdx) => (
              <div
                key={`col-${colIdx}`}
                className="flex flex-col border-b border-[var(--text)]/40"
              >
                {colSlots.map((slotIdx) => {
                  const hour = Math.floor(slotIdx / 2);
                  const minute = slotIdx % 2 === 1 ? 30 : 0;
                  const isFullHour = minute === 0;
                  const timeLabel = `${hour}:${minute === 0 ? "00" : "30"}`;
                  const slotEps = epsBySlot.get(slotIdx) ?? [];
                  const slotEvs = eventsBySlot.get(slotIdx) ?? [];
                  const isEmpty = slotEps.length === 0 && slotEvs.length === 0;
                  const isNow =
                    selectedDateKey === todayKey && slotIdx === currentHalfSlot;
                  const isFocused = focusedSlotIdx === slotIdx;

                  return (
                    <div
                      key={slotIdx}
                      onClick={() => {
                        if (isEmpty) {
                          setFocusedSlotIdx(isFocused ? null : slotIdx);
                        }
                      }}
                      onDoubleClick={() =>
                        openSmartEntry(selectedDateKey, hour, minute)
                      }
                      className={`group flex items-start gap-2.5 min-h-[34px] py-1 px-1.5 select-none transition cursor-pointer ${
                        isFullHour
                          ? "border-t border-[var(--text)]/40"
                          : "border-t border-[var(--border)]/65"
                      } ${
                        isNow
                          ? "bg-[var(--brand-soft)]/45 border-l-2 border-l-[var(--brand)]"
                          : isFocused
                          ? "bg-[var(--surface-elevated)]/70"
                          : "hover:bg-[var(--surface-elevated)]/35"
                      }`}
                    >
                      {/* Schlichte Uhrzeit links wie auf dem Kalenderblatt */}
                      <span
                        className={`w-11 shrink-0 text-xs tabular-nums pt-0.5 ${
                          isNow
                            ? "font-bold text-[var(--brand)]"
                            : isFullHour
                            ? "font-medium text-[var(--text)]"
                            : "text-[var(--text-muted)]"
                        }`}
                      >
                        {timeLabel}
                      </span>

                      {/* Rechte Schreibzeile (komplett leer bis auf Einträge oder gezieltes +) */}
                      <div className="flex-1 min-w-0 flex flex-col gap-1">
                        {slotEps.map((ep) => renderEpisodeCard(ep, true))}

                        {slotEvs.map((ev) => (
                          <div
                            key={ev.id}
                            onClick={(e) => e.stopPropagation()}
                            onDoubleClick={(e) => e.stopPropagation()}
                            className="rounded-lg px-2 py-1 bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-between gap-2 text-[11px]"
                          >
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="text-[var(--text-muted)]">
                                {formatTimeDe(ev.occurredAt)}
                              </span>
                              <strong className="truncate">{ev.label}</strong>
                              {ev.dosage && (
                                <span className="opacity-75">({ev.dosage})</span>
                              )}
                              {ev.notes && (
                                <span className="text-[var(--text-muted)]">
                                  – {ev.notes}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteEvent(ev.id)}
                              className="p-0.5 text-[var(--text-muted)] hover:text-red-400 shrink-0"
                              aria-label="Eintrag löschen"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}

                        {isEmpty && (
                          <div className="flex items-center justify-end min-h-[22px]">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openSmartEntry(selectedDateKey, hour, minute);
                              }}
                              aria-label={`Um ${timeLabel} Uhr eintragen`}
                              className={`rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--brand)] hover:bg-[var(--brand-soft)] inline-flex items-center gap-1 transition ${
                                isFocused
                                  ? "opacity-100 bg-[var(--brand-soft)]"
                                  : "opacity-0 group-hover:opacity-100"
                              }`}
                            >
                              <Plus className="w-3 h-3" />
                              <span>Eintragen</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* WOCHENANSICHT ALS AUFGESCHLAGENE BUCH-DOPPELSEITE (LINKS MO–MI | RECHTS DO–SO) */}
      {subView === "week" && (
        <div className="flex flex-col gap-3">
          <div className="card p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDateKey(addDays(selectedDateKey, -7))}
                aria-label="Vorherige Woche"
                className="rounded-lg p-2 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div>
                <div className="text-sm font-bold">
                  KW {weekNumber} · {formatShortDayDe(weekDays[0].dateKey)} –{" "}
                  {formatShortDayDe(weekDays[6].dateKey)}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {weekStats.headacheDays} KS-Tage · {weekStats.acuteMedDays} Akutmed.-Tage ·{" "}
                  {weekStats.episodeCount} Attacke(n)
                  {weekStats.episodeCount > 0 ? ` · Ø ${weekStats.avgPeak}/10` : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDateKey(addDays(selectedDateKey, 7))}
                aria-label="Nächste Woche"
                className="rounded-lg p-2 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={jumpToToday}
              className="rounded-lg px-2.5 py-1 text-xs font-medium bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
            >
              Diese Woche
            </button>
          </div>

          <div className="card overflow-hidden grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--border)] shadow-lg">
            <div className="flex flex-col divide-y divide-[var(--border)] min-w-0">
              {leftPageDays.map((wd) => renderBookDaySlot(wd))}
            </div>
            <div className="flex flex-col divide-y divide-[var(--border)] min-w-0">
              {rightPageDays.map((wd) => renderBookDaySlot(wd))}
            </div>
          </div>
        </div>
      )}

      {/* MONATSANSICHT (DMKG-KALENDER) */}
      {subView === "month" && (
        <section className="card p-3.5 sm:p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Vorheriger Monat"
              className="rounded-lg p-2 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold capitalize">
                {formatMonthTitleDe(monthCursor.year, monthCursor.month)}
              </h3>
              <button
                type="button"
                onClick={jumpToToday}
                className="rounded-lg px-2 py-0.5 text-[11px] font-medium bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                Heute
              </button>
            </div>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Nächster Monat"
              className="rounded-lg p-2 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">Kopfschmerztage</div>
              <div className="text-base font-bold">{monthStats.headacheDays}</div>
            </div>
            <div
              className={`card-elevated px-2.5 py-2 ${
                monthStats.mohWarn ? "border-amber-500/60 bg-amber-500/10" : ""
              }`}
            >
              <div className="text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-1">
                <span>Akutmed.-Tage</span>
                {monthStats.mohWarn && (
                  <AlertTriangle className="w-3 h-3 text-amber-400" />
                )}
              </div>
              <div className="text-base font-bold">
                {monthStats.acuteMedDays}
                <span className="text-[10px] font-normal text-[var(--text-muted)] ml-1">
                  (T:{monthStats.triptanComboDays} · E:{monthStats.simpleAnalgesicDays})
                </span>
              </div>
            </div>
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">Attacken</div>
              <div className="text-base font-bold">{monthStats.episodeCount}</div>
            </div>
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">Ø / Max NRS</div>
              <div className="text-base font-bold">
                {monthStats.episodeCount > 0
                  ? `${monthStats.avgPeak} / ${monthStats.maxPeak}`
                  : "–"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[var(--text-muted)]">
            {WEEKDAYS_SHORT.map((wd) => (
              <div key={wd} className="py-0.5">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {monthCells.map((cell) => {
              const isSelected = selectedDateKey === cell.dateKey;
              const isToday = todayKey === cell.dateKey;
              const pain = cell.bucket?.maxPain ?? 0;
              const painColor = pain > 0 ? getPainLevelInfo(pain).color : null;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => {
                    setSelectedDateKey(cell.dateKey);
                    onChangeSubView("day");
                  }}
                  onDoubleClick={() => openSmartEntry(cell.dateKey)}
                  className={`min-h-[54px] sm:min-h-[66px] rounded-xl p-1.5 border flex flex-col justify-between text-left transition ${
                    !cell.inMonth ? "opacity-35" : ""
                  } ${
                    isSelected
                      ? "ring-2 ring-[var(--brand)] border-[var(--brand)]"
                      : isToday
                      ? "border-[var(--brand)]/70"
                      : "border-[var(--border)]"
                  }`}
                  style={
                    painColor
                      ? {
                          backgroundColor: `${painColor}26`,
                          borderColor: isSelected ? undefined : `${painColor}85`,
                        }
                      : { backgroundColor: "var(--surface-elevated)" }
                  }
                >
                  <div className="flex items-start justify-between gap-0.5 w-full">
                    <span
                      className={`text-[11px] font-semibold leading-none ${
                        isToday ? "text-[var(--brand)]" : "text-[var(--text)]"
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {pain > 0 && (
                      <span
                        className="rounded px-1 text-[10px] font-bold leading-tight text-slate-950"
                        style={{ backgroundColor: painColor ?? "#f97316" }}
                      >
                        {pain}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 flex-wrap min-h-[8px]">
                    {cell.bucket?.hasAcuteMed && (
                      <span className="w-2 h-2 rounded-full bg-sky-400" />
                    )}
                    {cell.bucket?.hasProphylaxis && (
                      <span className="w-2 h-2 rounded-full bg-teal-400" />
                    )}
                    {cell.bucket?.hasRelief && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    )}
                    {cell.bucket?.hasTriggerOrNutrition && (
                      <span className="w-2 h-2 rounded-full bg-violet-400" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)] pt-1">
            <span>Klick = Tagesansicht · Doppelklick = direkt eintragen</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
              Akutmed.
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-teal-400 inline-block" />
              Prophylaxe
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
              Hilfe
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-violet-400 inline-block" />
              Auslöser/Ern.
            </span>
          </div>
        </section>
      )}

      {/* JAHRESANSICHT (12 MINI-MONATE FÜR SAISON- & LANGZEITMUSTER) */}
      {subView === "year" && (
        <section className="card p-3.5 sm:p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setYearCursor((y) => y - 1)}
              aria-label="Vorheriges Jahr"
              className="rounded-lg p-2 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold">{yearCursor}</h3>
              {yearCursor !== now.getFullYear() && (
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="rounded-lg px-2 py-0.5 text-[11px] font-medium bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  Aktuelles Jahr
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setYearCursor((y) => y + 1)}
              aria-label="Nächstes Jahr"
              className="rounded-lg p-2 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Jahres-Bilanz */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">Kopfschmerztage ({yearCursor})</div>
              <div className="text-base font-bold">{yearStats.headacheDays}</div>
            </div>
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">Akutmed.-Tage</div>
              <div className="text-base font-bold">{yearStats.acuteMedDays}</div>
            </div>
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">Attacken gesamt</div>
              <div className="text-base font-bold">{yearStats.episodeCount}</div>
            </div>
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">Ø / Max NRS</div>
              <div className="text-base font-bold">
                {yearStats.episodeCount > 0
                  ? `${yearStats.avgPeak} / ${yearStats.maxPeak}`
                  : "–"}
              </div>
            </div>
          </div>

          {/* 12 Mini-Monate (1 Spalte Handy, 2 Tablet, 3 Desktop) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {yearMonths.map((m) => (
              <div
                key={m.monthIndex}
                className="rounded-xl p-2.5 bg-[var(--surface-elevated)]/65 border border-[var(--border)] flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMonthCursor({ year: yearCursor, month: m.monthIndex });
                      onChangeSubView("month");
                    }}
                    className="text-xs font-bold capitalize hover:text-[var(--brand)] transition"
                  >
                    {m.name}
                  </button>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {m.headacheDays > 0
                      ? `${m.headacheDays} KS · ${m.acuteMedDays} Med.`
                      : "schmerzfrei"}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-0.5 text-center text-[9px] text-[var(--text-muted)]">
                  {WEEKDAYS_SHORT.map((wd) => (
                    <span key={wd}>{wd[0]}</span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-0.5">
                  {m.days.map((d) => {
                    if (!d.inMonth) {
                      return <div key={d.dateKey} className="aspect-square" />;
                    }
                    const painColor =
                      d.maxPain > 0 ? getPainLevelInfo(d.maxPain).color : null;
                    const isToday = d.dateKey === todayKey;
                    return (
                      <button
                        key={d.dateKey}
                        type="button"
                        title={`${formatShortDayDe(d.dateKey)}${
                          d.maxPain > 0 ? `: Max ${d.maxPain}/10` : ": schmerzfrei"
                        }${d.hasAcuteMed ? " · Akutmed." : ""}`}
                        onClick={() => {
                          setSelectedDateKey(d.dateKey);
                          onChangeSubView("day");
                        }}
                        onDoubleClick={() => openSmartEntry(d.dateKey)}
                        className={`aspect-square rounded-[4px] text-[9px] font-medium flex items-center justify-center relative transition ${
                          isToday ? "ring-1 ring-[var(--brand)]" : ""
                        }`}
                        style={
                          painColor
                            ? {
                                backgroundColor: `${painColor}cc`,
                                color: "#0f172a",
                                fontWeight: 700,
                              }
                            : {
                                backgroundColor: "var(--surface)",
                                color: "var(--text-muted)",
                              }
                        }
                      >
                        {d.dayNum}
                        {d.hasAcuteMed && (
                          <span className="absolute bottom-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-sky-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
            <span>Klick auf Monat = Monatsansicht · Klick auf Tag = Tageskalender</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
              Akutmedikation
            </span>
          </div>
        </section>
      )}

      {/* INTELLIGENTER, MINIMALER SCHRITT-ASSISTENT */}
      <SmartDiaryEntryDialog
        open={Boolean(smartEntry)}
        dateKey={smartEntry?.dateKey ?? selectedDateKey}
        initialHour={smartEntry?.hour ?? 10}
        initialMinute={smartEntry?.minute ?? 0}
        tags={tags}
        onClose={() => setSmartEntry(null)}
        onSaved={onRefreshAll}
        onTagCreated={onTagCreated}
      />
    </div>
  );
}
