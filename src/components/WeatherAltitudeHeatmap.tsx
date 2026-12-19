"use client";

import { useMemo, useState } from "react";
import {
  Flame,
  TrendingDown,
  Gauge,
  Mountain,
  AlertCircle,
  CheckCircle2,
  Info,
  Grid2x2,
  AlignJustify,
  Pill,
  Clock,
  Sparkles,
  Droplets,
  Thermometer,
  CloudRain,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { TimelineAnalyticsDto } from "@/lib/client-types";
import {
  formatDateTimeDe,
  formatShortDateDe,
  formatTimeDe,
} from "@/lib/client-types";
import { getPainLevelInfo } from "@/lib/constants";
import {
  CircadianClockVisual,
  EfficacyLabList,
  RiskRatioLabBar,
  TriggerLabList,
} from "./ClinicalVisuals";

interface WeatherAltitudeHeatmapProps {
  data: TimelineAnalyticsDto;
  activeMinTs: number;
  activeMaxTs: number;
  mode: "tracks" | "matrix";
  onChangeMode: (mode: "tracks" | "matrix") => void;
  onSelectReading?: (episodeId: string, readingId: string) => void;
}

interface TrackSlot {
  key: string;
  startTs: number;
  endTs: number;
  label: string;
  fullLabel: string;
  maxPain: number;
  episodeCount: number;
  sampleEpisodeId: string | null;
  sampleReadingId: string | null;
  avgPressure: number | null;
  minDelta3h: number | null;
  avgElevationM: number | null;
  locationLabel: string | null;
  coincidentDropAndPain: boolean;
}

const ELEV_ROWS = [
  { id: "high", label: "> 1000 m (Gebirge)" },
  { id: "mid", label: "500–1000 m (Mittelgeb.)" },
  { id: "hills", label: "200–500 m (Hügelland)" },
  { id: "low", label: "< 200 m (Tiefland)" },
];

const TREND_COLS = [
  { id: "strong_drop", label: "Stark fallend", sub: "≤ −3 hPa / 3h" },
  { id: "drop", label: "Fallend", sub: "−3 bis −1 hPa" },
  { id: "stable", label: "Stabil", sub: "−1 bis +1 hPa" },
  { id: "rising", label: "Steigend", sub: "> +1 hPa / 3h" },
];

const SYSTEM_COLS = [
  { id: "low", label: "Tiefdruck", sub: "≤ 1005 hPa" },
  { id: "normal", label: "Normaldruck", sub: "1006–1019 hPa" },
  { id: "high", label: "Hochdruck", sub: "≥ 1020 hPa" },
];

function getPressureCellStyle(
  avgPressure: number | null,
  minDelta3h: number | null
): { bg: string; border: string; label: string; hasStrongDrop: boolean } {
  if (minDelta3h != null && minDelta3h <= -3) {
    return {
      bg: "rgba(217, 70, 239, 0.78)",
      border: "rgba(232, 121, 249, 0.9)",
      label: `Starker Abfall (${minDelta3h} hPa)`,
      hasStrongDrop: true,
    };
  }
  if (minDelta3h != null && minDelta3h <= -1) {
    return {
      bg: "rgba(245, 158, 11, 0.72)",
      border: "rgba(251, 191, 36, 0.9)",
      label: `Fallend (${minDelta3h} hPa)`,
      hasStrongDrop: false,
    };
  }
  if (avgPressure == null) {
    return {
      bg: "rgba(148, 163, 184, 0.12)",
      border: "rgba(148, 163, 184, 0.2)",
      label: "Keine Wetterdaten",
      hasStrongDrop: false,
    };
  }
  if (avgPressure <= 1005) {
    return {
      bg: "rgba(234, 179, 8, 0.55)",
      border: "rgba(250, 204, 21, 0.8)",
      label: `Tiefdruck (${Math.round(avgPressure)} hPa)`,
      hasStrongDrop: false,
    };
  }
  if (avgPressure >= 1020) {
    return {
      bg: "rgba(56, 189, 248, 0.52)",
      border: "rgba(125, 211, 252, 0.8)",
      label: `Hochdruck (${Math.round(avgPressure)} hPa)`,
      hasStrongDrop: false,
    };
  }
  return {
    bg: "rgba(100, 116, 139, 0.3)",
    border: "rgba(148, 163, 184, 0.35)",
    label: `Normaldruck (${Math.round(avgPressure)} hPa)`,
    hasStrongDrop: false,
  };
}

function getElevationCellStyle(elevM: number | null): {
  bg: string;
  border: string;
  bandLabel: string;
} {
  if (elevM == null) {
    return {
      bg: "rgba(148, 163, 184, 0.1)",
      border: "rgba(148, 163, 184, 0.18)",
      bandLabel: "Keine Messung",
    };
  }
  if (elevM >= 1000) {
    return {
      bg: "rgba(192, 38, 211, 0.72)",
      border: "rgba(232, 121, 249, 0.9)",
      bandLabel: `${elevM} m (Gebirge)`,
    };
  }
  if (elevM >= 500) {
    return {
      bg: "rgba(99, 102, 241, 0.72)",
      border: "rgba(129, 140, 248, 0.9)",
      bandLabel: `${elevM} m (Mittelgebirge)`,
    };
  }
  if (elevM >= 200) {
    return {
      bg: "rgba(16, 185, 129, 0.65)",
      border: "rgba(52, 211, 153, 0.85)",
      bandLabel: `${elevM} m (Hügelland)`,
    };
  }
  return {
    bg: "rgba(6, 182, 212, 0.55)",
    border: "rgba(34, 211, 238, 0.8)",
    bandLabel: `${elevM} m (Tiefland)`,
  };
}

export function WeatherAltitudeHeatmap({
  data,
  activeMinTs,
  activeMaxTs,
  mode,
  onChangeMode,
  onSelectReading,
}: WeatherAltitudeHeatmapProps) {
  const [matrixAxis, setMatrixAxis] = useState<"trend" | "system">("trend");
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [showAllWeatherSignals, setShowAllWeatherSignals] = useState(false);

  const insights = data.stats.patternInsights;

  // 3-Spuren-Zeit-Heatmap synchron zum aktuellen Zeitraum / Zoom berechnen
  const { slots, granularityLabel } = useMemo(() => {
    const spanMs = Math.max(3_600_000, activeMaxTs - activeMinTs);
    const spanHours = spanMs / 3_600_000;

    let stepMs: number;
    let gLabel: string;
    if (spanHours <= 48) {
      stepMs = 3_600_000; // Stündlich
      gLabel = "Stunden-Raster";
    } else if (spanHours <= 95 * 24) {
      stepMs = 24 * 3_600_000; // Täglich
      gLabel = "Tages-Raster";
    } else {
      stepMs = 7 * 24 * 3_600_000; // Wöchentlich
      gLabel = "Wochen-Raster";
    }

    // Stündlichen Luftdruck + 3h-Delta vorbereiten
    const sortedW = [...data.weatherHourly]
      .filter((w) => w.pressureHpa != null)
      .map((w) => ({
        ts: new Date(w.hourIso).getTime(),
        p: w.pressureHpa as number,
      }))
      .sort((a, b) => a.ts - b.ts);

    const weatherWithDelta = sortedW.map((w, idx) => {
      let delta3h: number | null = null;
      for (let j = idx - 1; j >= 0; j--) {
        const diffH = (w.ts - sortedW[j].ts) / 3_600_000;
        if (diffH >= 2.5 && diffH <= 4.5) {
          delta3h = Number((w.p - sortedW[j].p).toFixed(1));
          break;
        }
        if (diffH > 4.5) break;
      }
      return { ...w, delta3h };
    });

    // Startgrenze sauber runden
    const startAligned =
      stepMs === 3_600_000
        ? Math.floor(activeMinTs / 3_600_000) * 3_600_000
        : (() => {
            const d = new Date(activeMinTs);
            d.setHours(0, 0, 0, 0);
            return d.getTime();
          })();

    const result: TrackSlot[] = [];
    let cur = startAligned;
    let guard = 0;
    const maxSlots = stepMs === 3_600_000 ? 48 : stepMs === 24 * 3_600_000 ? 95 : 54;

    while (cur <= activeMaxTs && guard < maxSlots) {
      const next = cur + stepMs;
      const isoCur = new Date(cur).toISOString();

      // Wetterwerte in diesem Slot
      let pSum = 0;
      let pCount = 0;
      let minDelta3h: number | null = null;
      for (const w of weatherWithDelta) {
        if (w.ts >= cur && w.ts < next) {
          pSum += w.p;
          pCount += 1;
          if (w.delta3h != null) {
            minDelta3h = minDelta3h == null ? w.delta3h : Math.min(minDelta3h, w.delta3h);
          }
        }
      }

      // Schmerz & Höhe in diesem Slot
      let maxPain = 0;
      let sampleEpisodeId: string | null = null;
      let sampleReadingId: string | null = null;
      const epSet = new Set<string>();
      let elevSum = 0;
      let elevCount = 0;
      let locLabel: string | null = null;

      for (const ep of data.episodes) {
        const epStart = new Date(ep.startedAt).getTime();
        const epEnd = ep.endedAt ? new Date(ep.endedAt).getTime() : Date.now();
        if (epEnd < cur || epStart >= next) continue;

        epSet.add(ep.id);
        let foundReadingInSlot = false;
        for (const r of ep.readings) {
          const rTs = new Date(r.recordedAt).getTime();
          if (rTs >= cur && rTs < next) {
            foundReadingInSlot = true;
            if (r.intensity >= maxPain) {
              maxPain = r.intensity;
              sampleEpisodeId = ep.id;
              sampleReadingId = r.id;
            }
            if (r.elevationM != null) {
              elevSum += r.elevationM;
              elevCount += 1;
              if (!locLabel && r.locationLabel) locLabel = r.locationLabel;
            }
            if (r.weather?.pressureHpa != null && pCount === 0) {
              pSum += r.weather.pressureHpa;
              pCount += 1;
            }
            if (r.weather?.pressureDelta3h != null) {
              minDelta3h =
                minDelta3h == null
                  ? r.weather.pressureDelta3h
                  : Math.min(minDelta3h, r.weather.pressureDelta3h);
            }
          }
        }

        // Episode überspannt den Slot, auch ohne eigenen Messpunkt im Slot
        if (!foundReadingInSlot && ep.peakIntensity > maxPain) {
          maxPain = ep.peakIntensity;
          sampleEpisodeId = ep.id;
          sampleReadingId = ep.readings[0]?.id ?? null;
          const refElev =
            ep.readings.find((r) => r.elevationM != null)?.elevationM ??
            ep.startWeather?.elevationM ??
            null;
          if (refElev != null) {
            elevSum += refElev;
            elevCount += 1;
            if (!locLabel) {
              locLabel =
                ep.readings.find((r) => r.locationLabel)?.locationLabel ??
                ep.startWeather?.locationLabel ??
                null;
            }
          }
        }
      }

      const avgPressure = pCount > 0 ? Number((pSum / pCount).toFixed(1)) : null;
      const avgElevationM = elevCount > 0 ? Math.round(elevSum / elevCount) : null;

      // Prüfen ob ein Druckabfall in diesem oder dem vorherigen Slot zeitlich mit Schmerz zusammenfällt
      const prevSlot = result[result.length - 1];
      const dropHereOrPrev =
        (minDelta3h != null && minDelta3h <= -1) ||
        (prevSlot?.minDelta3h != null && prevSlot.minDelta3h <= -1);
      const coincidentDropAndPain = maxPain > 0 && dropHereOrPrev;

      const label =
        stepMs === 3_600_000
          ? formatTimeDe(isoCur)
          : formatShortDateDe(isoCur);
      const fullLabel =
        stepMs === 3_600_000
          ? formatDateTimeDe(isoCur)
          : stepMs === 24 * 3_600_000
          ? new Date(cur).toLocaleDateString("de-DE", {
              weekday: "short",
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
            })
          : `Woche ab ${formatShortDateDe(isoCur)}`;

      result.push({
        key: `${cur}`,
        startTs: cur,
        endTs: next,
        label,
        fullLabel,
        maxPain,
        episodeCount: epSet.size,
        sampleEpisodeId,
        sampleReadingId,
        avgPressure,
        minDelta3h,
        avgElevationM,
        locationLabel: locLabel,
        coincidentDropAndPain,
      });

      cur = next;
      guard += 1;
    }

    return { slots: result, granularityLabel: gLabel };
  }, [data.episodes, data.weatherHourly, activeMinTs, activeMaxTs]);

  const activeSlot = useMemo(() => {
    if (hoveredKey) {
      return slots.find((s) => s.key === hoveredKey) ?? null;
    }
    // Standardmäßig den letzten Slot mit Schmerz hervorheben
    return [...slots].reverse().find((s) => s.maxPain > 0) ?? slots[slots.length - 1] ?? null;
  }, [hoveredKey, slots]);

  // 2D-Matrix Daten
  const activeMatrix =
    matrixAxis === "trend"
      ? insights?.matrixByTrend ?? {}
      : insights?.matrixBySystem ?? {};
  const matrixCols = matrixAxis === "trend" ? TREND_COLS : SYSTEM_COLS;
  const hasUnknownElevRow =
    activeMatrix.unknown && Object.keys(activeMatrix.unknown).length > 0;
  const matrixRows = hasUnknownElevRow
    ? [...ELEV_ROWS, { id: "unknown", label: "Ohne Höhenangabe" }]
    : ELEV_ROWS;

  // Wähle die 2 aussagekräftigsten Wetter-Signale (immer Druckabfall + das stärkere aus Tief-/Hochdruck)
  const primaryDropSignal = insights?.signals.find(
    (s) => s.id === "pressure_drop_12h"
  );
  const lowSignal = insights?.signals.find((s) => s.id === "low_pressure");
  const highSignal = insights?.signals.find((s) => s.id === "high_pressure");
  const secondaryPressureSignal =
    highSignal &&
    lowSignal &&
    (highSignal.riskRatio ?? 0) > (lowSignal.riskRatio ?? 0) &&
    highSignal.status !== "normal"
      ? highSignal
      : lowSignal;

  const extraWeatherSignals = (insights?.signals ?? []).filter(
    (s) =>
      s.id !== primaryDropSignal?.id && s.id !== secondaryPressureSignal?.id
  );
  const hasElevatedExtraWeather = extraWeatherSignals.some(
    (s) => s.status === "elevated" || s.status === "moderate"
  );

  function getSignalIcon(id: string) {
    if (id === "pressure_drop_12h" || id === "pressure_swing_24h") {
      return <TrendingDown className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    }
    if (id === "temp_swing_24h") {
      return <Thermometer className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
    }
    if (id === "high_humidity") {
      return <Droplets className="w-3.5 h-3.5 text-cyan-400 shrink-0" />;
    }
    if (id === "precipitation") {
      return <CloudRain className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
    }
    return <Gauge className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
  }
  function renderSignalCard(
    sig: NonNullable<typeof primaryDropSignal>,
    icon: React.ReactNode
  ) {
    const isElevated = sig.status === "elevated";
    const isModerate = sig.status === "moderate";
    const isNormal = sig.status === "normal";

    return (
      <div
        key={sig.id}
        className={`rounded-xl p-3 border flex flex-col gap-2 ${
          isElevated
            ? "bg-amber-500/10 border-amber-500/55"
            : isModerate
            ? "bg-orange-500/5 border-orange-500/35"
            : "bg-[var(--surface-elevated)] border-[var(--border)]"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            {icon}
            <span>{sig.label}</span>
          </div>
          {isElevated ? (
            <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-500/25 text-amber-200 border border-amber-400/50 shrink-0">
              {sig.riskRatio}× häufiger
            </span>
          ) : isModerate ? (
            <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-orange-500/20 text-orange-200 border border-orange-400/40 shrink-0">
              {sig.riskRatio}× leicht erhöht
            </span>
          ) : isNormal ? (
            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
              <CheckCircle2 className="w-2.5 h-2.5" />
              {sig.riskRatio}× unauffällig
            </span>
          ) : (
            <span className="rounded-full px-2 py-0.5 text-[10px] font-medium bg-slate-500/20 text-[var(--text-muted)] shrink-0">
              Zu wenig Daten
            </span>
          )}
        </div>

        {/* Blutwert-artige Risikoskala (Normal 1,0× vs. Auffällig ≥ 1,8×) */}
        <RiskRatioLabBar riskRatio={sig.riskRatio} status={sig.status} />

        {/* Visueller Basisraten-Balkenvergleich */}
        {sig.baselinePct != null && (
          <div className="flex flex-col gap-1 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="w-20 text-[var(--text-muted)] shrink-0">
                Bei Attacken
              </span>
              <div className="flex-1 h-2 rounded-full bg-[var(--border)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, sig.episodePct)}%`,
                    backgroundColor: isElevated
                      ? "#f59e0b"
                      : isModerate
                      ? "#fb923c"
                      : "#38bdf8",
                  }}
                />
              </div>
              <span className="w-8 text-right font-semibold">{sig.episodePct}%</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-20 text-[var(--text-muted)] shrink-0">
                Normalzeit
              </span>
              <div className="flex-1 h-2 rounded-full bg-[var(--border)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-slate-400/70"
                  style={{ width: `${Math.min(100, sig.baselinePct)}%` }}
                />
              </div>
              <span className="w-8 text-right text-[var(--text-muted)]">
                {sig.baselinePct}%
              </span>
            </div>
          </div>
        )}

        <p className="text-[11px] text-[var(--text-muted)] leading-snug">
          {sig.summary}
        </p>
      </div>
    );
  }

  return (
    <section className="card p-3.5 sm:p-5 flex flex-col gap-4 w-full max-w-full min-w-0 overflow-hidden">
      {/* Kopfzeile mit Modus-Umschalter */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-400" />
            Wetter- &amp; Höhen-Heatmap (Muster &amp; Auffälligkeiten)
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Vergleicht deine Kopfschmerzen direkt mit dem tatsächlichen Wetter-Durchschnitt (Basisrate) im gewählten Zeitraum, um echte Zusammenhänge von Zufall zu trennen.
          </p>
        </div>

        <div
          role="group"
          aria-label="Ansicht Wetter- und Höhen-Heatmap"
          className="inline-flex rounded-xl p-0.5 bg-[var(--surface-elevated)] border border-[var(--border)] shrink-0"
        >
          <button
            type="button"
            onClick={() => onChangeMode("tracks")}
            aria-pressed={mode === "tracks"}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
              mode === "tracks"
                ? "bg-[var(--brand)] text-slate-950"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <AlignJustify className="w-3.5 h-3.5" />
            <span>3-Spuren-Zeit</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeMode("matrix")}
            aria-pressed={mode === "matrix"}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
              mode === "matrix"
                ? "bg-[var(--brand)] text-slate-950"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <Grid2x2 className="w-3.5 h-3.5" />
            <span>2D-Matrix</span>
          </button>
        </div>
      </div>

      {/* OBEN: 3 AUFFÄLLIGKEITS-KARTEN (BASISRATEN-CHECK) */}
      {insights && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {primaryDropSignal &&
            renderSignalCard(
              primaryDropSignal,
              <TrendingDown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
          {secondaryPressureSignal &&
            renderSignalCard(
              secondaryPressureSignal,
              <Gauge className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            )}

          {/* Höhen-Effekt-Karte */}
          <div
            className={`rounded-xl p-3 border flex flex-col gap-2 ${
              insights.altitudeEffect.status === "elevated"
                ? "bg-violet-500/10 border-violet-400/50"
                : "bg-[var(--surface-elevated)] border-[var(--border)]"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Mountain className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Höhen-Effekt (Schmerzstärke)</span>
              </div>
              {insights.altitudeEffect.status === "elevated" &&
              insights.altitudeEffect.deltaNrs != null ? (
                <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-violet-500/25 text-violet-200 border border-violet-400/50 shrink-0">
                  {insights.altitudeEffect.deltaNrs > 0 ? "+" : ""}
                  {insights.altitudeEffect.deltaNrs} NRS
                </span>
              ) : insights.altitudeEffect.status === "normal" ? (
                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  Ähnlich
                </span>
              ) : (
                <span className="rounded-full px-2 py-0.5 text-[10px] font-medium bg-slate-500/20 text-[var(--text-muted)] shrink-0">
                  ≥ 2 Höhen nötig
                </span>
              )}
            </div>

            {insights.altitudeEffect.lowestBandAvg != null &&
              insights.altitudeEffect.highestBandAvg != null && (
                <div className="flex items-center justify-between gap-2 text-[11px] bg-[var(--surface)] border border-[var(--border)] rounded-lg px-2.5 py-1.5">
                  <span>
                    {insights.altitudeEffect.lowestBandLabel}:{" "}
                    <strong>Ø {insights.altitudeEffect.lowestBandAvg}/10</strong>
                  </span>
                  <span className="opacity-50">vs.</span>
                  <span>
                    {insights.altitudeEffect.highestBandLabel}:{" "}
                    <strong>Ø {insights.altitudeEffect.highestBandAvg}/10</strong>
                  </span>
                </div>
              )}

            <p className="text-[11px] text-[var(--text-muted)] leading-snug">
              {insights.altitudeEffect.summary}
            </p>
          </div>
        </div>
      )}

      {/* ERWEITERTE WETTER-FAKTOREN (24h-Druck, Temperatur, Luftfeuchte, Regen – Basisrate) */}
      {insights && extraWeatherSignals.length > 0 && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setShowAllWeatherSignals((v) => !v)}
            className="self-start inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--brand)] hover:underline"
          >
            {showAllWeatherSignals || hasElevatedExtraWeather ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
            <span>
              {showAllWeatherSignals
                ? "Weitere Wetter-Faktoren ausblenden"
                : `Weitere Wetter-Korrelationen (${extraWeatherSignals.length}: 24h-Druck, Temperatur, Luftfeuchte, Niederschlag)`}
            </span>
          </button>

          {(showAllWeatherSignals || hasElevatedExtraWeather) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(showAllWeatherSignals
                ? extraWeatherSignals
                : extraWeatherSignals.filter(
                    (s) => s.status === "elevated" || s.status === "moderate"
                  )
              ).map((sig) => renderSignalCard(sig, getSignalIcon(sig.id)))}
            </div>
          )}
        </div>
      )}

      {/* MITTE: MODUS A (3-SPUREN-ZEIT-HEATMAP) ODER MODUS B (2D-MATRIX HÖHE x DRUCK) */}
      {mode === "tracks" ? (
        <div className="flex flex-col gap-3 w-full min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <span>
              <strong>{granularityLabel}</strong> ({slots.length} Abschnitte) ·
              Synchron zum aktuellen Zeitstrahl-Ausschnitt
            </span>
            <span>Antippen / Maus über Spalte zeigt alle Werte</span>
          </div>

          {/* 3 synchrone Farbbänder */}
          <div className="w-full max-w-full overflow-x-auto pb-1">
            <div className="min-w-[520px] flex flex-col gap-1.5">
              {/* Spur 1: Kopfschmerz (NRS) */}
              <div className="flex items-center gap-2">
                <div className="w-24 text-[11px] font-semibold text-orange-300 shrink-0">
                  1. Schmerz
                </div>
                <div
                  className="flex-1 grid gap-[2px]"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(1, slots.length)}, minmax(0, 1fr))`,
                  }}
                >
                  {slots.map((s) => {
                    const isHov = activeSlot?.key === s.key;
                    const painColor =
                      s.maxPain > 0 ? getPainLevelInfo(s.maxPain).color : null;
                    return (
                      <button
                        key={`p-${s.key}`}
                        type="button"
                        onMouseEnter={() => setHoveredKey(s.key)}
                        onFocus={() => setHoveredKey(s.key)}
                        onClick={() => {
                          setHoveredKey(s.key);
                          if (s.sampleEpisodeId && s.sampleReadingId && onSelectReading) {
                            onSelectReading(s.sampleEpisodeId, s.sampleReadingId);
                          }
                        }}
                        aria-label={`${s.fullLabel}: Schmerz ${s.maxPain}/10`}
                        className={`h-8 rounded-[4px] border flex items-center justify-center text-[10px] font-bold transition relative ${
                          isHov ? "ring-2 ring-white z-10" : ""
                        }`}
                        style={{
                          backgroundColor: painColor
                            ? `${painColor}cc`
                            : "rgba(148, 163, 184, 0.12)",
                          borderColor: painColor
                            ? painColor
                            : "rgba(148, 163, 184, 0.2)",
                          color: s.maxPain > 0 ? "#ffffff" : "transparent",
                        }}
                      >
                        {slots.length <= 32 && s.maxPain > 0 ? s.maxPain : ""}
                        {s.coincidentDropAndPain && (
                          <span
                            title="Zeitlich nahe an Luftdruckabfall"
                            className="absolute -top-1 -right-0.5 w-2 h-2 rounded-full bg-fuchsia-400 border border-slate-950"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Spur 2: Luftdruck & 3h-Abfall */}
              <div className="flex items-center gap-2">
                <div className="w-24 text-[11px] font-semibold text-sky-300 shrink-0">
                  2. Luftdruck
                </div>
                <div
                  className="flex-1 grid gap-[2px]"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(1, slots.length)}, minmax(0, 1fr))`,
                  }}
                >
                  {slots.map((s) => {
                    const isHov = activeSlot?.key === s.key;
                    const pStyle = getPressureCellStyle(s.avgPressure, s.minDelta3h);
                    return (
                      <button
                        key={`w-${s.key}`}
                        type="button"
                        onMouseEnter={() => setHoveredKey(s.key)}
                        onFocus={() => setHoveredKey(s.key)}
                        onClick={() => setHoveredKey(s.key)}
                        aria-label={`${s.fullLabel}: ${pStyle.label}`}
                        className={`h-6 rounded-[4px] border flex items-center justify-center text-[9px] font-bold text-white transition ${
                          isHov ? "ring-2 ring-white z-10" : ""
                        }`}
                        style={{
                          backgroundColor: pStyle.bg,
                          borderColor: pStyle.border,
                        }}
                      >
                        {slots.length <= 36 && pStyle.hasStrongDrop ? "↓" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Spur 3: Höhe ü. NN */}
              <div className="flex items-center gap-2">
                <div className="w-24 text-[11px] font-semibold text-emerald-300 shrink-0">
                  3. Höhe ü. NN
                </div>
                <div
                  className="flex-1 grid gap-[2px]"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(1, slots.length)}, minmax(0, 1fr))`,
                  }}
                >
                  {slots.map((s) => {
                    const isHov = activeSlot?.key === s.key;
                    const eStyle = getElevationCellStyle(s.avgElevationM);
                    return (
                      <button
                        key={`e-${s.key}`}
                        type="button"
                        onMouseEnter={() => setHoveredKey(s.key)}
                        onFocus={() => setHoveredKey(s.key)}
                        onClick={() => setHoveredKey(s.key)}
                        aria-label={`${s.fullLabel}: ${eStyle.bandLabel}`}
                        className={`h-5 rounded-[4px] border transition ${
                          isHov ? "ring-2 ring-white z-10" : ""
                        }`}
                        style={{
                          backgroundColor: eStyle.bg,
                          borderColor: eStyle.border,
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Zeitachse unten (5–7 gleichmäßige Beschriftungen) */}
              <div className="flex items-center gap-2 pt-0.5">
                <div className="w-24 shrink-0" />
                <div className="flex-1 flex justify-between text-[10px] text-[var(--text-muted)]">
                  {(() => {
                    if (slots.length === 0) return null;
                    const tickIdx = Array.from(
                      new Set([
                        0,
                        Math.floor((slots.length - 1) * 0.25),
                        Math.floor((slots.length - 1) * 0.5),
                        Math.floor((slots.length - 1) * 0.75),
                        slots.length - 1,
                      ])
                    );
                    return tickIdx.map((idx) => (
                      <span key={`lbl-${idx}`}>{slots[idx]?.label}</span>
                    ));
                  })()}
                </div>
              </div>
            </div>
          </div>

          {/* Detail-Leiste für die gewählte / gehoverte Spalte */}
          {activeSlot && (
            <div className="rounded-xl px-3.5 py-2.5 bg-[var(--surface-elevated)] border border-[var(--border)] text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong className="text-[var(--text)]">{activeSlot.fullLabel}</strong>
                <span>
                  Schmerz:{" "}
                  <strong
                    style={{
                      color:
                        activeSlot.maxPain > 0
                          ? getPainLevelInfo(activeSlot.maxPain).color
                          : "var(--text-muted)",
                    }}
                  >
                    {activeSlot.maxPain > 0
                      ? `${activeSlot.maxPain}/10 (${getPainLevelInfo(activeSlot.maxPain).label})`
                      : "0 (schmerzfrei)"}
                  </strong>
                </span>
                <span className="text-sky-300">
                  Druck:{" "}
                  <strong>
                    {activeSlot.avgPressure != null
                      ? `${Math.round(activeSlot.avgPressure)} hPa MSLP`
                      : "–"}
                  </strong>
                  {activeSlot.minDelta3h != null
                    ? ` (3h: ${activeSlot.minDelta3h > 0 ? "+" : ""}${activeSlot.minDelta3h} hPa)`
                    : ""}
                </span>
                <span className="text-emerald-300">
                  Höhe:{" "}
                  <strong>
                    {activeSlot.avgElevationM != null
                      ? `${activeSlot.avgElevationM} m ü. NN`
                      : "keine Messung"}
                  </strong>
                  {activeSlot.locationLabel ? ` (${activeSlot.locationLabel})` : ""}
                </span>
              </div>
              {activeSlot.coincidentDropAndPain && (
                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-fuchsia-500/20 border border-fuchsia-400/50 text-fuchsia-200">
                  <AlertCircle className="w-3 h-3" />
                  Koinzidenz: Druckabfall + Kopfschmerz
                </span>
              )}
            </div>
          )}

          {/* Farb-Legende der 3 Spuren */}
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="font-semibold text-orange-300">Schmerz:</span>
              <span className="w-2.5 h-2.5 rounded-sm bg-yellow-400 inline-block" /> 1–3
              <span className="w-2.5 h-2.5 rounded-sm bg-orange-500 inline-block" /> 4–6
              <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" /> 7–10
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="font-semibold text-sky-300">Luftdruck:</span>
              <span className="w-2.5 h-2.5 rounded-sm bg-fuchsia-500 inline-block" /> stark fallend
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" /> fallend
              <span className="w-2.5 h-2.5 rounded-sm bg-yellow-500/70 inline-block" /> Tief
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-400/70 inline-block" /> Hoch
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="font-semibold text-emerald-300">Höhe:</span>
              <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500/70 inline-block" /> &lt;200m
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/80 inline-block" /> 200–500m
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500/80 inline-block" /> 500–1000m
              <span className="w-2.5 h-2.5 rounded-sm bg-fuchsia-600/80 inline-block" /> &gt;1000m
            </span>
          </div>
        </div>
      ) : (
        /* MODUS B: 2D-MATRIX (HÖHE x LUFTDRUCK / DRUCK-DYNAMIK) */
        <div className="flex flex-col gap-3 w-full min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-muted)]">
              Farbe = Ø Schmerzstärke (NRS 0–10) · Zahl = Ø NRS und Anzahl Episoden je Kombination
            </span>
            <div className="inline-flex rounded-lg p-0.5 bg-[var(--surface-elevated)] border border-[var(--border)] text-[11px]">
              <button
                type="button"
                onClick={() => setMatrixAxis("trend")}
                className={`rounded-md px-2 py-1 font-medium transition ${
                  matrixAxis === "trend"
                    ? "bg-[var(--brand-soft)] text-[var(--text)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                3h-Druck-Dynamik
              </button>
              <button
                type="button"
                onClick={() => setMatrixAxis("system")}
                className={`rounded-md px-2 py-1 font-medium transition ${
                  matrixAxis === "system"
                    ? "bg-[var(--brand-soft)] text-[var(--text)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                Tief / Normal / Hoch
              </button>
            </div>
          </div>

          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full text-xs border-separate border-spacing-1">
              <thead>
                <tr>
                  <th className="text-left text-[11px] font-semibold text-[var(--text-muted)] px-1.5 py-1 w-28 sm:w-40">
                    Höhe \ Druck
                  </th>
                  {matrixCols.map((col) => (
                    <th key={col.id} className="text-center px-2 py-1">
                      <div className="font-semibold text-[var(--text)]">
                        {col.label}
                      </div>
                      <div className="text-[10px] font-normal text-[var(--text-muted)]">
                        {col.sub}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixRows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-2 py-2 font-medium text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                      {row.label}
                    </td>
                    {matrixCols.map((col) => {
                      const cell = activeMatrix[row.id]?.[col.id];
                      if (!cell || cell.count === 0) {
                        return (
                          <td
                            key={`${row.id}-${col.id}`}
                            className="rounded-xl px-2 py-3 text-center text-[11px] text-[var(--text-muted)]/50 bg-[var(--surface-elevated)]/60 border border-[var(--border)]/60"
                          >
                            –
                          </td>
                        );
                      }
                      const pInfo = getPainLevelInfo(Math.round(cell.avgIntensity));
                      return (
                        <td
                          key={`${row.id}-${col.id}`}
                          className="rounded-xl px-2 py-2.5 text-center border"
                          style={{
                            backgroundColor: `${pInfo.color}30`,
                            borderColor: `${pInfo.color}95`,
                          }}
                        >
                          <div className="text-sm font-bold text-[var(--text)]">
                            Ø {cell.avgIntensity}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {cell.count}× · Max {cell.maxIntensity}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* KLINISCHE KORRELATIONEN: MEDIKAMENTEN-WIRKUNG (2h), TAGESZEIT & TRIGGER-TREFFERQUOTE */}
      {insights && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 pt-2 border-t border-[var(--border)]">
          {/* 1. Medikamenten- & Hilfen-Wirkungsanalyse (IHS 2h-Endpunkt) */}
          <div className="rounded-xl p-3 bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Pill className="w-3.5 h-3.5 text-sky-400" />
              <span>Wirkungsanalyse (IHS 2h-Endpunkt)</span>
            </div>
            {(insights.medicationEfficacy?.length ?? 0) === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                Keine Akutmedikamente oder Hilfen im Zeitraum erfasst.
              </p>
            ) : (
              <EfficacyLabList items={insights.medicationEfficacy!} />
            )}
          </div>

          {/* 2. Tageszeit-Verteilung bei Attackenbeginn (Analoge 24h-Uhr) */}
          <div className="rounded-xl p-3 bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Clock className="w-3.5 h-3.5 text-orange-400" />
              <span>Tageszeit bei Attackenbeginn (24h-Uhr)</span>
            </div>
            {(insights.timeOfDayDistribution?.length ?? 0) === 0 ||
            data.stats.episodeCount === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                Keine Episoden im Zeitraum.
              </p>
            ) : (
              <CircadianClockVisual rows={insights.timeOfDayDistribution!} />
            )}
          </div>

          {/* 3. Trigger- & Ernährungs-Trefferquote (0–24h Vorlauf mit Piktogrammen & Skala) */}
          <div className="rounded-xl p-3 bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-violet-400" />
              <span>Auslöser-Trefferquote (0–24h)</span>
            </div>
            {(insights.triggerCorrelations?.length ?? 0) === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                Keine Ernährung oder Auslöser im Zeitraum erfasst.
              </p>
            ) : (
              <TriggerLabList items={insights.triggerCorrelations!} />
            )}
          </div>
        </div>
      )}

      {/* Sachlicher medizinischer Hinweis */}
      <div className="flex items-start gap-2 text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border)]">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--brand)]" />
        <span>
          Ein erhöhter Risiko-Faktor (&gt; 1,8×) hebt einen auffälligen zeitlichen Zusammenhang gegenüber dem Gesamtwetter hervor – er ersetzt jedoch keinen Kausalbeweis (andere Faktoren wie Schlaf, Stress oder Zyklus können parallel wirken).
        </span>
      </div>
    </section>
  );
}
