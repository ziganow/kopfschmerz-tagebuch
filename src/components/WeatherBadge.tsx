"use client";

import { ArrowDownRight, ArrowUpRight, Minus, MapPin, Gauge } from "lucide-react";
import type { WeatherSnapshotDto } from "@/lib/client-types";
import { classifyPressure } from "@/lib/constants";
import {
  getPressureSystemLabelLoc,
  getPressureTrendLabelLoc,
  getWeatherLabelLoc,
  useI18n,
} from "@/lib/i18n";

interface WeatherBadgeProps {
  weather: WeatherSnapshotDto | null;
  compact?: boolean;
}

export function WeatherBadge({ weather, compact = false }: WeatherBadgeProps) {
  const { tr, locale } = useI18n();

  if (!weather) return null;

  const wmo = getWeatherLabelLoc(weather.weatherCode, weather.conditionLabel, locale);
  const pressure = classifyPressure(weather.pressureHpa);
  const pressureLabel = getPressureSystemLabelLoc(pressure.system, locale);
  const trendLabel = getPressureTrendLabelLoc(weather.pressureDelta3h, locale);

  const delta = weather.pressureDelta3h;
  const TrendIcon =
    delta != null && delta <= -1
      ? ArrowDownRight
      : delta != null && delta >= 1
      ? ArrowUpRight
      : Minus;

  const pressureBadgeClass =
    pressure.system === "high"
      ? "bg-sky-500/15 text-sky-400 border-sky-500/30"
      : pressure.system === "low"
      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
      : "bg-slate-500/15 text-[var(--text-muted)] border-[var(--border)]";

  if (compact) {
    return (
      <div className="inline-flex flex-wrap items-center gap-1.5 text-xs">
        <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 bg-[var(--surface-elevated)] border border-[var(--border)]">
          <span>{wmo.emoji}</span>
          <span>{wmo.label}</span>
          {weather.temperatureC != null && (
            <span className="font-medium">{Math.round(weather.temperatureC)}°C</span>
          )}
        </span>
        {weather.pressureHpa != null && (
          <span
            title={tr("Meereshöhen-Luftdruck (MSLP, auf Meereshöhe reduziert)", "Mean sea level pressure (MSLP, reduced to sea level)")}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 border font-medium ${pressureBadgeClass}`}
          >
            <Gauge className="w-3 h-3" />
            <span>
              {Math.round(weather.pressureHpa)} hPa MSLP · {pressureLabel}
            </span>
            {delta != null && (
              <span className="inline-flex items-center opacity-85">
                <TrendIcon className="w-3 h-3" />
                {delta > 0 ? `+${delta}` : delta}
              </span>
            )}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="card-elevated p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2.5">
        <span className="text-2xl leading-none" aria-hidden="true">
          {wmo.emoji}
        </span>
        <div>
          <div className="font-semibold text-sm flex items-center gap-1.5">
            <span>{wmo.label}</span>
            {weather.temperatureC != null && (
              <span>· {weather.temperatureC.toFixed(1)} °C</span>
            )}
          </div>
          <div className="text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
            {weather.locationLabel && (
              <>
                <MapPin className="w-3 h-3" />
                <span>{weather.locationLabel}</span>
              </>
            )}
            {weather.humidityPct != null && (
              <span>· {Math.round(weather.humidityPct)}% {tr("Luftfeuchte", "humidity")}</span>
            )}
          </div>
        </div>
      </div>

      {weather.pressureHpa != null && (
        <div
          title={tr("Meereshöhen-Luftdruck (MSLP, auf Meereshöhe reduziert)", "Mean sea level pressure (MSLP, reduced to sea level)")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 border ${pressureBadgeClass}`}
        >
          <Gauge className="w-4 h-4 shrink-0" />
          <div>
            <div className="font-semibold">
              {Math.round(weather.pressureHpa)} hPa (MSLP) · {pressureLabel}
            </div>
            {delta != null && (
              <div className="text-[11px] opacity-85 flex items-center gap-0.5">
                <TrendIcon className="w-3 h-3" />
                <span>
                  3h: {delta > 0 ? `+${delta}` : delta} hPa ({trendLabel})
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
