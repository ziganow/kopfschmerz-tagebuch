"use client";

import { getPainLevelInfo } from "@/lib/constants";
import { useTranslations } from "@/lib/i18n";

interface PainSliderProps {
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  label?: string;
}

export function PainSlider({
  value,
  onChange,
  min = 0,
  max = 10,
  label,
}: PainSliderProps) {
  const { t } = useTranslations();

  const QUICK_STOPS = [
    { val: 0, label: t("pain.levels.none") },
    { val: 2, label: t("pain.levels.light") },
    { val: 4, label: t("pain.levels.mild") },
    { val: 6, label: t("pain.levels.moderate") },
    { val: 8, label: t("pain.levels.severe") },
    { val: 10, label: t("pain.levels.maximum") },
  ];

  const displayLabel = label ?? t("pain.intensity");
  const info = getPainLevelInfo(value);
  const stops = QUICK_STOPS.filter((s) => s.val >= min && s.val <= max);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-[var(--text-muted)] min-w-0">
          {displayLabel}
        </span>
        <div
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs sm:text-sm font-semibold border max-w-full"
          style={{
            backgroundColor: `${info.color}24`,
            borderColor: `${info.color}80`,
            color: "var(--text)",
          }}
        >
          <span
            className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: info.color }}
          />
          <span className="truncate">
            {value}/10 · {info.label}
          </span>
        </div>
      </div>

      <div className="py-1">
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={displayLabel}
          aria-valuetext={`${value} ${t("ui.close")}: ${info.label}`}
          className="pain-slider"
          style={
            {
              "--slider-color": info.color,
              background:
                "linear-gradient(to right, #22c55e 0%, #84cc16 20%, #eab308 42%, #f97316 70%, #dc2626 100%)",
              boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.18)",
            } as React.CSSProperties
          }
        />
        <div className="flex justify-between gap-1 text-[10px] sm:text-[11px] text-[var(--text-muted)] mt-1.5 px-0.5">
          <span>{min === 0 ? `0 ${t("pain.levels.none")}` : `1 ${t("pain.levels.light")}`}</span>
          <span>5 {t("pain.levels.moderate")}</span>
          <span className="text-right">10 {t("pain.levels.maximum")}</span>
        </div>
      </div>

      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))` }}
      >
        {stops.map((stop) => {
          const active = value === stop.val;
          const stopInfo = getPainLevelInfo(stop.val);
          return (
            <button
              key={stop.val}
              type="button"
              onClick={() => onChange(stop.val)}
              className="rounded-lg py-1.5 px-1 text-[11px] font-medium border transition text-center"
              style={{
                backgroundColor: active
                  ? `${stopInfo.color}30`
                  : "var(--surface-elevated)",
                borderColor: active ? stopInfo.color : "var(--border)",
                color: "var(--text)",
              }}
            >
              <div className="font-bold text-xs">{stop.val}</div>
              <div className="truncate opacity-80">{stop.label}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
