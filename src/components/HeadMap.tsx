"use client";

import { useEffect, useRef, useState } from "react";
import { Trash2, Check } from "lucide-react";
import {
  getPainLevelInfo,
  WHOLE_HEAD_REGIONS,
  type HeadRegionId,
} from "@/lib/constants";
import {
  getHeadRegionLabelLoc,
  getPainLevelInfoLoc,
  useI18n,
} from "@/lib/i18n";

interface HeadMapProps {
  /** Individual pain level (1-10) per clicked head area */
  regionLevels?: Record<string, number>;
  onChangeRegionLevels?: (next: Record<string, number>) => void;
  /** Default level when a new area is clicked for the first time */
  defaultLevel?: number;
  readOnly?: boolean;
  /** Aggregated frequency heatmap (for overall evaluation) */
  heatmapCounts?: Record<string, number>;
  compact?: boolean;
}

const FRONT_BADGE_POS: Partial<Record<HeadRegionId, { x: number; y: number }>> = {
  crown: { x: 100, y: 40 },
  forehead: { x: 100, y: 70 },
  temple_right: { x: 51, y: 92 },
  temple_left: { x: 149, y: 92 },
  eye_right: { x: 77, y: 106 },
  eye_left: { x: 123, y: 106 },
  sinus: { x: 100, y: 140 },
  jaw: { x: 100, y: 178 },
};

const BACK_BADGE_POS: Partial<Record<HeadRegionId, { x: number; y: number }>> = {
  crown: { x: 100, y: 44 },
  occiput_left: { x: 75, y: 102 },
  occiput_right: { x: 125, y: 102 },
  occiput_base: { x: 100, y: 153 },
  neck: { x: 100, y: 205 },
};

const QUICK_LEVELS = [0, 2, 4, 6, 8, 10];

export function HeadMap({
  regionLevels = {},
  onChangeRegionLevels,
  defaultLevel = 5,
  readOnly = false,
  heatmapCounts,
  compact = false,
}: HeadMapProps) {
  const { tr, locale } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const [activePopover, setActivePopover] = useState<{
    regionId: HeadRegionId;
    x: number;
    y: number;
  } | null>(null);

  const maxHeat = heatmapCounts
    ? Math.max(1, ...Object.values(heatmapCounts))
    : 1;

  // Close on outside click or Escape
  useEffect(() => {
    if (!activePopover) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setActivePopover(null);
    }
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node | null;
      if (popoverRef.current && target && popoverRef.current.contains(target)) {
        return;
      }
      // When an SVG area is clicked, its onClick handles repositioning
      if (
        target instanceof Element &&
        target.closest("[data-head-zone='true']")
      ) {
        return;
      }
      setActivePopover(null);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [activePopover]);

  function openZonePopover(
    id: HeadRegionId,
    clientX?: number,
    clientY?: number
  ) {
    if (readOnly || !onChangeRegionLevels) return;

    // If the area is not active yet: activate with the current default level
    if (regionLevels[id] === undefined) {
      const initialLvl = Math.max(1, Math.min(10, Math.round(defaultLevel || 5)));
      onChangeRegionLevels({
        ...regionLevels,
        [id]: initialLvl,
      });
    }

    const rect = containerRef.current?.getBoundingClientRect();
    if (rect && clientX !== undefined && clientY !== undefined) {
      const popoverW = 248;
      const rawX = clientX - rect.left;
      const rawY = clientY - rect.top;
      const clampedX = Math.max(
        popoverW / 2 + 4,
        Math.min(rect.width - popoverW / 2 - 4, rawX)
      );
      const clampedY = Math.max(12, Math.min(rect.height - 12, rawY));
      setActivePopover({ regionId: id, x: clampedX, y: clampedY });
    } else if (rect) {
      setActivePopover({ regionId: id, x: rect.width / 2, y: rect.height / 2 });
    } else {
      setActivePopover({ regionId: id, x: 140, y: 120 });
    }
  }

  function setZoneLevel(id: HeadRegionId, level: number) {
    if (!onChangeRegionLevels) return;
    const rounded = Math.round(level);
    if (rounded <= 0) {
      const next = { ...regionLevels };
      delete next[id];
      onChangeRegionLevels(next);
      return;
    }
    const clamped = Math.max(1, Math.min(10, rounded));
    onChangeRegionLevels({
      ...regionLevels,
      [id]: clamped,
    });
  }

  function removeZone(id: HeadRegionId) {
    if (!onChangeRegionLevels) return;
    const next = { ...regionLevels };
    delete next[id];
    onChangeRegionLevels(next);
    if (activePopover?.regionId === id) {
      setActivePopover(null);
    }
  }

  function getEffectiveLevel(id: HeadRegionId): number | undefined {
    const direct = regionLevels[id];
    if (direct !== undefined) return direct;
    // Backwards compatibility for older entries with generic "occiput"
    if (
      (id === "occiput_left" || id === "occiput_right" || id === "occiput_base") &&
      regionLevels.occiput !== undefined
    ) {
      return regionLevels.occiput;
    }
    return undefined;
  }

  function getEffectiveHeatCount(id: HeadRegionId): number {
    if (!heatmapCounts) return 0;
    const direct = heatmapCounts[id] ?? 0;
    if (
      id === "occiput_left" ||
      id === "occiput_right" ||
      id === "occiput_base"
    ) {
      return direct + (heatmapCounts.occiput ?? 0);
    }
    return direct;
  }

  function applyWholeHead() {
    if (readOnly || !onChangeRegionLevels) return;
    const lvl = Math.max(1, Math.min(10, Math.round(defaultLevel || 5)));
    const next: Record<string, number> = {};
    for (const id of WHOLE_HEAD_REGIONS) {
      next[id] = lvl;
    }
    onChangeRegionLevels(next);
    setActivePopover(null);
  }

  function getZoneStyle(id: HeadRegionId) {
    if (heatmapCounts) {
      const c = getEffectiveHeatCount(id);
      if (c === 0) {
        return {
          fill: "var(--surface-elevated)",
          fillOpacity: 0.55,
          stroke: "var(--border)",
          strokeWidth: 1.5,
        };
      }
      const ratio = c / maxHeat;
      return {
        fill: ratio > 0.65 ? "#ef4444" : ratio > 0.35 ? "#f97316" : "#eab308",
        fillOpacity: 0.35 + ratio * 0.55,
        stroke: ratio > 0.65 ? "#f87171" : "#fb923c",
        strokeWidth: 2,
      };
    }

    const lvl = getEffectiveLevel(id);
    if (lvl !== undefined && lvl > 0) {
      const color = getPainLevelInfo(lvl).color;
      const isFocused = activePopover?.regionId === id;
      return {
        fill: color,
        fillOpacity: 0.55 + (lvl / 10) * 0.35,
        stroke: isFocused ? "#ffffff" : color,
        strokeWidth: isFocused ? 3 : 2.3,
      };
    }
    return {
      fill: "var(--surface-elevated)",
      fillOpacity: 0.7,
      stroke: "var(--border)",
      strokeWidth: 1.5,
    };
  }

  function ZoneProps(id: HeadRegionId) {
    const label = getHeadRegionLabelLoc(id, locale);
    const lvl = getEffectiveLevel(id);
    const count = heatmapCounts ? getEffectiveHeatCount(id) : undefined;
    const ariaLabel =
      count !== undefined
        ? tr(`${label}: ${count}x`, `${label}: ${count}×`)
        : lvl !== undefined
        ? tr(`${label}: Level ${lvl} von 10`, `${label}: level ${lvl} of 10`)
        : label;

    return {
      ...getZoneStyle(id),
      "data-head-zone": "true",
      role: readOnly ? undefined : ("button" as const),
      tabIndex: readOnly ? undefined : 0,
      "aria-pressed": readOnly ? undefined : lvl !== undefined,
      "aria-label": ariaLabel,
      className: readOnly
        ? "transition-all duration-150"
        : "cursor-pointer transition-all duration-150 hover:opacity-95 focus:outline-none",
      onClick: (e: React.MouseEvent<SVGElement>) => {
        openZonePopover(id, e.clientX, e.clientY);
      },
      onKeyDown: (e: React.KeyboardEvent<SVGElement>) => {
        if (!readOnly && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          openZonePopover(id, r.left + r.width / 2, r.top + r.height / 2);
        }
      },
    };
  }

  function renderBadges(
    positions: Partial<Record<HeadRegionId, { x: number; y: number }>>
  ) {
    return (Object.entries(positions) as Array<[HeadRegionId, { x: number; y: number }]>).map(
      ([id, pos]) => {
        if (heatmapCounts) {
          const c = getEffectiveHeatCount(id);
          if (c <= 0) return null;
          return (
            <g key={`badge-${id}`} style={{ pointerEvents: "none" }}>
              <circle
                cx={pos.x}
                cy={pos.y}
                r={10.5}
                fill="rgba(15, 23, 42, 0.85)"
                stroke="rgba(255,255,255,0.6)"
                strokeWidth="1.2"
              />
              <text
                x={pos.x}
                y={pos.y + 3.5}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                fill="#ffffff"
              >
                {c}×
              </text>
            </g>
          );
        }

        const lvl = getEffectiveLevel(id);
        if (lvl === undefined || lvl <= 0) return null;
        const color = getPainLevelInfo(lvl).color;
        return (
          <g key={`badge-${id}`} style={{ pointerEvents: "none" }}>
            <circle
              cx={pos.x}
              cy={pos.y}
              r={10.5}
              fill="rgba(15, 23, 42, 0.88)"
              stroke={color}
              strokeWidth="2"
            />
            <text
              x={pos.x}
              y={pos.y + 3.8}
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill="#ffffff"
            >
              {lvl}
            </text>
          </g>
        );
      }
    );
  }

  const activeEntries = Object.entries(regionLevels).filter(
    ([, lvl]) => typeof lvl === "number" && lvl > 0
  );

  const popoverLevel = activePopover
    ? getEffectiveLevel(activePopover.regionId) ?? 0
    : defaultLevel;
  const popoverInfo = getPainLevelInfoLoc(popoverLevel, locale);

  return (
    <div ref={containerRef} className="relative flex flex-col gap-2.5">
      {/* Clear anatomical orientation (physician's / opposite-person view) */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-[var(--text-muted)] px-0.5">
        <span>
          {tr("Blick von außen", "View from outside")} ·{" "}
          <strong className="text-[var(--text)]">R</strong>{" "}
          {tr("= deine rechte,", "= your right,")}{" "}
          <strong className="text-[var(--text)]">L</strong>{" "}
          {tr("= deine linke Seite", "= your left side")}
        </span>
        {!readOnly && !heatmapCounts && onChangeRegionLevels && (
          <button
            type="button"
            onClick={applyWholeHead}
            className="rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] text-[var(--text)] transition"
          >
            {tr("Ganzer Kopf (diffus)", "Whole head (diffuse)")}
          </button>
        )}
      </div>

      <div
        className={`grid grid-cols-2 ${compact ? "gap-1.5 sm:gap-2" : "gap-2 sm:gap-4"} items-start justify-items-center w-full`}
      >
        {/* FRONT VIEW */}
        <div className="flex flex-col items-center w-full min-w-0 max-w-[185px]">
          <span className="text-[11px] sm:text-xs font-medium text-[var(--text-muted)] mb-1 text-center">
            {tr("Vorne (Gegenüber)", "Front (facing you)")}
          </span>
          <svg
            viewBox="0 0 200 245"
            className="w-full h-auto select-none"
            aria-label={tr("Kopf Vorderansicht", "Head – front view")}
          >
            {/* Base head silhouette & neck */}
            <path
              d="M72 192 L72 230 Q100 238 128 230 L128 192"
              fill="var(--surface-elevated)"
              fillOpacity="0.45"
              stroke="var(--border)"
              strokeWidth="1.5"
            />
            <path
              d="M42 104 C42 46 66 20 100 20 C134 20 158 46 158 104 C158 158 136 198 100 202 C64 198 42 158 42 104 Z"
              fill="var(--surface)"
              stroke="var(--border)"
              strokeWidth="2"
            />
            {/* Ears */}
            <path
              d="M42 100 C32 100 31 130 43 134"
              fill="var(--surface)"
              stroke="var(--border)"
              strokeWidth="1.8"
            />
            <path
              d="M158 100 C168 100 169 130 157 134"
              fill="var(--surface)"
              stroke="var(--border)"
              strokeWidth="1.8"
            />

            {/* Crown / Top */}
            <path
              d="M64 46 C76 26 124 26 136 46 C122 52 78 52 64 46 Z"
              {...ZoneProps("crown")}
            >
              <title>{tr("Scheitel / Oben", "Crown / Top")}</title>
            </path>

            {/* Forehead */}
            <path
              d="M62 52 C78 56 122 56 138 52 L140 84 C122 89 78 89 60 84 Z"
              {...ZoneProps("forehead")}
            >
              <title>{tr("Stirn", "Forehead")}</title>
            </path>

            {/* Left temple */}
            <path
              d="M142 62 C154 74 157 98 154 118 L138 114 L140 84 Z"
              {...ZoneProps("temple_left")}
            >
              <title>{tr("Schläfe links", "Left temple")}</title>
            </path>

            {/* Right temple */}
            <path
              d="M58 62 C46 74 43 98 46 118 L62 114 L60 84 Z"
              {...ZoneProps("temple_right")}
            >
              <title>{tr("Schläfe rechts", "Right temple")}</title>
            </path>

            {/* Behind right eye */}
            <ellipse
              cx="77"
              cy="106"
              rx="16"
              ry="13"
              {...ZoneProps("eye_right")}
            >
              <title>{tr("Hinter rechtem Auge", "Behind right eye")}</title>
            </ellipse>

            {/* Behind left eye */}
            <ellipse
              cx="123"
              cy="106"
              rx="16"
              ry="13"
              {...ZoneProps("eye_left")}
            >
              <title>{tr("Hinter linkem Auge", "Behind left eye")}</title>
            </ellipse>

            {/* Midface / cheek / forehead-nose area */}
            <path
              d="M62 126 L92 120 L100 112 L108 120 L138 126 L133 152 Q100 159 67 152 Z"
              {...ZoneProps("sinus")}
            >
              <title>{tr("Mittelgesicht / Wange", "Midface / Cheek")}</title>
            </path>

            {/* Jaw */}
            <path
              d="M66 158 Q100 166 134 158 C128 184 116 196 100 198 C84 196 72 184 66 158 Z"
              {...ZoneProps("jaw")}
            >
              <title>{tr("Kiefer", "Jaw")}</title>
            </path>

            {/* Numeric badges directly on the active head areas */}
            {renderBadges(FRONT_BADGE_POS)}

            <text
              x="20"
              y="122"
              fontSize="12"
              fontWeight="700"
              fill="var(--text)"
              textAnchor="middle"
            >
              R
            </text>
            <text
              x="180"
              y="122"
              fontSize="12"
              fontWeight="700"
              fill="var(--text)"
              textAnchor="middle"
            >
              L
            </text>
          </svg>
        </div>

        {/* BACK VIEW */}
        <div className="flex flex-col items-center w-full min-w-0 max-w-[185px]">
          <span className="text-[11px] sm:text-xs font-medium text-[var(--text-muted)] mb-1 text-center">
            {tr("Hinten & Nacken", "Back & neck")}
          </span>
          <svg
            viewBox="0 0 200 245"
            className="w-full h-auto select-none"
            aria-label={tr("Kopf Rückansicht", "Head – back view")}
          >
            {/* Base head back */}
            <path
              d="M44 102 C44 46 68 20 100 20 C132 20 156 46 156 102 C156 146 140 172 128 182 L134 232 Q100 240 66 232 L72 182 C60 172 44 146 44 102 Z"
              fill="var(--surface)"
              stroke="var(--border)"
              strokeWidth="2"
            />
            {/* Ears */}
            <path
              d="M44 98 C35 98 34 126 45 130"
              fill="var(--surface)"
              stroke="var(--border)"
              strokeWidth="1.8"
            />
            <path
              d="M156 98 C165 98 166 126 155 130"
              fill="var(--surface)"
              stroke="var(--border)"
              strokeWidth="1.8"
            />

            {/* Crown / Top */}
            <path
              d="M60 54 C74 26 126 26 140 54 C124 66 76 66 60 54 Z"
              {...ZoneProps("crown")}
            >
              <title>{tr("Scheitel / Oben", "Crown / Top")}</title>
            </path>

            {/* Back of head left (top left in back view) */}
            <path
              d="M52 70 Q75 75 98 75 L98 128 Q75 126 54 134 C49 114 49 90 52 70 Z"
              {...ZoneProps("occiput_left")}
            >
              <title>{tr("Hinterkopf links", "Back of head (left)")}</title>
            </path>

            {/* Back of head right (top right in back view) */}
            <path
              d="M102 75 Q125 75 148 70 C151 90 151 114 146 134 Q125 126 102 128 Z"
              {...ZoneProps("occiput_right")}
            >
              <title>{tr("Hinterkopf rechts", "Back of head (right)")}</title>
            </path>

            {/* Occipital arch / skull base (arch from left to right at the transition to the neck) */}
            <path
              d="M56 138 Q100 128 144 138 C142 152 136 163 128 169 Q100 178 72 169 C64 163 58 152 56 138 Z"
              {...ZoneProps("occiput_base")}
            >
              <title>{tr("Hinterkopf-Bogen / Schädelbasis", "Occipital arch / Skull base")}</title>
            </path>

            {/* Neck */}
            <path
              d="M74 176 Q100 184 126 176 L132 226 Q100 234 68 226 Z"
              {...ZoneProps("neck")}
            >
              <title>{tr("Nacken", "Neck")}</title>
            </path>

            {/* Numeric badges directly on the active head areas */}
            {renderBadges(BACK_BADGE_POS)}

            <text
              x="20"
              y="122"
              fontSize="12"
              fontWeight="700"
              fill="var(--text)"
              textAnchor="middle"
            >
              L
            </text>
            <text
              x="180"
              y="122"
              fontSize="12"
              fontWeight="700"
              fill="var(--text)"
              textAnchor="middle"
            >
              R
            </text>
          </svg>
        </div>
      </div>

      {/* FLOATING POPUP SLIDER DIRECTLY AT THE CLICKED SPOT */}
      {!readOnly && activePopover && (
        <div
          ref={popoverRef}
          style={{
            left: `${activePopover.x}px`,
            top:
              activePopover.y > 145
                ? `${activePopover.y - 14}px`
                : `${activePopover.y + 18}px`,
            transform:
              activePopover.y > 145
                ? "translate(-50%, -100%)"
                : "translate(-50%, 0%)",
          }}
          className="absolute z-30 w-[248px] rounded-2xl p-3.5 bg-[var(--surface)] border border-[var(--border)] shadow-2xl shadow-black/50 flex flex-col gap-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="text-xs font-bold block truncate">
                {getHeadRegionLabelLoc(activePopover.regionId, locale)}
              </span>
              {activePopover.regionId.endsWith("_right") && (
                <span className="text-[10px] text-[var(--brand)] font-medium block">
                  {tr("R = deine rechte Körperseite", "R = your right side")}
                </span>
              )}
              {activePopover.regionId.endsWith("_left") && (
                <span className="text-[10px] text-[var(--brand)] font-medium block">
                  {tr("L = deine linke Körperseite", "L = your left side")}
                </span>
              )}
            </div>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold border shrink-0"
              style={{
                backgroundColor: `${popoverInfo.color}28`,
                borderColor: popoverInfo.color,
                color: "var(--text)",
              }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: popoverInfo.color }}
              />
              {popoverLevel}/10 · {popoverInfo.shortLabel}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={10}
            step={1}
            value={popoverLevel}
            onChange={(e) =>
              setZoneLevel(activePopover.regionId, Number(e.target.value))
            }
            aria-label={tr(
              `Schmerzstärke für ${getHeadRegionLabelLoc(activePopover.regionId, locale)}`,
              `Pain intensity for ${getHeadRegionLabelLoc(activePopover.regionId, locale)}`
            )}
            className="pain-slider"
            style={
              {
                "--slider-color": popoverInfo.color,
                background:
                  "linear-gradient(to right, #22c55e 0%, #84cc16 20%, #eab308 42%, #f97316 70%, #dc2626 100%)",
              } as React.CSSProperties
            }
          />

          <div className="grid grid-cols-6 gap-1">
            {QUICK_LEVELS.map((q) => {
              const qInfo = getPainLevelInfo(q);
              const isCur = popoverLevel === q;
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => setZoneLevel(activePopover.regionId, q)}
                  className="rounded-lg py-1 text-[11px] font-bold border transition"
                  style={{
                    backgroundColor: isCur
                      ? `${qInfo.color}38`
                      : "var(--surface-elevated)",
                    borderColor: isCur ? qInfo.color : "var(--border)",
                  }}
                >
                  {q}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={() => removeZone(activePopover.regionId)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-red-400 hover:bg-red-500/15 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {tr("Entfernen", "Remove")}
            </button>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-semibold bg-[var(--brand)] text-slate-950"
            >
              <Check className="w-3.5 h-3.5" />
              {tr("Fertig", "Done")}
            </button>
          </div>
        </div>
      )}

      {/* Mini legend for the frequency heatmap */}
      {heatmapCounts && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
          <span>
            <strong className="text-[var(--text)]">N×</strong>{" "}
            {tr("= Anzahl Episoden", "= number of episodes")}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500 inline-block" />
            {tr("selten", "rare")}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
            {tr("mittel", "medium")}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
            {tr("am häufigsten", "most frequent")}
          </span>
        </div>
      )}

      {/* Selected areas as colour-coded chips with numbers */}
      {!heatmapCounts && (
        <div className="flex flex-wrap gap-1.5 justify-center min-h-[28px]">
          {activeEntries.length === 0 ? (
            <span className="text-xs text-[var(--text-muted)] text-center">
              {readOnly
                ? tr("Keine Bereiche markiert", "No areas marked")
                : tr(
                    "Tippe auf einen Kopfbereich – direkt dort öffnet sich der Level-Slider",
                    "Tap a head area – the level slider opens right there"
                  )}
            </span>
          ) : (
            activeEntries.map(([id, lvl]) => {
              const info = getPainLevelInfo(lvl);
              return (
                <div
                  key={id}
                  className="inline-flex items-center gap-1 rounded-full pl-2.5 pr-1.5 py-0.5 text-xs font-medium border transition"
                  style={{
                    backgroundColor: `${info.color}26`,
                    borderColor: `${info.color}90`,
                    color: "var(--text)",
                  }}
                >
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={(e) =>
                      openZonePopover(id as HeadRegionId, e.clientX, e.clientY)
                    }
                    className="inline-flex items-center gap-1.5"
                  >
                    <span>{getHeadRegionLabelLoc(id, locale)}</span>
                    <span
                      className="rounded-full px-1.5 py-0.2 text-[10px] font-bold text-slate-950"
                      style={{ backgroundColor: info.color }}
                    >
                      {lvl}
                    </span>
                  </button>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => removeZone(id as HeadRegionId)}
                      aria-label={tr(
                        `${getHeadRegionLabelLoc(id, locale)} entfernen`,
                        `Remove ${getHeadRegionLabelLoc(id, locale)}`
                      )}
                      className="ml-0.5 opacity-70 hover:opacity-100 px-1"
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
