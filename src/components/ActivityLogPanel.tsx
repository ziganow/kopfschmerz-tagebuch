"use client";

import { useCallback, useEffect, useState } from "react";
import { useI18n, type Locale } from "@/lib/i18n";
import {
  ShieldCheck,
  Stethoscope,
  AlertTriangle,
  RefreshCw,
  Download,
  Globe,
  Monitor,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface ActivityLogItem {
  id: string;
  createdAt: string;
  actorType: "patient" | "admin" | "doctor" | "anonymous";
  actorLabel: string;
  action: string;
  severity: "info" | "warning" | "security";
  summary: string;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  shareId: string | null;
}

type LogFilter = "all" | "doctor" | "security" | "diary";

function fmtDateTimeSec(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(locale === "en" ? "en-GB" : "de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatDetailValue(key: string, val: unknown, locale: Locale): string {
  if (val == null) return "–";
  if (key === "pdfGroesseBytes" && typeof val === "number") {
    return `${(val / 1024).toFixed(1)} KB`;
  }
  if (
    (key === "zeitraumVon" ||
      key === "zeitraumBis" ||
      key === "expiresAt" ||
      key === "startedAt" ||
      key === "endedAt") &&
    typeof val === "string"
  ) {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString(locale === "en" ? "en-GB" : "de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  }
  if (typeof val === "object") {
    return JSON.stringify(val);
  }
  return String(val);
}

const DETAIL_KEY_LABELS: Record<string, string> = {
  geraet: "Gerät / Browser",
  freigabe: "Freigabe",
  label: "Bezeichnung",
  zeitraumVon: "Betrachtet ab",
  zeitraumBis: "Betrachtet bis",
  episodenAngezeigt: "Angezeigte Episoden",
  episoden: "Episoden im PDF",
  kopfschmerztage: "Kopfschmerztage",
  medikamententage: "Akutmedikationstage",
  ueberlagerungen: "Überlagerungen",
  pdfGroesseBytes: "PDF-Größe",
  accessNumber: "Zugriff Nr.",
  rangeDaysLimit: "Zeitraum-Limit",
  expiresAt: "Gültig bis",
  intensity: "Schmerzstärke",
  location: "Standort",
  elevationM: "Höhe (m ü. NN)",
  reason: "Grund",
};

const DETAIL_KEY_LABELS_EN: Record<string, string> = {
  geraet: "Device / Browser",
  freigabe: "Share",
  label: "Label",
  zeitraumVon: "Viewed from",
  zeitraumBis: "Viewed until",
  episodenAngezeigt: "Episodes shown",
  episoden: "Episodes in PDF",
  kopfschmerztage: "Headache days",
  medikamententage: "Acute medication days",
  ueberlagerungen: "Overlaps",
  pdfGroesseBytes: "PDF size",
  accessNumber: "Access no.",
  rangeDaysLimit: "Range limit",
  expiresAt: "Valid until",
  intensity: "Pain intensity",
  location: "Location",
  elevationM: "Altitude (m a.s.l.)",
  reason: "Reason",
};

export function ActivityLogPanel() {
  const { tr, locale } = useI18n();
  const [filter, setFilter] = useState<LogFilter>(() => {
    if (typeof window === "undefined") return "all";
    try {
      const saved = localStorage.getItem("kopf_log_filter");
      if (
        saved === "all" ||
        saved === "doctor" ||
        saved === "security" ||
        saved === "diary"
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return "all";
  });
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [counts, setCounts] = useState({ total: 0, doctor: 0, warnings: 0 });
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const loadLogs = useCallback(async (activeFilter: LogFilter) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/activity-logs?filter=${encodeURIComponent(activeFilter)}&limit=200`
      );
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
        if (data.counts) setCounts(data.counts);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("kopf_log_filter", filter);
    } catch {
      // ignore
    }
    loadLogs(filter);
  }, [filter, loadLogs]);

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <section className="card p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <ShieldCheck className="w-5 h-5 text-[var(--brand)] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold">
              {tr("Aktivitäts- & Arzt-Zugriffsprotokoll", "Activity & doctor access log")}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {tr("Lückenloses Audit-Log aller Aktionen – besonders detailliert für jeden Arzt-Link-Aufruf, PIN-Versuch, betrachteten Zeitraum und PDF-Download (inkl. IP & Gerät).", "Complete audit log of all actions – especially detailed for every doctor-link access, PIN attempt, viewed period and PDF download (incl. IP & device).")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadLogs(filter)}
            className="rounded-lg px-2.5 py-1.5 text-xs bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{tr("Neu laden", "Reload")}</span>
          </button>
          <a
            href={`/api/activity-logs?filter=${encodeURIComponent(filter)}&format=csv&limit=500`}
            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--brand)] inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5 text-[var(--brand)]" />
            <span>CSV</span>
          </a>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: "all", label: tr(`Alle (${counts.total})`, `All (${counts.total})`) },
            { id: "doctor", label: tr(`Arzt-Zugriffe (${counts.doctor})`, `Doctor access (${counts.doctor})`) },
            {
              id: "security",
              label: tr(
                `Sicherheit & Logins${
                  counts.warnings > 0 ? ` · ${counts.warnings} Warn.` : ""
                }`,
                `Security & logins${
                  counts.warnings > 0 ? ` · ${counts.warnings} warn.` : ""
                }`
              ),
            },
            { id: "diary", label: tr("Tagebuch", "Diary") },
          ] as Array<{ id: LogFilter; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition ${
              filter === tab.id
                ? "bg-[var(--brand-soft)] border-[var(--brand)] text-[var(--text)]"
                : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Log list */}
      {loading ? (
        <div className="py-6 text-center text-xs text-[var(--text-muted)]">
          {tr("Lade Protokoll…", "Loading log…")}
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl p-5 bg-[var(--surface-elevated)] text-center text-xs text-[var(--text-muted)]">
          {tr("Keine Protokolleinträge in dieser Kategorie.", "No log entries in this category.")}
        </div>
      ) : (
        <div className="flex flex-col gap-2 max-h-[520px] overflow-y-auto pr-1">
          {logs.map((entry) => {
            const isDoctor =
              entry.actorType === "doctor" || entry.action.startsWith("doctor.");
            const isWarning = entry.severity === "warning";
            const isExpanded = Boolean(expandedIds[entry.id]) || isDoctor;
            const detailEntries = entry.details
              ? Object.entries(entry.details).filter(
                  ([, v]) => v !== undefined && v !== null && v !== ""
                )
              : [];

            return (
              <div
                key={entry.id}
                className={`rounded-xl p-3 border text-xs flex flex-col gap-1.5 ${
                  isWarning
                    ? "bg-amber-500/10 border-amber-500/40"
                    : isDoctor
                    ? "bg-sky-500/10 border-sky-500/40"
                    : "bg-[var(--surface-elevated)] border-[var(--border)]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isWarning ? (
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        <AlertTriangle className="w-3 h-3" />
                        {tr("WARNUNG", "WARNING")}
                      </span>
                    ) : isDoctor ? (
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40">
                        <Stethoscope className="w-3 h-3" />
                        {tr("ARZT-ZUGRIFF", "DOCTOR ACCESS")}
                      </span>
                    ) : (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] uppercase">
                        {entry.actorType}
                      </span>
                    )}
                    <span className="font-semibold text-[var(--text)]">
                      {entry.summary}
                    </span>
                  </div>

                  <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                    {fmtDateTimeSec(entry.createdAt, locale)}
                  </span>
                </div>

                {/* Actor, IP, device & action code */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span>{tr("Akteur:", "Actor:")} {entry.actorLabel}</span>
                    {entry.ipAddress && (
                      <span className="inline-flex items-center gap-1">
                        <Globe className="w-3 h-3" />
                        IP: {entry.ipAddress}
                      </span>
                    )}
                    {typeof entry.details?.geraet === "string" && (
                      <span className="inline-flex items-center gap-1">
                        <Monitor className="w-3 h-3" />
                        {entry.details.geraet}
                      </span>
                    )}
                    <span className="font-mono opacity-75">{entry.action}</span>
                  </div>

                  {(detailEntries.length > 0 || entry.userAgent) && !isDoctor && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(entry.id)}
                      className="inline-flex items-center gap-0.5 text-[var(--brand)] hover:underline"
                    >
                      <span>{isExpanded ? tr("Weniger", "Less") : "Details"}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>

                {/* Detailed metadata (expanded by default for doctor access!) */}
                {isExpanded && (detailEntries.length > 0 || entry.userAgent) && (
                  <div className="mt-1 pt-2 border-t border-[var(--border)]/70 flex flex-col gap-1 text-[11px]">
                    {detailEntries.length > 0 && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        {detailEntries
                          .filter(([k]) => k !== "geraet")
                          .map(([k, v]) => (
                            <span key={k}>
                              <span className="text-[var(--text-muted)]">
                                {tr(DETAIL_KEY_LABELS[k] ?? k, DETAIL_KEY_LABELS_EN[k] ?? k)}:{" "}
                              </span>
                              <strong className="text-[var(--text)]">
                                {formatDetailValue(k, v, locale)}
                              </strong>
                            </span>
                          ))}
                      </div>
                    )}
                    {entry.userAgent && (
                      <div className="text-[10px] text-[var(--text-muted)] break-all">
                        User-Agent: {entry.userAgent}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
