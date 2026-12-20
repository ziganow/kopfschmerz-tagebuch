"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  useTranslations,
  useI18n,
  formatDateTimeLoc,
  formatDurationLoc,
  formatMonthKeyLoc,
  formatShortDateLoc,
  formatTimeLoc,
  getHeadacheTypeLoc,
  getHeadRegionLabelLoc,
  getImpairmentLabelLoc,
  getPainLevelInfoLoc,
  getPressureSystemLabelLoc,
  getSymptomLabelLoc,
  getWeatherLabelLoc,
  translateTagNameLoc,
} from "@/lib/i18n";
import {
  ResponsiveContainer,
  ComposedChart,
  ScatterChart,
  Scatter,
  Cell,
  ZAxis,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceArea,
} from "recharts";
import {
  FileDown,
  CloudSun,
  Pill,
  Utensils,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Calendar,
  Activity,
  Clock,
  Gauge,
  MapPin,
  Mountain,
  HeartHandshake,
  ShieldPlus,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import type { EpisodeDto, TimelineAnalyticsDto } from "@/lib/client-types";
import {
  classifyPressure,
  getPainLevelInfo,
  interpretWmoCode,
  normalizeHeadacheType,
} from "@/lib/constants";
import { HeadMap } from "./HeadMap";
import { ViewHelpButton } from "./ViewHelpButton";
import { WeatherAltitudeHeatmap } from "./WeatherAltitudeHeatmap";
import { AiCausalityPanel } from "./AiCausalityPanel";
import {
  PainRegionPictogramGrid,
  PressureLabGauge,
  ProphylaxisAnalyticsPanel,
  RegionInfluenceHeatmap,
} from "./ClinicalVisuals";
import {
  DEFAULT_TIMELINE_PREFS,
  loadLocalPreferences,
  saveLocalPreferences,
  type TimelinePreferences,
} from "@/lib/preferences";
import type { DoctorSharePermissions } from "@/lib/doctor-permissions";

function GeoHeatmapLoading() {
  const { tr } = useI18n();
  return (
    <div className="h-72 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-xs text-[var(--text-muted)]">
      {tr("Lade Geo-Karte…", "Loading geo map…")}
    </div>
  );
}

const GeoHeatmap = dynamic(
  () => import("./GeoHeatmap").then((m) => m.GeoHeatmap),
  {
    ssr: false,
    loading: () => <GeoHeatmapLoading />,
  }
);

interface TimelineChartProps {
  shareToken?: string;
  patientName?: string;
  readOnly?: boolean;
  doctorPermissions?: DoctorSharePermissions;
  initialPreferences?: Partial<TimelinePreferences>;
  onSavePreferences?: (prefs: TimelinePreferences) => void;
}

interface ChartPoint {
  ts: number;
  pain: number | null;
  pressure: number | null;
  temp: number | null;
  weatherEmoji?: string;
  weatherLabel?: string;
  weatherCode?: number | null;
  eventLabels?: string[];
  episodeId?: string;
  readingId?: string;
  headacheType?: string;
}

const PRESETS = [
  { days: 1, labelDe: "24 Std", labelEn: "24 h" },
  { days: 7, labelDe: "7 Tage", labelEn: "7 days" },
  { days: 30, labelDe: "30 Tage", labelEn: "30 days" },
  { days: 90, labelDe: "90 Tage", labelEn: "90 days" },
  { days: 365, labelDe: "1 Jahr", labelEn: "1 year" },
];

function toDateInputStr(d: Date): string {
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

export function TimelineChart({
  shareToken,
  patientName,
  readOnly = false,
  doctorPermissions,
  initialPreferences,
  onSavePreferences,
}: TimelineChartProps) {
  const { t } = useTranslations();
  const { tr, locale } = useI18n();
  const storageKey = shareToken
    ? `kopf_doctor_prefs_${shareToken.slice(0, 10)}`
    : "kopf_prefs_v1";

  const resolvedInit = useMemo(() => {
    const local = loadLocalPreferences(storageKey).timeline ?? {};
    const merged: TimelinePreferences = {
      ...DEFAULT_TIMELINE_PREFS,
      ...local,
      ...(initialPreferences ?? {}),
    };
    const now = new Date();
    const fallbackFrom = new Date(
      now.getTime() - (merged.days || 30) * 24 * 60 * 60 * 1000
    );
    return {
      ...merged,
      customFrom: merged.customFrom || toDateInputStr(fallbackFrom),
      customTo: merged.customTo || toDateInputStr(now),
    };
    // Initialwert nur beim ersten Mount auflösen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [rangeMode, setRangeMode] = useState<"preset" | "custom">(
    resolvedInit.rangeMode
  );
  const [headacheTypeFilter, setHeadacheTypeFilter] = useState<
    "all" | "migraine" | "headache" | "cluster"
  >("all");
  const [days, setDays] = useState<number>(resolvedInit.days);
  const [customFrom, setCustomFrom] = useState<string>(resolvedInit.customFrom);
  const [customTo, setCustomTo] = useState<string>(resolvedInit.customTo);
  const [zoomEpisode, setZoomEpisode] = useState<EpisodeDto | null>(null);
  const [inspectedEpisodeId, setInspectedEpisodeId] = useState<string | null>(null);
  const [selectedReadingId, setSelectedReadingId] = useState<string | null>(null);
  const [activeAiReportId, setActiveAiReportId] = useState<string | null>(null);
  // Interaktiver Chart-Zoom (Drag-to-Zoom & +/-/Pan)
  const [viewDomain, setViewDomain] = useState<[number, number] | null>(null);
  const [dragStart, setDragStart] = useState<number | null>(null);
  const [dragEnd, setDragEnd] = useState<number | null>(null);
  const [data, setData] = useState<TimelineAnalyticsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Überlagerungs-Schalter & Höhenchart-Modus (persistiert)
  const [showWeather, setShowWeather] = useState(resolvedInit.showWeather);
  const [showMeds, setShowMeds] = useState(resolvedInit.showMeds);
  const [showTriggers, setShowTriggers] = useState(resolvedInit.showTriggers);
  const [altitudeChartMode, setAltitudeChartMode] = useState<"scatter" | "line">(
    resolvedInit.altitudeChartMode ?? "line"
  );
  const [patternHeatmapMode, setPatternHeatmapMode] = useState<"tracks" | "matrix">(
    resolvedInit.patternHeatmapMode ?? "tracks"
  );

  const isFirstRenderRef = useRef(true);
  useEffect(() => {
    const nextTimeline: TimelinePreferences = {
      rangeMode,
      days,
      customFrom,
      customTo,
      showWeather,
      showMeds,
      showTriggers,
      altitudeChartMode,
      patternHeatmapMode,
    };
    const existingLocal = loadLocalPreferences(storageKey);
    saveLocalPreferences(storageKey, {
      ...existingLocal,
      timeline: nextTimeline,
    });
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (!readOnly && onSavePreferences) {
      onSavePreferences(nextTimeline);
    }
  }, [
    rangeMode,
    days,
    customFrom,
    customTo,
    showWeather,
    showMeds,
    showTriggers,
    altitudeChartMode,
    patternHeatmapMode,
    storageKey,
    readOnly,
    onSavePreferences,
  ]);

  const queryRange = useMemo(() => {
    if (zoomEpisode) {
      const startMs = new Date(zoomEpisode.startedAt).getTime();
      const endMs = zoomEpisode.endedAt
        ? new Date(zoomEpisode.endedAt).getTime()
        : Date.now();
      const padBefore = 3 * 60 * 60 * 1000; // 3h vorher (Wetterabfall / Vorabend-Trigger)
      const padAfter = 2 * 60 * 60 * 1000;
      return {
        from: new Date(startMs - padBefore).toISOString(),
        to: new Date(Math.min(Date.now(), endMs + padAfter)).toISOString(),
      };
    }
    if (rangeMode === "custom" && customFrom && customTo) {
      const fromD = new Date(`${customFrom}T00:00:00`);
      const toD = new Date(`${customTo}T23:59:59`);
      if (
        !Number.isNaN(fromD.getTime()) &&
        !Number.isNaN(toD.getTime()) &&
        fromD <= toD
      ) {
        return { from: fromD.toISOString(), to: toD.toISOString() };
      }
    }
    const to = new Date();
    const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);
    return { from: from.toISOString(), to: to.toISOString() };
  }, [days, rangeMode, customFrom, customTo, zoomEpisode]);

  // Chart-Zoom zurücksetzen, wenn der übergeordnete Zeitraum geändert wird
  useEffect(() => {
    setViewDomain(null);
    setDragStart(null);
    setDragEnd(null);
  }, [queryRange.from, queryRange.to]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          from: queryRange.from,
          to: queryRange.to,
          headacheType: headacheTypeFilter,
        });
        if (shareToken) params.set("shareToken", shareToken);
        const res = await fetch(`/api/analytics/timeline?${params.toString()}`);
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error || t("timeline.loadError"));
        }
        const json = (await res.json()) as TimelineAnalyticsDto;
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : t("timeline.error"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [queryRange.from, queryRange.to, shareToken, headacheTypeFilter]);

  const { chartData, minTs, maxTs, pressureDomain, weatherStrip } = useMemo(() => {
    const startTs = new Date(queryRange.from).getTime();
    const endTs = new Date(queryRange.to).getTime();

    if (!data) {
      return {
        chartData: [] as ChartPoint[],
        minTs: startTs,
        maxTs: endTs,
        pressureDomain: [990, 1035] as [number, number],
        weatherStrip: [] as Array<{
          ts: number;
          emoji: string;
          temp: number | null;
          pressure: number | null;
          label: string;
          code: number | null;
        }>,
      };
    }

    const pointMap = new Map<number, ChartPoint>();
    const ensure = (ts: number): ChartPoint => {
      let p = pointMap.get(ts);
      if (!p) {
        p = { ts, pain: null, pressure: null, temp: null };
        pointMap.set(ts, p);
      }
      return p;
    };

    // Basis-Anker am Anfang & Ende
    ensure(startTs).pain = 0;
    ensure(endTs).pain = 0;

    // 1) Stündliche Wetter-/Luftdruck-Serie
    let minP = Infinity;
    let maxP = -Infinity;
    const hourlyStep =
      data.weatherHourly.length > 180
        ? Math.ceil(data.weatherHourly.length / 180)
        : 1;

    for (let i = 0; i < data.weatherHourly.length; i += hourlyStep) {
      const w = data.weatherHourly[i];
      const ts = new Date(w.hourIso).getTime();
      const pt = ensure(ts);
      pt.pressure = w.pressureHpa;
      pt.temp = w.temperatureC;
      const wmo = interpretWmoCode(w.weatherCode);
      pt.weatherEmoji = wmo.emoji;
      pt.weatherLabel = w.conditionLabel || wmo.label;
      pt.weatherCode = w.weatherCode;
      if (w.pressureHpa != null) {
        minP = Math.min(minP, w.pressureHpa);
        maxP = Math.max(maxP, w.pressureHpa);
      }
    }

    // 2) Schmerz-Episoden & Verlaufspunkte (mit sauberen 0-Kanten unmittelbar vor/nach der Episode)
    for (const ep of data.episodes) {
      const epStartTs = new Date(ep.startedAt).getTime();
      if (epStartTs - 60_000 >= startTs) {
        const pre = ensure(epStartTs - 60_000);
        if (pre.pain === null) pre.pain = 0;
      }

      for (const r of ep.readings) {
        const ts = new Date(r.recordedAt).getTime();
        const pt = ensure(ts);
        pt.pain = r.intensity;
        pt.episodeId = ep.id;
        pt.readingId = r.id;
        pt.headacheType = ep.headacheType ?? "headache";
        if (r.weather?.pressureHpa != null) {
          pt.pressure = r.weather.pressureHpa;
          pt.temp = r.weather.temperatureC;
          const wmo = interpretWmoCode(r.weather.weatherCode);
          pt.weatherEmoji = wmo.emoji;
          pt.weatherLabel = r.weather.conditionLabel || wmo.label;
          pt.weatherCode = r.weather.weatherCode;
          minP = Math.min(minP, r.weather.pressureHpa);
          maxP = Math.max(maxP, r.weather.pressureHpa);
        }
      }

      if (ep.endedAt) {
        const epEndTs = new Date(ep.endedAt).getTime();
        ensure(epEndTs).pain = 0;
        if (epEndTs + 60_000 <= endTs) {
          const post = ensure(epEndTs + 60_000);
          if (post.pain === null) post.pain = 0;
        }
      } else {
        // Laufende Episode bis jetzt fortführen
        const lastR = ep.readings[ep.readings.length - 1];
        if (lastR) {
          ensure(Math.min(endTs, Date.now())).pain = lastR.intensity;
        }
      }
    }

    const sorted = Array.from(pointMap.values()).sort((a, b) => a.ts - b.ts);

    // Schmerz-Werte außerhalb von Episoden auf 0 auffüllen, damit Area sauber am Boden liegt
    const epIntervals = data.episodes.map((ep) => ({
      start: new Date(ep.startedAt).getTime(),
      end: ep.endedAt ? new Date(ep.endedAt).getTime() : Date.now(),
    }));
    for (const pt of sorted) {
      if (pt.pain === null) {
        const insideEp = epIntervals.some(
          (iv) => pt.ts >= iv.start && pt.ts <= iv.end
        );
        if (!insideEp) pt.pain = 0;
      }
    }

    // Kompakte Wetter-Symbol-Leiste (max 10 gleichmäßige Symbole über den Zeitraum)
    const strip: Array<{
      ts: number;
      emoji: string;
      temp: number | null;
      pressure: number | null;
      label: string;
      code: number | null;
    }> = [];
    if (data.weatherHourly.length > 0) {
      const targetSlots = 8;
      const step = Math.max(1, Math.floor(data.weatherHourly.length / targetSlots));
      for (let i = 0; i < data.weatherHourly.length; i += step) {
        const w = data.weatherHourly[i];
        const wmo = interpretWmoCode(w.weatherCode);
        strip.push({
          ts: new Date(w.hourIso).getTime(),
          emoji: wmo.emoji,
          temp: w.temperatureC,
          pressure: w.pressureHpa,
          label: w.conditionLabel || wmo.label,
          code: w.weatherCode,
        });
        if (strip.length >= targetSlots) break;
      }
    }

    const pDomain: [number, number] =
      Number.isFinite(minP) && Number.isFinite(maxP)
        ? [Math.floor(minP - 5), Math.ceil(maxP + 5)]
        : [990, 1035];

    return {
      chartData: sorted,
      minTs: startTs,
      maxTs: endTs,
      pressureDomain: pDomain,
      weatherStrip: strip,
    };
  }, [data, queryRange.from, queryRange.to]);

  const activeMinTs = viewDomain ? viewDomain[0] : minTs;
  const activeMaxTs = viewDomain ? viewDomain[1] : maxTs;
  const isZoomed = Boolean(viewDomain);
  const activeSpanMs = Math.max(60_000, activeMaxTs - activeMinTs);
  const isShortSpan = activeSpanMs <= 48 * 60 * 60 * 1000;

  function handleZoomIn() {
    const minSpan = 15 * 60 * 1000; // Mindestens 15 Minuten
    const nextSpan = Math.max(minSpan, activeSpanMs * 0.5);
    const center = (activeMinTs + activeMaxTs) / 2;
    const nextMin = Math.max(minTs, center - nextSpan / 2);
    const nextMax = Math.min(maxTs, nextMin + nextSpan);
    setViewDomain([nextMin, nextMax]);
  }

  function handleZoomOut() {
    const fullSpan = maxTs - minTs;
    const nextSpan = activeSpanMs * 2;
    if (nextSpan >= fullSpan * 0.98) {
      setViewDomain(null);
      return;
    }
    const center = (activeMinTs + activeMaxTs) / 2;
    let nextMin = center - nextSpan / 2;
    let nextMax = center + nextSpan / 2;
    if (nextMin < minTs) {
      nextMin = minTs;
      nextMax = Math.min(maxTs, minTs + nextSpan);
    }
    if (nextMax > maxTs) {
      nextMax = maxTs;
      nextMin = Math.max(minTs, maxTs - nextSpan);
    }
    setViewDomain([nextMin, nextMax]);
  }

  function handlePan(direction: -1 | 1) {
    if (!viewDomain) return;
    const shift = activeSpanMs * 0.35 * direction;
    let nextMin = activeMinTs + shift;
    let nextMax = activeMaxTs + shift;
    if (nextMin < minTs) {
      nextMin = minTs;
      nextMax = Math.min(maxTs, minTs + activeSpanMs);
    }
    if (nextMax > maxTs) {
      nextMax = maxTs;
      nextMin = Math.max(minTs, maxTs - activeSpanMs);
    }
    setViewDomain([nextMin, nextMax]);
  }

  function selectReadingFromChart(episodeId: string, readingId: string) {
    setInspectedEpisodeId(episodeId);
    setSelectedReadingId(readingId);
  }

  function finishDragZoom() {
    if (dragStart != null && dragEnd != null) {
      const a = Math.min(dragStart, dragEnd);
      const b = Math.max(dragStart, dragEnd);
      if (b - a >= 5 * 60 * 1000) {
        setViewDomain([Math.max(minTs, a), Math.min(maxTs, b)]);
      } else {
        // Kurzer Klick statt Ziehen: nächstgelegenen Messpunkt im Chart auswählen
        const tolerance = Math.max(60_000, activeSpanMs * 0.045);
        let closest: ChartPoint | null = null;
        let bestDist = Infinity;
        for (const pt of chartData) {
          if (!pt.readingId || !pt.episodeId) continue;
          const dist = Math.abs(pt.ts - dragStart);
          if (dist < bestDist && dist <= tolerance) {
            bestDist = dist;
            closest = pt;
          }
        }
        if (closest?.episodeId && closest?.readingId) {
          selectReadingFromChart(closest.episodeId, closest.readingId);
        }
      }
    }
    setDragStart(null);
    setDragEnd(null);
  }

  const zoomedWeatherStrip = useMemo(() => {
    if (!data || data.weatherHourly.length === 0) return weatherStrip;
    if (!isZoomed) return weatherStrip;
    const inView = data.weatherHourly.filter((w) => {
      const ts = new Date(w.hourIso).getTime();
      return ts >= activeMinTs && ts <= activeMaxTs;
    });
    if (inView.length === 0) return weatherStrip;
    const targetSlots = 8;
    const step = Math.max(1, Math.floor(inView.length / targetSlots));
    const strip: Array<{
      ts: number;
      emoji: string;
      temp: number | null;
      pressure: number | null;
      label: string;
      code: number | null;
    }> = [];
    for (let i = 0; i < inView.length; i += step) {
      const w = inView[i];
      const wmo = interpretWmoCode(w.weatherCode);
      strip.push({
        ts: new Date(w.hourIso).getTime(),
        emoji: wmo.emoji,
        temp: w.temperatureC,
        pressure: w.pressureHpa,
        label: w.conditionLabel || wmo.label,
        code: w.weatherCode,
      });
      if (strip.length >= targetSlots) break;
    }
    return strip;
  }, [data, isZoomed, activeMinTs, activeMaxTs, weatherStrip]);

  const selectedEpisodeLive = useMemo(() => {
    const targetId = inspectedEpisodeId ?? zoomEpisode?.id ?? null;
    if (!targetId) return null;
    return data?.episodes.find((e) => e.id === targetId) ?? zoomEpisode ?? null;
  }, [inspectedEpisodeId, zoomEpisode, data]);

  const selectedReadingLive = useMemo(() => {
    if (!selectedEpisodeLive || !selectedReadingId) return null;
    return (
      selectedEpisodeLive.readings.find((r) => r.id === selectedReadingId) ?? null
    );
  }, [selectedEpisodeLive, selectedReadingId]);

  const displayedRegionLevels = useMemo(() => {
    if (selectedReadingLive) return selectedReadingLive.regionLevels || {};
    if (selectedEpisodeLive) return selectedEpisodeLive.regionLevels || {};
    return {};
  }, [selectedReadingLive, selectedEpisodeLive]);

  const heatmapCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of data?.stats.regionCounts ?? []) {
      map[item.regionId] = item.count;
    }
    return map;
  }, [data]);

  const altitudeScatterData = useMemo(() => {
    if (!data) return [];
    const pts: Array<{
      elevationM: number;
      intensity: number;
      location: string;
      recordedAt: string;
      pressureHpa: number | null;
      episodeId: string;
      readingId: string;
    }> = [];
    for (const ep of data.episodes) {
      for (const r of ep.readings) {
        if (r.elevationM == null || r.intensity <= 0) continue;
        pts.push({
          elevationM: Math.round(r.elevationM),
          intensity: r.intensity,
          location:
            r.locationLabel ||
            ep.startWeather?.locationLabel ||
            (r.latitude != null && r.longitude != null
              ? `${r.latitude.toFixed(2)}°, ${r.longitude.toFixed(2)}°`
              : "Unbekannt"),
          recordedAt: r.recordedAt,
          pressureHpa: r.weather?.pressureHpa ?? ep.startWeather?.pressureHpa ?? null,
          episodeId: ep.id,
          readingId: r.id,
        });
      }
    }
    return pts;
  }, [data]);

  const altitudeDomain = useMemo((): [number, number] => {
    if (altitudeScatterData.length === 0) return [0, 1000];
    const vals = altitudeScatterData.map((p) => p.elevationM);
    const minE = Math.min(...vals);
    const maxE = Math.max(...vals);
    const pad = Math.max(50, Math.round((maxE - minE) * 0.15));
    return [Math.max(0, Math.floor((minE - pad) / 25) * 25), Math.ceil((maxE + pad) / 25) * 25];
  }, [altitudeScatterData]);

  // Gruppierte, aufsteigend sortierte Höhenstufen-Linie (links = tief, rechts = hoch)
  const altitudeLineData = useMemo(() => {
    if (altitudeScatterData.length === 0) return [];
    const vals = altitudeScatterData.map((p) => p.elevationM);
    const span = Math.max(...vals) - Math.min(...vals);
    const step = span <= 120 ? 5 : span <= 600 ? 15 : 25;

    interface Bucket {
      elevSum: number;
      intensitySum: number;
      maxIntensity: number;
      minIntensity: number;
      count: number;
      locations: Set<string>;
      peakEpisodeId: string;
      peakReadingId: string;
      peakRecordedAt: string;
    }
    const buckets = new Map<number, Bucket>();
    for (const pt of altitudeScatterData) {
      const key = Math.round(pt.elevationM / step) * step;
      let b = buckets.get(key);
      if (!b) {
        b = {
          elevSum: 0,
          intensitySum: 0,
          maxIntensity: pt.intensity,
          minIntensity: pt.intensity,
          count: 0,
          locations: new Set(),
          peakEpisodeId: pt.episodeId,
          peakReadingId: pt.readingId,
          peakRecordedAt: pt.recordedAt,
        };
        buckets.set(key, b);
      }
      b.elevSum += pt.elevationM;
      b.intensitySum += pt.intensity;
      b.count += 1;
      if (pt.intensity >= b.maxIntensity) {
        b.maxIntensity = pt.intensity;
        b.peakEpisodeId = pt.episodeId;
        b.peakReadingId = pt.readingId;
        b.peakRecordedAt = pt.recordedAt;
      }
      if (pt.intensity < b.minIntensity) b.minIntensity = pt.intensity;
      if (pt.location) b.locations.add(pt.location);
    }

    return Array.from(buckets.values())
      .map((b) => ({
        elevationM: Math.round(b.elevSum / b.count),
        avgIntensity: Number((b.intensitySum / b.count).toFixed(1)),
        maxIntensity: b.maxIntensity,
        minIntensity: b.minIntensity,
        count: b.count,
        locations: Array.from(b.locations).slice(0, 3).join(", "),
        episodeId: b.peakEpisodeId,
        readingId: b.peakReadingId,
        recordedAt: b.peakRecordedAt,
      }))
      .sort((a, b) => a.elevationM - b.elevationM);
  }, [altitudeScatterData]);

  const visibleEvents = useMemo(() => {
    if (!data) return [];
    return data.events.filter((ev) => {
      const ts = new Date(ev.occurredAt).getTime();
      if (ts < activeMinTs || ts > activeMaxTs) return false;
      if (
        ev.category === "medication" ||
        ev.category === "prophylaxis" ||
        ev.category === "relief"
      ) {
        return showMeds;
      }
      return showTriggers;
    });
  }, [data, showMeds, showTriggers, activeMinTs, activeMaxTs]);

  // Kollisionsfreie Anordnung der Ereignis- & Langzeit-Prophylaxe-Marker über dem Zeitstrahl
  const positionedEventMarkers = useMemo(() => {
    interface RawMarker {
      id: string;
      ts: number;
      strokeColor: string;
      isMedical: boolean;
      isProphylaxisInjection: boolean;
      labelText: string;
    }

    const combined: RawMarker[] = [];

    // 1) Prominente Langzeit-Prophylaxe-Gaben (z. B. Aimovig-Spritzen) zuerst
    if (showMeds && data?.prophylaxis) {
      for (const plan of data.prophylaxis) {
        const isInj =
          plan.category === "cgrp_injection" || plan.category === "botox";
        for (const dose of plan.dosesInRange) {
          const ts = new Date(dose.takenAt).getTime();
          if (ts < activeMinTs || ts > activeMaxTs) continue;
          const shortPlan =
            plan.name.split("(")[0].trim().slice(0, 14);
          combined.push({
            id: `proph-dose-${dose.id}`,
            ts,
            strokeColor: "#14b8a6",
            isMedical: true,
            isProphylaxisInjection: true,
            labelText: `${isInj ? "💉" : "🛡️"} ${shortPlan}`,
          });
        }
      }
    }

    // 2) Reguläre Events (Akutmedikation, Hilfen, Ernährung, Auslöser)
    for (const ev of visibleEvents) {
      const ts = new Date(ev.occurredAt).getTime();
      if (ts < activeMinTs || ts > activeMaxTs) continue;
      const strokeColor =
        ev.category === "medication"
          ? "#38bdf8"
          : ev.category === "prophylaxis"
          ? "#2dd4bf"
          : ev.category === "relief"
          ? "#34d399"
          : "#a78bfa";
      const isMedical =
        ev.category === "medication" ||
        ev.category === "prophylaxis" ||
        ev.category === "relief";
      const icon =
        ev.category === "medication"
          ? "💊"
          : ev.category === "prophylaxis"
          ? "🛡️"
          : ev.category === "relief"
          ? "💚"
          : ev.category === "nutrition"
          ? "🍽"
          : "⚡";
      const shortName =
        translateTagNameLoc(ev.label, locale).length > 20
          ? `${translateTagNameLoc(ev.label, locale).slice(0, 19)}…`
          : translateTagNameLoc(ev.label, locale);
      combined.push({
        id: ev.id,
        ts,
        strokeColor,
        isMedical,
        isProphylaxisInjection: false,
        labelText: `${icon} ${shortName}`,
      });
    }

    const inView = combined.sort((a, b) => a.ts - b.ts).slice(0, 48);
    const showAllLabels = isShortSpan || inView.length <= 14;
    const laneEnds: number[] = [];
    const MAX_LANES = 4;

    const markers = inView.map((item) => {
      let lane: number | null = null;
      let align: "start" | "middle" | "end" = "middle";

      // Langzeit-Prophylaxe-Gaben (z. B. Aimovig) bekommen immer bevorzugt ein Label
      if (showAllLabels || item.isProphylaxisInjection) {
        const frac =
          activeSpanMs > 0 ? (item.ts - activeMinTs) / activeSpanMs : 0.5;
        align = frac < 0.18 ? "start" : frac > 0.72 ? "end" : "middle";
        const estWidthFrac = Math.min(
          0.38,
          Math.max(0.11, (item.labelText.length * 6.4 + 18) / 560)
        );
        const xStart =
          align === "start"
            ? frac
            : align === "end"
            ? frac - estWidthFrac
            : frac - estWidthFrac / 2;
        const xEnd = xStart + estWidthFrac;

        for (let i = 0; i < laneEnds.length; i++) {
          if (laneEnds[i] + 0.015 <= xStart) {
            lane = i;
            laneEnds[i] = xEnd;
            break;
          }
        }
        if (lane === null && laneEnds.length < MAX_LANES) {
          lane = laneEnds.length;
          laneEnds.push(xEnd);
        }
      }

      return {
        ...item,
        lane,
        align,
      };
    });

    return {
      markers,
      laneCount: laneEnds.length,
    };
  }, [
    visibleEvents,
    showMeds,
    data?.prophylaxis,
    activeMinTs,
    activeMaxTs,
    activeSpanMs,
    isShortSpan,
    locale,
  ]);

  const effectivePerms = data?.doctorPermissions ?? doctorPermissions;
  const allowAi = !readOnly || (effectivePerms?.allowAiAnalysis ?? true);
  const allowTriggers =
    !readOnly || (effectivePerms?.allowNutritionAndTriggers ?? true);
  const allowGeo = !readOnly || (effectivePerms?.allowLocationAndGeo ?? true);
  const effectiveShowTriggers = allowTriggers && showTriggers;

  const pdfUrl = useMemo(() => {
    const params = new URLSearchParams({
      from: new Date(activeMinTs).toISOString(),
      to: new Date(activeMaxTs).toISOString(),
      weather: String(showWeather),
      meds: String(showMeds),
      triggers: String(effectiveShowTriggers),
      headacheType: headacheTypeFilter,
    });
    if (shareToken) params.set("shareToken", shareToken);
    if (allowAi && activeAiReportId) params.set("aiReportId", activeAiReportId);
    return `/api/reports/pdf?${params.toString()}`;
  }, [
    activeMinTs,
    activeMaxTs,
    showWeather,
    showMeds,
    effectiveShowTriggers,
    headacheTypeFilter,
    shareToken,
    allowAi,
    activeAiReportId,
  ]);

  return (
    <div className="flex flex-col gap-4 sm:gap-5 w-full min-w-0 max-w-5xl mx-auto overflow-x-clip">
      {/* Kopfzeile mit Zeitraum & PDF-Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <span>{tr("Zeitstrahl & Auswertung", "Timeline & analysis")}</span>
            {patientName && (
              <span className="text-xs font-normal text-[var(--text-muted)]">
                · {patientName}
              </span>
            )}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {tr(
              "Schmerzkurve überlagert mit Hoch-/Tiefdruck, Wetter, Medikamenten & Auslösern.",
              "Pain curve overlaid with high/low pressure, weather, medication & triggers."
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl px-4 py-2.5 text-xs font-semibold bg-[var(--brand)] text-slate-950 hover:opacity-95 transition inline-flex items-center gap-2 shadow-sm"
          >
            <FileDown className="w-4 h-4" />
            <span>
              {allowAi && activeAiReportId
                ? tr("PDF-Bericht exportieren (+ KI)", "Export PDF report (+ AI)")
                : tr("PDF-Bericht exportieren", "Export PDF report")}
            </span>
          </a>
          <ViewHelpButton view={readOnly ? "doctor" : "analytics"} />
        </div>
      </div>

      {/* Zeitraum (Presets + freies Von/Bis für Patient & Arzt) & Überlagerungs-Steuerung */}
      <div className="card p-3.5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {zoomEpisode ? (
              <button
                type="button"
                onClick={() => {
                  setZoomEpisode(null);
                  setSelectedReadingId(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold bg-orange-500/20 border border-orange-500/50 text-orange-300"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {tr("Detail-Zoom (", "Detail zoom (")}
                  {formatDateTimeLoc(zoomEpisode.startedAt, locale)}
                  {tr(") beenden", ") exit")}
                </span>
              </button>
            ) : (
              PRESETS.map((p) => (
                <button
                  key={p.days}
                  type="button"
                  onClick={() => {
                    setRangeMode("preset");
                    setDays(p.days);
                    const now = new Date();
                    const fromD = new Date(
                      now.getTime() - p.days * 24 * 60 * 60 * 1000
                    );
                    setCustomFrom(toDateInputStr(fromD));
                    setCustomTo(toDateInputStr(now));
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition ${
                    rangeMode === "preset" && days === p.days
                      ? "bg-[var(--brand-soft)] border-[var(--brand)] text-[var(--text)]"
                      : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {tr(p.labelDe, p.labelEn)}
                </button>
              ))
            )}
          </div>

          {!zoomEpisode && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <span>{tr("Von", "From")}</span>
                <input
                  type="date"
                  value={customFrom}
                  max={customTo}
                  onChange={(e) => {
                    setCustomFrom(e.target.value);
                    setRangeMode("custom");
                  }}
                  className="rounded-lg px-2 py-1 text-xs text-[var(--text)] bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <span>{tr("Bis", "To")}</span>
                <input
                  type="date"
                  value={customTo}
                  min={customFrom}
                  onChange={(e) => {
                    setCustomTo(e.target.value);
                    setRangeMode("custom");
                  }}
                  className="rounded-lg px-2 py-1 text-xs text-[var(--text)] bg-[var(--surface-elevated)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
                />
              </label>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border)]">
          <span className="text-[11px] text-[var(--text-muted)] mr-1">
            {tr("Kopfschmerzart (separat auswerten):", "Headache type (analyse separately):")}
          </span>
          {(
            [
              { id: "all", label: tr("Alle Arten", "All types"), color: "var(--brand)" },
              {
                id: "migraine",
                label:
                  data?.stats.typeBreakdown && headacheTypeFilter === "all"
                    ? `${tr("Migräne", "Migraine")} (${data.stats.typeBreakdown.migraineAll.episodes})`
                    : tr("Migräne (inkl. Aura)", "Migraine (incl. aura)"),
                color: "#d946ef",
              },
              {
                id: "headache",
                label:
                  data?.stats.typeBreakdown && headacheTypeFilter === "all"
                    ? `${tr("Kopfschmerz", "Headache")} (${data.stats.typeBreakdown.headache.episodes})`
                    : tr("Normaler Kopfschmerz", "Normal headache"),
                color: "#f97316",
              },
              {
                id: "cluster",
                label:
                  data?.stats.typeBreakdown && headacheTypeFilter === "all"
                    ? `${tr("Cluster", "Cluster")} (${data.stats.typeBreakdown.cluster.episodes})`
                    : tr("Cluster", "Cluster"),
                color: "#ef4444",
              },
            ] as const
          ).map((f) => {
            const active = headacheTypeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setHeadacheTypeFilter(f.id)}
                aria-pressed={active}
                className={`rounded-full px-3 py-1 text-xs font-semibold border transition ${
                  active
                    ? "text-white shadow-sm"
                    : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
                style={
                  active
                    ? {
                        backgroundColor:
                          f.id === "all" ? "var(--brand)" : f.color,
                        borderColor: f.id === "all" ? "var(--brand)" : f.color,
                        color: f.id === "all" ? "#020617" : "#ffffff",
                      }
                    : undefined
                }
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border)]">
          <span className="text-[11px] text-[var(--text-muted)] mr-1">
            {tr("Überlagerungen (auch für PDF):", "Overlays (also for PDF):")}
          </span>
          <button
            type="button"
            onClick={() => setShowWeather((v) => !v)}
            aria-pressed={showWeather}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition ${
              showWeather
                ? "bg-sky-500/15 border-sky-500/50 text-sky-300"
                : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)]"
            }`}
          >
            <CloudSun className="w-3.5 h-3.5" />
            <span>{tr("Wetter / Luftdruck", "Weather / Air pressure")}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMeds((v) => !v)}
            aria-pressed={showMeds}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition ${
              showMeds
                ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300"
                : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)]"
            }`}
          >
            <Pill className="w-3.5 h-3.5" />
            <span>{tr("Medikamente & Hilfen", "Medication & reliefs")}</span>
          </button>

          {allowTriggers && (
            <button
              type="button"
              onClick={() => setShowTriggers((v) => !v)}
              aria-pressed={showTriggers}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition ${
                showTriggers
                  ? "bg-violet-500/15 border-violet-500/50 text-violet-300"
                  : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)]"
              }`}
            >
              <Utensils className="w-3.5 h-3.5" />
              <span>{tr("Ernährung & Auslöser", "Nutrition & triggers")}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl p-4 bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* KENNZAHLEN (DMKG / ICHD-3 KONFORM) */}
      {data && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="card p-3.5">
            <div className="text-xs text-[var(--text-muted)] flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-orange-400" />
              {headacheTypeFilter === "migraine"
                ? tr("Migränetage (MMD)", "Migraine days (MMD)")
                : headacheTypeFilter === "headache"
                ? tr("Normale KS-Tage", "Normal headache days")
                : headacheTypeFilter === "cluster"
                ? tr("Cluster-Tage", "Cluster days")
                : tr("Kopfschmerztage", "Headache days")}
            </div>
            <div className="text-2xl font-bold mt-1">{data.stats.headacheDays}</div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {data.stats.episodeCount} {tr("Attacke(n)", "attack(s)")}
              {data.stats.headacheDaysPer30 != null
                ? ` · Ø ${data.stats.headacheDaysPer30} / ${tr("30 T.", "30 d")}`
                : ""}
            </div>
            {headacheTypeFilter === "all" && data.stats.typeBreakdown && (
              <div className="flex flex-wrap gap-1 mt-1.5 text-[10px]">
                <span className="rounded px-1.5 py-0.5 font-semibold bg-fuchsia-500/15 border border-fuchsia-500/35 text-fuchsia-300">
                  {tr("Migräne:", "Migraine:")} {data.stats.typeBreakdown.migraineAll.days} {tr("T.", "d")}
                </span>
                <span className="rounded px-1.5 py-0.5 font-semibold bg-orange-500/15 border border-orange-500/35 text-orange-300">
                  {tr("Normal:", "Normal:")} {data.stats.typeBreakdown.headache.days} {tr("T.", "d")}
                </span>
                {data.stats.typeBreakdown.cluster.days > 0 && (
                  <span className="rounded px-1.5 py-0.5 font-semibold bg-red-500/15 border border-red-500/35 text-red-300">
                    {tr("Cluster:", "Cluster:")} {data.stats.typeBreakdown.cluster.days} {tr("T.", "d")}
                  </span>
                )}
              </div>
            )}
          </div>

          <div
            className={`card p-3.5 ${
              data.stats.mohRisk && data.stats.mohRisk !== "none"
                ? "border-amber-500/60 bg-amber-500/5"
                : ""
            }`}
          >
            <div className="text-xs text-[var(--text-muted)] flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1">
                <Pill className="w-3.5 h-3.5 text-sky-400" />
                {tr("Akutmed.-Tage", "Acute med. days")}
              </span>
              {data.stats.mohRisk && data.stats.mohRisk !== "none" && (
                <span
                  title={tr(
                    "Erhöhte Akutmedikationsfrequenz (ICHD-3 8.2: Triptane/Kombi >= 10 T./Mon., einfache Analgetika >= 15 T./Mon.)",
                    "Increased acute medication frequency (ICHD-3 8.2: triptans/combination >= 10 days/month, simple analgesics >= 15 days/month)"
                  )}
                  className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40"
                >
                  <AlertTriangle className="w-2.5 h-2.5" />
                  {tr("MOH prüfen", "Check MOH")}
                </span>
              )}
            </div>
            <div className="text-2xl font-bold mt-1">
              {data.stats.medicationDays}
              {data.stats.medicationDaysPer30 != null && (
                <span className="text-xs font-normal text-[var(--text-muted)] ml-1.5">
                  (Ø {data.stats.medicationDaysPer30} / {tr("30 T.", "30 d")})
                </span>
              )}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {tr("Tript./Kombi:", "Tript./combo:")} {data.stats.triptanComboDays ?? 0} (&lt;10) ·{" "}
              {tr("Einf.:", "Simple:")} {data.stats.simpleAnalgesicDays ?? 0} (&lt;15)
            </div>
          </div>

          <div className="card p-3.5">
            <div className="text-xs text-[var(--text-muted)] flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-rose-400" />
              {tr("Ø / Max Stärke", "Ø / max intensity")}
            </div>
            <div className="text-2xl font-bold mt-1">
              {data.stats.avgPeakIntensity}{" "}
              <span className="text-sm font-normal text-[var(--text-muted)]">
                / {data.stats.maxIntensity}
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {tr("NRS 0–10 (Spitze pro Episode)", "NRS 0–10 (peak per episode)")}
            </div>
          </div>

          <div className="card p-3.5">
            <div className="text-xs text-[var(--text-muted)] flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              {tr("Ø / Median Dauer", "Ø / median duration")}
            </div>
            <div className="text-2xl font-bold mt-1">
              {data.stats.closedEpisodeCount === 0
                ? "–"
                : formatDurationLoc(data.stats.avgDurationMinutes, locale)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {data.stats.closedEpisodeCount === 0
                ? tr("nur aktive Episode(n)", "active episode(s) only")
                : `${tr("Median:", "Median:")} ${formatDurationLoc(
                    data.stats.medianDurationMinutes ?? data.stats.avgDurationMinutes,
                    locale
                  )}${
                    (data.stats.openEpisodeCount ?? 0) > 0
                      ? ` · ${data.stats.openEpisodeCount} ${tr("aktiv", "active")}`
                      : ""
                  }`}
            </div>
          </div>
        </div>
      )}

      {/* PROMINENTE LANGZEIT-PROPHYLAXE / ANTI-MIGRÄNE-SPRITZE (z. B. AIMOVIG) */}
      {data && data.prophylaxis && data.prophylaxis.length > 0 && (
        <ProphylaxisAnalyticsPanel plans={data.prophylaxis} />
      )}

      {/* ZEITSTRAHL-DIAGRAMM MIT INTERAKTIVEM ZOOM & PAN */}
      <section className="card p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-col gap-0.5">
            <div className="font-semibold">
              {tr("Zeitstrahl: Schmerzkurve (0–10)", "Timeline: pain curve (0–10)")}
              {showWeather
                ? tr(" + Luftdruck (hPa)", " + air pressure (hPa)")
                : ""}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {isZoomed
                ? `${tr("Ausschnitt:", "Range:")} ${formatDateTimeLoc(
                    new Date(activeMinTs).toISOString(),
                    locale
                  )} – ${formatDateTimeLoc(new Date(activeMaxTs).toISOString(), locale)}`
                : tr(
                    "Tipp: Punkt anklicken für Kopfbereiche unten · Bereich aufziehen oder + / − zum Zoomen",
                    "Tip: click a point for head regions below · drag a range or use + / − to zoom"
                  )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handlePan(-1)}
              disabled={!isZoomed || activeMinTs <= minTs}
              aria-label={tr("Nach links verschieben", "Pan left")}
              title={tr("Früherer Ausschnitt", "Earlier range")}
              className="rounded-lg p-1.5 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] disabled:opacity-35 transition"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={!isZoomed}
              aria-label={tr("Herauszoomen", "Zoom out")}
              title={tr("Herauszoomen", "Zoom out")}
              className="rounded-lg p-1.5 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] disabled:opacity-35 transition"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={activeSpanMs <= 15 * 60 * 1000}
              aria-label={tr("Hineinzoomen", "Zoom in")}
              title={tr("Hineinzoomen", "Zoom in")}
              className="rounded-lg p-1.5 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] disabled:opacity-35 transition"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handlePan(1)}
              disabled={!isZoomed || activeMaxTs >= maxTs}
              aria-label={tr("Nach rechts verschieben", "Pan right")}
              title={tr("Späterer Ausschnitt", "Later range")}
              className="rounded-lg p-1.5 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] disabled:opacity-35 transition"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            {isZoomed && (
              <button
                type="button"
                onClick={() => setViewDomain(null)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold bg-[var(--brand-soft)] border border-[var(--brand)] text-[var(--text)]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>100%</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-2 rounded-sm bg-orange-500 inline-block" />
            {tr("Schmerz (NRS)", "Pain (NRS)")}
          </span>
          {showWeather && (
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-0.5 bg-sky-400 inline-block" />
              {tr("Meereshöhen-Luftdruck (hPa, MSLP)", "Sea-level pressure (hPa, MSLP)")}
            </span>
          )}
          {showMeds && (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
                {tr("Akutmedikation", "Acute medication")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-teal-400 inline-block" />
                {tr("Prophylaxe", "Prophylaxis")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                {tr("Hilfe", "Relief")}
              </span>
            </>
          )}
          {showTriggers && (
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-violet-400 inline-block" />
              {tr("Ernährung / Auslöser", "Nutrition / triggers")}
            </span>
          )}
        </div>

        {loading ? (
          <div className="h-72 flex items-center justify-center text-sm text-[var(--text-muted)]">
            {t("timeline.loadError")}
          </div>
        ) : (
          <div className="h-72 sm:h-80 w-full select-none">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartData}
                margin={{
                  top:
                    positionedEventMarkers.laneCount > 0
                      ? 10 + positionedEventMarkers.laneCount * 17
                      : 18,
                  right: showWeather ? 12 : 16,
                  left: -14,
                  bottom: 4,
                }}
                onMouseDown={(e) => {
                  if (e && e.activeLabel != null) {
                    const ts = Number(e.activeLabel);
                    if (Number.isFinite(ts)) {
                      setDragStart(ts);
                      setDragEnd(ts);
                    }
                  }
                }}
                onMouseMove={(e) => {
                  if (dragStart != null && e && e.activeLabel != null) {
                    const ts = Number(e.activeLabel);
                    if (Number.isFinite(ts)) setDragEnd(ts);
                  }
                }}
                onMouseUp={finishDragZoom}
                onMouseLeave={() => {
                  if (dragStart != null) finishDragZoom();
                }}
              >
                <defs>
                  <linearGradient id="painGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.55} />
                    <stop offset="65%" stopColor="#f97316" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#f97316" stopOpacity={0.02} />
                  </linearGradient>
                </defs>

                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.6} />

                <XAxis
                  dataKey="ts"
                  type="number"
                  domain={[activeMinTs, activeMaxTs]}
                  allowDataOverflow
                  scale="time"
                  tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                  tickFormatter={(val: number) =>
                    isShortSpan
                      ? formatTimeLoc(new Date(val).toISOString(), locale)
                      : formatShortDateLoc(new Date(val).toISOString(), locale)
                  }
                />

                <YAxis
                  yAxisId="pain"
                  domain={[0, 10]}
                  ticks={[0, 2, 4, 6, 8, 10]}
                  tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                />

                {showWeather && (
                  <YAxis
                    yAxisId="pressure"
                    orientation="right"
                    domain={pressureDomain}
                    tick={{ fontSize: 11, fill: "#38bdf8" }}
                    tickFormatter={(v: number) => `${Math.round(v)}`}
                    width={46}
                  />
                )}

                {/* Tiefdruck-Band (<1005 hPa) & Hochdruck-Band (>1020 hPa) */}
                {showWeather && pressureDomain[0] < 1005 && (
                  <ReferenceArea
                    yAxisId="pressure"
                    y1={pressureDomain[0]}
                    y2={Math.min(1005, pressureDomain[1])}
                    fill="#f59e0b"
                    fillOpacity={0.06}
                  />
                )}
                {showWeather && pressureDomain[1] > 1020 && (
                  <ReferenceArea
                    yAxisId="pressure"
                    y1={Math.max(1020, pressureDomain[0])}
                    y2={pressureDomain[1]}
                    fill="#38bdf8"
                    fillOpacity={0.05}
                  />
                )}

                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload || payload.length === 0 || !label) return null;
                    const pt = payload[0].payload as ChartPoint;
                    const tsNum = Number(label);
                    // Ereignisse in der Nähe (+/- 45 Min im Zoom, sonst +/- 4h)
                    const windowMs = isShortSpan ? 45 * 60 * 1000 : 4 * 60 * 60 * 1000;
                    const nearby = visibleEvents.filter(
                      (ev) => Math.abs(new Date(ev.occurredAt).getTime() - tsNum) <= windowMs
                    );

                    return (
                      <div className="rounded-xl p-3 bg-[var(--surface)] border border-[var(--border)] shadow-xl text-xs max-w-xs">
                        <div className="font-bold mb-1">
                          {formatDateTimeLoc(new Date(tsNum).toISOString(), locale)}
                        </div>
                        {pt.pain !== null && (
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{
                                backgroundColor: getPainLevelInfo(pt.pain).color,
                              }}
                            />
                            <span>
                              {pt.headacheType
                                ? getHeadacheTypeLoc(
                                    normalizeHeadacheType(pt.headacheType),
                                    locale
                                  ).shortLabel
                                : tr("Schmerz", "Pain")}
                              :{" "}
                              <strong>
                                {pt.pain}/10 ({getPainLevelInfoLoc(pt.pain, locale).label})
                              </strong>
                            </span>
                          </div>
                        )}
                        {showWeather && pt.pressure != null && (
                          <div className="text-sky-400 mt-1">
                            {tr("Luftdruck:", "Air pressure:")}{" "}
                            <strong>{Math.round(pt.pressure)} hPa</strong> (
                            {getPressureSystemLabelLoc(
                              classifyPressure(pt.pressure).system,
                              locale
                            )}
                            )
                            {pt.weatherEmoji && (
                              <span className="ml-1.5 text-[var(--text)]">
                                {pt.weatherEmoji}{" "}
                                {getWeatherLabelLoc(pt.weatherCode, pt.weatherLabel, locale).label}
                                {pt.temp != null ? ` ${Math.round(pt.temp)}°C` : ""}
                              </span>
                            )}
                          </div>
                        )}
                        {nearby.length > 0 && (
                          <div className="mt-1.5 pt-1.5 border-t border-[var(--border)] flex flex-col gap-0.5">
                            {nearby.slice(0, 4).map((ev) => (
                              <div key={ev.id} className="text-[11px]">
                                {ev.category === "medication"
                                  ? "💊"
                                  : ev.category === "prophylaxis"
                                  ? "🛡️"
                                  : ev.category === "relief"
                                  ? "💚"
                                  : ev.category === "nutrition"
                                  ? "🍽"
                                  : "⚡"}{" "}
                                {formatTimeLoc(ev.occurredAt, locale)}{" "}
                                {translateTagNameLoc(ev.label, locale)}
                                {ev.dosage ? ` (${ev.dosage})` : ""}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }}
                />

                {/* Schmerzkurve mit anklickbaren Messpunkten */}
                <Area
                  yAxisId="pain"
                  type="monotone"
                  dataKey="pain"
                  connectNulls
                  stroke="#f97316"
                  strokeWidth={2.5}
                  fill="url(#painGrad)"
                  activeDot={(props: unknown) => {
                    const { cx, cy, payload } = props as {
                      cx?: number;
                      cy?: number;
                      payload?: ChartPoint;
                    };
                    if (!cx || !cy || !payload || !payload.readingId || !payload.episodeId) {
                      return <g key={`adot-empty-${cx}-${cy}`} />;
                    }
                    const color = getPainLevelInfo(payload.pain ?? 0).color;
                    return (
                      <circle
                        key={`adot-${payload.readingId}`}
                        cx={cx}
                        cy={cy}
                        r={7}
                        fill={color}
                        stroke="#ffffff"
                        strokeWidth={2.5}
                        style={{ cursor: "pointer" }}
                        onClick={(e) => {
                          e.stopPropagation();
                          selectReadingFromChart(
                            payload.episodeId!,
                            payload.readingId!
                          );
                        }}
                      />
                    );
                  }}
                  dot={(props) => {
                    const { cx, cy, payload } = props as {
                      cx?: number;
                      cy?: number;
                      payload?: ChartPoint;
                    };
                    if (!cx || !cy || !payload || !payload.readingId || !payload.episodeId) {
                      return <g key={`empty-${cx}-${cy}`} />;
                    }
                    const isSelectedDot = selectedReadingId === payload.readingId;
                    const color = getPainLevelInfo(payload.pain ?? 0).color;
                    return (
                      <g
                        key={`dot-${payload.readingId}`}
                        style={{ cursor: "pointer" }}
                        onClick={(e) => {
                          e.stopPropagation();
                          selectReadingFromChart(
                            payload.episodeId!,
                            payload.readingId!
                          );
                        }}
                      >
                        {isSelectedDot && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={9.5}
                            fill={color}
                            fillOpacity={0.28}
                            stroke="#ffffff"
                            strokeWidth={1.5}
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isSelectedDot ? 5.5 : 4.2}
                          fill={color}
                          stroke="#ffffff"
                          strokeWidth={isSelectedDot ? 2 : 1.3}
                        />
                      </g>
                    );
                  }}
                />

                {/* Luftdruck-Überlagerung */}
                {showWeather && (
                  <Line
                    yAxisId="pressure"
                    type="monotone"
                    dataKey="pressure"
                    connectNulls
                    stroke="#38bdf8"
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                    dot={false}
                  />
                )}

                {/* Markierter Auswahlbereich beim Drag-to-Zoom */}
                {dragStart != null &&
                  dragEnd != null &&
                  Math.abs(dragEnd - dragStart) > 0 && (
                    <ReferenceArea
                      yAxisId="pain"
                      x1={Math.min(dragStart, dragEnd)}
                      x2={Math.max(dragStart, dragEnd)}
                      fill="#38bdf8"
                      fillOpacity={0.22}
                      stroke="#38bdf8"
                      strokeOpacity={0.75}
                    />
                  )}

                {/* Akutmedikation, Langzeit-Prophylaxe (Aimovig), Hilfen & Auslöser als vertikale Marker */}
                {positionedEventMarkers.markers.map(
                  ({
                    id,
                    ts,
                    strokeColor,
                    isMedical,
                    isProphylaxisInjection,
                    labelText,
                    lane,
                    align,
                  }) => (
                    <ReferenceLine
                      key={id}
                      yAxisId="pain"
                      x={ts}
                      stroke={strokeColor}
                      strokeDasharray={
                        isProphylaxisInjection
                          ? undefined
                          : isMedical
                          ? "2 2"
                          : "4 4"
                      }
                      strokeWidth={isProphylaxisInjection ? 2.2 : 1.5}
                      label={
                        lane !== null
                          ? (props: { viewBox?: { x?: number; y?: number } }) => {
                              const x = props.viewBox?.x ?? 0;
                              const topY = props.viewBox?.y ?? 0;
                              const rowY = topY - 7 - lane * 17;
                              const pillH = 14;
                              const pillW = Math.max(
                                50,
                                Math.round(labelText.length * 6.2 + 16)
                              );
                              const rectX =
                                align === "start"
                                  ? x + 2
                                  : align === "end"
                                  ? x - pillW - 2
                                  : x - pillW / 2;
                              const textX =
                                align === "start"
                                  ? x + 6
                                  : align === "end"
                                  ? x - 6
                                  : x;
                              return (
                                <g pointerEvents="none">
                                  {lane > 0 && (
                                    <line
                                      x1={x}
                                      y1={rowY + 3}
                                      x2={x}
                                      y2={topY}
                                      stroke={strokeColor}
                                      strokeWidth={1}
                                      strokeDasharray="2 2"
                                      opacity={0.55}
                                    />
                                  )}
                                  <rect
                                    x={rectX}
                                    y={rowY - pillH + 3}
                                    width={pillW}
                                    height={pillH}
                                    rx={4}
                                    fill="var(--surface)"
                                    fillOpacity={0.94}
                                    stroke={strokeColor}
                                    strokeOpacity={0.55}
                                    strokeWidth={0.85}
                                  />
                                  <text
                                    x={textX}
                                    y={rowY}
                                    textAnchor={align}
                                    fill={strokeColor}
                                    fontSize={10}
                                    fontWeight={600}
                                  >
                                    {labelText}
                                  </text>
                                </g>
                              );
                            }
                          : undefined
                      }
                    />
                  )
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Wetter-Leiste unter dem Graphen */}
        {showWeather && zoomedWeatherStrip.length > 0 && (
          <div className="pt-2 border-t border-[var(--border)] grid grid-cols-4 sm:grid-cols-8 gap-1.5 text-center">
            {zoomedWeatherStrip.map((w) => (
              <div
                key={w.ts}
                className="rounded-lg py-1.5 px-1 bg-[var(--surface-elevated)] text-[11px]"
                title={`${formatDateTimeLoc(new Date(w.ts).toISOString(), locale)}: ${getWeatherLabelLoc(w.code, w.label, locale).label}`}
              >
                <div className="text-[10px] text-[var(--text-muted)]">
                  {isShortSpan
                    ? formatTimeLoc(new Date(w.ts).toISOString(), locale)
                    : formatShortDateLoc(new Date(w.ts).toISOString(), locale)}
                </div>
                <div className="text-base leading-tight">{w.emoji}</div>
                <div className="font-medium">
                  {w.temp != null ? `${Math.round(w.temp)}°` : "–"}
                </div>
                {w.pressure != null && (
                  <div className="text-[10px] text-sky-400">
                    {Math.round(w.pressure)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* KOPF-ANSICHT (EINZELNE EPISODE ODER HEATMAP) & MUSTER */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="card p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">
                {selectedEpisodeLive
                  ? selectedReadingLive
                    ? `${tr("Messpunkt", "Reading point")} ${formatTimeLoc(selectedReadingLive.recordedAt, locale)} · ${selectedReadingLive.intensity}/10`
                    : `${tr("Schmerzbereich · Episode vom", "Pain area · episode from")} ${formatDateTimeLoc(
                        selectedEpisodeLive.startedAt,
                        locale
                      )}`
                  : tr("Betroffene Kopfbereiche (Heatmap)", "Affected head regions (heatmap)")}
              </h3>
              {selectedEpisodeLive && (
                <button
                  type="button"
                  onClick={() => {
                    setZoomEpisode(null);
                    setInspectedEpisodeId(null);
                    setSelectedReadingId(null);
                  }}
                  className="text-[11px] text-[var(--brand)] hover:underline shrink-0"
                >
                  {tr("Alle zeigen", "Show all")}
                </button>
              )}
            </div>

            {selectedEpisodeLive ? (
              <>
                <HeadMap
                  readOnly
                  regionLevels={displayedRegionLevels}
                  compact
                />
                {selectedEpisodeLive.readings.some((r) => r.regions.length > 0) ? (
                  <div className="flex flex-col gap-1.5 text-xs">
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {tr(
                        "Messpunkt anklicken für exakte Momentaufnahme am Kopf:",
                        "Click a reading point for an exact snapshot on the head:"
                      )}
                    </div>
                    {selectedEpisodeLive.readings
                      .filter((r) => r.intensity > 0 || r.regions.length > 0)
                      .map((r) => {
                        const isCur = selectedReadingId === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() =>
                              setSelectedReadingId(isCur ? null : r.id)
                            }
                            className={`rounded-lg px-2.5 py-1.5 border flex flex-wrap items-center justify-between gap-2 text-left transition ${
                              isCur
                                ? "bg-[var(--brand-soft)] border-[var(--brand)]"
                                : "bg-[var(--surface-elevated)] border-transparent hover:border-[var(--border)]"
                            }`}
                          >
                            <span className="text-[var(--text-muted)]">
                              {formatTimeLoc(r.recordedAt, locale)} ·{" "}
                              <strong
                                style={{
                                  color: getPainLevelInfo(r.intensity).color,
                                }}
                              >
                                {r.intensity}/10
                              </strong>
                            </span>
                            <span className="font-medium">
                              {r.regions.length > 0
                                ? r.regions
                                    .map((id) => {
                                      const name = getHeadRegionLabelLoc(id, locale);
                                      const rl = r.regionLevels?.[id];
                                      return rl ? `${name} (${rl})` : name;
                                    })
                                    .join(", ")
                                : tr("Keine Bereiche", "No regions")}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                ) : (
                  <p className="text-xs text-center text-[var(--text-muted)]">
                    {tr(
                      "Für diese Episode wurden noch keine Kopfbereiche markiert.",
                      "No head regions have been marked for this episode yet."
                    )}
                    {!readOnly &&
                      tr(
                        " Du kannst sie jederzeit unter Verlauf → Bearbeiten nachtragen.",
                        " You can add them any time under History → Edit."
                      )}
                  </p>
                )}
              </>
            ) : (
              <>
                <HeadMap readOnly heatmapCounts={heatmapCounts} compact />
                {data.stats.regionCounts.length > 0 ? (
                  <PainRegionPictogramGrid regions={data.stats.regionCounts} />
                ) : (
                  <p className="text-xs text-center text-[var(--text-muted)]">
                    {tr("Keine Bereichsdaten im Zeitraum.", "No region data in the period.")}
                  </p>
                )}
              </>
            )}
          </section>

          <section className="card p-5 flex flex-col gap-4">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5 mb-2">
                <Gauge className="w-4 h-4 text-sky-400" />
                {tr(
                  "Meereshöhen-Luftdruck (MSLP) bei Attackenbeginn",
                  "Sea-level pressure (MSLP) at attack onset"
                )}
              </h3>
              <PressureLabGauge
                low={data.stats.pressureDistribution.low}
                normal={data.stats.pressureDistribution.normal}
                high={data.stats.pressureDistribution.high}
                dropping={data.stats.pressureDistribution.dropping}
              />
              <p className="text-[11px] text-[var(--text-muted)] mt-1.5">
                {tr(
                  "Beschreibende Häufigkeiten ohne Vergleich zur Basisrate des Gesamtzeitraums (Basisraten-Vergleich siehe unten).",
                  "Descriptive frequencies without comparison to the baseline rate of the whole period (baseline comparison see below)."
                )}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-bold mb-2">
                {tr("Akutmedikation, Prophylaxe & Hilfen", "Acute medication, prophylaxis & reliefs")}
              </h3>
              {data.stats.topMedications.length === 0 &&
              (data.stats.topProphylaxis?.length ?? 0) === 0 &&
              (data.stats.topReliefs?.length ?? 0) === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {tr("Keine im Zeitraum.", "None in the period.")}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {data.stats.topMedications.map((m) => (
                    <span
                      key={`med-${m.label}`}
                      className="rounded-full px-2.5 py-1 text-xs bg-sky-500/15 border border-sky-500/35 text-sky-300"
                    >
                      💊 {translateTagNameLoc(m.label, locale)} · <strong>{m.count}×</strong>
                    </span>
                  ))}
                  {(data.stats.topProphylaxis ?? []).map((p) => (
                    <span
                      key={`proph-${p.label}`}
                      className="rounded-full px-2.5 py-1 text-xs bg-teal-500/15 border border-teal-500/35 text-teal-300"
                    >
                      🛡️ {translateTagNameLoc(p.label, locale)} · <strong>{p.count}×</strong>
                    </span>
                  ))}
                  {(data.stats.topReliefs ?? []).map((r) => (
                    <span
                      key={`rel-${r.label}`}
                      className="rounded-full px-2.5 py-1 text-xs bg-emerald-500/15 border border-emerald-500/35 text-emerald-300"
                    >
                      💚 {translateTagNameLoc(r.label, locale)} · <strong>{r.count}×</strong>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {(data.stats.topSymptoms?.length ?? 0) > 0 && (
              <div>
                <h3 className="text-sm font-bold mb-2">
                  {tr("Begleitsymptome & Charakter (ICHD-3)", "Associated symptoms & character (ICHD-3)")}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {data.stats.topSymptoms!.map((s) => (
                    <span
                      key={`sym-${s.id}`}
                      className="rounded-full px-2.5 py-1 text-xs bg-violet-500/15 border border-violet-400/40 text-violet-200"
                    >
                      {getSymptomLabelLoc(s.id, locale)} · <strong>{s.count}×</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {allowTriggers && (
              <div>
                <h3 className="text-sm font-bold mb-2">
                  {tr("Häufigste Ernährung & Auslöser", "Most frequent nutrition & triggers")}
                </h3>
                {data.stats.topTriggersAndNutrition.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    {tr("Keine im Zeitraum.", "None in the period.")}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {data.stats.topTriggersAndNutrition.map((t) => (
                      <span
                        key={t.label}
                        className="rounded-full px-2.5 py-1 text-xs bg-amber-500/15 border border-amber-500/35 text-amber-200"
                      >
                        {translateTagNameLoc(t.label, locale)} · <strong>{t.count}×</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 2D-HEATMAP: SCHMERZBEREICHE × EINFLÜSSE (WETTER, ART/HÖHE, AUSLÖSER) */}
      {data && data.stats.regionInfluenceMatrix && (
        <RegionInfluenceHeatmap
          matrix={data.stats.regionInfluenceMatrix}
          allowTriggers={allowTriggers}
        />
      )}

      {/* WETTER- & HÖHEN-HEATMAP (BASISRATEN-CHECK, 3-SPUREN-ZEIT & 2D-MATRIX) */}
      {data && (
        <WeatherAltitudeHeatmap
          data={data}
          activeMinTs={activeMinTs}
          activeMaxTs={activeMaxTs}
          mode={patternHeatmapMode}
          onChangeMode={setPatternHeatmapMode}
          onSelectReading={selectReadingFromChart}
        />
      )}

      {/* KI-NEUROLOGIE-AGENT: KAUSALITÄTEN SORTIERT NACH WAHRSCHEINLICHKEIT (FÜR PATIENT & NEUROLOGE, SOFERN FREIGEGEBEN) */}
      {data && allowAi && (
        <AiCausalityPanel
          rangeMode={rangeMode}
          days={days}
          customFrom={customFrom}
          customTo={customTo}
          episodeCount={data.episodes.length}
          shareToken={shareToken}
          readOnly={readOnly}
          onActiveReportChange={setActiveAiReportId}
        />
      )}

      {/* DMKG MONATS-ÜBERSICHT (BEI MEHREREN MONATEN ODER > 31 TAGEN) */}
      {data &&
        data.stats.monthlyBreakdown &&
        data.stats.monthlyBreakdown.length > 0 &&
        (data.stats.monthlyBreakdown.length > 1 || (data.stats.rangeDays ?? 0) > 31) && (
          <section className="card p-3.5 sm:p-5 flex flex-col gap-3 w-full max-w-full min-w-0 overflow-hidden">
            <div>
              <h3 className="text-sm font-bold">
                {tr("Monats-Übersicht (DMKG-Standard)", "Monthly overview (DMKG standard)")}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {tr(
                  "Kalendermonatliche Kopfschmerz- und Akutmedikationstage (ohne Prophylaxe) zur Beurteilung von Chronifizierung und MOH-Risiko.",
                  "Calendar-month headache and acute-medication days (excluding prophylaxis) to assess chronification and MOH risk."
                )}
              </p>
            </div>
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--text-muted)]">
                    <th className="py-2 pr-3 font-semibold">{tr("Monat", "Month")}</th>
                    <th className="py-2 px-2 font-semibold text-right">{tr("KS-Tage", "HA days")}</th>
                    <th className="py-2 px-2 font-semibold text-right text-fuchsia-300">{tr("Migr. (MMD)", "Migr. (MMD)")}</th>
                    <th className="py-2 px-2 font-semibold text-right text-orange-300">{tr("Norm. KS", "Tension")}</th>
                    <th className="py-2 px-2 font-semibold text-right">{tr("Attacken", "Attacks")}</th>
                    <th className="py-2 px-2 font-semibold text-right">{tr("Akutmed.-T.", "Acute-med. d")}</th>
                    <th className="py-2 px-2 font-semibold text-right">{tr("Tript./Kombi", "Tript./combo")}</th>
                    <th className="py-2 px-2 font-semibold text-right">{tr("Einf. Analg.", "Simple analg.")}</th>
                    <th className="py-2 pl-2 font-semibold text-right">{tr("Ø / Max NRS", "Ø / max NRS")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {data.stats.monthlyBreakdown.map((m) => {
                    const warnMoh =
                      m.triptanComboDays >= 10 ||
                      m.simpleAnalgesicDays >= 15 ||
                      (m.medicationDays >= 10 && m.triptanComboDays > 0);
                    return (
                      <tr key={m.monthKey}>
                        <td className="py-2 pr-3 font-medium">{formatMonthKeyLoc(m.monthKey, locale)}</td>
                        <td className="py-2 px-2 text-right font-semibold">
                          {m.headacheDays}
                        </td>
                        <td className="py-2 px-2 text-right font-semibold text-fuchsia-300">
                          {m.migraineDays ?? 0}
                        </td>
                        <td className="py-2 px-2 text-right text-orange-300">
                          {m.tensionHeadacheDays ?? 0}
                        </td>
                        <td className="py-2 px-2 text-right">{m.episodeCount}</td>
                        <td
                          className={`py-2 px-2 text-right font-semibold ${
                            warnMoh ? "text-amber-400" : ""
                          }`}
                        >
                          {m.medicationDays}
                        </td>
                        <td
                          className={`py-2 px-2 text-right ${
                            m.triptanComboDays >= 10 ? "text-amber-400 font-bold" : "text-[var(--text-muted)]"
                          }`}
                        >
                          {m.triptanComboDays}
                        </td>
                        <td
                          className={`py-2 px-2 text-right ${
                            m.simpleAnalgesicDays >= 15 ? "text-amber-400 font-bold" : "text-[var(--text-muted)]"
                          }`}
                        >
                          {m.simpleAnalgesicDays}
                        </td>
                        <td className="py-2 pl-2 text-right">
                          {m.episodeCount > 0
                            ? `${m.avgPeakIntensity} / ${m.maxIntensity}`
                            : "–"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

      {/* HÖHENVERTEILUNG (HÖHE ÜBER NN & SCHMERZSTÄRKE) */}
      {data && (
        <section className="card p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Mountain className="w-4 h-4 text-emerald-400" />
                {tr(
                  "Höhenverteilung (Höhe über NN & Schmerzstärke)",
                  "Altitude distribution (elevation a.s.l. & pain intensity)"
                )}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {tr(
                  "Beschreibende Verteilung der Messpunkte nach Höhenlage (m ü. NN) – ohne Aufenthaltszeit-Basisrate. Echter Höhenkopfschmerz (ICHD-3) tritt typischerweise erst ab > 2.500 m auf.",
                  "Descriptive distribution of readings by elevation (m a.s.l.) – without a time-at-altitude baseline. True altitude headache (ICHD-3) typically occurs only above 2,500 m."
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {altitudeScatterData.length > 0 && (
                <div
                  role="group"
                  aria-label={tr("Darstellungsart Höhenverteilung", "Altitude distribution view")}
                  className="inline-flex rounded-xl p-0.5 bg-[var(--surface-elevated)] border border-[var(--border)]"
                >
                  <button
                    type="button"
                    onClick={() => setAltitudeChartMode("line")}
                    aria-pressed={altitudeChartMode === "line"}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      altitudeChartMode === "line"
                        ? "bg-[var(--brand)] text-slate-950"
                        : "text-[var(--text-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {tr("Höhenprofil (Linie)", "Elevation profile (line)")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAltitudeChartMode("scatter")}
                    aria-pressed={altitudeChartMode === "scatter"}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      altitudeChartMode === "scatter"
                        ? "bg-[var(--brand)] text-slate-950"
                        : "text-[var(--text-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {tr("Einzelpunkte", "Individual points")}
                  </button>
                </div>
              )}
              {data.stats.elevationStats &&
                data.stats.elevationStats.sampleCount > 0 && (
                  <>
                    <span className="rounded-lg px-2.5 py-1 bg-[var(--surface-elevated)] border border-[var(--border)]">
                      {tr("Min:", "Min:")} <strong>{data.stats.elevationStats.minM} m</strong>
                    </span>
                    <span className="rounded-lg px-2.5 py-1 bg-[var(--surface-elevated)] border border-[var(--border)]">
                      {tr("Ø:", "Ø:")} <strong>{data.stats.elevationStats.avgM} m</strong>
                    </span>
                    <span className="rounded-lg px-2.5 py-1 bg-[var(--surface-elevated)] border border-[var(--border)]">
                      {tr("Max:", "Max:")} <strong>{data.stats.elevationStats.maxM} m</strong>
                    </span>
                  </>
                )}
            </div>
          </div>

          {altitudeScatterData.length === 0 ? (
            <div className="rounded-xl p-6 bg-[var(--surface-elevated)] border border-[var(--border)] text-center text-xs text-[var(--text-muted)]">
              {tr(
                "Noch keine Höhendaten im Zeitraum vorhanden. Sobald Episoden mit GPS-Standort oder Standard-Ort gespeichert werden, ermittelt die App automatisch die Höhe über NN.",
                "No elevation data in the period yet. As soon as episodes with a GPS location or default place are saved, the app determines the elevation a.s.l. automatically."
              )}
            </div>
          ) : (
            <>
              {altitudeChartMode === "line" && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 h-0.5 bg-orange-500 inline-block" />
                      {tr("Ø Schmerzstärke (NRS)", "Ø pain intensity (NRS)")}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 h-0.5 border-t border-dashed border-rose-400 inline-block" />
                      {tr("Max NRS", "Max NRS")}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 h-2 rounded-sm bg-emerald-500/40 border border-emerald-400 inline-block" />
                      {tr("Höhenniveau (m ü. NN)", "Elevation level (m a.s.l.)")}
                    </span>
                  </div>
                  {altitudeLineData.length < 2 && (
                    <span className="text-[11px] text-amber-300/90">
                      {tr(
                        "Hinweis: Bisher nur 1 Höhenstufe",
                        "Note: only 1 elevation band so far"
                      )}{" "}
                      ({altitudeLineData[0]?.elevationM} m) –{" "}
                      {tr(
                        "Linie verbindet sich automatisch ab 2 verschiedenen Höhen.",
                        "the line connects automatically from 2 different elevations."
                      )}
                    </span>
                  )}
                </div>
              )}

              <div className="h-60 sm:h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {altitudeChartMode === "line" ? (
                    <ComposedChart
                      data={altitudeLineData}
                      margin={{ top: 12, right: 12, left: -14, bottom: 16 }}
                    >
                      <defs>
                        <linearGradient id="elevProfileGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                        opacity={0.6}
                      />
                      <XAxis
                        type="number"
                        dataKey="elevationM"
                        domain={altitudeDomain}
                        unit=" m"
                        tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                        label={{
                          value: tr(
                            "Höhe über NN (m) — tief links → hoch rechts",
                            "Elevation a.s.l. (m) — low left → high right"
                          ),
                          position: "insideBottom",
                          offset: -10,
                          fontSize: 11,
                          fill: "var(--text-muted)",
                        }}
                      />
                      <YAxis
                        yAxisId="pain"
                        domain={[0, 10]}
                        ticks={[0, 2, 4, 6, 8, 10]}
                        tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      />
                      <YAxis
                        yAxisId="elev"
                        orientation="right"
                        domain={altitudeDomain}
                        tick={{ fontSize: 11, fill: "#34d399" }}
                        tickFormatter={(v: number) => `${Math.round(v)} m`}
                        width={54}
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const pt = payload[0].payload as (typeof altitudeLineData)[number];
                          const info = getPainLevelInfo(Math.round(pt.avgIntensity));
                          return (
                            <div className="rounded-xl p-3 bg-[var(--surface)] border border-[var(--border)] shadow-xl text-xs">
                              <div className="font-bold text-emerald-400">
                                {pt.elevationM} {tr("m ü. NN", "m a.s.l.")}
                                {pt.locations ? ` · ${pt.locations}` : ""}
                              </div>
                              <div className="mt-1 flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full"
                                  style={{ backgroundColor: info.color }}
                                />
                                <span>
                                  {tr("Ø Schmerz:", "Ø pain:")} <strong>{pt.avgIntensity}/10</strong>
                                  {pt.count > 1
                                    ? ` (${tr("Min", "Min")} ${pt.minIntensity} · ${tr("Max", "Max")} ${pt.maxIntensity})`
                                    : ""}
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)] mt-1">
                                {pt.count}{" "}
                                {pt.count === 1
                                  ? tr("Messpunkt", "reading point")
                                  : tr("Messpunkte", "reading points")}{" "}
                                · {tr("Klick zeigt Kopf-Ansicht", "click shows head view")}
                              </div>
                            </div>
                          );
                        }}
                      />
                      {/* Ansteigendes Höhenniveau-Profil von links nach rechts */}
                      <Area
                        yAxisId="elev"
                        type="monotone"
                        dataKey="elevationM"
                        stroke="#10b981"
                        strokeWidth={1.6}
                        strokeDasharray="4 3"
                        fill="url(#elevProfileGrad)"
                        dot={false}
                        activeDot={false}
                      />
                      {/* Max-Schmerzstärke als dezente obere Referenzlinie */}
                      <Line
                        yAxisId="pain"
                        type="monotone"
                        dataKey="maxIntensity"
                        stroke="#fb7185"
                        strokeWidth={1.4}
                        strokeDasharray="3 3"
                        dot={false}
                      />
                      {/* Ø Schmerzstärke über die Höhenstufen */}
                      <Line
                        yAxisId="pain"
                        type="monotone"
                        dataKey="avgIntensity"
                        stroke="#f97316"
                        strokeWidth={2.6}
                        dot={(props: unknown) => {
                          const { cx, cy, payload } = props as {
                            cx?: number;
                            cy?: number;
                            payload?: (typeof altitudeLineData)[number];
                          };
                          if (!cx || !cy || !payload) {
                            return <g key={`al-empty-${cx}-${cy}`} />;
                          }
                          const isSel = selectedReadingId === payload.readingId;
                          const color = getPainLevelInfo(
                            Math.round(payload.avgIntensity)
                          ).color;
                          return (
                            <circle
                              key={`al-${payload.elevationM}`}
                              cx={cx}
                              cy={cy}
                              r={isSel ? 6.5 : 4.8}
                              fill={color}
                              stroke="#ffffff"
                              strokeWidth={isSel ? 2.2 : 1.4}
                              style={{ cursor: "pointer" }}
                              onClick={() =>
                                selectReadingFromChart(
                                  payload.episodeId,
                                  payload.readingId
                                )
                              }
                            />
                          );
                        }}
                        activeDot={{ r: 7, stroke: "#ffffff", strokeWidth: 2 }}
                      />
                    </ComposedChart>
                  ) : (
                    <ScatterChart margin={{ top: 12, right: 18, left: -14, bottom: 16 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                        opacity={0.6}
                      />
                      <XAxis
                        type="number"
                        dataKey="elevationM"
                        name={tr("Höhe über NN", "Elevation a.s.l.")}
                        unit=" m"
                        domain={altitudeDomain}
                        tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                        label={{
                          value: tr("Höhe über NN (m)", "Elevation a.s.l. (m)"),
                          position: "insideBottom",
                          offset: -10,
                          fontSize: 11,
                          fill: "var(--text-muted)",
                        }}
                      />
                      <YAxis
                        type="number"
                        dataKey="intensity"
                        name={tr("Schmerzstärke", "Pain intensity")}
                        domain={[0, 10]}
                        ticks={[0, 2, 4, 6, 8, 10]}
                        tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      />
                      <ZAxis range={[65, 110]} />
                      <Tooltip
                        cursor={{ strokeDasharray: "3 3" }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const pt = payload[0].payload as (typeof altitudeScatterData)[number];
                          const info = getPainLevelInfoLoc(pt.intensity, locale);
                          return (
                            <div className="rounded-xl p-3 bg-[var(--surface)] border border-[var(--border)] shadow-xl text-xs">
                              <div className="font-bold">
                                {pt.elevationM} {tr("m ü. NN", "m a.s.l.")} · {pt.location}
                              </div>
                              <div className="mt-1 flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full"
                                  style={{ backgroundColor: info.color }}
                                />
                                <span>
                                  {tr("Schmerz:", "Pain:")}{" "}
                                  <strong>
                                    {pt.intensity}/10 ({info.label})
                                  </strong>
                                </span>
                              </div>
                              {pt.pressureHpa != null && (
                                <div className="text-sky-400 mt-0.5">
                                  {tr("Luftdruck:", "Air pressure:")} {Math.round(pt.pressureHpa)} hPa
                                </div>
                              )}
                              <div className="text-[11px] text-[var(--text-muted)] mt-1">
                                {formatDateTimeLoc(pt.recordedAt, locale)}
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Scatter
                        data={altitudeScatterData}
                        onClick={(entry) => {
                          const pt = entry as unknown as (typeof altitudeScatterData)[number];
                          if (pt?.episodeId && pt?.readingId) {
                            selectReadingFromChart(pt.episodeId, pt.readingId);
                          }
                        }}
                      >
                        {altitudeScatterData.map((pt) => {
                          const isSel = selectedReadingId === pt.readingId;
                          return (
                            <Cell
                              key={`alt-${pt.readingId}`}
                              fill={getPainLevelInfo(pt.intensity).color}
                              stroke={isSel ? "#ffffff" : "rgba(255,255,255,0.65)"}
                              strokeWidth={isSel ? 2.5 : 1.2}
                              style={{ cursor: "pointer" }}
                            />
                          );
                        })}
                      </Scatter>
                    </ScatterChart>
                  )}
                </ResponsiveContainer>
              </div>

              {data.stats.elevationStats && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {data.stats.elevationStats.bands.map((b) => (
                    <div key={b.id} className="card-elevated p-2.5">
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {b.id === "elev_low"
                          ? tr("Tiefland (< 200 m)", "Lowland (< 200 m)")
                          : b.id === "elev_mid"
                          ? tr("Hügelland (200–500 m)", "Hills (200–500 m)")
                          : b.id === "elev_high"
                          ? tr("Höher (> 500 m)", "Higher (> 500 m)")
                          : b.label}
                      </div>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-base font-bold">
                          {b.episodeCount}×
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {b.readingCount > 0
                            ? `Ø ${b.avgIntensity}/10 (${tr("Max", "Max")} ${b.maxIntensity})`
                            : tr("keine Daten", "no data")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* GEO-HEATMAP AUF KARTE (NUR WENN STANDORT/GEO FREIGEGEBEN) */}
      {data && allowGeo && (
        <section className="card p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[var(--brand)]" />
              {tr("Geo-Heatmap (Orte der Kopfschmerz-Episoden)", "Geo heatmap (locations of headache episodes)")}
            </h3>
            <span className="text-[11px] text-[var(--text-muted)]">
              OpenStreetMap
            </span>
          </div>
          <GeoHeatmap episodes={data.episodes} />
        </section>
      )}

      {/* VOLLSTÄNDIGE EPISODEN-DETAIL-LISTE FÜR PATIENT & ARZT */}
      {data && (
        <section className="card p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">
                {tr("Alle Episoden im Zeitraum", "All episodes in the period")} ({data.episodes.length}) –{" "}
                {tr("vollständige Daten", "complete data")}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {tr(
                  "Klick auf eine Episode oder „Detail“ zoomt den Zeitstrahl und zeigt die Schmerzbereiche am Kopf.",
                  "Clicking an episode or \u201cDetail\u201d zooms the timeline and shows the pain areas on the head."
                )}
              </p>
            </div>
            {readOnly && (
              <span className="rounded-full px-2.5 py-0.5 text-[11px] bg-sky-500/15 border border-sky-500/35 text-sky-300">
                {tr("Nur-Lese-Ansicht", "Read-only view")}
              </span>
            )}
          </div>

          {data.episodes.length === 0 ? (
            <div className="rounded-xl p-6 bg-[var(--surface-elevated)] text-center text-xs text-[var(--text-muted)]">
              {tr("Keine Kopfschmerz-Episoden im gewählten Zeitraum.", "No headache episodes in the selected period.")}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {data.episodes.map((ep) => {
                const isSelected = selectedEpisodeLive?.id === ep.id;
                const peakInfo = getPainLevelInfoLoc(ep.peakIntensity, locale);
                const w = ep.startWeather;
                return (
                  <article
                    key={ep.id}
                    onClick={() => {
                      const next = isSelected ? null : ep;
                      setZoomEpisode(next);
                      setInspectedEpisodeId(next?.id ?? null);
                      setSelectedReadingId(null);
                    }}
                    className={`rounded-xl p-4 border cursor-pointer transition flex flex-col gap-3 ${
                      isSelected
                        ? "bg-[var(--brand-soft)] border-[var(--brand)]"
                        : "bg-[var(--surface-elevated)]/60 border-[var(--border)] hover:border-[var(--brand)]/60"
                    }`}
                  >
                    {/* Kopfzeile der Episode */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className="w-11 h-11 rounded-xl flex flex-col items-center justify-center font-bold border shrink-0"
                          style={{
                            backgroundColor: `${peakInfo.color}24`,
                            borderColor: `${peakInfo.color}75`,
                            color: peakInfo.color,
                          }}
                        >
                          <span className="text-base leading-none">
                            {ep.peakIntensity}
                          </span>
                          <span className="text-[9px] opacity-80">/10</span>
                        </div>
                        <div className="text-xs">
                          <div className="font-bold text-sm flex flex-wrap items-center gap-2">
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
                            <span className="font-normal text-[var(--text-muted)]">
                              {tr("bis", "to")}{" "}
                              {ep.endedAt
                                ? formatDateTimeLoc(ep.endedAt, locale)
                                : tr("läuft noch", "ongoing")}
                            </span>
                          </div>
                          <div className="text-[var(--text-muted)] mt-0.5 flex flex-wrap items-center gap-2">
                            <span>
                              {tr("Dauer:", "Duration:")}{" "}
                              <strong>
                                {ep.endedAt
                                  ? formatDurationLoc(ep.durationMinutes, locale)
                                  : `${tr("aktiv", "active")} (${formatDurationLoc(ep.durationMinutes, locale)})`}
                              </strong>
                            </span>
                            <span>·</span>
                            <span>
                              {tr("Spitze:", "Peak:")} <strong>{ep.peakIntensity}/10</strong> (
                              {peakInfo.label})
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const next = isSelected ? null : ep;
                          setZoomEpisode(next);
                          setInspectedEpisodeId(next?.id ?? null);
                          setSelectedReadingId(null);
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 border text-xs shrink-0 ${
                          isSelected
                            ? "bg-[var(--brand)] text-slate-950 border-[var(--brand)] font-semibold"
                            : "bg-[var(--surface)] border-[var(--border)] hover:border-[var(--brand)]"
                        }`}
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                        <span>{isSelected ? t("analytics.zoomActive") : t("analytics.detailZoom")}</span>
                      </button>
                    </div>

                    {/* Wetter & Standort zu Beginn */}
                    {w && (
                      <div className="rounded-lg px-3 py-2 bg-[var(--surface)] border border-[var(--border)] text-xs flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span>
                          {getWeatherLabelLoc(w.weatherCode, w.conditionLabel, locale).emoji}{" "}
                          <strong>
                            {getWeatherLabelLoc(w.weatherCode, w.conditionLabel, locale).label}
                          </strong>
                          {w.temperatureC != null
                            ? `, ${w.temperatureC.toFixed(1)} °C`
                            : ""}
                          {w.humidityPct != null
                            ? `, ${Math.round(w.humidityPct)}% ${tr("Luftfeuchte", "humidity")}`
                            : ""}
                        </span>
                        {w.pressureHpa != null && (
                          <span className="text-sky-400">
                            {tr("Luftdruck:", "Air pressure:")}{" "}
                            <strong>{Math.round(w.pressureHpa)} hPa</strong> (
                            {getPressureSystemLabelLoc(
                              classifyPressure(w.pressureHpa).system,
                              locale
                            )}
                            )
                            {w.pressureDelta3h != null
                              ? ` · Δ3h: ${w.pressureDelta3h > 0 ? "+" : ""}${w.pressureDelta3h} hPa`
                              : ""}
                            {w.pressureDelta24h != null
                              ? ` · Δ24h: ${w.pressureDelta24h > 0 ? "+" : ""}${w.pressureDelta24h} hPa`
                              : ""}
                          </span>
                        )}
                        {w.locationLabel && (
                          <span className="text-[var(--text-muted)] inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {w.locationLabel} ({w.latitude.toFixed(3)},{" "}
                            {w.longitude.toFixed(3)})
                          </span>
                        )}
                      </div>
                    )}

                    {/* Alle einzelnen Messpunkte mit Bereichs-Leveln & GPS */}
                    <div className="flex flex-col gap-1">
                      <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                        {tr("Messpunkte", "Reading points")} ({ep.readings.length})
                      </div>
                      <div className="grid grid-cols-1 gap-1">
                        {ep.readings.map((r) => {
                          const rInfo = getPainLevelInfoLoc(r.intensity, locale);
                          return (
                            <div
                              key={r.id}
                              className="rounded-lg px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border)] text-xs flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                                  {formatDateTimeLoc(r.recordedAt, locale)}
                                </span>
                                <span
                                  className="rounded-full px-2 py-0.5 text-[11px] font-bold border"
                                  style={{
                                    backgroundColor: `${rInfo.color}24`,
                                    borderColor: `${rInfo.color}70`,
                                    color: rInfo.color,
                                  }}
                                >
                                  {r.intensity}/10 · {rInfo.label}
                                </span>
                                {r.regions.length > 0 && (
                                  <span>
                                    {r.regions
                                      .map((id) => {
                                        const name =
                                          getHeadRegionLabelLoc(id, locale);
                                        const rl = r.regionLevels?.[id];
                                        return rl ? `${name} (${rl})` : name;
                                      })
                                      .join(", ")}
                                  </span>
                                )}
                              </div>
                              {r.latitude != null && r.longitude != null && (
                                <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3" />
                                  {r.locationLabel ||
                                    `${r.latitude.toFixed(3)}, ${r.longitude.toFixed(3)}`}
                                  {r.elevationM != null
                                    ? ` · ${Math.round(r.elevationM)} ${tr("m ü. NN", "m a.s.l.")}`
                                    : ""}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Begleitsymptome & Alltags-Beeinträchtigung (ICHD-3) */}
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

                    {/* Akutmedikation, Prophylaxe, Hilfen, Ernährung & Auslöser */}
                    {ep.events.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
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
                            {ev.dosage && (
                              <span className="opacity-85">({ev.dosage})</span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Notizen */}
                    {ep.notes && (
                      <div className="text-xs text-[var(--text-muted)] bg-[var(--surface)] rounded-lg px-3 py-2 border border-[var(--border)]">
                        <strong className="text-[var(--text)]">{tr("Notiz:", "Note:")}</strong>{" "}
                        {ep.notes}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
