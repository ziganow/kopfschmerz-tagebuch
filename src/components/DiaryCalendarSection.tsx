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
import { classifyMedicationMoh, normalizeHeadacheType } from "@/lib/constants";
import {
  formatDurationLoc,
  formatTimeLoc,
  getHeadacheTypeLoc,
  getHeadRegionLabelLoc,
  getImpairmentLabelLoc,
  getPainLevelInfoLoc,
  getSymptomLabelLoc,
  useI18n,
  type Locale,
} from "@/lib/i18n";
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
  /** Pre-select frequent & recently used tags in the smart entry assistant. */
  prefillTags?: boolean;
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

/** Locale-aware weekday name (index 0 = Monday … 6 = Sunday). */
function weekdayName(
  locale: Locale,
  index: number,
  width: "short" | "long"
): string {
  // 2024-01-01 is a Monday.
  return new Date(2024, 0, 1 + index, 12, 0, 0).toLocaleDateString(
    locale === "en" ? "en-GB" : "de-DE",
    { weekday: width }
  );
}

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
  const dow = (d.getDay() + 6) % 7; // Mon=0 .. Sun=6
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

function formatDayHeading(dateKey: string, locale: Locale): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString(locale === "en" ? "en-GB" : "de-DE", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatShortDay(dateKey: string, locale: Locale): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString(locale === "en" ? "en-GB" : "de-DE", {
    day: "2-digit",
    month: "2-digit",
  });
}

function formatMonthTitle(
  year: number,
  monthIndex: number,
  locale: Locale
): string {
  return new Date(year, monthIndex, 15).toLocaleDateString(
    locale === "en" ? "en-GB" : "de-DE",
    {
      month: "long",
      year: "numeric",
    }
  );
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
  prefillTags = false,
}: DiaryCalendarSectionProps) {
  const { tr, locale } = useI18n();
  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const currentHalfSlot = now.getHours() * 2 + (now.getMinutes() >= 30 ? 1 : 0);

  const weekdayShort = Array.from({ length: 7 }, (_, i) =>
    weekdayName(locale, i, "short")
  );

  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [showFull24h, setShowFull24h] = useState(false);
  const [focusedSlotIdx, setFocusedSlotIdx] = useState<number | null>(null);
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>(() => ({
    year: now.getFullYear(),
    month: now.getMonth(),
  }));
  const [yearCursor, setYearCursor] = useState<number>(() => now.getFullYear());

  // Smart, minimal entry assistant (opens via double-click on a 30-min row or day)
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

  // Index all episodes & context info by local calendar day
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

  // 30-minute slots for the 2-column day calendar (left 06:00–14:30 | right 15:00–23:30 or 24h)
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
      // Classic calendar-pedia sheet: 06:00–14:30 (18 slots) | 15:00–23:30 (18 slots)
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

  // Monthly grid (Mon..Sun)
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

  // Weekly grid (left Mon–Wed | right Thu–Sun)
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
      list.push({ dateKey: k, weekdayLong: weekdayName(locale, i, "long"), bucket: b });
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
  }, [selectedDateKey, dayMap, locale]);

  // Yearly grid (12 mini-months for yearCursor)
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

      const name = new Date(yearCursor, m, 15).toLocaleDateString(
        locale === "en" ? "en-GB" : "de-DE",
        {
          month: "long",
        }
      );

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
  }, [yearCursor, dayMap, locale]);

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
    const peakInfo = getPainLevelInfoLoc(ep.peakIntensity, locale);
    const isOngoing = !ep.endedAt;
    return (
      <article
        key={ep.id}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onEditEpisode(ep);
        }}
        title={tr("Doppelklick zum Bearbeiten", "Double-click to edit")}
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
                  {formatTimeLoc(ep.startedAt, locale)}
                  {ep.endedAt ? `–${formatTimeLoc(ep.endedAt, locale)}` : ""}
                </span>
                {(() => {
                  const ht = getHeadacheTypeLoc(
                    normalizeHeadacheType(ep.headacheType),
                    locale
                  );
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
                    {tr("Aktiv", "Active")}
                  </span>
                ) : (
                  <span className="text-[11px] font-normal text-[var(--text-muted)] inline-flex items-center gap-0.5">
                    <Clock className="w-3 h-3" />
                    {formatDurationLoc(ep.durationMinutes, locale)}
                  </span>
                )}
              </div>
              {ep.allRegions.length > 0 && (
                <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                  {ep.allRegions
                    .map((id) => {
                      const lbl = getHeadRegionLabelLoc(id, locale);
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
              aria-label={tr("Episode bearbeiten", "Edit episode")}
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteEpisode(ep.id)}
              className="rounded-lg p-1 text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10"
              aria-label={tr("Episode löschen", "Delete episode")}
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
                {getImpairmentLabelLoc(ep.impairment, locale)}
              </span>
            )}
            {(ep.symptoms ?? []).slice(0, compact ? 2 : 5).map((symId) => (
              <span
                key={symId}
                className="rounded-full px-2 py-0.2 text-[10px] bg-violet-500/15 border border-violet-400/35 text-violet-200"
              >
                {getSymptomLabelLoc(symId, locale)}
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
    const painInfo = pain > 0 ? getPainLevelInfoLoc(pain, locale) : null;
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
                {formatShortDay(wd.dateKey, locale)}
              </span>
            </button>
            {isToday && (
              <span className="rounded-full px-1.5 py-0.2 text-[9px] font-bold bg-[var(--brand)] text-slate-950 uppercase">
                {tr("Heute", "Today")}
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
            <span>{tr("Neu", "New")}</span>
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
                    {formatTimeLoc(ev.occurredAt, locale)}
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
                  aria-label={tr("Eintrag löschen", "Delete entry")}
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
            <span>{tr("Doppelklick zum Eintragen", "Double-click to add")}</span>
          </button>
        )}
      </section>
    );
  }

  // Order: day · week · month · year (+ list)
  const SUB_VIEWS: Array<{ id: DiarySubView; label: string; icon: React.ReactNode }> = [
    { id: "day", label: tr("Tag", "Day"), icon: <CalendarClock className="w-3.5 h-3.5" /> },
    { id: "week", label: tr("Woche", "Week"), icon: <CalendarRange className="w-3.5 h-3.5" /> },
    { id: "month", label: tr("Monat", "Month"), icon: <Calendar className="w-3.5 h-3.5" /> },
    { id: "year", label: tr("Jahr", "Year"), icon: <CalendarDays className="w-3.5 h-3.5" /> },
    { id: "list", label: tr("Liste", "List"), icon: <List className="w-3.5 h-3.5" /> },
  ];

  const leftPageDays = weekDays.slice(0, 3); // Mon–Wed
  const rightPageDays = weekDays.slice(3, 7); // Thu–Sun

  return (
    <div className="flex flex-col gap-3.5">
      {/* Calm sub-view switcher: Day | Week | Month | Year | List */}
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

      {/* DAY VIEW: CLASSIC 2-COLUMN DAY CALENDAR IN 30-MINUTE GRID */}
      {subView === "day" && (
        <div className="card p-4 sm:p-5 flex flex-col gap-4">
          {/* Plain calendar-sheet header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedDateKey(addDays(selectedDateKey, -1));
                  setFocusedSlotIdx(null);
                }}
                aria-label={tr("Vorheriger Tag", "Previous day")}
                className="rounded-lg p-1.5 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div>
                <h3 className="text-base sm:text-lg font-bold leading-tight">
                  {tr("Tageskalender", "Day calendar")} · {formatDayHeading(selectedDateKey, locale)}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {(selectedDayBucket?.episodes.length ?? 0) === 0
                    ? tr("Doppelklick auf eine Uhrzeit zum Eintragen", "Double-click a time to add an entry")
                    : tr(
                        `${selectedDayBucket?.episodes.length} Attacke(n) · Max ${selectedDayBucket?.maxPain}/10 · Doppelklick für neuen Eintrag`,
                        `${selectedDayBucket?.episodes.length} attack(s) · Max ${selectedDayBucket?.maxPain}/10 · Double-click for a new entry`
                      )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedDateKey(addDays(selectedDateKey, 1));
                  setFocusedSlotIdx(null);
                }}
                aria-label={tr("Nächster Tag", "Next day")}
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
                  {tr("Heute", "Today")}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowFull24h((v) => !v)}
                className="rounded-lg px-2.5 py-1 text-[11px] font-medium bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                {showFull24h ? "06:00–23:30" : tr("24 Std", "24 h")}
              </button>
            </div>
          </div>

          {/* 2-column ruled sheet (left 06:00–14:30 | right 15:00–23:30) */}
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
                      {/* Plain time on the left, like on the calendar sheet */}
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

                      {/* Right writing row (empty except for entries or a targeted +) */}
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
                                {formatTimeLoc(ev.occurredAt, locale)}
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
                              aria-label={tr("Eintrag löschen", "Delete entry")}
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
                              aria-label={tr(`Um ${timeLabel} Uhr eintragen`, `Add at ${timeLabel}`)}
                              className={`rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--brand)] hover:bg-[var(--brand-soft)] inline-flex items-center gap-1 transition ${
                                isFocused
                                  ? "opacity-100 bg-[var(--brand-soft)]"
                                  : "opacity-0 group-hover:opacity-100"
                              }`}
                            >
                              <Plus className="w-3 h-3" />
                              <span>{tr("Eintragen", "Add")}</span>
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

      {/* WEEK VIEW AS AN OPEN BOOK DOUBLE PAGE (LEFT MON–WED | RIGHT THU–SUN) */}
      {subView === "week" && (
        <div className="flex flex-col gap-3">
          <div className="card p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDateKey(addDays(selectedDateKey, -7))}
                aria-label={tr("Vorherige Woche", "Previous week")}
                className="rounded-lg p-2 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div>
                <div className="text-sm font-bold">
                  {tr(`KW ${weekNumber}`, `Week ${weekNumber}`)} · {formatShortDay(weekDays[0].dateKey, locale)} –{" "}
                  {formatShortDay(weekDays[6].dateKey, locale)}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {tr(
                    `${weekStats.headacheDays} KS-Tage · ${weekStats.acuteMedDays} Akutmed.-Tage · ${weekStats.episodeCount} Attacke(n)`,
                    `${weekStats.headacheDays} headache days · ${weekStats.acuteMedDays} acute med days · ${weekStats.episodeCount} attack(s)`
                  )}
                  {weekStats.episodeCount > 0 ? tr(` · Ø ${weekStats.avgPeak}/10`, ` · avg ${weekStats.avgPeak}/10`) : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDateKey(addDays(selectedDateKey, 7))}
                aria-label={tr("Nächste Woche", "Next week")}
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
              {tr("Diese Woche", "This week")}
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

      {/* MONTH VIEW (DMKG CALENDAR) */}
      {subView === "month" && (
        <section className="card p-3.5 sm:p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label={tr("Vorheriger Monat", "Previous month")}
              className="rounded-lg p-2 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold capitalize">
                {formatMonthTitle(monthCursor.year, monthCursor.month, locale)}
              </h3>
              <button
                type="button"
                onClick={jumpToToday}
                className="rounded-lg px-2 py-0.5 text-[11px] font-medium bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                {tr("Heute", "Today")}
              </button>
            </div>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label={tr("Nächster Monat", "Next month")}
              className="rounded-lg p-2 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">{tr("Kopfschmerztage", "Headache days")}</div>
              <div className="text-base font-bold">{monthStats.headacheDays}</div>
            </div>
            <div
              className={`card-elevated px-2.5 py-2 ${
                monthStats.mohWarn ? "border-amber-500/60 bg-amber-500/10" : ""
              }`}
            >
              <div className="text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-1">
                <span>{tr("Akutmed.-Tage", "Acute med days")}</span>
                {monthStats.mohWarn && (
                  <AlertTriangle className="w-3 h-3 text-amber-400" />
                )}
              </div>
              <div className="text-base font-bold">
                {monthStats.acuteMedDays}
                <span className="text-[10px] font-normal text-[var(--text-muted)] ml-1">
                  {tr(
                    `(T:${monthStats.triptanComboDays} · E:${monthStats.simpleAnalgesicDays})`,
                    `(T:${monthStats.triptanComboDays} · S:${monthStats.simpleAnalgesicDays})`
                  )}
                </span>
              </div>
            </div>
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">{tr("Attacken", "Attacks")}</div>
              <div className="text-base font-bold">{monthStats.episodeCount}</div>
            </div>
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">{tr("Ø / Max NRS", "Avg / Max NRS")}</div>
              <div className="text-base font-bold">
                {monthStats.episodeCount > 0
                  ? `${monthStats.avgPeak} / ${monthStats.maxPeak}`
                  : "–"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[var(--text-muted)]">
            {weekdayShort.map((wd) => (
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
              const painColor = pain > 0 ? getPainLevelInfoLoc(pain, locale).color : null;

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
            <span>{tr("Klick = Tagesansicht · Doppelklick = direkt eintragen", "Click = day view · Double-click = add directly")}</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
              {tr("Akutmed.", "Acute med")}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-teal-400 inline-block" />
              {tr("Prophylaxe", "Prophylaxis")}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
              {tr("Hilfe", "Relief")}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-violet-400 inline-block" />
              {tr("Auslöser/Ern.", "Trigger/nutr.")}
            </span>
          </div>
        </section>
      )}

      {/* YEAR VIEW (12 MINI-MONTHS FOR SEASONAL & LONG-TERM PATTERNS) */}
      {subView === "year" && (
        <section className="card p-3.5 sm:p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setYearCursor((y) => y - 1)}
              aria-label={tr("Vorheriges Jahr", "Previous year")}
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
                  {tr("Aktuelles Jahr", "Current year")}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setYearCursor((y) => y + 1)}
              aria-label={tr("Nächstes Jahr", "Next year")}
              className="rounded-lg p-2 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Year overview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">{tr(`Kopfschmerztage (${yearCursor})`, `Headache days (${yearCursor})`)}</div>
              <div className="text-base font-bold">{yearStats.headacheDays}</div>
            </div>
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">{tr("Akutmed.-Tage", "Acute med days")}</div>
              <div className="text-base font-bold">{yearStats.acuteMedDays}</div>
            </div>
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">{tr("Attacken gesamt", "Attacks total")}</div>
              <div className="text-base font-bold">{yearStats.episodeCount}</div>
            </div>
            <div className="card-elevated px-2.5 py-2">
              <div className="text-[10px] text-[var(--text-muted)]">{tr("Ø / Max NRS", "Avg / Max NRS")}</div>
              <div className="text-base font-bold">
                {yearStats.episodeCount > 0
                  ? `${yearStats.avgPeak} / ${yearStats.maxPeak}`
                  : "–"}
              </div>
            </div>
          </div>

          {/* 12 mini-months (1 column mobile, 2 tablet, 3 desktop) */}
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
                      ? tr(`${m.headacheDays} KS · ${m.acuteMedDays} Med.`, `${m.headacheDays} HD · ${m.acuteMedDays} med.`)
                      : tr("schmerzfrei", "pain-free")}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-0.5 text-center text-[9px] text-[var(--text-muted)]">
                  {weekdayShort.map((wd) => (
                    <span key={wd}>{wd[0]}</span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-0.5">
                  {m.days.map((d) => {
                    if (!d.inMonth) {
                      return <div key={d.dateKey} className="aspect-square" />;
                    }
                    const painColor =
                      d.maxPain > 0 ? getPainLevelInfoLoc(d.maxPain, locale).color : null;
                    const isToday = d.dateKey === todayKey;
                    return (
                      <button
                        key={d.dateKey}
                        type="button"
                        title={tr(
                          `${formatShortDay(d.dateKey, locale)}${
                            d.maxPain > 0 ? `: Max ${d.maxPain}/10` : ": schmerzfrei"
                          }${d.hasAcuteMed ? " · Akutmed." : ""}`,
                          `${formatShortDay(d.dateKey, locale)}${
                            d.maxPain > 0 ? `: Max ${d.maxPain}/10` : ": pain-free"
                          }${d.hasAcuteMed ? " · acute med" : ""}`
                        )}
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
            <span>{tr("Klick auf Monat = Monatsansicht · Klick auf Tag = Tageskalender", "Click a month = month view · Click a day = day calendar")}</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
              {tr("Akutmedikation", "Acute medication")}
            </span>
          </div>
        </section>
      )}

      {/* SMART, MINIMAL STEP ASSISTANT */}
      <SmartDiaryEntryDialog
        open={Boolean(smartEntry)}
        dateKey={smartEntry?.dateKey ?? selectedDateKey}
        initialHour={smartEntry?.hour ?? 10}
        initialMinute={smartEntry?.minute ?? 0}
        tags={tags}
        prefillTags={prefillTags}
        onClose={() => setSmartEntry(null)}
        onSaved={onRefreshAll}
        onTagCreated={onTagCreated}
      />
    </div>
  );
}
