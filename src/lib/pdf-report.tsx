import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Svg,
  Line,
  Path,
  Circle,
  Ellipse,
  Rect,
  G,
} from "@react-pdf/renderer";
import type { TimelineAnalyticsResult } from "@/lib/episodes-service";
import type { AiCausalityReport } from "@/lib/ai-agent";
import {
  classifyPressure,
  CLINICAL_SYMPTOM_MAP,
  getPainLevelInfo,
  HEAD_REGION_MAP,
  HEADACHE_TYPE_MAP,
  IMPAIRMENT_LABELS,
  interpretWmoCode,
  isMigraineType,
  normalizeHeadacheType,
  type HeadRegionId,
} from "@/lib/constants";

const PDF_TZ = process.env.APP_TIMEZONE || process.env.TZ || "Europe/Berlin";

export interface PdfAiAnalysisAttachment {
  createdAt: string;
  providerLabel: string;
  model: string;
  fromIso: string;
  toIso: string;
  episodeCount: number;
  customQuestion?: string | null;
  report: AiCausalityReport;
}

export interface PdfReportProps {
  patientName: string;
  patientBirthDate?: string | null;
  analytics: TimelineAnalyticsResult;
  showWeather: boolean;
  showMeds: boolean;
  showTriggers: boolean;
  isDoctorView?: boolean;
  aiAnalysis?: PdfAiAnalysisAttachment | null;
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 24,
    paddingBottom: 34,
    paddingHorizontal: 26,
    fontSize: 8.5,
    fontFamily: "Helvetica",
    color: "#0f172a",
    backgroundColor: "#ffffff",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderBottomWidth: 1.5,
    borderBottomColor: "#0284c7",
    paddingBottom: 8,
    marginBottom: 10,
  },
  title: {
    fontSize: 15,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 8.5,
    color: "#334155",
    marginTop: 2.5,
  },
  metaRight: {
    alignItems: "flex-end",
    fontSize: 7.5,
    color: "#475569",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  kpiCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 5,
    padding: 7,
    backgroundColor: "#f8fafc",
  },
  kpiCardWarn: {
    flex: 1,
    borderWidth: 1.2,
    borderColor: "#d97706",
    borderRadius: 5,
    padding: 7,
    backgroundColor: "#fffbeb",
  },
  kpiLabel: {
    fontSize: 7.2,
    color: "#475569",
    fontFamily: "Helvetica-Bold",
  },
  kpiValue: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 6.8,
    color: "#475569",
    marginTop: 1.5,
  },
  kpiWarnText: {
    fontSize: 6.7,
    fontFamily: "Helvetica-Bold",
    color: "#b45309",
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    marginBottom: 5,
    marginTop: 2,
  },
  chartBox: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 5,
    padding: 7,
    marginBottom: 10,
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 11,
    marginTop: 4,
    fontSize: 7,
    color: "#475569",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3.5,
  },
  swatch: {
    width: 9,
    height: 3.5,
    borderRadius: 1.5,
  },
  summaryGrid: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 6,
  },
  summaryCol: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 5,
    padding: 7,
    backgroundColor: "#f8fafc",
  },
  summaryColWide: {
    flex: 1.25,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 5,
    padding: 7,
    backgroundColor: "#f8fafc",
  },
  summaryHeading: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    marginBottom: 3.5,
    color: "#0f172a",
  },
  summarySubHeading: {
    fontSize: 7.2,
    fontFamily: "Helvetica-Bold",
    marginTop: 3,
    marginBottom: 1.5,
    color: "#334155",
  },
  summaryLine: {
    fontSize: 7.3,
    color: "#334155",
    marginBottom: 1.5,
  },
  heatLegendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
    fontSize: 6.3,
    color: "#475569",
  },
  heatDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
  },
  summaryMuted: {
    fontSize: 6.5,
    color: "#64748b",
    marginTop: 2,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#e2e8f0",
    paddingVertical: 4.5,
    paddingHorizontal: 5,
    fontFamily: "Helvetica-Bold",
    fontSize: 7.2,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.6,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 4.5,
    paddingHorizontal: 5,
    fontSize: 7.2,
  },
  monthlyBox: {
    marginBottom: 12,
  },
  mColMonth: { width: "18%" },
  mColNum: { width: "13.5%", textAlign: "right" },
  colDate: { width: "14%" },
  colCourse: { width: "20%" },
  colRegions: { width: "18%" },
  colWeather: { width: "17%" },
  colEvents: { width: "18%" },
  colNotes: { width: "13%" },
  corrGrid: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  corrCol: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 5,
    padding: 7,
    backgroundColor: "#f8fafc",
  },
  corrTableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 2.5,
    fontSize: 6.9,
  },
  standaloneBox: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 5,
    padding: 8,
    backgroundColor: "#f8fafc",
  },
  footer: {
    position: "absolute",
    bottom: 12,
    left: 26,
    right: 26,
    borderTopWidth: 0.6,
    borderTopColor: "#cbd5e1",
    paddingTop: 4,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 6.8,
    color: "#64748b",
  },
  aiNoticeBox: {
    borderWidth: 0.8,
    borderColor: "#7dd3fc",
    backgroundColor: "#f0f9ff",
    borderRadius: 5,
    padding: 7,
    marginBottom: 8,
  },
  aiRedFlagBox: {
    borderWidth: 1,
    borderColor: "#f87171",
    backgroundColor: "#fef2f2",
    borderRadius: 5,
    padding: 7,
    marginBottom: 8,
  },
  aiHypCard: {
    borderWidth: 0.7,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
    borderRadius: 5,
    padding: 7,
    marginBottom: 6,
  },
  aiBarTrack: {
    height: 5,
    backgroundColor: "#e2e8f0",
    borderRadius: 3,
    overflow: "hidden",
    marginVertical: 4,
  },
  aiTwoCol: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
    marginBottom: 6,
  },
  aiColBox: {
    flex: 1,
    borderWidth: 0.7,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
    borderRadius: 5,
    padding: 7,
  },
});

/** Ersetzt Nicht-WinAnsi-Unicodezeichen (z. B. aus KI-Antworten), damit Helvetica im PDF fehlerfrei rendert */
function toWinAnsi(text: string | null | undefined): string {
  if (!text) return "";
  return text
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/Δ/g, "Delta ")
    .replace(/→/g, "->")
    .replace(/←/g, "<-")
    .replace(/↔/g, "<->")
    .replace(/[−–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[•▪▸]/g, "-")
    .replace(/[„“”‟]/g, '"')
    .replace(/[‚‘’]/g, "'")
    .replace(/×/g, "x")
    .replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF]/g, "")
    .trim();
}

const PDF_AI_CATEGORY_LABELS: Record<string, string> = {
  weather: "Wetter & Luftdruck",
  altitude: "Hoehe ue. NN",
  trigger: "Ausloeser",
  nutrition: "Ernaehrung",
  sleep_stress: "Schlaf & Stress",
  medication_moh: "Medikation / MOH",
  circadian: "Tageszeit / Rhythmus",
  other: "Sonstiges",
};

const PDF_AI_DIRECTION_LABELS: Record<string, string> = {
  ausloeser: "Moegl. Ausloeser",
  verstaerker: "Verstaerker",
  schutz_oder_hilfe: "Hilfe / Schutzfaktor",
  unklar: "Zusammenhang unklar",
};

const PDF_AI_EVIDENCE_LABELS: Record<string, string> = {
  stark: "Evidenz: Stark",
  mittel: "Evidenz: Mittel",
  schwach: "Evidenz: Schwach",
  unzureichend: "Daten noch knapp",
};

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("de-DE", {
    timeZone: PDF_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function fmtBirthDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("de-DE", {
    timeZone: PDF_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("de-DE", {
    timeZone: PDF_TZ,
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtDuration(minutes: number): string {
  if (minutes < 1) return "< 1 Min.";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} Min.`;
  if (m === 0) return `${h} Std.`;
  return `${h}h ${m}m`;
}

/** Monotone kubische Bezier-Kurve (wie Recharts type="monotone"), kein Überschwingen unter 0 oder über 10 */
function buildSmoothPath(
  pts: Array<{ x: number; y: number }>,
  minY: number,
  maxY: number
): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  const n = pts.length;
  const slopes: number[] = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    slopes[i] = dx > 0.001 ? (pts[i + 1].y - pts[i].y) / dx : 0;
  }
  const tangents: number[] = new Array(n);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (slopes[i - 1] + slopes[i]) / 2;
    }
  }
  const clampY = (y: number) => Math.max(minY, Math.min(maxY, y));
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const dx = p1.x - p0.x;
    if (dx <= 0.001) {
      d += ` L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      continue;
    }
    const c1x = p0.x + dx / 3;
    const c1y = clampY(p0.y + (tangents[i] * dx) / 3);
    const c2x = p1.x - dx / 3;
    const c2y = clampY(p1.y - (tangents[i + 1] * dx) / 3);
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(
      1
    )} ${c2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function interpolateSeriesAt(
  sorted: Array<{ ts: number; val: number }>,
  targetTs: number
): number | null {
  if (sorted.length === 0) return null;
  if (targetTs <= sorted[0].ts) return sorted[0].val;
  if (targetTs >= sorted[sorted.length - 1].ts) {
    return sorted[sorted.length - 1].val;
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (targetTs >= a.ts && targetTs <= b.ts) {
      const span = b.ts - a.ts;
      if (span <= 0) return a.val;
      const t = (targetTs - a.ts) / span;
      return a.val + (b.val - a.val) * t;
    }
  }
  return null;
}

/** Kompakte Vektor-Kopf-Heatmap (Vorne & Hinten mit eindeutiger R/L-Kennzeichnung) für den Arztbericht */
function PdfHeadHeatmapSvg({
  regionCounts,
}: {
  regionCounts: Array<{ regionId: string; label: string; count: number }>;
}) {
  const counts: Record<string, number> = {};
  for (const r of regionCounts) counts[r.regionId] = r.count;

  const getCount = (id: HeadRegionId): number => {
    const direct = counts[id] ?? 0;
    if (
      id === "occiput_left" ||
      id === "occiput_right" ||
      id === "occiput_base"
    ) {
      return direct + (counts.occiput ?? 0);
    }
    return direct;
  };

  const allIds: HeadRegionId[] = [
    "crown",
    "forehead",
    "temple_left",
    "temple_right",
    "eye_left",
    "eye_right",
    "sinus",
    "jaw",
    "occiput_left",
    "occiput_right",
    "occiput_base",
    "neck",
  ];
  const maxHeat = Math.max(1, ...allIds.map((id) => getCount(id)));

  const zFill = (id: HeadRegionId) => {
    const c = getCount(id);
    if (c <= 0) return { fill: "#f1f5f9", opacity: 1, stroke: "#94a3b8" };
    const ratio = c / maxHeat;
    return {
      fill: ratio > 0.65 ? "#ef4444" : ratio > 0.35 ? "#f97316" : "#eab308",
      opacity: 0.4 + ratio * 0.5,
      stroke: ratio > 0.65 ? "#b91c1c" : "#c2410c",
    };
  };

  const badge = (id: HeadRegionId, cx: number, cy: number, keyPrefix: string) => {
    const c = getCount(id);
    if (c <= 0) return null;
    return (
      <G key={`${keyPrefix}-${id}`}>
        <Circle cx={cx} cy={cy} r={11} fill="#0f172a" />
        <Text
          x={cx}
          y={cy + 3.5}
          style={{ fontSize: 8.5, fill: "#ffffff", textAnchor: "middle" }}
        >
          {`${c}x`}
        </Text>
      </G>
    );
  };

  return (
    <Svg width="100%" height={108} viewBox="0 0 420 250">
      {/* VORDERANSICHT (links: x 0..200) */}
      <G>
        <Text
          x={100}
          y={14}
          style={{ fontSize: 10, fill: "#334155", textAnchor: "middle" }}
        >
          Vorne (Gegenüber)
        </Text>
        <Path
          d="M72 192 L72 230 Q100 238 128 230 L128 192"
          fill="#f8fafc"
          stroke="#94a3b8"
          strokeWidth={1.5}
        />
        <Path
          d="M42 104 C42 46 66 20 100 20 C134 20 158 46 158 104 C158 158 136 198 100 202 C64 198 42 158 42 104 Z"
          fill="#ffffff"
          stroke="#64748b"
          strokeWidth={2}
        />
        <Path
          d="M64 46 C76 26 124 26 136 46 C122 52 78 52 64 46 Z"
          fill={zFill("crown").fill}
          fillOpacity={zFill("crown").opacity}
          stroke={zFill("crown").stroke}
          strokeWidth={1.3}
        />
        <Path
          d="M62 52 C78 56 122 56 138 52 L140 84 C122 89 78 89 60 84 Z"
          fill={zFill("forehead").fill}
          fillOpacity={zFill("forehead").opacity}
          stroke={zFill("forehead").stroke}
          strokeWidth={1.3}
        />
        <Path
          d="M142 62 C154 74 157 98 154 118 L138 114 L140 84 Z"
          fill={zFill("temple_left").fill}
          fillOpacity={zFill("temple_left").opacity}
          stroke={zFill("temple_left").stroke}
          strokeWidth={1.3}
        />
        <Path
          d="M58 62 C46 74 43 98 46 118 L62 114 L60 84 Z"
          fill={zFill("temple_right").fill}
          fillOpacity={zFill("temple_right").opacity}
          stroke={zFill("temple_right").stroke}
          strokeWidth={1.3}
        />
        <Ellipse
          cx={77}
          cy={106}
          rx={16}
          ry={13}
          fill={zFill("eye_right").fill}
          fillOpacity={zFill("eye_right").opacity}
          stroke={zFill("eye_right").stroke}
          strokeWidth={1.3}
        />
        <Ellipse
          cx={123}
          cy={106}
          rx={16}
          ry={13}
          fill={zFill("eye_left").fill}
          fillOpacity={zFill("eye_left").opacity}
          stroke={zFill("eye_left").stroke}
          strokeWidth={1.3}
        />
        <Path
          d="M62 126 L92 120 L100 112 L108 120 L138 126 L133 152 Q100 159 67 152 Z"
          fill={zFill("sinus").fill}
          fillOpacity={zFill("sinus").opacity}
          stroke={zFill("sinus").stroke}
          strokeWidth={1.3}
        />
        <Path
          d="M66 158 Q100 166 134 158 C128 184 116 196 100 198 C84 196 72 184 66 158 Z"
          fill={zFill("jaw").fill}
          fillOpacity={zFill("jaw").opacity}
          stroke={zFill("jaw").stroke}
          strokeWidth={1.3}
        />
        {badge("crown", 100, 40, "f")}
        {badge("forehead", 100, 70, "f")}
        {badge("temple_right", 51, 92, "f")}
        {badge("temple_left", 149, 92, "f")}
        {badge("eye_right", 77, 106, "f")}
        {badge("eye_left", 123, 106, "f")}
        {badge("sinus", 100, 140, "f")}
        {badge("jaw", 100, 178, "f")}
        <Text x={18} y={124} style={{ fontSize: 13, fill: "#0f172a", textAnchor: "middle" }}>
          R
        </Text>
        <Text x={182} y={124} style={{ fontSize: 13, fill: "#0f172a", textAnchor: "middle" }}>
          L
        </Text>
      </G>

      {/* RÜCKANSICHT (rechts: x 220..420) */}
      <G transform="translate(220, 0)">
        <Text
          x={100}
          y={14}
          style={{ fontSize: 10, fill: "#334155", textAnchor: "middle" }}
        >
          Hinten &amp; Nacken
        </Text>
        <Path
          d="M44 102 C44 46 68 20 100 20 C132 20 156 46 156 102 C156 146 140 172 128 182 L134 232 Q100 240 66 232 L72 182 C60 172 44 146 44 102 Z"
          fill="#ffffff"
          stroke="#64748b"
          strokeWidth={2}
        />
        <Path
          d="M60 54 C74 26 126 26 140 54 C124 66 76 66 60 54 Z"
          fill={zFill("crown").fill}
          fillOpacity={zFill("crown").opacity}
          stroke={zFill("crown").stroke}
          strokeWidth={1.3}
        />
        <Path
          d="M52 70 Q75 75 98 75 L98 128 Q75 126 54 134 C49 114 49 90 52 70 Z"
          fill={zFill("occiput_left").fill}
          fillOpacity={zFill("occiput_left").opacity}
          stroke={zFill("occiput_left").stroke}
          strokeWidth={1.3}
        />
        <Path
          d="M102 75 Q125 75 148 70 C151 90 151 114 146 134 Q125 126 102 128 Z"
          fill={zFill("occiput_right").fill}
          fillOpacity={zFill("occiput_right").opacity}
          stroke={zFill("occiput_right").stroke}
          strokeWidth={1.3}
        />
        <Path
          d="M56 138 Q100 128 144 138 C142 152 136 163 128 169 Q100 178 72 169 C64 163 58 152 56 138 Z"
          fill={zFill("occiput_base").fill}
          fillOpacity={zFill("occiput_base").opacity}
          stroke={zFill("occiput_base").stroke}
          strokeWidth={1.3}
        />
        <Path
          d="M74 176 Q100 184 126 176 L132 226 Q100 234 68 226 Z"
          fill={zFill("neck").fill}
          fillOpacity={zFill("neck").opacity}
          stroke={zFill("neck").stroke}
          strokeWidth={1.3}
        />
        {badge("crown", 100, 44, "b")}
        {badge("occiput_left", 75, 102, "b")}
        {badge("occiput_right", 125, 102, "b")}
        {badge("occiput_base", 100, 153, "b")}
        {badge("neck", 100, 205, "b")}
        <Text x={18} y={124} style={{ fontSize: 13, fill: "#0f172a", textAnchor: "middle" }}>
          L
        </Text>
        <Text x={182} y={124} style={{ fontSize: 13, fill: "#0f172a", textAnchor: "middle" }}>
          R
        </Text>
      </G>
    </Svg>
  );
}

function PdfTimelineSvg({
  analytics,
  showWeather,
  showMeds,
  showTriggers,
}: {
  analytics: TimelineAnalyticsResult;
  showWeather: boolean;
  showMeds: boolean;
  showTriggers: boolean;
}) {
  const W = 760;
  const H = 166;
  const padL = 28;
  const padR = showWeather ? 44 : 14;
  const padT = 16;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const minTs = new Date(analytics.fromIso).getTime();
  const maxTs = Math.max(minTs + 60_000, new Date(analytics.toIso).getTime());
  const isShort = maxTs - minTs <= 48 * 60 * 60 * 1000;

  const xOf = (ts: number) =>
    padL + Math.max(0, Math.min(1, (ts - minTs) / (maxTs - minTs))) * plotW;
  const yPain = (val: number) =>
    padT + (1 - Math.max(0, Math.min(10, val)) / 10) * plotH;

  // 1) Chronologische Schmerzkurve exakt wie im Live-Chart aufbauen und sauber auf [minTs, maxTs] clippen
  const rawPainMap = new Map<
    number,
    { ts: number; val: number; isReading: boolean }
  >();
  const setPainPt = (ts: number, val: number, isReading: boolean) => {
    const existing = rawPainMap.get(ts);
    if (!existing || isReading) {
      rawPainMap.set(ts, { ts, val, isReading });
    }
  };

  for (const ep of analytics.episodes) {
    const epStartTs = new Date(ep.startedAt).getTime();
    setPainPt(epStartTs - 60_000, 0, false);

    for (const r of ep.readings) {
      const ts = new Date(r.recordedAt).getTime();
      setPainPt(ts, r.intensity, true);
    }

    if (ep.endedAt) {
      const epEndTs = new Date(ep.endedAt).getTime();
      setPainPt(epEndTs, 0, false);
      setPainPt(epEndTs + 60_000, 0, false);
    } else if (ep.readings.length > 0) {
      const lastR = ep.readings[ep.readings.length - 1];
      setPainPt(
        Math.max(new Date(lastR.recordedAt).getTime(), Date.now()),
        lastR.intensity,
        false
      );
    }
  }

  const allPainSorted = Array.from(rawPainMap.values()).sort(
    (a, b) => a.ts - b.ts
  );

  const clippedPain: Array<{ ts: number; val: number; isReading: boolean }> = [];
  const startVal =
    allPainSorted.length > 0 &&
    minTs >= allPainSorted[0].ts &&
    minTs <= allPainSorted[allPainSorted.length - 1].ts
      ? interpolateSeriesAt(allPainSorted, minTs) ?? 0
      : 0;
  clippedPain.push({ ts: minTs, val: startVal, isReading: false });

  for (const pt of allPainSorted) {
    if (pt.ts >= minTs && pt.ts <= maxTs) {
      clippedPain.push(pt);
    }
  }

  const endVal =
    allPainSorted.length > 0 &&
    maxTs >= allPainSorted[0].ts &&
    maxTs <= allPainSorted[allPainSorted.length - 1].ts
      ? interpolateSeriesAt(allPainSorted, maxTs) ?? 0
      : 0;
  if (clippedPain[clippedPain.length - 1]?.ts !== maxTs) {
    clippedPain.push({ ts: maxTs, val: endVal, isReading: false });
  }

  const dedupPain = new Map<
    number,
    { ts: number; val: number; isReading: boolean }
  >();
  for (const pt of clippedPain) {
    const prev = dedupPain.get(pt.ts);
    if (!prev || pt.isReading) dedupPain.set(pt.ts, pt);
  }
  const finalPainSeries = Array.from(dedupPain.values()).sort(
    (a, b) => a.ts - b.ts
  );
  const painSvgPts = finalPainSeries.map((p) => ({
    x: xOf(p.ts),
    y: yPain(p.val),
    intensity: p.val,
    isReading: p.isReading,
  }));

  const painLineD = buildSmoothPath(painSvgPts, padT, padT + plotH);
  const painAreaD = painLineD
    ? `${painLineD} L ${xOf(maxTs).toFixed(1)} ${yPain(0).toFixed(
        1
      )} L ${xOf(minTs).toFixed(1)} ${yPain(0).toFixed(1)} Z`
    : "";

  // 2) Luftdruck-Serie (MSLP) sammeln, sortieren & an Rändern interpolieren
  const pressureMap = new Map<number, number>();
  for (const w of analytics.weatherHourly) {
    if (w.pressureHpa != null) {
      pressureMap.set(new Date(w.hourIso).getTime(), w.pressureHpa);
    }
  }
  for (const ep of analytics.episodes) {
    for (const r of ep.readings) {
      if (r.weather?.pressureHpa != null) {
        pressureMap.set(new Date(r.recordedAt).getTime(), r.weather.pressureHpa);
      }
    }
  }
  const allPressureSorted = Array.from(pressureMap.entries())
    .map(([ts, val]) => ({ ts, val }))
    .sort((a, b) => a.ts - b.ts);

  const visiblePressure: Array<{ ts: number; val: number }> = [];
  if (showWeather && allPressureSorted.length > 0) {
    const pStart = interpolateSeriesAt(allPressureSorted, minTs);
    if (pStart != null) visiblePressure.push({ ts: minTs, val: pStart });

    const inRange = allPressureSorted.filter(
      (p) => p.ts > minTs && p.ts < maxTs
    );
    const step = Math.max(1, Math.ceil(inRange.length / 100));
    for (let i = 0; i < inRange.length; i += step) {
      visiblePressure.push(inRange[i]);
    }

    const pEnd = interpolateSeriesAt(allPressureSorted, maxTs);
    if (pEnd != null) visiblePressure.push({ ts: maxTs, val: pEnd });
  }

  const pressureVals = visiblePressure.map((p) => p.val);
  const minP =
    pressureVals.length > 0 ? Math.floor(Math.min(...pressureVals) - 4) : 990;
  const maxP =
    pressureVals.length > 0 ? Math.ceil(Math.max(...pressureVals) + 4) : 1035;
  const pSpan = Math.max(10, maxP - minP);
  const yPressure = (hpa: number) => padT + (1 - (hpa - minP) / pSpan) * plotH;

  const pressureD = visiblePressure
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${xOf(p.ts).toFixed(1)} ${yPressure(
          p.val
        ).toFixed(1)}`
    )
    .join(" ");

  const tickCount = 6;
  const xTicks: Array<{ x: number; label: string }> = [];
  for (let i = 0; i <= tickCount; i++) {
    const ts = minTs + ((maxTs - minTs) * i) / tickCount;
    const d = new Date(ts);
    xTicks.push({
      x: xOf(ts),
      label: isShort
        ? fmtTime(d.toISOString())
        : d.toLocaleDateString("de-DE", {
            timeZone: PDF_TZ,
            day: "2-digit",
            month: "2-digit",
          }),
    });
  }

  const allMatchingMarkers = analytics.events.filter((ev) => {
    const ts = new Date(ev.occurredAt).getTime();
    if (ts < minTs || ts > maxTs) return false;
    if (
      ev.category === "medication" ||
      ev.category === "prophylaxis" ||
      ev.category === "relief"
    ) {
      return showMeds;
    }
    return showTriggers;
  });
  const markers = allMatchingMarkers.slice(0, 35);

  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
      {/* Tiefdruck-Referenzband <= 1005 hPa */}
      {showWeather && minP < 1005 && (
        <Rect
          x={padL}
          y={yPressure(Math.min(1005, maxP))}
          width={plotW}
          height={Math.max(
            0,
            yPressure(minP) - yPressure(Math.min(1005, maxP))
          )}
          fill="#fef3c7"
          opacity={0.5}
        />
      )}

      {/* Horizontale Gitterlinien NRS 0..10 */}
      {[0, 2, 4, 6, 8, 10].map((lvl) => {
        const y = yPain(lvl);
        return (
          <G key={`grid-${lvl}`}>
            <Line
              x1={padL}
              y1={y}
              x2={padL + plotW}
              y2={y}
              stroke="#e2e8f0"
              strokeWidth={0.7}
            />
            <Text
              x={padL - 5}
              y={y + 2.5}
              style={{ fontSize: 6.8, fill: "#64748b", textAnchor: "end" }}
            >
              {String(lvl)}
            </Text>
          </G>
        );
      })}

      {/* Rechte Y-Achse für MSLP Luftdruck */}
      {showWeather &&
        [minP, Math.round((minP + maxP) / 2), maxP].map((pVal, idx) => {
          const y = yPressure(pVal);
          return (
            <Text
              key={`ptick-${idx}`}
              x={padL + plotW + 4}
              y={y + 2.5}
              style={{ fontSize: 6.8, fill: "#0284c7" }}
            >
              {`${pVal} hPa`}
            </Text>
          );
        })}

      {/* X-Achsen-Ticks */}
      {xTicks.map((t, i) => (
        <G key={`xt-${i}`}>
          <Line
            x1={t.x}
            y1={padT + plotH}
            x2={t.x}
            y2={padT + plotH + 3.5}
            stroke="#94a3b8"
            strokeWidth={0.7}
          />
          <Text
            x={t.x}
            y={H - 5}
            style={{ fontSize: 6.8, fill: "#64748b", textAnchor: "middle" }}
          >
            {t.label}
          </Text>
        </G>
      ))}

      {/* Schmerz-Fläche & Kurve */}
      {painAreaD && <Path d={painAreaD} fill="#fed7aa" opacity={0.55} />}
      {painLineD && (
        <Path d={painLineD} stroke="#ea580c" strokeWidth={1.7} fill="none" />
      )}

      {/* Messpunkte */}
      {painSvgPts
        .filter((p) => p.isReading && p.intensity > 0)
        .map((p, idx) => (
          <Circle
            key={`pt-${idx}`}
            cx={p.x}
            cy={p.y}
            r={3}
            fill={getPainLevelInfo(p.intensity).color}
            stroke="#ffffff"
            strokeWidth={0.9}
          />
        ))}

      {/* MSLP Luftdruck-Linie */}
      {showWeather && pressureD && (
        <Path
          d={pressureD}
          stroke="#0284c7"
          strokeWidth={1.2}
          strokeDasharray="3 2"
          fill="none"
        />
      )}

      {/* Langzeit-Prophylaxe / Spritzen-Marker (z. B. Aimovig) */}
      {(analytics.prophylaxis ?? []).flatMap((p) =>
        p.dosesInRange.map((d) => {
          const ts = new Date(d.takenAt).getTime();
          if (ts < minTs || ts > maxTs) return null;
          const x = xOf(ts);
          const alignRight = x > padL + plotW - 65;
          return (
            <G key={`proph-dose-${d.id}`}>
              <Line
                x1={x}
                y1={padT}
                x2={x}
                y2={padT + plotH}
                stroke="#0f766e"
                strokeWidth={1.6}
              />
              <Rect
                x={x - 3}
                y={padT - 1}
                width={6}
                height={6}
                fill="#0f766e"
              />
              <Text
                x={alignRight ? x - 5 : x + 5}
                y={padT + 5}
                style={{
                  fontSize: 6.5,
                  fontFamily: "Helvetica-Bold",
                  fill: "#0f766e",
                  textAnchor: alignRight ? "end" : "start",
                }}
              >
                {toWinAnsi(`[Proph.] ${p.name.split(" ")[0]}${d.dosage ? ` ${d.dosage}` : ""}`)}
              </Text>
            </G>
          );
        })
      )}

      {/* Farblich getrennte Event-Marker (kollisionsfrei gestaffelt & rechtsbuendig am Rand) */}
      {(() => {
        const showLabels = isShort || markers.length <= 12;
        const laneEnds: number[] = [];
        const MAX_LANES = 4;
        return markers.map((ev) => {
          const ts = new Date(ev.occurredAt).getTime();
          const x = xOf(ts);
          const color =
            ev.category === "medication"
              ? "#0284c7"
              : ev.category === "prophylaxis"
              ? "#0d9488"
              : ev.category === "relief"
              ? "#059669"
              : "#7c3aed";
          const label = ev.label.slice(0, 16);
          const estW = label.length * 3.7 + 8;
          const alignRight = x > padL + plotW - estW - 8;
          const xStart = alignRight ? x - 4.5 - estW : x + 4.5;
          const xEnd = xStart + estW;
          let lane: number | null = null;
          if (showLabels) {
            for (let i = 0; i < laneEnds.length; i++) {
              if (laneEnds[i] + 4 <= xStart) {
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
          const cy = padT + (lane ?? 0) * 9 + 4.5;
          return (
            <G key={`ev-${ev.id}`}>
              <Line
                x1={x}
                y1={padT}
                x2={x}
                y2={padT + plotH}
                stroke={color}
                strokeWidth={0.85}
                strokeDasharray="2 2"
              />
              <Circle cx={x} cy={cy} r={2.2} fill={color} />
              {lane !== null && (
                <Text
                  x={alignRight ? x - 4.5 : x + 4.5}
                  y={cy + 2.2}
                  style={{
                    fontSize: 6.3,
                    fill: color,
                    textAnchor: alignRight ? "end" : "start",
                  }}
                >
                  {label}
                </Text>
              )}
            </G>
          );
        });
      })()}
    </Svg>
  );
}

function PdfBrandMark({ isDoctorView }: { isDoctorView?: boolean }) {
  const bg = isDoctorView ? "#0f766e" : "#0c4a6e";
  const accent = isDoctorView ? "#5eead4" : "#f97316";
  return (
    <Svg width={28} height={28} viewBox="0 0 128 128">
      <Rect x={0} y={0} width={128} height={128} rx={26} fill={bg} />
      <Path
        d="M34 34 Q64 16 94 34"
        stroke="#7dd3fc"
        strokeWidth={4}
        strokeDasharray="3 6"
        fill="none"
      />
      <Path
        d="M64 28 C46 28 34 41 34 58 C34 71 40 80 48 86 L48 97 C48 100 50.5 102 53.5 102 L74.5 102 C77.5 102 80 100 80 97 L80 86 C88 80 94 71 94 58 C94 41 82 28 64 28 Z"
        fill="#ffffff"
        fillOpacity={0.18}
        stroke="#e0f2fe"
        strokeWidth={4}
      />
      <Path
        d="M38 62 L49 62 L55 46 L63 76 L71 53 L76 62 L90 62"
        stroke={accent}
        strokeWidth={6}
        fill="none"
      />
      <Circle cx={55} cy={46} r={4} fill="#fbbf24" />
    </Svg>
  );
}

function PdfFooter({ patientName }: { patientName: string }) {
  return (
    <View style={styles.footer} fixed>
      <Text>
        Kopfschmerztagebuch ({patientName}) · Patienten-Selbstangaben · Kein Medizinprodukt – ersetzt keine ärztliche Diagnose · Vertrauliche Gesundheitsdaten
      </Text>
      <Text
        render={({ pageNumber, totalPages }) =>
          `Seite ${pageNumber} von ${totalPages}`
        }
      />
    </View>
  );
}

export function HeadachePdfReport({
  patientName,
  patientBirthDate,
  analytics,
  showWeather,
  showMeds,
  showTriggers,
  isDoctorView,
  aiAnalysis,
}: PdfReportProps) {
  const { stats } = analytics;
  const createdStr = fmtDateTime(new Date().toISOString());
  const birthDateDe = fmtBirthDate(patientBirthDate);

  const standaloneEvents = analytics.events.filter((ev) => !ev.episodeId);
  const matchingMarkerCount = analytics.events.filter((ev) => {
    const ts = new Date(ev.occurredAt).getTime();
    if (
      ts < new Date(analytics.fromIso).getTime() ||
      ts > new Date(analytics.toIso).getTime()
    ) {
      return false;
    }
    if (
      ev.category === "medication" ||
      ev.category === "prophylaxis" ||
      ev.category === "relief"
    ) {
      return showMeds;
    }
    return showTriggers;
  }).length;

  const hasMohWarning = stats.mohRisk !== "none";
  const hasAnyImpairment =
    stats.impairmentCounts.none +
      stats.impairmentCounts.mild +
      stats.impairmentCounts.severe >
    0;

  return (
    <Document
      title={`Kopfschmerztagebuch – ${patientName}`}
      author="Kopfschmerztagebuch PWA"
    >
      {/* SEITE 1: KLINISCHE ZUSAMMENFASSUNG, ZEITSTRAHL & KOPF-HEATMAP */}
      <Page size="A4" orientation="landscape" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <PdfBrandMark isDoctorView={isDoctorView} />
            <View>
              <Text style={styles.title}>
                Kopfschmerztagebuch – Ärztlicher Auswertungsbericht
              </Text>
              <Text style={styles.subtitle}>
                Patient:in: {patientName}
                {birthDateDe ? ` · Geb.-Datum: ${birthDateDe}` : ""} · Zeitraum:{" "}
                {fmtDate(analytics.fromIso)} bis {fmtDate(analytics.toIso)} (
                {stats.rangeDays} Tage)
              </Text>
            </View>
          </View>
          <View style={styles.metaRight}>
            <Text>Erstellt: {createdStr} ({PDF_TZ})</Text>
            <Text>
              Skala: NRS 0–10 · Auswertung nach DMKG / ICHD-3
              {isDoctorView ? " · Arzt-Freigabe (Nur-Lesen)" : ""}
            </Text>
          </View>
        </View>

        {/* Prominenter Langzeit-Prophylaxe-Block (z. B. Aimovig-Spritze, Responder & Wearing-Off) */}
        {(analytics.prophylaxis?.length ?? 0) > 0 && (
          <View
            style={{
              borderWidth: 1,
              borderColor: "#0f766e",
              backgroundColor: "#f0fdfa",
              borderRadius: 5,
              padding: 6,
              marginBottom: 8,
            }}
          >
            <Text
              style={{
                fontSize: 8,
                fontFamily: "Helvetica-Bold",
                color: "#115e59",
                marginBottom: 2.5,
              }}
            >
              Langzeit-Prophylaxe &amp; Intervall-Therapie (z. B. CGRP-Spritze)
            </Text>
            {analytics.prophylaxis!.map((p) => (
              <View key={p.id} style={{ marginBottom: 2 }}>
                <Text style={{ fontSize: 7.4, color: "#0f172a" }}>
                  <Text style={{ fontFamily: "Helvetica-Bold" }}>
                    {toWinAnsi(p.name)}
                    {p.dosage ? ` (${toWinAnsi(p.dosage)})` : ""}
                  </Text>
                  {` · ${p.active ? "Aktiv" : "Beendet"} seit ${fmtBirthDate(p.startedAt) ?? p.startedAt}`}
                  {p.endedAt ? ` bis ${fmtBirthDate(p.endedAt) ?? p.endedAt}` : ""}
                  {p.intervalLabel ? ` · Rhythmus: ${toWinAnsi(p.intervalLabel)}` : ""}
                  {p.totalDoses > 0 ? ` · ${p.totalDoses} dokumentierte Gabe(n)` : ""}
                  {p.lastDoseAt ? ` · Zuletzt: ${fmtDate(p.lastDoseAt)}` : ""}
                  {p.nextDueAt ? ` · Naechste faellig: ${fmtDate(p.nextDueAt)}` : ""}
                </Text>
                {(p.efficacy.migraineReductionPct != null ||
                  p.efficacy.headacheReductionPct != null ||
                  p.wearingOff) && (
                  <Text style={{ fontSize: 7, color: "#115e59" }}>
                    {p.efficacy.migraineReductionPct != null
                      ? `Migraenetage/30T: ${p.efficacy.beforeMigraineDaysPer30} -> ${p.efficacy.duringMigraineDaysPer30} (${
                          p.efficacy.migraineReductionPct >= 0 ? "-" : "+"
                        }${Math.abs(p.efficacy.migraineReductionPct)}%${
                          p.efficacy.isResponder50 ? ", >=50%-Responder" : ""
                        })`
                      : p.efficacy.headacheReductionPct != null
                      ? `Kopfschmerztage/30T: ${p.efficacy.beforeHeadacheDaysPer30} -> ${p.efficacy.duringHeadacheDaysPer30} (${
                          p.efficacy.headacheReductionPct >= 0 ? "-" : "+"
                        }${Math.abs(p.efficacy.headacheReductionPct)}%)`
                      : ""}
                    {p.wearingOff ? ` · ${toWinAnsi(p.wearingOff.summary)}` : ""}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Klinische Kennzahlen (DMKG / ICHD-3) */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Kopfschmerz- &amp; Migränetage</Text>
            <Text style={styles.kpiValue}>{stats.headacheDays} Tage</Text>
            <Text style={styles.kpiSub}>
              {stats.typeBreakdown
                ? `Migraene (MMD): ${stats.typeBreakdown.migraineAll.days} T. · Normal: ${stats.typeBreakdown.headache.days} T.${
                    stats.typeBreakdown.cluster.days > 0
                      ? ` · Cluster: ${stats.typeBreakdown.cluster.days} T.`
                      : ""
                  }`
                : `${stats.episodeCount} Attacke(n) gesamt`}
              {stats.headacheDaysPer30 != null
                ? ` · Gesamt Ø ${stats.headacheDaysPer30}/30 T.`
                : ""}
            </Text>
          </View>

          <View style={hasMohWarning ? styles.kpiCardWarn : styles.kpiCard}>
            <Text style={styles.kpiLabel}>
              Akutmedikationstage (ohne Prophylaxe)
            </Text>
            <Text style={styles.kpiValue}>
              {stats.medicationDays}
              {stats.medicationDaysPer30 != null
                ? ` (Ø ${stats.medicationDaysPer30} / 30 T.)`
                : ""}
            </Text>
            <Text style={styles.kpiSub}>
              Tript./Kombi: {stats.triptanComboDays} (&lt;10/Mon.) · Einf. Analg.:{" "}
              {stats.simpleAnalgesicDays} (&lt;15/Mon.)
            </Text>
            {hasMohWarning && (
              <Text style={styles.kpiWarnText}>
                MOH-Hinweis: Akutmedikations-Richtwert erreicht (ICHD-3 8.2 prüfen)
              </Text>
            )}
          </View>

          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Ø / Max Schmerzstärke (NRS)</Text>
            <Text style={styles.kpiValue}>
              {stats.avgPeakIntensity} / {stats.maxIntensity}
            </Text>
            <Text style={styles.kpiSub}>
              NRS 0 (Keine) – 10 (Stärkste vorstellbare)
            </Text>
          </View>

          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Episodendauer (abgeschlossen)</Text>
            <Text style={styles.kpiValue}>
              {stats.closedEpisodeCount === 0
                ? "–"
                : fmtDuration(stats.avgDurationMinutes)}
            </Text>
            <Text style={styles.kpiSub}>
              {stats.closedEpisodeCount === 0
                ? `${stats.openEpisodeCount} laufende Episode(n) (exkl.)`
                : `Median: ${fmtDuration(stats.medianDurationMinutes)}${
                    stats.openEpisodeCount > 0
                      ? ` · ${stats.openEpisodeCount} aktiv (exkl.)`
                      : ""
                  }`}
            </Text>
          </View>
        </View>

        {/* Zeitstrahl-Grafik */}
        <Text style={styles.sectionTitle}>
          Zeitstrahl: Schmerzkurve (NRS 0–10)
          {showWeather ? " + Meereshöhen-Luftdruck (hPa, MSLP)" : ""}
          {showMeds ? " + Akutmedikation / Prophylaxe / Hilfen" : ""}
          {showTriggers ? " + Ernährung & Auslöser" : ""}
        </Text>
        <View style={styles.chartBox}>
          <PdfTimelineSvg
            analytics={analytics}
            showWeather={showWeather}
            showMeds={showMeds}
            showTriggers={showTriggers}
          />
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: "#ea580c" }]} />
              <Text>Schmerzstärke (NRS 0–10)</Text>
            </View>
            {showWeather && (
              <View style={styles.legendItem}>
                <View style={[styles.swatch, { backgroundColor: "#0284c7" }]} />
                <Text>Luftdruck MSLP (gelb = Tiefdruck &lt;= 1005 hPa)</Text>
              </View>
            )}
            {showMeds && (
              <>
                <View style={styles.legendItem}>
                  <View style={[styles.swatch, { backgroundColor: "#0284c7" }]} />
                  <Text>Akutmedikation</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.swatch, { backgroundColor: "#0d9488" }]} />
                  <Text>Prophylaxe</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.swatch, { backgroundColor: "#059669" }]} />
                  <Text>Hilfe</Text>
                </View>
              </>
            )}
            {showTriggers && (
              <View style={styles.legendItem}>
                <View style={[styles.swatch, { backgroundColor: "#7c3aed" }]} />
                <Text>Ernährung &amp; Auslöser</Text>
              </View>
            )}
          </View>
          {matchingMarkerCount > 35 && (
            <Text style={styles.summaryMuted}>
              Hinweis: Im Diagramm sind die ersten 35 von {matchingMarkerCount}{" "}
              Ereignis-Markern eingezeichnet; alle Einträge sind vollständig im
              Protokoll ab Seite 2 aufgeführt.
            </Text>
          )}
        </View>

        {/* 4-Spalten-Zusammenfassung inkl. Vektor-Kopf-Heatmap */}
        <View style={styles.summaryGrid}>
          {/* Spalte 1: Eingebettete Kopf-Heatmap */}
          <View style={styles.summaryColWide}>
            <Text style={styles.summaryHeading}>
              Schmerzlokalisation (Häufigkeits-Heatmap)
            </Text>
            <PdfHeadHeatmapSvg regionCounts={stats.regionCounts} />
            <View style={styles.heatLegendRow}>
              <Text>Nx = Episoden · Rel. Häufigkeit:</Text>
              <View style={[styles.heatDot, { backgroundColor: "#eab308" }]} />
              <Text>selten</Text>
              <View style={[styles.heatDot, { backgroundColor: "#f97316" }]} />
              <Text>mittel</Text>
              <View style={[styles.heatDot, { backgroundColor: "#ef4444" }]} />
              <Text>häufig</Text>
            </View>
            <Text style={styles.summaryMuted}>
              Blick von außen: R = Pat. rechts, L = Pat. links
              {stats.regionCounts.length > 0
                ? ` · Top: ${stats.regionCounts
                    .slice(0, 3)
                    .map(
                      (r) =>
                        `${r.label} (${r.count}x${
                          r.avgLevel != null ? `, Ø ${r.avgLevel}/10` : ""
                        })`
                    )
                    .join(", ")}`
                : " · Keine Bereichsdaten"}
            </Text>
          </View>

          {/* Spalte 2: Akutmedikation, Prophylaxe & Hilfen */}
          <View style={styles.summaryCol}>
            <Text style={styles.summaryHeading}>
              Medikation, Prophylaxe &amp; Hilfen
            </Text>
            {stats.topMedications.length > 0 ? (
              <>
                <Text style={styles.summarySubHeading}>Akutmedikation:</Text>
                {stats.topMedications.slice(0, 4).map((m) => (
                  <Text key={`med-${m.label}`} style={styles.summaryLine}>
                    • {m.label}: {m.count}x
                    {m.mohClass === "triptan_combo"
                      ? " [Tript./Kombi]"
                      : m.mohClass === "simple_analgesic"
                      ? " [Analg.]"
                      : ""}
                  </Text>
                ))}
              </>
            ) : (
              <Text style={styles.summaryLine}>• Keine Akutmedikation</Text>
            )}
            {stats.topProphylaxis.length > 0 && (
              <>
                <Text style={styles.summarySubHeading}>
                  Prophylaxe ({stats.prophylaxisDays} Tage):
                </Text>
                {stats.topProphylaxis.slice(0, 3).map((p) => (
                  <Text key={`proph-${p.label}`} style={styles.summaryLine}>
                    • {p.label}: {p.count}x
                  </Text>
                ))}
              </>
            )}
            {stats.topReliefs.length > 0 && (
              <>
                <Text style={styles.summarySubHeading}>Hilfen:</Text>
                {stats.topReliefs.slice(0, 3).map((r) => (
                  <Text key={`rel-${r.label}`} style={styles.summaryLine}>
                    • {r.label}: {r.count}x
                  </Text>
                ))}
              </>
            )}
          </View>

          {/* Spalte 3: ICHD-3 Symptome, Beeinträchtigung & Auslöser */}
          <View style={styles.summaryCol}>
            <Text style={styles.summaryHeading}>
              Symptome (ICHD-3) &amp; Auslöser
            </Text>
            {stats.topSymptoms.length > 0 ? (
              stats.topSymptoms.slice(0, 4).map((s) => (
                <Text key={`sym-${s.id}`} style={styles.summaryLine}>
                  • {s.label}: {s.count}x
                </Text>
              ))
            ) : (
              <Text style={styles.summaryLine}>• Keine Begleitsymptome erfasst</Text>
            )}
            {hasAnyImpairment && (
              <Text style={styles.summaryLine}>
                • Alltag: mögl. {stats.impairmentCounts.none}x · eingeschr.{" "}
                {stats.impairmentCounts.mild}x · Bettruhe{" "}
                {stats.impairmentCounts.severe}x
              </Text>
            )}
            {stats.topTriggersAndNutrition.length > 0 && (
              <>
                <Text style={styles.summarySubHeading}>
                  Ernährung &amp; Auslöser:
                </Text>
                {stats.topTriggersAndNutrition.slice(0, 4).map((t) => (
                  <Text key={`tr-${t.label}`} style={styles.summaryLine}>
                    • {t.label}: {t.count}x
                  </Text>
                ))}
              </>
            )}
          </View>

          {/* Spalte 4: Wetter (MSLP) & Höhenverteilung */}
          <View style={styles.summaryCol}>
            <Text style={styles.summaryHeading}>
              Wetter (MSLP) &amp; Höhenlage
            </Text>
            <Text style={styles.summaryLine}>
              • Tiefdruck (&lt;= 1005 hPa): {stats.pressureDistribution.low}x
            </Text>
            <Text style={styles.summaryLine}>
              • Hochdruck (&gt;= 1020 hPa): {stats.pressureDistribution.high}x
            </Text>
            <Text style={styles.summaryLine}>
              • Normaldruck: {stats.pressureDistribution.normal}x
            </Text>
            <Text style={styles.summaryLine}>
              • Druckabfall (3h &lt;= -1 hPa):{" "}
              {stats.pressureDistribution.dropping}x
            </Text>
            {stats.elevationStats.sampleCount > 0 && (
              <Text style={styles.summaryLine}>
                • Höhe ü. NN: {stats.elevationStats.minM}–
                {stats.elevationStats.maxM} m (Ø {stats.elevationStats.avgM} m)
              </Text>
            )}
            <Text style={styles.summaryMuted}>
              Beschreibend ohne Basisrate (kein Kausalnachweis; Höhenkopfschmerz
              nach ICHD-3 typ. &gt; 2500 m).
            </Text>
          </View>
        </View>

        <PdfFooter patientName={patientName} />
      </Page>

      {/* SEITE 2+: KLINISCHE KORRELATIONSANALYSE, MONATS-ÜBERSICHT (DMKG), EPISODEN-PROTOKOLL & BEGLEITINFOS */}
      {(analytics.episodes.length > 0 ||
        standaloneEvents.length > 0 ||
        stats.monthlyBreakdown.length > 0) && (
        <Page size="A4" orientation="landscape" style={styles.page}>
          {/* KLINISCHE KORRELATIONS- & WIRKUNGSANALYSE (BASISRATEN, HÖHE, 2h-WIRKUNG, TAGESZEIT, TRIGGER) */}
          {stats.patternInsights && (
            <View style={{ marginBottom: 10 }} wrap={false}>
              <Text style={styles.sectionTitle}>
                Klinische Korrelations- &amp; Wirkungsanalyse (Basisraten-Vergleich ·{" "}
                {stats.patternInsights.sampleEpisodes} Episoden ·{" "}
                {stats.patternInsights.baselineHours} Std. Wetter-Basisrate)
              </Text>
              <View style={styles.corrGrid}>
                {/* Block A: Wetter-Basisraten & Höhenstufen */}
                <View style={styles.corrCol}>
                  <Text style={styles.summaryHeading}>
                    Wetter-Faktoren vs. Basisrate (Gesamtzeitraum)
                  </Text>
                  <View
                    style={[
                      styles.corrTableRow,
                      { fontFamily: "Helvetica-Bold", color: "#475569" },
                    ]}
                  >
                    <Text style={{ width: "44%" }}>Wetter-Faktor</Text>
                    <Text style={{ width: "16%", textAlign: "right" }}>Attacken</Text>
                    <Text style={{ width: "16%", textAlign: "right" }}>Normal</Text>
                    <Text style={{ width: "24%", textAlign: "right" }}>Faktor</Text>
                  </View>
                  {stats.patternInsights.signals.map((sig) => (
                    <View key={sig.id} style={styles.corrTableRow}>
                      <Text style={{ width: "44%" }}>{sig.label}</Text>
                      <Text style={{ width: "16%", textAlign: "right" }}>
                        {sig.episodePct}%
                      </Text>
                      <Text style={{ width: "16%", textAlign: "right" }}>
                        {sig.baselinePct != null ? `${sig.baselinePct}%` : "–"}
                      </Text>
                      <Text
                        style={{
                          width: "24%",
                          textAlign: "right",
                          fontFamily:
                            sig.status === "elevated"
                              ? "Helvetica-Bold"
                              : "Helvetica",
                          color:
                            sig.status === "elevated"
                              ? "#b45309"
                              : sig.status === "moderate"
                              ? "#c2410c"
                              : "#334155",
                        }}
                      >
                        {sig.status === "insufficient"
                          ? sig.riskRatio != null
                            ? `${sig.riskRatio}x (n<5)`
                            : "n<5"
                          : `${sig.riskRatio}x${
                              sig.status === "elevated" ? " !" : ""
                            }`}
                      </Text>
                    </View>
                  ))}

                  {/* Höhenstufen-Verteilung */}
                  {stats.elevationStats.sampleCount > 0 && (
                    <View style={{ marginTop: 5 }}>
                      <Text style={styles.summarySubHeading}>
                        Höhenstufen-Verteilung (Höhe ü. NN):
                      </Text>
                      {stats.elevationStats.bands
                        .filter((b) => b.readingCount > 0)
                        .map((b) => (
                          <Text key={b.id} style={styles.summaryLine}>
                            • {b.label}: {b.episodeCount} Ep. · Ø {b.avgIntensity}/10
                            (Max {b.maxIntensity})
                          </Text>
                        ))}
                      <Text style={styles.summaryMuted}>
                        {stats.patternInsights.altitudeEffect.summary}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Block B: Medikamenten- & Hilfen-Wirkung (IHS 2h-Endpunkt) */}
                <View style={styles.corrCol}>
                  <Text style={styles.summaryHeading}>
                    Medikamenten- &amp; Hilfen-Wirkung (IHS 2h-Endpunkt)
                  </Text>
                  {stats.patternInsights.medicationEfficacy.length === 0 ? (
                    <Text style={styles.summaryLine}>
                      Keine Akutmedikation oder Hilfen im Zeitraum erfasst.
                    </Text>
                  ) : (
                    <>
                      <View
                        style={[
                          styles.corrTableRow,
                          { fontFamily: "Helvetica-Bold", color: "#475569" },
                        ]}
                      >
                        <Text style={{ width: "38%" }}>Mittel</Text>
                        <Text style={{ width: "14%", textAlign: "right" }}>n(2h)</Text>
                        <Text style={{ width: "16%", textAlign: "right" }}>Ø NRS</Text>
                        <Text style={{ width: "16%", textAlign: "right" }}>Lind.</Text>
                        <Text style={{ width: "16%", textAlign: "right" }}>Frei 2h</Text>
                      </View>
                      {stats.patternInsights.medicationEfficacy
                        .slice(0, 6)
                        .map((m) => (
                          <View
                            key={`${m.category}-${m.label}`}
                            style={styles.corrTableRow}
                          >
                            <Text style={{ width: "38%" }}>
                              {m.label}
                              {m.category === "relief" ? " (H)" : ""}
                            </Text>
                            <Text style={{ width: "14%", textAlign: "right" }}>
                              {m.evaluatedUses}/{m.totalUses}
                            </Text>
                            <Text style={{ width: "16%", textAlign: "right" }}>
                              {m.avgDeltaNrs != null
                                ? `${m.avgDeltaNrs > 0 ? "+" : ""}${m.avgDeltaNrs}`
                                : "–"}
                            </Text>
                            <Text style={{ width: "16%", textAlign: "right" }}>
                              {m.reliefRatePct != null
                                ? `${m.reliefRatePct}%`
                                : "–"}
                            </Text>
                            <Text style={{ width: "16%", textAlign: "right" }}>
                              {m.painFree2hPct != null
                                ? `${m.painFree2hPct}%`
                                : "–"}
                            </Text>
                          </View>
                        ))}
                    </>
                  )}
                  <Text style={styles.summaryMuted}>
                    Auswertung Messpunkt vor Einnahme vs. 20 Min.–2,5 Std. danach
                    (Linderung: mind. -2 NRS oder -30% oder schmerzfrei).
                  </Text>
                </View>

                {/* Block C: Tageszeit bei Beginn & Auslöser-Trefferquote (0–24h) */}
                <View style={styles.corrCol}>
                  <Text style={styles.summaryHeading}>
                    Tageszeit (Beginn) &amp; Auslöser (0–24h)
                  </Text>
                  <Text style={styles.summarySubHeading}>
                    Tageszeit bei Attackenbeginn:
                  </Text>
                  {stats.patternInsights.timeOfDayDistribution.map((row) => (
                    <Text key={row.id} style={styles.summaryLine}>
                      • {row.label}: {row.count}x ({row.pct}%)
                      {row.count > 0 ? ` · Ø ${row.avgIntensity}/10` : ""}
                    </Text>
                  ))}

                  <Text style={styles.summarySubHeading}>
                    Auslöser-/Ernährungs-Folgequote (0–24h):
                  </Text>
                  {stats.patternInsights.triggerCorrelations.length === 0 ? (
                    <Text style={styles.summaryLine}>Keine im Zeitraum erfasst.</Text>
                  ) : (
                    stats.patternInsights.triggerCorrelations
                      .slice(0, 5)
                      .map((tr) => (
                        <Text key={tr.label} style={styles.summaryLine}>
                          • {tr.label}: {tr.followedByAttack}/{tr.totalLogs} (
                          {tr.hitRatePct}%)
                          {tr.standaloneLogs > 0
                            ? ` [${tr.standaloneLogs}x prosp.]`
                            : " [retro]"}
                        </Text>
                      ))
                  )}
                  <Text style={styles.summaryMuted}>
                    Statistische Zusammenhänge ersetzen keinen Kausalbeweis.
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Kreuz-Heatmap: Kopfbereiche x Einfluesse (kompakt fuer Arzt) */}
          {stats.regionInfluenceMatrix &&
            stats.regionInfluenceMatrix.regions.length > 0 && (
              <View style={styles.monthlyBox} wrap={false}>
                <Text style={styles.sectionTitle}>
                  Korrelation: Betroffene Kopfbereiche x Einfluesse (Wetter, Art &amp; Hoehe)
                </Text>
                <View style={styles.tableHeader}>
                  <Text style={{ width: "22%", fontFamily: "Helvetica-Bold", fontSize: 6.8 }}>
                    Kopfbereich
                  </Text>
                  {[
                    ...stats.regionInfluenceMatrix.groups.weather.columns.slice(0, 4),
                    ...stats.regionInfluenceMatrix.groups.typeAndAltitude.columns.slice(0, 2),
                  ].map((col) => (
                    <Text
                      key={`rmh-${col.id}`}
                      style={{
                        width: "13%",
                        textAlign: "center",
                        fontFamily: "Helvetica-Bold",
                        fontSize: 6.6,
                      }}
                    >
                      {toWinAnsi(col.shortLabel)}
                    </Text>
                  ))}
                </View>
                {stats.regionInfluenceMatrix.regions.slice(0, 7).map((reg) => (
                  <View key={`rmr-${reg.regionId}`} style={styles.tableRow}>
                    <Text style={{ width: "22%", fontSize: 6.8, fontFamily: "Helvetica-Bold" }}>
                      {toWinAnsi(reg.label)} ({reg.totalEpisodes}x)
                    </Text>
                    {stats.regionInfluenceMatrix!.groups.weather.columns
                      .slice(0, 4)
                      .map((col) => {
                        const cell =
                          stats.regionInfluenceMatrix!.groups.weather.cells[reg.regionId]?.[
                            col.id
                          ];
                        return (
                          <Text
                            key={`rmc-w-${reg.regionId}-${col.id}`}
                            style={{ width: "13%", textAlign: "center", fontSize: 6.6 }}
                          >
                            {cell ? `${cell.count}x (Ø ${cell.avgIntensity})` : "-"}
                          </Text>
                        );
                      })}
                    {stats.regionInfluenceMatrix!.groups.typeAndAltitude.columns
                      .slice(0, 2)
                      .map((col) => {
                        const cell =
                          stats.regionInfluenceMatrix!.groups.typeAndAltitude.cells[
                            reg.regionId
                          ]?.[col.id];
                        return (
                          <Text
                            key={`rmc-t-${reg.regionId}-${col.id}`}
                            style={{ width: "13%", textAlign: "center", fontSize: 6.6 }}
                          >
                            {cell ? `${cell.count}x (Ø ${cell.avgIntensity})` : "-"}
                          </Text>
                        );
                      })}
                  </View>
                ))}
              </View>
            )}

          {/* DMKG-Monats-Übersicht */}
          {stats.monthlyBreakdown.length > 0 && (
            <View style={styles.monthlyBox}>
              <Text style={styles.sectionTitle}>
                Monats-Übersicht (DMKG-Standard · lokale Kalendertage · MHD / MMD getrennt)
              </Text>
              <View style={styles.tableHeader}>
                <Text style={styles.mColMonth}>Monat</Text>
                <Text style={styles.mColNum}>KS-Tage (MMD / Norm.)</Text>
                <Text style={styles.mColNum}>Attacken</Text>
                <Text style={styles.mColNum}>Akutmed.-Tage</Text>
                <Text style={styles.mColNum}>Tript./Kombi (&lt;10)</Text>
                <Text style={styles.mColNum}>Einf. Analg. (&lt;15)</Text>
                <Text style={styles.mColNum}>Ø / Max NRS</Text>
              </View>
              {stats.monthlyBreakdown.map((m) => {
                const warnMoh =
                  m.triptanComboDays >= 10 ||
                  m.simpleAnalgesicDays >= 15 ||
                  (m.medicationDays >= 10 && m.triptanComboDays > 0);
                return (
                  <View key={m.monthKey} style={styles.tableRow} wrap={false}>
                    <Text
                      style={[
                        styles.mColMonth,
                        { fontFamily: "Helvetica-Bold" },
                      ]}
                    >
                      {m.monthLabel}
                    </Text>
                    <Text
                      style={[
                        styles.mColNum,
                        { fontFamily: "Helvetica-Bold" },
                      ]}
                    >
                      {`${m.headacheDays} (${m.migraineDays}/${m.tensionHeadacheDays})`}
                    </Text>
                    <Text style={styles.mColNum}>{m.episodeCount}</Text>
                    <Text
                      style={[
                        styles.mColNum,
                        warnMoh
                          ? { fontFamily: "Helvetica-Bold", color: "#b45309" }
                          : {},
                      ]}
                    >
                      {m.medicationDays}
                    </Text>
                    <Text
                      style={[
                        styles.mColNum,
                        m.triptanComboDays >= 10
                          ? { fontFamily: "Helvetica-Bold", color: "#b45309" }
                          : {},
                      ]}
                    >
                      {m.triptanComboDays}
                    </Text>
                    <Text
                      style={[
                        styles.mColNum,
                        m.simpleAnalgesicDays >= 15
                          ? { fontFamily: "Helvetica-Bold", color: "#b45309" }
                          : {},
                      ]}
                    >
                      {m.simpleAnalgesicDays}
                    </Text>
                    <Text style={styles.mColNum}>
                      {m.episodeCount > 0
                        ? `${m.avgPeakIntensity} / ${m.maxIntensity}`
                        : "–"}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Vollständiges Episoden-Protokoll */}
          {analytics.episodes.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>
                Vollständiges Episoden-Protokoll ({analytics.episodes.length}{" "}
                Einträge · {fmtDate(analytics.fromIso)} –{" "}
                {fmtDate(analytics.toIso)})
              </Text>

              <View style={styles.tableHeader} fixed>
                <Text style={styles.colDate}>Zeitraum / Dauer / NRS</Text>
                <Text style={styles.colCourse}>
                  Messpunkte (Zeit · NRS · Bereich)
                </Text>
                <Text style={styles.colRegions}>
                  Kopfbereiche &amp; ICHD-3 Symptome
                </Text>
                <Text style={styles.colWeather}>Wetter (MSLP) &amp; GPS/Höhe</Text>
                <Text style={styles.colEvents}>
                  Akutmed., Prophyl., Hilfen &amp; Ausl.
                </Text>
                <Text style={styles.colNotes}>Notizen</Text>
              </View>

              {analytics.episodes.map((ep) => {
                const w = ep.startWeather;
                const firstGps = ep.readings.find(
                  (r) => r.latitude != null && r.longitude != null
                );
                const gpsStr = firstGps
                  ? `\nGPS: ${
                      firstGps.locationLabel || ""
                    } (${firstGps.latitude!.toFixed(
                      3
                    )}, ${firstGps.longitude!.toFixed(3)})${
                      firstGps.elevationM != null
                        ? ` · ${Math.round(firstGps.elevationM)} m ü. NN`
                        : ""
                    }`
                  : "";
                const weatherStr = w
                  ? `${
                      w.conditionLabel || interpretWmoCode(w.weatherCode).label
                    }${
                      w.temperatureC != null
                        ? `, ${w.temperatureC.toFixed(1)}°C`
                        : ""
                    }${
                      w.humidityPct != null
                        ? `, ${Math.round(w.humidityPct)}% LF`
                        : ""
                    }${
                      w.pressureHpa != null
                        ? `\n${Math.round(w.pressureHpa)} hPa MSLP (${
                            classifyPressure(w.pressureHpa).label
                          })`
                        : ""
                    }${
                      w.pressureDelta3h != null
                        ? ` · 3h: ${w.pressureDelta3h > 0 ? "+" : ""}${
                            w.pressureDelta3h
                          } hPa`
                        : ""
                    }${
                      w.pressureDelta24h != null
                        ? ` · 24h: ${w.pressureDelta24h > 0 ? "+" : ""}${
                            w.pressureDelta24h
                          } hPa`
                        : ""
                    }${gpsStr}`
                  : gpsStr.trim() || "–";

                const courseStr = ep.readings
                  .map((r) => {
                    const regs =
                      r.regions.length > 0
                        ? ` [${r.regions
                            .map((id) => {
                              const name = HEAD_REGION_MAP[id]?.label ?? id;
                              const rl = r.regionLevels?.[id];
                              return rl ? `${name} ${rl}` : name;
                            })
                            .join(", ")}]`
                        : "";
                    return `${fmtTime(r.recordedAt)}: ${r.intensity}/10${regs}`;
                  })
                  .join("\n");

                const regionLines = ep.allRegions.map((id) => {
                  const name = HEAD_REGION_MAP[id]?.label ?? id;
                  const rl = ep.regionLevels?.[id];
                  return rl ? `${name} (${rl}/10)` : name;
                });
                const symLabels = (ep.symptoms ?? []).map(
                  (id) => CLINICAL_SYMPTOM_MAP[id]?.label ?? id
                );
                const regionAndSymParts: string[] = [];
                if (regionLines.length > 0) {
                  regionAndSymParts.push(regionLines.join("\n"));
                }
                if (ep.impairment) {
                  regionAndSymParts.push(
                    `Alltag: ${IMPAIRMENT_LABELS[ep.impairment]}`
                  );
                }
                if (symLabels.length > 0) {
                  regionAndSymParts.push(`Sympt.: ${symLabels.join(", ")}`);
                }
                const regionAndSymStr =
                  regionAndSymParts.join("\n") || "–";

                const eventsStr =
                  ep.events.length > 0
                    ? ep.events
                        .map((ev) => {
                          const tag =
                            ev.category === "medication"
                              ? "[Akut]"
                              : ev.category === "prophylaxis"
                              ? "[Proph.]"
                              : ev.category === "relief"
                              ? "[Hilfe]"
                              : ev.category === "nutrition"
                              ? "[Ern.]"
                              : "[Ausl.]";
                          return `${fmtTime(ev.occurredAt)} ${tag} ${ev.label}${
                            ev.dosage ? ` (${ev.dosage})` : ""
                          }`;
                        })
                        .join("\n")
                    : "–";

                return (
                  <View key={ep.id} style={styles.tableRow} wrap={false}>
                    <View style={styles.colDate}>
                      <Text style={{ fontFamily: "Helvetica-Bold" }}>
                        {fmtDateTime(ep.startedAt)}
                      </Text>
                      <Text
                        style={{
                          fontSize: 6.8,
                          fontFamily: "Helvetica-Bold",
                          color: isMigraineType(ep.headacheType)
                            ? "#a21caf"
                            : ep.headacheType === "cluster"
                            ? "#dc2626"
                            : "#c2410c",
                        }}
                      >
                        [{toWinAnsi(HEADACHE_TYPE_MAP[normalizeHeadacheType(ep.headacheType)].shortLabel)}]
                      </Text>
                      <Text style={{ color: "#475569" }}>
                        Ende: {ep.endedAt ? fmtDateTime(ep.endedAt) : "Aktiv"}
                      </Text>
                      <Text style={{ color: "#64748b" }}>
                        {ep.endedAt
                          ? fmtDuration(ep.durationMinutes)
                          : `aktiv (${fmtDuration(ep.durationMinutes)})`}{" "}
                        · Max {ep.peakIntensity}/10
                      </Text>
                    </View>
                    <Text style={styles.colCourse}>{courseStr}</Text>
                    <Text style={styles.colRegions}>{regionAndSymStr}</Text>
                    <Text style={styles.colWeather}>{weatherStr}</Text>
                    <Text style={styles.colEvents}>{eventsStr}</Text>
                    <Text style={styles.colNotes}>{ep.notes || "–"}</Text>
                  </View>
                );
              })}
            </>
          )}

          {/* Eigenständige Einträge (z. B. tägliche Prophylaxe, Zyklus, Vorabend-Auslöser) */}
          {standaloneEvents.length > 0 && (
            <View style={styles.standaloneBox} wrap={false}>
              <Text style={styles.summaryHeading}>
                Weitere Einträge außerhalb von Attacken (z. B. Prophylaxe, Zyklus,
                Vorabend-Auslöser · {standaloneEvents.length})
              </Text>
              {standaloneEvents.slice(0, 40).map((ev) => {
                const tag =
                  ev.category === "medication"
                    ? "[Akut]"
                    : ev.category === "prophylaxis"
                    ? "[Proph.]"
                    : ev.category === "relief"
                    ? "[Hilfe]"
                    : ev.category === "nutrition"
                    ? "[Ern.]"
                    : "[Ausl.]";
                return (
                  <Text key={ev.id} style={styles.summaryLine}>
                    • {fmtDateTime(ev.occurredAt)} {tag} {ev.label}
                    {ev.dosage ? ` (${ev.dosage})` : ""}
                    {ev.notes ? ` – ${ev.notes}` : ""}
                  </Text>
                );
              })}
              {standaloneEvents.length > 40 && (
                <Text style={styles.summaryMuted}>
                  … sowie {standaloneEvents.length - 40} weitere Einträge im
                  Zeitraum.
                </Text>
              )}
            </View>
          )}

          <PdfFooter patientName={patientName} />
        </Page>
      )}

      {/* ANHANG: KI-GESTÜTZTE KAUSALITÄTS- & MUSTERANALYSE (SOFERN AUSGEFÜHRT) */}
      {aiAnalysis && (
        <Page size="A4" orientation="landscape" style={styles.page}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>
                Anhang: KI-gestützte Kausalitäts- &amp; Musteranalyse
              </Text>
              <Text style={styles.subtitle}>
                Patient:in: {patientName}
                {birthDateDe ? ` (geb. ${birthDateDe})` : ""} · Analyse-Zeitraum:{" "}
                {fmtDate(aiAnalysis.fromIso)} bis {fmtDate(aiAnalysis.toIso)} (
                {aiAnalysis.episodeCount} Episoden)
              </Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.metaRight}>
                Erstellt am {fmtDateTime(aiAnalysis.createdAt)}
              </Text>
              <Text style={styles.metaRight}>
                Agent: {toWinAnsi(aiAnalysis.providerLabel)} ({toWinAnsi(aiAnalysis.model)})
              </Text>
            </View>
          </View>

          <View style={styles.aiNoticeBox}>
            <Text style={{ fontSize: 7.5, color: "#075985", lineHeight: 1.35 }}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>Hinweis zur Einordnung: </Text>
              {toWinAnsi(aiAnalysis.report.disclaimer)} Die statistischen Primärdaten und
              Original-Einträge befinden sich auf den vorangehenden Seiten dieses Berichts.
            </Text>
            {aiAnalysis.customQuestion && (
              <Text style={{ fontSize: 7.5, color: "#0f172a", marginTop: 3 }}>
                <Text style={{ fontFamily: "Helvetica-Bold" }}>Fragestellung: </Text>
                {`"${toWinAnsi(aiAnalysis.customQuestion)}"`}
              </Text>
            )}
          </View>

          {aiAnalysis.report.redFlags.length > 0 && (
            <View style={styles.aiRedFlagBox} wrap={false}>
              <Text
                style={{
                  fontSize: 8.2,
                  fontFamily: "Helvetica-Bold",
                  color: "#991b1b",
                  marginBottom: 2,
                }}
              >
                Wichtige Warnhinweise (SNOOP10 / MOH)
              </Text>
              {aiAnalysis.report.redFlags.map((flag, i) => (
                <Text key={`rf-${i}`} style={{ fontSize: 7.5, color: "#7f1d1d", marginBottom: 1.5 }}>
                  - {toWinAnsi(flag)}
                </Text>
              ))}
            </View>
          )}

          {/* Gesamteinschätzung & Datenqualität */}
          <View style={styles.aiHypCard} wrap={false}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                marginBottom: 3,
              }}
            >
              <Text style={{ fontSize: 8.5, fontFamily: "Helvetica-Bold", color: "#0369a1" }}>
                Neurologische Gesamteinschätzung
              </Text>
              <Text style={{ fontSize: 7.4, fontFamily: "Helvetica-Bold", color: "#334155" }}>
                Datenqualität: {toWinAnsi(aiAnalysis.report.dataQuality.rating)}
              </Text>
            </View>
            <Text style={{ fontSize: 8, color: "#0f172a", lineHeight: 1.4 }}>
              {toWinAnsi(aiAnalysis.report.summary)}
            </Text>
            {aiAnalysis.report.dataQuality.note && (
              <Text style={{ fontSize: 7.2, color: "#475569", marginTop: 3 }}>
                {toWinAnsi(aiAnalysis.report.dataQuality.note)}
              </Text>
            )}
          </View>

          {/* Kausalitäten sortiert nach Wahrscheinlichkeit */}
          {aiAnalysis.report.hypotheses.length > 0 && (
            <View>
              <Text
                style={{
                  fontSize: 9.5,
                  fontFamily: "Helvetica-Bold",
                  color: "#0f172a",
                  marginBottom: 5,
                  marginTop: 2,
                }}
              >
                Mögliche Kausalitäten – sortiert nach kalibrierter Wahrscheinlichkeit (%)
              </Text>
              {aiAnalysis.report.hypotheses.map((h) => {
                const barColor =
                  h.direction === "schutz_oder_hilfe"
                    ? "#16a34a"
                    : h.probabilityPct >= 70
                    ? "#dc2626"
                    : h.probabilityPct >= 45
                    ? "#ea580c"
                    : h.probabilityPct >= 25
                    ? "#ca8a04"
                    : "#64748b";
                return (
                  <View key={`hyp-${h.rank}`} style={styles.aiHypCard} wrap={false}>
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ fontSize: 8.4, fontFamily: "Helvetica-Bold", color: "#0f172a" }}>
                        #{h.rank} {toWinAnsi(h.factor)}
                      </Text>
                      <Text style={{ fontSize: 9, fontFamily: "Helvetica-Bold", color: barColor }}>
                        {h.probabilityPct} %
                      </Text>
                    </View>
                    <View style={styles.aiBarTrack}>
                      <View
                        style={{
                          width: `${Math.max(3, Math.min(100, h.probabilityPct))}%`,
                          height: 5,
                          backgroundColor: barColor,
                        }}
                      />
                    </View>
                    <Text style={{ fontSize: 7, color: "#475569", marginBottom: 3 }}>
                      {PDF_AI_CATEGORY_LABELS[h.category] ?? h.category} ·{" "}
                      {PDF_AI_DIRECTION_LABELS[h.direction] ?? h.direction} ·{" "}
                      {PDF_AI_EVIDENCE_LABELS[h.evidenceLevel] ?? h.evidenceLevel}
                    </Text>
                    <Text style={{ fontSize: 7.5, color: "#0f172a", marginBottom: 1.5 }}>
                      <Text style={{ fontFamily: "Helvetica-Bold" }}>Datenbeleg: </Text>
                      {toWinAnsi(h.dataEvidence)}
                    </Text>
                    {h.reasoning && (
                      <Text style={{ fontSize: 7.4, color: "#334155", lineHeight: 1.35, marginBottom: 1.5 }}>
                        <Text style={{ fontFamily: "Helvetica-Bold" }}>Einordnung: </Text>
                        {toWinAnsi(h.reasoning)}
                      </Text>
                    )}
                    {h.recommendation && (
                      <Text style={{ fontSize: 7.3, color: "#065f46" }}>
                        <Text style={{ fontFamily: "Helvetica-Bold" }}>Prüfschritt: </Text>
                        {toWinAnsi(h.recommendation)}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {/* Medikation & Klinisches Muster */}
          {(aiAnalysis.report.medicationReview || aiAnalysis.report.clinicalPatternHint) && (
            <View style={styles.aiTwoCol} wrap={false}>
              {aiAnalysis.report.medicationReview && (
                <View style={styles.aiColBox}>
                  <Text style={styles.summaryHeading}>Medikation, Wirksamkeit &amp; MOH-Check</Text>
                  <Text style={{ fontSize: 7.4, color: "#334155", lineHeight: 1.38 }}>
                    {toWinAnsi(aiAnalysis.report.medicationReview)}
                  </Text>
                </View>
              )}
              {aiAnalysis.report.clinicalPatternHint && (
                <View style={styles.aiColBox}>
                  <Text style={styles.summaryHeading}>Klinisches Muster (Gesprächsgrundlage)</Text>
                  <Text style={{ fontSize: 7.4, color: "#334155", lineHeight: 1.38 }}>
                    {toWinAnsi(aiAnalysis.report.clinicalPatternHint)}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Fragen für den Neurologen & Tracking-Tipps */}
          {(aiAnalysis.report.doctorQuestions.length > 0 ||
            aiAnalysis.report.nextTrackingSteps.length > 0) && (
            <View style={styles.aiTwoCol} wrap={false}>
              {aiAnalysis.report.doctorQuestions.length > 0 && (
                <View style={styles.aiColBox}>
                  <Text style={styles.summaryHeading}>Fragen für das Arztgespräch</Text>
                  {aiAnalysis.report.doctorQuestions.map((q, i) => (
                    <Text key={`dq-${i}`} style={styles.summaryLine}>
                      - {toWinAnsi(q)}
                    </Text>
                  ))}
                </View>
              )}
              {aiAnalysis.report.nextTrackingSteps.length > 0 && (
                <View style={styles.aiColBox}>
                  <Text style={styles.summaryHeading}>Empfehlungen zur Datenschärfung</Text>
                  {aiAnalysis.report.nextTrackingSteps.map((s, i) => (
                    <Text key={`ts-${i}`} style={styles.summaryLine}>
                      - {toWinAnsi(s)}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          )}

          <PdfFooter patientName={patientName} />
        </Page>
      )}
    </Document>
  );
}
