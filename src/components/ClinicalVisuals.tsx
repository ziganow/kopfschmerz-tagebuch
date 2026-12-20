"use client";

import { useState } from "react";
import { Syringe, CheckCircle2, AlertTriangle, Grid3X3, Calendar } from "lucide-react";
import { getPainLevelInfo } from "@/lib/constants";
import {
  useI18n,
  getHeadRegionLabelLoc,
  getProphylaxisCategoryLabelLoc,
  translateInjectionSiteLoc,
  formatShortDateLoc,
} from "@/lib/i18n";
import type {
  ProphylaxisAnalyticsDto,
  RegionInfluenceMatrixDto,
} from "@/lib/client-types";

/* -------------------------------------------------------------------------- */
/* 1. Blutwert-Skala für Meereshöhen-Luftdruck (MSLP) & 3h-Drucktendenz       */
/* -------------------------------------------------------------------------- */

interface PressureLabGaugeProps {
  low: number;
  normal: number;
  high: number;
  dropping: number;
}

export function PressureLabGauge({
  low,
  normal,
  high,
  dropping,
}: PressureLabGaugeProps) {
  const { tr, locale } = useI18n();
  const total = low + normal + high;
  const lowPct = total > 0 ? Math.round((low / total) * 100) : 0;
  const normalPct = total > 0 ? Math.round((normal / total) * 100) : 0;
  const highPct = total > 0 ? Math.round((high / total) * 100) : 0;
  const dropPct = total > 0 ? Math.min(100, Math.round((dropping / total) * 100)) : 0;

  // Schwerpunkt-Position (0% = reiner Tiefdruck, 50% = Normaldruck, 100% = reiner Hochdruck)
  const balancePos =
    total > 0
      ? Math.max(6, Math.min(94, 50 + ((high - low) / total) * 44))
      : 50;

  const dominantLabel =
    total === 0
      ? tr("Keine Daten", "No data")
      : lowPct >= 50
      ? tr("Schwerpunkt: Tiefdruck", "Focus: low pressure")
      : highPct >= 50
      ? tr("Schwerpunkt: Hochdruck", "Focus: high pressure")
      : normalPct >= 50
      ? tr("Schwerpunkt: Normalbereich", "Focus: normal range")
      : tr("Gemischte Drucklagen", "Mixed pressure conditions");

  const dominantColor =
    total === 0
      ? "var(--text-muted)"
      : lowPct >= 50
      ? "#d97706"
      : highPct >= 50
      ? "#0284c7"
      : "#059669";

  return (
    <div className="flex flex-col gap-3">
      {/* Skala 1: Tiefdruck | Normalbereich | Hochdruck (Blutwert-Optik) */}
      <div className="rounded-xl p-3 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[var(--text)]">
            {tr("Luftdruck-Spektrum (MSLP)", "Air pressure spectrum (MSLP)")}
          </span>
          <span className="font-bold" style={{ color: dominantColor }}>
            {dominantLabel}
          </span>
        </div>

        {/* 3-Zonen-Referenzbalken mit Marker-Nadel */}
        <div className="relative pt-2 pb-1">
          <div className="h-3 rounded-full overflow-hidden flex border border-[var(--border)]">
            <div
              className="h-full bg-amber-500/45 border-r border-[var(--surface)]"
              style={{ width: "33.3%" }}
              title={tr("Tiefdruck ≤ 1005 hPa", "Low pressure ≤ 1005 hPa")}
            />
            <div
              className="h-full bg-emerald-500/40 border-r border-[var(--surface)]"
              style={{ width: "33.4%" }}
              title={tr("Normaldruck 1006–1019 hPa", "Normal pressure 1006–1019 hPa")}
            />
            <div
              className="h-full bg-sky-500/45"
              style={{ width: "33.3%" }}
              title={tr("Hochdruck ≥ 1020 hPa", "High pressure ≥ 1020 hPa")}
            />
          </div>

          {total > 0 && (
            <div
              className="absolute top-0.5 -translate-x-1/2 flex flex-col items-center pointer-events-none"
              style={{ left: `${balancePos}%` }}
            >
              <div
                className="w-4 h-4 rounded-full border-2 border-[var(--surface)] shadow-md"
                style={{ backgroundColor: dominantColor }}
              />
            </div>
          )}
        </div>

        {/* Zonen-Werte direkt unter der Skala */}
        <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
          <div className="rounded-lg px-1.5 py-1 bg-amber-500/10 border border-amber-500/25">
            <div className="text-[10px] text-amber-300 font-semibold">{tr("Tief ≤1005", "Low ≤1005")}</div>
            <div className="font-extrabold text-sm leading-tight">
              {low}× <span className="text-[10px] font-normal text-[var(--text-muted)]">({lowPct}%)</span>
            </div>
          </div>
          <div className="rounded-lg px-1.5 py-1 bg-emerald-500/10 border border-emerald-500/25">
            <div className="text-[10px] text-emerald-300 font-semibold">{tr("Normal", "Normal")}</div>
            <div className="font-extrabold text-sm leading-tight">
              {normal}× <span className="text-[10px] font-normal text-[var(--text-muted)]">({normalPct}%)</span>
            </div>
          </div>
          <div className="rounded-lg px-1.5 py-1 bg-sky-500/10 border border-sky-500/25">
            <div className="text-[10px] text-sky-300 font-semibold">{tr("Hoch ≥1020", "High ≥1020")}</div>
            <div className="font-extrabold text-sm leading-tight">
              {high}× <span className="text-[10px] font-normal text-[var(--text-muted)]">({highPct}%)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Skala 2: 3h-Druckabfall-Anteil */}
      <div className="rounded-xl p-3 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[var(--text)]">
            {tr("↘ Anteil bei fallendem Druck (3h ≤ −1 hPa)", "↘ Share during falling pressure (3h ≤ −1 hPa)")}
          </span>
          <span
            className={`font-bold ${
              dropPct >= 50
                ? "text-orange-400"
                : dropPct >= 30
                ? "text-amber-300"
                : "text-emerald-300"
            }`}
          >
            {dropping}× ({dropPct}%)
          </span>
        </div>
        <div className="relative pt-1.5 pb-0.5">
          <div className="h-2.5 rounded-full overflow-hidden flex border border-[var(--border)]">
            <div className="h-full bg-emerald-500/35" style={{ width: "30%" }} />
            <div className="h-full bg-amber-500/40" style={{ width: "30%" }} />
            <div className="h-full bg-orange-500/50" style={{ width: "40%" }} />
          </div>
          {total > 0 && (
            <div
              className="absolute top-0 -translate-x-1/2 pointer-events-none"
              style={{ left: `${Math.max(4, Math.min(96, dropPct))}%` }}
            >
              <div
                className="w-3.5 h-3.5 rounded-full border-2 border-[var(--surface)] shadow"
                style={{
                  backgroundColor:
                    dropPct >= 60 ? "#ea580c" : dropPct >= 30 ? "#d97706" : "#059669",
                }}
              />
            </div>
          )}
        </div>
        <div className="flex justify-between text-[9px] text-[var(--text-muted)]">
          <span>{tr("0% (unauffällig)", "0% (unremarkable)")}</span>
          <span>30%</span>
          <span>60%</span>
          <span>{tr("100% (sehr häufig)", "100% (very frequent)")}</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Mini-Kopf-Piktogramm-Karten für Schmerzareale (statt Text-Pill-Wand)    */
/* -------------------------------------------------------------------------- */

const BACK_REGIONS = new Set([
  "occiput_left",
  "occiput_right",
  "occiput_base",
  "occiput",
  "neck",
]);

function MiniHeadGlyph({
  regionId,
  color,
}: {
  regionId: string;
  color: string;
}) {
  const isBack = BACK_REGIONS.has(regionId);
  const hl = (id: string) =>
    regionId === id || (regionId === "occiput" && id.startsWith("occiput_"))
      ? color
      : "transparent";

  return (
    <svg
      viewBox="0 0 44 50"
      className="w-9 h-10 shrink-0"
      aria-hidden="true"
    >
      {/* Hals + Kopf-Umriss */}
      <path
        d="M15 39 L15 47 Q22 49 29 47 L29 39"
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.35}
        strokeWidth="1.2"
      />
      <ellipse
        cx="22"
        cy="22"
        rx="14"
        ry="18"
        fill="var(--surface)"
        stroke="currentColor"
        strokeOpacity={0.45}
        strokeWidth="1.4"
      />

      {!isBack ? (
        <>
          {/* Scheitel */}
          <path d="M13 8 Q22 3 31 8 L29 12 Q22 10 15 12 Z" fill={hl("crown")} />
          {/* Stirn */}
          <rect x="13" y="12" width="18" height="7" rx="2" fill={hl("forehead")} />
          {/* Schläfe R (links im Gegenüber-Blick) */}
          <path d="M9 14 L13 14 L13 24 L9 22 Z" fill={hl("temple_right")} />
          {/* Schläfe L (rechts im Gegenüber-Blick) */}
          <path d="M31 14 L35 14 L35 22 L31 24 Z" fill={hl("temple_left")} />
          {/* Auge R */}
          <ellipse cx="17" cy="22" rx="3.4" ry="2.4" fill={hl("eye_right")} stroke="currentColor" strokeOpacity={0.22} strokeWidth="0.7" />
          {/* Auge L */}
          <ellipse cx="27" cy="22" rx="3.4" ry="2.4" fill={hl("eye_left")} stroke="currentColor" strokeOpacity={0.22} strokeWidth="0.7" />
          {/* Sinus / Mittelgesicht */}
          <rect x="15" y="26" width="14" height="5.5" rx="2" fill={hl("sinus")} />
          {/* Kiefer */}
          <path d="M14 33 L30 33 Q22 39 14 33 Z" fill={hl("jaw")} />
        </>
      ) : (
        <>
          {/* Hinterkopf L */}
          <rect x="10" y="13" width="11.2" height="12" rx="2" fill={hl("occiput_left")} />
          {/* Hinterkopf R */}
          <rect x="22.8" y="13" width="11.2" height="12" rx="2" fill={hl("occiput_right")} />
          {/* Schädelbasis */}
          <path d="M12 27 Q22 31 32 27 L30 34 Q22 37 14 34 Z" fill={hl("occiput_base")} />
          {/* Nacken */}
          <path d="M15 36 L29 36 L30 47 Q22 49 14 47 Z" fill={hl("neck")} />
        </>
      )}
    </svg>
  );
}

interface PainRegionPictogramGridProps {
  regions: Array<{
    regionId: string;
    label: string;
    count: number;
    avgLevel?: number | null;
  }>;
}

export function PainRegionPictogramGrid({
  regions,
}: PainRegionPictogramGridProps) {
  const { tr, locale } = useI18n();
  if (regions.length === 0) return null;
  const maxCount = Math.max(1, ...regions.map((r) => r.count));

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {regions.slice(0, 9).map((r) => {
        const avg = r.avgLevel ?? 5;
        const pInfo = getPainLevelInfo(Math.round(avg));
        const freqRatio = r.count / maxCount;
        const heatColor =
          freqRatio > 0.65 ? "#ef4444" : freqRatio > 0.35 ? "#f97316" : "#eab308";
        const shortName = getHeadRegionLabelLoc(r.regionId, locale, true);

        return (
          <div
            key={r.regionId}
            title={`${r.label}: ${r.count}× · Ø ${avg}/10`}
            className="rounded-xl p-2 bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center gap-2 min-w-0"
          >
            <MiniHeadGlyph regionId={r.regionId} color={heatColor} />
            <div className="min-w-0 flex-1 flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-[11px] font-bold truncate">{shortName}</span>
                <span
                  className="text-xs font-extrabold tabular-nums shrink-0"
                  style={{ color: heatColor }}
                >
                  {r.count}×
                </span>
              </div>
              {/* Mini-NRS-Skala (0–10) */}
              <div className="flex items-center gap-1.5">
                <div className="flex-1 h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, (avg / 10) * 100)}%`,
                      backgroundColor: pInfo.color,
                    }}
                  />
                </div>
                <span className="text-[10px] text-[var(--text-muted)] tabular-nums shrink-0">
                  Ø {avg}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Blutwert-Risikoskala für Wetter-Basisraten (Risiko-Faktor ×)            */
/* -------------------------------------------------------------------------- */

export function RiskRatioLabBar({
  riskRatio,
  status,
}: {
  riskRatio: number | null;
  status: "elevated" | "moderate" | "normal" | "insufficient";
}) {
  const { tr, locale } = useI18n();
  if (riskRatio == null) return null;
  // Skala 0,0× bis 3,5× (1,0× bei ~28%, 1,8× bei ~52%, 3,5×+ am rechten Rand)
  const clamped = Math.max(0, Math.min(3.5, riskRatio));
  const pinPct = Math.max(4, Math.min(96, (clamped / 3.5) * 100));
  const pinColor =
    status === "elevated"
      ? "#ea580c"
      : status === "moderate"
      ? "#d97706"
      : "#059669";

  return (
    <div className="flex flex-col gap-1">
      <div className="relative pt-1.5 pb-0.5">
        <div className="h-2.5 rounded-full overflow-hidden flex border border-[var(--border)]">
          {/* < 1,3× Normalbereich */}
          <div className="h-full bg-emerald-500/35" style={{ width: "37%" }} />
          {/* 1,3–1,8× leicht erhöht */}
          <div className="h-full bg-amber-500/40" style={{ width: "15%" }} />
          {/* ≥ 1,8× auffällig */}
          <div className="h-full bg-orange-500/50" style={{ width: "48%" }} />
        </div>
        {/* 1,0× Normal-Referenzstrich */}
        <div
          className="absolute top-1.5 bottom-0.5 w-px bg-[var(--text)]/45 pointer-events-none"
          style={{ left: "28.6%" }}
          title={tr("1,0× = exakter Durchschnitt", "1.0× = exact average")}
        />
        {/* Marker-Nadel */}
        <div
          className="absolute top-0 -translate-x-1/2 pointer-events-none"
          style={{ left: `${pinPct}%` }}
        >
          <div
            className="w-3.5 h-3.5 rounded-full border-2 border-[var(--surface)] shadow"
            style={{ backgroundColor: pinColor }}
          />
        </div>
      </div>
      <div className="flex justify-between text-[9px] text-[var(--text-muted)]">
        <span>{tr("weniger", "fewer")}</span>
        <span>{tr("1,0× normal", "1.0× normal")}</span>
        <span>{tr("1,8×", "1.8×")}</span>
        <span>{tr("≥3,5× stark", "≥3.5× strong")}</span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Analoge 24-Stunden-Uhr für Tageszeit-Verteilung (Circadian)             */
/* -------------------------------------------------------------------------- */

interface CircadianRow {
  id: "night" | "morning" | "afternoon" | "evening";
  label: string;
  count: number;
  pct: number;
  avgIntensity: number;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function sectorPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
) {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    `L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(1)} ${p4.y.toFixed(1)}`,
    "Z",
  ].join(" ");
}

export function CircadianClockVisual({ rows }: { rows: CircadianRow[] }) {
  const { tr, locale } = useI18n();
  const byId = Object.fromEntries(rows.map((r) => [r.id, r])) as Record<
    CircadianRow["id"],
    CircadianRow | undefined
  >;
  const maxPct = Math.max(25, ...rows.map((r) => r.pct));

  // Natürliche 24h-Sonnenuhr: 12:00 oben (Sonne), 18:00 rechts, 00:00 unten (Mond), 06:00 links
  const quadrants: Array<{
    id: CircadianRow["id"];
    short: string;
    icon: string;
    startDeg: number;
    endDeg: number;
    color: string;
  }> = [
    { id: "morning", short: "06–12", icon: "🌅", startDeg: 270, endDeg: 360, color: "#f59e0b" },
    { id: "afternoon", short: "12–18", icon: "☀️", startDeg: 0, endDeg: 90, color: "#f97316" },
    { id: "evening", short: "18–24", icon: "🌇", startDeg: 90, endDeg: 180, color: "#8b5cf6" },
    { id: "night", short: "00–06", icon: "🌙", startDeg: 180, endDeg: 270, color: "#3b82f6" },
  ];

  const cx = 100;
  const cy = 100;
  const minR = 20;
  const maxR = 72;

  return (
    <div className="flex flex-col items-center gap-2.5">
      <svg viewBox="0 0 200 200" className="w-44 h-44" role="img" aria-label={tr("24-Stunden-Uhr der Kopfschmerz-Tageszeiten", "24-hour clock of headache times of day")}>
        {/* Äußerer Zifferblatt-Ring + Hilfsringe */}
        <circle cx={cx} cy={cy} r={maxR} fill="var(--surface)" stroke="var(--border)" strokeWidth="1.5" />
        <circle cx={cx} cy={cy} r={46} fill="none" stroke="var(--border)" strokeDasharray="2 3" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={minR} fill="var(--surface-elevated)" stroke="var(--border)" strokeWidth="1" />

        {/* 12 Uhrzeit-Ticks */}
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
          const pOut = polarToCartesian(cx, cy, maxR, deg);
          const pIn = polarToCartesian(cx, cy, maxR - (deg % 90 === 0 ? 6 : 3), deg);
          return (
            <line
              key={deg}
              x1={pIn.x}
              y1={pIn.y}
              x2={pOut.x}
              y2={pOut.y}
              stroke="var(--text-muted)"
              strokeOpacity={deg % 90 === 0 ? 0.65 : 0.3}
              strokeWidth={deg % 90 === 0 ? 1.5 : 1}
            />
          );
        })}

        {/* Farbige Sektoren je Tageszeit */}
        {quadrants.map((q) => {
          const row = byId[q.id];
          const pct = row?.pct ?? 0;
          if (pct <= 0) return null;
          const rOuter = minR + (maxR - minR) * Math.max(0.22, pct / maxPct);
          const midDeg = (q.startDeg + q.endDeg) / 2;
          const lblPos = polarToCartesian(cx, cy, (minR + rOuter) / 2 + 2, midDeg);
          return (
            <g key={q.id}>
              <path
                d={sectorPath(cx, cy, minR, rOuter, q.startDeg + 2, q.endDeg - 2)}
                fill={q.color}
                fillOpacity={0.28 + (pct / maxPct) * 0.42}
                stroke={q.color}
                strokeWidth="1.5"
              />
              <text
                x={lblPos.x}
                y={lblPos.y + 3}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="var(--text)"
              >
                {pct}%
              </text>
            </g>
          );
        })}

        {/* Zentrum */}
        <text x={cx} y={cy + 3} textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-muted)">
          24h
        </text>

        {/* 4 Haupt-Uhrzeiten rund ums Zifferblatt */}
        <text x={cx} y={17} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text)">
          12h ☀️
        </text>
        <text x={186} y={cy + 3} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text)">
          18h
        </text>
        <text x={cx} y={193} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text)">
          00h 🌙
        </text>
        <text x={14} y={cy + 3} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text)">
          06h
        </text>
      </svg>

      {/* Kompakte 2×2 Legende */}
      <div className="w-full grid grid-cols-2 gap-1.5 text-[10px]">
        {quadrants.map((q) => {
          const row = byId[q.id];
          const count = row?.count ?? 0;
          const pct = row?.pct ?? 0;
          const avg = row?.avgIntensity ?? 0;
          return (
            <div
              key={q.id}
              className="rounded-lg px-2 py-1 bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between gap-1"
            >
              <span className="inline-flex items-center gap-1 truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: q.color }}
                />
                <span>{q.icon} {q.short}</span>
              </span>
              <span className="font-bold tabular-nums shrink-0">
                {count}× <span className="font-normal text-[var(--text-muted)]">({pct}%)</span>
                {count > 0 && (
                  <span className="font-normal text-[var(--text-muted)]"> · Ø{avg}</span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Wirkungsanalyse (IHS 2h) mit Blutwert-Skala & Mini-Ring-Anzeigen        */
/* -------------------------------------------------------------------------- */

function MiniRingGauge({
  pct,
  color,
  label,
}: {
  pct: number;
  color: string;
  label: string;
}) {
  const r = 12;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, pct)) / 100) * c;
  return (
    <div className="flex items-center gap-1.5">
      <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" aria-hidden="true">
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          stroke="var(--border)"
          strokeWidth="3.5"
        />
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 16 16)"
        />
        <text
          x="16"
          y="18.5"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="700"
          fill="var(--text)"
        >
          {pct}%
        </text>
      </svg>
      <span className="text-[10px] text-[var(--text-muted)] leading-tight">
        {label}
      </span>
    </div>
  );
}

interface MedEfficacyItem {
  label: string;
  category: "medication" | "relief";
  totalUses: number;
  evaluatedUses: number;
  avgDeltaNrs: number | null;
  reliefRatePct: number | null;
  painFree2hPct: number | null;
}

export function EfficacyLabList({ items }: { items: MedEfficacyItem[] }) {
  const { tr, locale } = useI18n();
  return (
    <div className="flex flex-col gap-2">
      {items.slice(0, 8).map((m) => {
        // Positive Senkung (z. B. -3.8 -> 3.8 Punkte Besserung)
        const drop = m.avgDeltaNrs != null ? Math.max(0, -m.avgDeltaNrs) : 0;
        const pinPct = Math.max(4, Math.min(96, (drop / 6) * 100));
        const gradeColor =
          drop >= 3 ? "#059669" : drop >= 1.5 ? "#d97706" : "#64748b";
        const gradeLabel =
          drop >= 3 ? tr("Stark", "Strong") : drop >= 1.5 ? tr("Mittel", "Moderate") : tr("Schwach", "Weak");
        const isCannabis = /cannabis|cbd|thc|hanf/i.test(m.label);

        return (
          <div
            key={`${m.category}-${m.label}`}
            className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <strong className="truncate inline-flex items-center gap-1">
                <span>
                  {isCannabis ? "🌿" : m.category === "relief" ? "💚" : "💊"}
                </span>
                <span className="truncate">{m.label}</span>
              </strong>
              <span className="text-[10px] text-[var(--text-muted)] shrink-0">
                {m.evaluatedUses}/{m.totalUses} {tr("auswertbar", "evaluable")}
              </span>
            </div>

            {m.evaluatedUses > 0 ? (
              <>
                {/* Schmerzsenkungs-Skala (Blutwert-Optik) */}
                <div className="flex flex-col gap-0.5">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-[var(--text-muted)]">{tr("Ø Schmerzsenkung (2h)", "Ø pain reduction (2h)")}</span>
                    <span className="font-bold" style={{ color: gradeColor }}>
                      {m.avgDeltaNrs != null && m.avgDeltaNrs > 0 ? "+" : ""}
                      {m.avgDeltaNrs} NRS · {gradeLabel}
                    </span>
                  </div>
                  <div className="relative pt-1 pb-0.5">
                    <div className="h-2 rounded-full overflow-hidden flex border border-[var(--border)]">
                      <div className="h-full bg-slate-400/35" style={{ width: "25%" }} />
                      <div className="h-full bg-amber-500/40" style={{ width: "25%" }} />
                      <div className="h-full bg-emerald-500/45" style={{ width: "50%" }} />
                    </div>
                    <div
                      className="absolute top-0 -translate-x-1/2 pointer-events-none"
                      style={{ left: `${pinPct}%` }}
                    >
                      <div
                        className="w-3 h-3 rounded-full border-2 border-[var(--surface)] shadow"
                        style={{ backgroundColor: gradeColor }}
                      />
                    </div>
                  </div>
                </div>

                {/* 2 kompakte Ring-Anzeigen */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <MiniRingGauge
                    pct={m.reliefRatePct ?? 0}
                    color="#10b981"
                    label={tr("Linderung", "Relief")}
                  />
                  <MiniRingGauge
                    pct={m.painFree2hPct ?? 0}
                    color="#0284c7"
                    label={tr("2h frei", "2h pain-free")}
                  />
                </div>
              </>
            ) : (
              <span className="text-[10px] text-[var(--text-muted)]">
                {tr(
                  "Für 2h-Auswertung bitte 1–2 Std. nach Einnahme Messpunkt oder Stop setzen.",
                  "For 2h evaluation please set a measurement point or stop 1–2 hrs after intake."
                )}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Auslöser-Trefferquote (0–24h) mit Piktogrammen & 3-Zonen-Skala          */
/* -------------------------------------------------------------------------- */

function getTriggerEmoji(label: string, category: string): string {
  const l = label.toLowerCase();
  if (l.includes("wetter") || l.includes("regen") || l.includes("druck")) return "🌧️";
  if (l.includes("schlaf")) return "😴";
  if (l.includes("stress")) return "⚡";
  if (l.includes("alkohol") || l.includes("wein")) return "🍷";
  if (l.includes("kaffee") || l.includes("koffein")) return "☕";
  if (l.includes("getrunken") || l.includes("wasser")) return "💧";
  if (l.includes("nacken")) return "💆";
  if (l.includes("licht") || l.includes("bildschirm")) return "🖥️";
  if (category === "nutrition") return "🍽️";
  return "✨";
}

interface TriggerCorrItem {
  label: string;
  category: string;
  totalLogs: number;
  standaloneLogs: number;
  followedByAttack: number;
  hitRatePct: number;
  avgPeakIntensity: number;
}

export function TriggerLabList({ items }: { items: TriggerCorrItem[] }) {
  const { tr, locale } = useI18n();
  return (
    <div className="flex flex-col gap-2">
      {items.slice(0, 6).map((item) => {
        const pct = Math.max(0, Math.min(100, item.hitRatePct));
        const pinColor =
          pct >= 65 ? "#dc2626" : pct >= 35 ? "#d97706" : "#059669";
        const icon = getTriggerEmoji(item.label, item.category);
        const pInfo = getPainLevelInfo(Math.round(item.avgPeakIntensity || 5));

        return (
          <div
            key={item.label}
            className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-1.5"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <strong className="truncate inline-flex items-center gap-1.5">
                <span className="text-sm leading-none">{icon}</span>
                <span className="truncate">{item.label}</span>
              </strong>
              <span
                className="text-xs font-extrabold tabular-nums shrink-0"
                style={{ color: pinColor }}
              >
                {pct}%
              </span>
            </div>

            {/* 3-Zonen-Trefferskala (Blutwert-Optik) */}
            <div className="relative pt-1 pb-0.5">
              <div className="h-2 rounded-full overflow-hidden flex border border-[var(--border)]">
                <div className="h-full bg-emerald-500/35" style={{ width: "35%" }} />
                <div className="h-full bg-amber-500/40" style={{ width: "30%" }} />
                <div className="h-full bg-red-500/45" style={{ width: "35%" }} />
              </div>
              <div
                className="absolute top-0 -translate-x-1/2 pointer-events-none"
                style={{ left: `${Math.max(4, Math.min(96, pct))}%` }}
              >
                <div
                  className="w-3 h-3 rounded-full border-2 border-[var(--surface)] shadow"
                  style={{ backgroundColor: pinColor }}
                />
              </div>
            </div>

            {/* Piktogramm-Statuszeile: Prospektiv vs. Bias + Treffer + Ø NRS */}
            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
              <span
                className={`rounded-full px-1.5 py-0.5 font-semibold border ${
                  item.standaloneLogs > 0
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                    : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                }`}
              >
                {item.standaloneLogs > 0
                  ? `✓ ${item.standaloneLogs}× ${tr("prospektiv", "prospective")}`
                  : tr("⚠ nur bei Attacke", "⚠ only during attack")}
              </span>
              <span className="text-[var(--text-muted)] tabular-nums inline-flex items-center gap-1">
                <span>
                  {item.followedByAttack}/{item.totalLogs}
                </span>
                {item.followedByAttack > 0 && (
                  <>
                    <span>·</span>
                    <span
                      className="w-2 h-2 rounded-full inline-block"
                      style={{ backgroundColor: pInfo.color }}
                    />
                    <span>Ø {item.avgPeakIntensity}</span>
                  </>
                )}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. Langzeit-Prophylaxe & Anti-Migräne-Spritze (Aimovig / Wearing-Off)      */
/* -------------------------------------------------------------------------- */

interface ProphylaxisAnalyticsPanelProps {
  plans: ProphylaxisAnalyticsDto[];
}

export function ProphylaxisAnalyticsPanel({
  plans,
}: ProphylaxisAnalyticsPanelProps) {
  const { tr, locale } = useI18n();
  if (!plans || plans.length === 0) return null;

  return (
    <section className="card p-4 sm:p-5 border-teal-500/45 bg-gradient-to-br from-teal-500/10 via-[var(--surface)] to-[var(--surface)] flex flex-col gap-3.5 w-full max-w-full min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2 text-teal-300">
            <Syringe className="w-4 h-4 shrink-0" />
            <span>{tr("Langzeit-Prophylaxe & Therapie-Wirkung", "Long-term prophylaxis & therapy effect")}</span>
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {tr(
              "Vorher-/Unter-Therapie-Vergleich (DGN/DMKG 50-%-Responder-Kriterium) & Wearing-Off-Check vor nächster Gabe.",
              "Before/on-therapy comparison (DGN/DMKG 50% responder criterion) & wearing-off check before the next dose."
            )}
          </p>
        </div>
        <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-teal-500/15 border border-teal-500/40 text-teal-300">
          {plans.filter((p) => p.active).length} {tr("aktiv", "active")}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {plans.map((plan) => {
          const eff = plan.efficacy;
          const wo = plan.wearingOff;
          const isInjection =
            plan.category === "cgrp_injection" || plan.category === "botox";
          const due = plan.daysUntilDue;
          const dueBadge =
            !plan.active
              ? { text: tr("Beendet", "Ended"), cls: "bg-slate-500/15 border-slate-500/35 text-[var(--text-muted)]" }
              : due == null
              ? { text: tr("Aktiv", "Active"), cls: "bg-teal-500/15 border-teal-500/40 text-teal-300" }
              : due < 0
              ? {
                  text: tr(`${Math.abs(due)} T. überfällig`, `${Math.abs(due)} d overdue`),
                  cls: "bg-amber-500/20 border-amber-500/50 text-amber-300",
                }
              : due === 0
              ? {
                  text: tr("Heute fällig", "Due today"),
                  cls: "bg-amber-500/20 border-amber-500/50 text-amber-300",
                }
              : {
                  text: tr(`Nächste in ${due} T.`, `Next in ${due} d`),
                  cls: "bg-teal-500/15 border-teal-500/40 text-teal-300",
                };

          const maxMmdBar = Math.max(
            1,
            eff.beforeMigraineDaysPer30 ?? 0,
            eff.duringMigraineDaysPer30 ?? 0
          );
          const maxHdBar = Math.max(
            1,
            eff.beforeHeadacheDaysPer30 ?? 0,
            eff.duringHeadacheDaysPer30 ?? 0
          );

          return (
            <div
              key={plan.id}
              className="rounded-xl p-3.5 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-3 min-w-0"
            >
              {/* Kopfzeile der Therapie */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sm flex flex-wrap items-center gap-1.5">
                    <span>{isInjection ? "💉" : "🛡️"}</span>
                    <span className="truncate">{plan.name}</span>
                    {plan.dosage && (
                      <span className="text-xs font-semibold text-teal-300">
                        {plan.dosage}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span>{getProphylaxisCategoryLabelLoc(plan.category, locale)}</span>
                    <span>·</span>
                    <span>
                      {plan.intervalLabel ||
                        (plan.intervalDays
                          ? tr(`alle ${plan.intervalDays} Tage`, `every ${plan.intervalDays} days`)
                          : tr("individuell", "individual"))}
                    </span>
                    <span>·</span>
                    <span>{tr("seit", "since")} {formatShortDateLoc(plan.startedAt, locale)}</span>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold border shrink-0 ${dueBadge.cls}`}
                >
                  {dueBadge.text}
                </span>
              </div>

              {/* Vorher vs. Unter Therapie (MMD & Kopfschmerztage/30 T.) */}
              <div className="rounded-xl p-3 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">
                    {tr("Wirksamkeit (Vorher vs. Unter Therapie)", "Efficacy (before vs. on therapy)")}
                  </span>
                  {eff.isResponder50 ? (
                    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-emerald-500/20 border border-emerald-500/45 text-emerald-300">
                      <CheckCircle2 className="w-3 h-3" />
                      {tr("50-%-Responder", "50% responder")} (
                      {eff.migraineReductionPct != null
                        ? `−${eff.migraineReductionPct}% MMD`
                        : tr("erreicht", "reached")}
                      )
                    </span>
                  ) : eff.migraineReductionPct != null ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                        eff.migraineReductionPct >= 30
                          ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                          : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)]"
                      }`}
                    >
                      {eff.migraineReductionPct >= 0
                        ? `−${eff.migraineReductionPct}% MMD`
                        : `+${Math.abs(eff.migraineReductionPct)}% MMD`}
                    </span>
                  ) : (
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {eff.beforeDaysObserved < 14
                        ? tr("Wenig Vorlauf-Daten", "Little baseline data")
                        : tr("Verlauf wird berechnet", "Trend is being calculated")}
                    </span>
                  )}
                </div>

                {eff.beforeMigraineDaysPer30 != null ||
                eff.duringMigraineDaysPer30 != null ? (
                  <div className="flex flex-col gap-1.5 text-[11px]">
                    <div className="text-[10px] font-semibold text-fuchsia-300">
                      {tr("Migränetage / 30 Tage (MMD)", "Migraine days / 30 days (MMD)")}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-[var(--text-muted)] shrink-0">{tr("Vorher", "Before")}</span>
                      <div className="flex-1 h-2 rounded-full bg-[var(--border)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-slate-400/70"
                          style={{
                            width: `${Math.min(
                              100,
                              ((eff.beforeMigraineDaysPer30 ?? 0) / maxMmdBar) * 100
                            )}%`,
                          }}
                        />
                      </div>
                      <span className="w-10 text-right font-bold tabular-nums">
                        {eff.beforeMigraineDaysPer30 ?? "–"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-teal-300 font-medium shrink-0">{tr("Therapie", "Therapy")}</span>
                      <div className="flex-1 h-2 rounded-full bg-[var(--border)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-teal-400"
                          style={{
                            width: `${Math.min(
                              100,
                              ((eff.duringMigraineDaysPer30 ?? 0) / maxMmdBar) * 100
                            )}%`,
                          }}
                        />
                      </div>
                      <span className="w-10 text-right font-bold tabular-nums text-teal-300">
                        {eff.duringMigraineDaysPer30 ?? "–"}
                      </span>
                    </div>
                  </div>
                ) : null}

                {eff.beforeHeadacheDaysPer30 != null &&
                  eff.duringHeadacheDaysPer30 != null && (
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border)]/70 text-[11px] text-[var(--text-muted)]">
                      <span>{tr("Alle Kopfschmerztage / 30 T.:", "All headache days / 30 d:")}</span>
                      <span>
                        {tr("Vorher", "Before")} <strong>{eff.beforeHeadacheDaysPer30}</strong> → {tr("Unter Therapie", "On therapy")}{" "}
                        <strong className="text-[var(--text)]">
                          {eff.duringHeadacheDaysPer30}
                        </strong>
                        {eff.headacheReductionPct != null
                          ? ` (${eff.headacheReductionPct >= 0 ? "−" : "+"}${Math.abs(
                              eff.headacheReductionPct
                            )}%)`
                          : ""}
                      </span>
                    </div>
                  )}
                {/* Fallback bar if only headache days exist */}
                {eff.beforeMigraineDaysPer30 == null &&
                  eff.duringMigraineDaysPer30 == null &&
                  eff.duringHeadacheDaysPer30 != null && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="w-20 text-teal-300 shrink-0">{tr("Unter Therapie", "On therapy")}</span>
                      <div className="flex-1 h-2 rounded-full bg-[var(--border)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-teal-400"
                          style={{
                            width: `${Math.min(
                              100,
                              (eff.duringHeadacheDaysPer30 / maxHdBar) * 100
                            )}%`,
                          }}
                        />
                      </div>
                      <span className="font-bold tabular-nums">
                        {eff.duringHeadacheDaysPer30} {tr("T./30T", "d/30d")}
                      </span>
                    </div>
                  )}
              </div>

              {/* Wearing-Off-Check (bei Spritzen-Intervall >= 21 Tage) */}
              {wo && wo.cyclesEvaluated >= 2 && (
                <div
                  className={`rounded-xl p-3 border flex flex-col gap-1.5 text-[11px] ${
                    wo.detected
                      ? "bg-amber-500/10 border-amber-500/40"
                      : "bg-[var(--surface)] border-[var(--border)]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-semibold flex items-center gap-1.5">
                      {wo.detected ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      <span>{tr("Wearing-Off-Check", "Wearing-off check")} ({wo.cyclesEvaluated} {tr("Zyklen", "cycles")})</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                        wo.detected
                          ? "bg-amber-500/20 border-amber-500/45 text-amber-300"
                          : "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                      }`}
                    >
                      {wo.detected
                        ? tr(
                            `⚠ ${wo.ratio ?? "≥1,4"}× häufiger in Woche 4`,
                            `⚠ ${wo.ratio ?? "≥1.4"}× more frequent in week 4`
                          )
                        : tr("✓ Stabil bis Zyklusende", "✓ Stable until end of cycle")}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                    {wo.summary}
                  </p>
                </div>
              )}

              {/* Letzte dokumentierte Gaben */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-[var(--text-muted)] inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {tr("Gaben", "Doses")} ({plan.totalDoses} {tr("ges.", "total")}, {plan.dosesInRange.length} {tr("im Zeitraum", "in range")}):
                </span>
                {plan.dosesInRange.slice(-5).map((d) => (
                  <span
                    key={d.id}
                    className="rounded-full px-2 py-0.5 bg-teal-500/15 border border-teal-500/35 text-teal-300 font-medium"
                    title={
                      d.injectionSite
                        ? `${tr("Stelle", "Site")}: ${translateInjectionSiteLoc(d.injectionSite, locale)}`
                        : undefined
                    }
                  >
                    {formatShortDateLoc(d.takenAt, locale)}
                    {d.injectionSite
                      ? ` · ${translateInjectionSiteLoc(d.injectionSite, locale).split(" ")[0]}`
                      : ""}
                  </span>
                ))}
                {plan.dosesInRange.length === 0 && (
                  <span className="text-[var(--text-muted)]">{tr("keine im gewählten Ausschnitt", "none in the selected range")}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. 2D-Heatmap: Kopfbereiche × Einflüsse (Wetter, Art/Höhe, Auslöser)       */
/* -------------------------------------------------------------------------- */

interface RegionInfluenceHeatmapProps {
  matrix?: RegionInfluenceMatrixDto;
  allowTriggers: boolean;
}

type MatrixTabId = "weather" | "typeAndAltitude" | "triggers";

export function RegionInfluenceHeatmap({
  matrix,
  allowTriggers,
}: RegionInfluenceHeatmapProps) {
  const [tab, setTab] = useState<MatrixTabId>("weather");
  const { tr, locale } = useI18n();

  if (!matrix || matrix.regions.length === 0) return null;

  const effectiveTab: MatrixTabId =
    tab === "triggers" && !allowTriggers ? "weather" : tab;
  const activeGroup = matrix.groups[effectiveTab];
  const cols = activeGroup?.columns ?? [];
  const cells = activeGroup?.cells ?? {};

  // Top 3 auffälligste Region × Einfluss Paare für sofortigen Überblick
  const topPairs: Array<{
    regionLabel: string;
    colLabel: string;
    count: number;
    regionPct: number;
    avgIntensity: number;
  }> = [];

  for (const reg of matrix.regions) {
    for (const col of cols) {
      const c = cells[reg.regionId]?.[col.id];
      if (c && c.count >= 2) {
        topPairs.push({
          regionLabel: getHeadRegionLabelLoc(reg.regionId, locale, true),
          colLabel: col.shortLabel,
          count: c.count,
          regionPct: c.regionPct,
          avgIntensity: c.avgIntensity,
        });
      }
    }
  }
  topPairs.sort((a, b) => b.count * b.regionPct - a.count * a.regionPct);

  const maxCellCount = Math.max(
    1,
    ...matrix.regions.flatMap((r) =>
      cols.map((c) => cells[r.regionId]?.[c.id]?.count ?? 0)
    )
  );

  const tabs: Array<{ id: MatrixTabId; label: string }> = [
    { id: "weather", label: tr("Wetter & Luftdruck", "Weather & air pressure") },
    { id: "typeAndAltitude", label: tr("Art & Höhe", "Type & altitude") },
    ...(allowTriggers
      ? [{ id: "triggers" as const, label: tr("Auslöser & Ernährung", "Triggers & nutrition") }]
      : []),
  ];

  return (
    <section className="card p-3.5 sm:p-5 flex flex-col gap-3.5 w-full max-w-full min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-fuchsia-400 shrink-0" />
            <span>{tr("Heatmap: Schmerzbereiche × Einflüsse", "Heatmap: pain areas × influences")}</span>
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {tr(
              "Zeigt, welche Kopfbereiche typischerweise bei welchem Wetter, welcher Kopfschmerzart, Höhe oder welchem Auslöser auftreten.",
              "Shows which head areas typically occur with which weather, headache type, altitude, or trigger."
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={tr("Einflussgruppe für Schmerzbereich-Heatmap", "Influence group for the pain-area heatmap")}
          className="inline-flex flex-wrap rounded-xl p-0.5 bg-[var(--surface-elevated)] border border-[var(--border)] gap-0.5"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={effectiveTab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                effectiveTab === t.id
                  ? "bg-[var(--brand)] text-slate-950"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top-Muster-Zusammenfassung auf einen Blick */}
      {topPairs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-[var(--text-muted)] font-medium">{tr("Stärkste Muster:", "Strongest patterns:")}</span>
          {topPairs.slice(0, 3).map((p, idx) => (
            <span
              key={`${p.regionLabel}-${p.colLabel}-${idx}`}
              className="rounded-full px-2.5 py-0.5 bg-fuchsia-500/15 border border-fuchsia-500/35 text-fuchsia-300 font-medium"
            >
              <strong>{p.regionLabel}</strong> × {p.colLabel}: {p.count}× ({p.regionPct}% · Ø {p.avgIntensity})
            </span>
          ))}
        </div>
      )}

      {cols.length === 0 ? (
        <div className="rounded-xl p-5 bg-[var(--surface-elevated)] text-center text-xs text-[var(--text-muted)]">
          {tr(
            "Für diese Einflussgruppe liegen im gewählten Zeitraum noch keine Einträge vor.",
            "No entries yet for this influence group in the selected period."
          )}
        </div>
      ) : (
        <div className="w-full max-w-full overflow-x-auto pb-1">
          <table className="w-full min-w-[520px] text-xs border-separate border-spacing-1">
            <thead>
              <tr>
                <th className="text-left text-[11px] font-semibold text-[var(--text-muted)] py-1 px-2 min-w-[140px]">
                  {tr("Kopfbereich", "Head area")}
                </th>
                {cols.map((col) => (
                  <th
                    key={col.id}
                    title={tr(`${col.label} (${col.totalEpisodes} Episoden)`, `${col.label} (${col.totalEpisodes} episodes)`)}
                    className="text-center text-[11px] font-semibold text-[var(--text-muted)] py-1 px-1.5 min-w-[76px]"
                  >
                    <div className="leading-tight">{col.shortLabel}</div>
                    <div className="text-[9px] font-normal opacity-75">
                      ({col.totalEpisodes}×)
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.regions.map((reg) => {
                const shortName = getHeadRegionLabelLoc(reg.regionId, locale, true);
                return (
                  <tr key={reg.regionId}>
                    <td className="py-1 px-1.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)]">
                      <div className="flex items-center gap-1.5">
                        <MiniHeadGlyph regionId={reg.regionId} color="#f97316" />
                        <div className="min-w-0">
                          <div className="font-semibold text-[11px] truncate">
                            {shortName}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {reg.totalEpisodes}× {tr("ges.", "total")}
                          </div>
                        </div>
                      </div>
                    </td>
                    {cols.map((col) => {
                      const cell = cells[reg.regionId]?.[col.id];
                      if (!cell || cell.count === 0) {
                        return (
                          <td
                            key={`${reg.regionId}-${col.id}`}
                            className="text-center rounded-lg bg-[var(--surface-elevated)]/40 border border-[var(--border)]/40 text-[10px] text-[var(--text-muted)]/50 py-2"
                          >
                            –
                          </td>
                        );
                      }
                      const pInfo = getPainLevelInfo(Math.round(cell.avgIntensity));
                      const heatAlpha = Math.min(
                        0.55,
                        0.14 + (cell.count / maxCellCount) * 0.41
                      );
                      return (
                        <td
                          key={`${reg.regionId}-${col.id}`}
                          title={tr(
                            `${reg.label} bei „${col.label}“: ${cell.count}× (${cell.regionPct}% aller ${shortName}-Episoden, Ø NRS ${cell.avgIntensity}/10)`,
                            `${reg.label} with "${col.label}": ${cell.count}× (${cell.regionPct}% of all ${shortName} episodes, Ø NRS ${cell.avgIntensity}/10)`
                          )}
                          className="text-center rounded-lg border py-1.5 px-1 transition"
                          style={{
                            backgroundColor: `color-mix(in srgb, ${pInfo.color} ${Math.round(
                              heatAlpha * 100
                            )}%, transparent)`,
                            borderColor: `color-mix(in srgb, ${pInfo.color} 55%, var(--border))`,
                          }}
                        >
                          <div className="font-extrabold text-xs leading-tight tabular-nums">
                            {cell.count}×
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] leading-tight tabular-nums">
                            Ø {cell.avgIntensity} · {cell.regionPct}%
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
        <span>
          {tr(
            "Zelle = Häufigkeit (N×), Ø Schmerzstärke (NRS) und Anteil an diesem Kopfbereich (%).",
            "Cell = frequency (N×), Ø pain intensity (NRS) and share of this head area (%)."
          )}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-yellow-400/60" /> {tr("leicht", "mild")}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-orange-500/70" /> {tr("mittel", "moderate")}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-500/80" /> {tr("stark", "severe")}
          </span>
        </span>
      </div>
    </section>
  );
}
