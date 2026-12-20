"use client";

import { useEffect, useRef, useState } from "react";
import {
  BrainCircuit,
  Sparkles,
  Loader2,
  AlertTriangle,
  ShieldCheck,
  Copy,
  Check,
  Trash2,
  History,
  Stethoscope,
  ClipboardList,
  Settings,
  ArrowUpRight,
  Database,
  CalendarRange,
} from "lucide-react";
import type {
  AiCausalityReport,
  CausalityCategory,
  CausalityDirection,
  EvidenceLevel,
} from "@/lib/ai-agent";
import { AI_PROVIDER_PRESETS, type AiProviderId } from "@/lib/ai-providers";
import { formatDateTimeLoc, formatShortDateLoc, useI18n, type Locale } from "@/lib/i18n";

interface SavedAiReportItem {
  id: string;
  createdAt: string;
  provider: AiProviderId;
  providerLabel: string;
  model: string;
  fromIso: string;
  toIso: string;
  episodeCount: number;
  customQuestion: string | null;
  report: AiCausalityReport;
}

interface AiConfigSummary {
  configured: boolean;
  provider: AiProviderId;
  model: string;
  anonymizeCloudData: boolean;
}

interface AiCausalityPanelProps {
  rangeMode: "preset" | "custom";
  days: number;
  customFrom: string;
  customTo: string;
  episodeCount: number;
  shareToken?: string;
  readOnly?: boolean;
  onActiveReportChange?: (reportId: string | null) => void;
}

type Translator = (de: string, en: string) => string;

// Localised display label for a causality category (stable enum key from the AI report).
function categoryLabel(cat: CausalityCategory, tr: Translator): string {
  switch (cat) {
    case "weather":
      return tr("Wetter & Luftdruck", "Weather & air pressure");
    case "altitude":
      return tr("Höhe ü. NN", "Altitude above sea level");
    case "trigger":
      return tr("Auslöser", "Triggers");
    case "nutrition":
      return tr("Ernährung", "Nutrition");
    case "sleep_stress":
      return tr("Schlaf & Stress", "Sleep & stress");
    case "medication_moh":
      return tr("Medikation / MOH", "Medication / MOH");
    case "circadian":
      return tr("Tageszeit / Rhythmus", "Time of day / rhythm");
    case "other":
      return tr("Sonstiges", "Other");
  }
}

const EVIDENCE_CLS: Record<EvidenceLevel, string> = {
  stark: "bg-emerald-500/20 border-emerald-400/40 text-emerald-200",
  mittel: "bg-amber-500/20 border-amber-400/40 text-amber-200",
  schwach: "bg-slate-500/20 border-slate-400/35 text-slate-300",
  unzureichend: "bg-slate-500/15 border-slate-500/30 text-[var(--text-muted)]",
};

function evidenceLabel(level: EvidenceLevel, tr: Translator): string {
  switch (level) {
    case "stark":
      return tr("Evidenz: Stark", "Evidence: Strong");
    case "mittel":
      return tr("Evidenz: Mittel", "Evidence: Moderate");
    case "schwach":
      return tr("Evidenz: Schwach", "Evidence: Weak");
    case "unzureichend":
      return tr("Daten noch knapp", "Insufficient data");
  }
}

const DIRECTION_CLS: Record<CausalityDirection, string> = {
  ausloeser: "bg-red-500/15 border-red-400/35 text-red-200",
  verstaerker: "bg-orange-500/15 border-orange-400/35 text-orange-200",
  schutz_oder_hilfe: "bg-emerald-500/15 border-emerald-400/35 text-emerald-200",
  unklar: "bg-slate-500/15 border-slate-400/30 text-[var(--text-muted)]",
};

function directionLabel(direction: CausalityDirection, tr: Translator): string {
  switch (direction) {
    case "ausloeser":
      return tr("Mögl. Auslöser", "Possible trigger");
    case "verstaerker":
      return tr("Verstärker", "Aggravating factor");
    case "schutz_oder_hilfe":
      return tr("Hilfe / Schutzfaktor", "Relief / protective factor");
    case "unklar":
      return tr("Zusammenhang unklar", "Association unclear");
  }
}

// Localised display label for the data-quality rating (stable enum key from the AI report).
function dataQualityLabel(
  rating: "hoch" | "mittel" | "gering",
  tr: Translator
): string {
  switch (rating) {
    case "hoch":
      return tr("hoch", "high");
    case "mittel":
      return tr("mittel", "moderate");
    case "gering":
      return tr("gering", "low");
  }
}

const QUICK_QUESTIONS: Array<[string, string]> = [
  [
    "Welche Ursachen sind am wahrscheinlichsten – und wo liegt nur Zufall vor?",
    "Which causes are most likely – and where is it just chance?",
  ],
  [
    "Spielen Luftdruckabfall, Wetterumschwung oder Höhe eine kausale Rolle?",
    "Do pressure drops, weather changes or altitude play a causal role?",
  ],
  [
    "Wie gut wirken meine Medikamente und besteht ein MOH-Risiko?",
    "How well does my medication work and is there any MOH risk?",
  ],
];

function probabilityBarColor(pct: number, direction: CausalityDirection): string {
  if (direction === "schutz_oder_hilfe") return "#22c55e";
  if (pct >= 70) return "#ef4444";
  if (pct >= 45) return "#f97316";
  if (pct >= 25) return "#eab308";
  return "#64748b";
}

function reportToMarkdown(
  item: SavedAiReportItem,
  tr: Translator,
  locale: Locale
): string {
  const r = item.report;
  const lines: string[] = [
    tr(
      "# KI-Kausalitätsanalyse (Kopfschmerztagebuch)",
      "# AI causality analysis (headache diary)"
    ),
    `- **${tr("Erstellt:", "Created:")}** ${formatDateTimeLoc(item.createdAt, locale)}`,
    `- **${tr("Zeitraum:", "Period:")}** ${formatShortDateLoc(item.fromIso, locale)} – ${formatShortDateLoc(item.toIso, locale)} (${item.episodeCount} ${tr("Episoden", "episodes")})`,
    `- **${tr("Agent / Modell:", "Agent / model:")}** ${item.providerLabel} · ${item.model}`,
  ];
  if (item.customQuestion) {
    lines.push(`- **${tr("Fragestellung:", "Question:")}** ${item.customQuestion}`);
  }
  lines.push("", `## ${tr("Zusammenfassung", "Summary")}`, r.summary);
  lines.push(
    "",
    `**${tr("Datenqualität", "Data quality")} (${dataQualityLabel(r.dataQuality.rating, tr)}):** ${r.dataQuality.note}`
  );
  if (r.redFlags.length > 0) {
    lines.push("", `## ${tr("Warnhinweise (Red Flags / MOH)", "Warnings (red flags / MOH)")}`);
    r.redFlags.forEach((f) => lines.push(`- ${f}`));
  }
  if (r.hypotheses.length > 0) {
    lines.push("", `## ${tr("Kausalitäten sortiert nach Wahrscheinlichkeit", "Causalities ranked by probability")}`);
    r.hypotheses.forEach((h) => {
      lines.push(
        `### #${h.rank} ${h.factor} — ${h.probabilityPct} % (${evidenceLabel(h.evidenceLevel, tr)}, ${directionLabel(h.direction, tr)})`,
        `- **${tr("Datenbeleg:", "Data evidence:")}** ${h.dataEvidence}`,
        `- **${tr("Einordnung:", "Assessment:")}** ${h.reasoning}`,
        `- **${tr("Empfehlung:", "Recommendation:")}** ${h.recommendation}`,
        ""
      );
    });
  }
  if (r.medicationReview) {
    lines.push(`## ${tr("Medikation & Wirksamkeit", "Medication & effectiveness")}`, r.medicationReview, "");
  }
  if (r.clinicalPatternHint) {
    lines.push(`## ${tr("Klinisches Muster (für Arztgespräch)", "Clinical pattern (for doctor discussion)")}`, r.clinicalPatternHint, "");
  }
  if (r.doctorQuestions.length > 0) {
    lines.push(`## ${tr("Fragen für den Neurologen", "Questions for the neurologist")}`);
    r.doctorQuestions.forEach((q) => lines.push(`- ${q}`));
    lines.push("");
  }
  if (r.nextTrackingSteps.length > 0) {
    lines.push(`## ${tr("Nächste Schritte für noch genauere Daten", "Next steps for even more precise data")}`);
    r.nextTrackingSteps.forEach((s) => lines.push(`- ${s}`));
    lines.push("");
  }
  lines.push(`> ${r.disclaimer}`);
  return lines.join("\n");
}

export function AiCausalityPanel({
  rangeMode,
  days,
  customFrom,
  customTo,
  episodeCount,
  shareToken,
  readOnly = false,
  onActiveReportChange,
}: AiCausalityPanelProps) {
  const { tr, locale } = useI18n();
  const [config, setConfig] = useState<AiConfigSummary | null>(null);
  const [reports, setReports] = useState<SavedAiReportItem[]>([]);
  const [dbStats, setDbStats] = useState<{
    totalEpisodes: number;
    earliestEpisodeAt: string | null;
    maxRangeDays?: number | null;
  } | null>(null);
  const [scope, setScope] = useState<"range" | "all">(() => {
    if (typeof window === "undefined") return "range";
    try {
      return localStorage.getItem("kopf_ai_scope") === "all" ? "all" : "range";
    } catch {
      return "range";
    }
  });
  const [activeReport, setActiveReport] = useState<SavedAiReportItem | null>(null);
  const [customQuestion, setCustomQuestion] = useState("");
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    async function boot() {
      const url = shareToken
        ? `/api/ai/analyze?shareToken=${encodeURIComponent(shareToken)}`
        : "/api/ai/analyze";
      const repRes = await fetch(url);
      if (repRes.ok) {
        const d = await repRes.json();
        const list = (d.reports ?? []) as SavedAiReportItem[];
        setReports(list);
        if (d.dbStats) {
          setDbStats(d.dbStats);
        }
        if (d.aiStatus) {
          setConfig({
            configured: Boolean(d.aiStatus.configured),
            provider: d.aiStatus.provider,
            model: d.aiStatus.model,
            anonymizeCloudData: Boolean(d.aiStatus.anonymizeCloudData),
          });
        }
        if (list.length > 0) {
          setActiveReport(list[0]);
        }
      }
    }
    boot();
  }, [shareToken]);

  useEffect(() => {
    onActiveReportChange?.(activeReport?.id ?? null);
  }, [activeReport, onActiveReportChange]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  function handleSelectScope(next: "range" | "all") {
    setScope(next);
    try {
      localStorage.setItem("kopf_ai_scope", next);
    } catch {
      // ignore
    }
  }

  async function handleAnalyze() {
    setRunning(true);
    setError(null);
    setElapsedSec(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    try {
      const payload: Record<string, unknown> = {
        scope,
        shareToken: shareToken || undefined,
        customQuestion: customQuestion.trim() || undefined,
      };
      if (scope === "range") {
        if (rangeMode === "custom" && customFrom && customTo) {
          payload.from = new Date(`${customFrom}T00:00:00`).toISOString();
          payload.to = new Date(`${customTo}T23:59:59.999`).toISOString();
        } else {
          payload.days = days;
        }
      }

      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            tr(
              "KI-Kausalitätsanalyse fehlgeschlagen.",
              "AI causality analysis failed."
            )
        );
        return;
      }
      const created = data as SavedAiReportItem;
      setActiveReport(created);
      setReports((prev) => [created, ...prev.filter((r) => r.id !== created.id)].slice(0, 12));
    } catch {
      setError(
        tr("Netzwerkfehler bei der KI-Analyse.", "Network error during AI analysis.")
      );
    } finally {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setRunning(false);
    }
  }

  async function handleDeleteReport(id: string) {
    const res = await fetch(`/api/ai/analyze?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setReports((prev) => {
        const next = prev.filter((r) => r.id !== id);
        if (activeReport?.id === id) {
          setActiveReport(next[0] ?? null);
        }
        return next;
      });
    }
  }

  async function handleCopyMarkdown() {
    if (!activeReport) return;
    try {
      await navigator.clipboard.writeText(reportToMarkdown(activeReport, tr, locale));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  }

  const preset = config ? AI_PROVIDER_PRESETS[config.provider] : null;

  return (
    <section className="card p-4 sm:p-5 flex flex-col gap-4 border-[var(--brand)]/35">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--brand)]/15 border border-[var(--brand)]/35 flex items-center justify-center shrink-0">
            <BrainCircuit className="w-5 h-5 text-[var(--brand)]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold">
              {tr(
                "KI-Neurologie-Agent: Kausalitäten nach Wahrscheinlichkeit",
                "AI neurology agent: causalities ranked by probability"
              )}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {tr(
                "Wertet auf Anfrage alle Daten des aktiven Zeitraums aus (7 Wetter-Basisraten, Höhe ü. NN, Auslöser, Schlaf/Stress, Tageszeit, Kopfbereiche & Medikation) und ordnet wahrscheinliche Ursachen absteigend nach Evidenz.",
                "On request, evaluates all data of the active period (7 weather baseline rates, altitude above sea level, triggers, sleep/stress, time of day, head regions & medication) and ranks likely causes by descending evidence."
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {config && preset && (
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border inline-flex items-center gap-1 ${
                config.configured
                  ? preset.isLocal
                    ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                    : "bg-sky-500/15 border-sky-500/35 text-sky-300"
                  : "bg-amber-500/15 border-amber-500/35 text-amber-200"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {config.configured
                  ? `${tr(preset.shortLabel, preset.shortLabelEn)} · ${config.model}${
                      preset.isLocal
                        ? tr(" (Lokal)", " (Local)")
                        : config.anonymizeCloudData
                        ? tr(" (Anonymisiert)", " (Anonymised)")
                        : ""
                    }`
                  : tr("Agent noch nicht konfiguriert", "Agent not configured yet")}
              </span>
            </span>
          )}
          {reports.length > 1 && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="rounded-xl px-2.5 py-1 text-[11px] font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]/60 inline-flex items-center gap-1"
            >
              <History className="w-3.5 h-3.5" />
              <span>{tr("Verlauf", "History")} ({reports.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Notice when no provider is configured yet */}
      {config && !config.configured && (
        <div className="rounded-xl p-3.5 bg-amber-500/10 border border-amber-500/35 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="text-amber-100">
            {readOnly ? (
              <>
                <strong>
                  {tr(
                    "KI-Anbieter beim Patienten nicht verbunden:",
                    "AI provider not connected for the patient:"
                  )}
                </strong>{" "}
                {tr(
                  "Für neue KI-Abfragen muss der Patient in seinen Einstellungen lokales Ollama oder einen API-Key hinterlegen.",
                  "For new AI requests the patient must set up local Ollama or an API key in their settings."
                )}
              </>
            ) : (
              <>
                <strong>
                  {tr(
                    "KI-Anbieter noch nicht verbunden:",
                    "AI provider not connected yet:"
                  )}
                </strong>{" "}
                {tr("Bitte öffne den Tab", "Please open the")}{" "}
                <strong>
                  {tr("Mehr → KI-Kausalitäts-Agent", "More → AI causality agent")}
                </strong>{" "}
                {tr(
                  "und verbinde entweder dein lokales",
                  "and connect either your local"
                )}{" "}
                <strong>Ollama</strong> {tr("oder einen API-Key (", "or an API key (")}
                <strong>Gemini</strong>, <strong>Anthropic</strong>{" "}
                {tr("oder", "or")} <strong>OpenAI / ChatGPT</strong>).
              </>
            )}
          </div>
          {!readOnly && (
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 font-semibold">
              <Settings className="w-3.5 h-3.5" />
              {tr("Einstellungen → KI-Agent", "Settings → AI agent")}
            </span>
          )}
        </div>
      )}

      {/* Request controls */}
      <div className="flex flex-col gap-2.5">
        {/* Data-base toggle: active period vs. all data (entire DB) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleSelectScope("range")}
            className={`rounded-xl px-3 py-2 text-left border transition flex items-center gap-2.5 ${
              scope === "range"
                ? "bg-[var(--brand)]/15 border-[var(--brand)] text-[var(--text)]"
                : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--brand)]/50"
            }`}
          >
            <CalendarRange className="w-4 h-4 shrink-0 text-[var(--brand)]" />
            <div className="min-w-0">
              <div className="text-xs font-bold leading-tight">
                {tr("Aktiver Zeitraum", "Active period")}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {rangeMode === "custom"
                  ? `${customFrom} – ${customTo}`
                  : tr(`Letzte ${days} Tage`, `Last ${days} days`)}{" "}
                · {episodeCount} {tr("Episoden", "episodes")}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectScope("all")}
            className={`rounded-xl px-3 py-2 text-left border transition flex items-center gap-2.5 ${
              scope === "all"
                ? "bg-[var(--brand)]/15 border-[var(--brand)] text-[var(--text)]"
                : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--brand)]/50"
            }`}
          >
            <Database className="w-4 h-4 shrink-0 text-emerald-400" />
            <div className="min-w-0">
              <div className="text-xs font-bold leading-tight">
                {tr("Alle Daten (gesamte DB)", "All data (entire DB)")}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {dbStats
                  ? `${dbStats.totalEpisodes} ${tr("Episoden gesamt", "episodes in total")}${
                      dbStats.earliestEpisodeAt
                        ? `${tr(" ab ", " from ")}${formatShortDateLoc(dbStats.earliestEpisodeAt, locale)}`
                        : ""
                    }`
                  : tr("Gesamter Verlauf seit erstem Eintrag", "Entire history since the first entry")}
              </div>
            </div>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_QUESTIONS.map(([de, en]) => (
            <button
              key={de}
              type="button"
              onClick={() => setCustomQuestion(tr(de, en))}
              className="rounded-full px-2.5 py-1 text-[11px] bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]/60 text-[var(--text-muted)] hover:text-[var(--text)] transition text-left"
            >
              {tr(de, en)}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={customQuestion}
            onChange={(e) => setCustomQuestion(e.target.value)}
            placeholder={tr(
              "Optionale Zusatzfrage an den Neurologie-Agenten (leer = vollständige Kausalitätsanalyse)…",
              "Optional additional question for the neurology agent (empty = full causality analysis)…"
            )}
            className="flex-1 min-w-0 rounded-xl px-3 py-2 text-xs bg-[var(--surface-elevated)] border border-[var(--border)]"
          />
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={
              running ||
              !config?.configured ||
              (scope === "range"
                ? episodeCount === 0
                : (dbStats?.totalEpisodes ?? episodeCount) === 0)
            }
            className="rounded-xl px-4 py-2 text-xs font-bold bg-[var(--brand)] text-slate-950 hover:opacity-95 transition inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
          >
            {running ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{tr("Analysiert…", "Analysing…")} ({elapsedSec}s)</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{tr("Kausalitätsanalyse anfordern", "Request causality analysis")}</span>
              </>
            )}
          </button>
        </div>
        <div className="text-[11px] text-[var(--text-muted)]">
          {tr("Datenbasis:", "Data basis:")}{" "}
          <strong>
            {scope === "all"
              ? `${tr("Alle deine Daten in der DB", "All your data in the DB")} (${dbStats?.totalEpisodes ?? episodeCount} ${tr("Episoden", "episodes")})`
              : rangeMode === "custom"
              ? `${customFrom} ${tr("bis", "to")} ${customTo} (${episodeCount} ${tr("Episoden", "episodes")})`
              : `${tr("letzte", "last")} ${days} ${tr("Tage", "days")} (${episodeCount} ${tr("Episoden", "episodes")})`}
          </strong>{". "}
          {tr(
            "Nur auf ausdrücklichen Klick – es laufen keine automatischen KI-Abfragen im Hintergrund.",
            "Only on explicit click – no automatic AI requests run in the background."
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl px-3.5 py-2.5 bg-red-500/15 border border-red-500/40 text-xs text-red-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Saved report history */}
      {showHistory && reports.length > 0 && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] divide-y divide-[var(--border)]">
          {reports.map((item) => {
            const isSelected = activeReport?.id === item.id;
            return (
              <div
                key={item.id}
                className={`p-2.5 flex items-center justify-between gap-2 text-xs ${
                  isSelected ? "bg-[var(--brand)]/10" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveReport(item);
                    setShowHistory(false);
                  }}
                  className="text-left flex-1 min-w-0"
                >
                  <div className="font-semibold truncate">
                    {formatDateTimeLoc(item.createdAt, locale)} · {item.providerLabel} ({item.model})
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    {tr("Zeitraum", "Period")} {formatShortDateLoc(item.fromIso, locale)} – {formatShortDateLoc(item.toIso, locale)} ·{" "}
                    {item.episodeCount} {tr("Episoden", "episodes")} · {item.report.hypotheses.length} {tr("Faktoren", "factors")}
                    {item.customQuestion ? ` · „${item.customQuestion}“` : ""}
                  </div>
                </button>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => handleDeleteReport(item.id)}
                    aria-label={tr("Bericht löschen", "Delete report")}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Active report */}
      {activeReport && (
        <div className="flex flex-col gap-4 pt-2 border-t border-[var(--border)]">
          {/* Meta line + copy */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center gap-2">
              <span>
                {tr("Bericht vom", "Report from")}{" "}
                <strong>{formatDateTimeLoc(activeReport.createdAt, locale)}</strong>
              </span>
              <span>·</span>
              <span>
                {formatShortDateLoc(activeReport.fromIso, locale)} –{" "}
                {formatShortDateLoc(activeReport.toIso, locale)} ({activeReport.episodeCount} {tr("Episoden", "episodes")})
              </span>
              <span>·</span>
              <span>
                {activeReport.providerLabel} ({activeReport.model})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                {tr("✓ Im PDF-Export enthalten", "✓ Included in PDF export")}
              </span>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="rounded-lg px-2.5 py-1 bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)]/60 inline-flex items-center gap-1 text-[var(--text)]"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{tr("Kopiert", "Copied")}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{tr("Als Markdown kopieren", "Copy as Markdown")}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {activeReport.customQuestion && (
            <div className="rounded-xl px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border)] text-xs">
              <span className="text-[var(--text-muted)]">{tr("Fragestellung:", "Question:")} </span>
              <strong>„{activeReport.customQuestion}“</strong>
            </div>
          )}

          {/* Red flags */}
          {activeReport.report.redFlags.length > 0 && (
            <div className="rounded-xl p-3.5 bg-red-500/15 border border-red-500/45 flex flex-col gap-1.5 text-xs">
              <div className="font-bold text-red-300 inline-flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{tr("Wichtige Warnhinweise (SNOOP10 / MOH)", "Important warnings (SNOOP10 / MOH)")}</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-red-100">
                {activeReport.report.redFlags.map((flag, i) => (
                  <li key={i}>{flag}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Summary + data quality */}
          <div className="rounded-xl p-3.5 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-[var(--brand)]">
                {tr("Neurologische Gesamteinschätzung", "Neurological overall assessment")}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                  activeReport.report.dataQuality.rating === "hoch"
                    ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                    : activeReport.report.dataQuality.rating === "mittel"
                    ? "bg-amber-500/15 border-amber-400/40 text-amber-200"
                    : "bg-slate-500/15 border-slate-400/35 text-[var(--text-muted)]"
                }`}
              >
                {tr("Datenqualität:", "Data quality:")} {dataQualityLabel(activeReport.report.dataQuality.rating, tr)}
              </span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed">
              {activeReport.report.summary}
            </p>
            {activeReport.report.dataQuality.note && (
              <p className="text-[11px] text-[var(--text-muted)]">
                {activeReport.report.dataQuality.note}
              </p>
            )}
          </div>

          {/* Causalities ranked by probability */}
          {activeReport.report.hypotheses.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs sm:text-sm font-bold">
                  {tr(
                    "Mögliche Kausalitäten — sortiert nach Wahrscheinlichkeit",
                    "Possible causalities — ranked by probability"
                  )}
                </h4>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {tr("Kalibrierte Schätzung (0–100 %)", "Calibrated estimate (0–100%)")}
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {activeReport.report.hypotheses.map((h) => {
                  const barColor = probabilityBarColor(h.probabilityPct, h.direction);
                  const evCls = EVIDENCE_CLS[h.evidenceLevel];
                  const dirCls = DIRECTION_CLS[h.direction];
                  return (
                    <article
                      key={`${h.rank}-${h.factor}`}
                      className="rounded-xl p-3.5 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-[var(--brand)]/15 border border-[var(--brand)]/40 text-[var(--brand)] text-xs font-bold flex items-center justify-center shrink-0">
                            #{h.rank}
                          </span>
                          <div className="font-bold text-xs sm:text-sm leading-snug">
                            {h.factor}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className="text-sm sm:text-base font-extrabold tabular-nums"
                            style={{ color: barColor }}
                          >
                            {h.probabilityPct} %
                          </span>
                        </div>
                      </div>

                      {/* Probability bar */}
                      <div className="w-full h-2 rounded-full bg-[var(--border)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.max(4, h.probabilityPct)}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>

                      {/* Badges */}
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                        <span className="rounded-full px-2 py-0.5 bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)]">
                          {categoryLabel(h.category, tr)}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 border ${dirCls}`}>
                          {directionLabel(h.direction, tr)}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 border ${evCls}`}>
                          {evidenceLabel(h.evidenceLevel, tr)}
                        </span>
                      </div>

                      {/* Data evidence, assessment, recommendation */}
                      <div className="grid grid-cols-1 gap-1.5 text-xs pt-0.5">
                        <div className="rounded-lg px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border)]">
                          <strong className="text-[var(--text)]">{tr("Datenbeleg:", "Data evidence:")}</strong>{" "}
                          <span className="text-[var(--text-muted)]">{h.dataEvidence}</span>
                        </div>
                        {h.reasoning && (
                          <p className="text-xs leading-relaxed text-[var(--text)]">
                            {h.reasoning}
                          </p>
                        )}
                        {h.recommendation && (
                          <div className="text-[11px] text-emerald-300 inline-flex items-start gap-1.5">
                            <ArrowUpRight className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>
                              <strong>{tr("Nächster Prüfschritt:", "Next check:")}</strong> {h.recommendation}
                            </span>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* Medication & clinical pattern */}
          {(activeReport.report.medicationReview ||
            activeReport.report.clinicalPatternHint) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeReport.report.medicationReview && (
                <div className="rounded-xl p-3.5 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-1.5">
                  <div className="text-xs font-bold text-sky-300">
                    {tr("Medikation, Wirksamkeit & MOH-Check", "Medication, effectiveness & MOH check")}
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {activeReport.report.medicationReview}
                  </p>
                </div>
              )}
              {activeReport.report.clinicalPatternHint && (
                <div className="rounded-xl p-3.5 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-1.5">
                  <div className="text-xs font-bold text-violet-300">
                    {tr("Klinisches Muster (Gesprächsgrundlage)", "Clinical pattern (basis for discussion)")}
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {activeReport.report.clinicalPatternHint}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Doctor questions & tracking tips */}
          {(activeReport.report.doctorQuestions.length > 0 ||
            activeReport.report.nextTrackingSteps.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeReport.report.doctorQuestions.length > 0 && (
                <div className="rounded-xl p-3.5 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-1.5">
                  <div className="text-xs font-bold inline-flex items-center gap-1.5 text-[var(--brand)]">
                    <Stethoscope className="w-3.5 h-3.5" />
                    <span>{tr("Fragen für den Neurologen", "Questions for the neurologist")}</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-muted)]">
                    {activeReport.report.doctorQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
              {activeReport.report.nextTrackingSteps.length > 0 && (
                <div className="rounded-xl p-3.5 bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col gap-1.5">
                  <div className="text-xs font-bold inline-flex items-center gap-1.5 text-emerald-300">
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>{tr("So wird die Kausalität noch genauer", "How to make causality even more precise")}</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-muted)]">
                    {activeReport.report.nextTrackingSteps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Medical disclaimer */}
          <div className="text-[11px] text-[var(--text-muted)] italic border-t border-[var(--border)] pt-2">
            {activeReport.report.disclaimer}
          </div>
        </div>
      )}
    </section>
  );
}
