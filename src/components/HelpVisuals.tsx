"use client";

import { useI18n } from "@/lib/i18n";

export type HelpVisualId =
  | "weather_bar"
  | "head_interactive"
  | "nrs_scale"
  | "tag_chips"
  | "day_calendar_2col"
  | "week_book_year"
  | "timeline_chart"
  | "head_heatmap"
  | "weather_3track_baserate"
  | "altitude_profile"
  | "geo_heatmap"
  | "doctor_share_card"
  | "diary_mode_switch"
  | "view_mode_wizard"
  | "ai_causality_panel";

interface HelpVisualProps {
  id: HelpVisualId;
}

/** Crisp, on-theme mini previews of the real app graphics embedded directly in the help guide */
export function HelpVisual({ id }: HelpVisualProps) {
  const { tr } = useI18n();
  switch (id) {
    case "weather_bar":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="text-lg leading-none" aria-hidden="true">🌧️</span>
              <div>
                <div className="font-semibold text-[var(--text)]">{tr("Regen · 6,5 °C", "Rain · 6.5 °C")}</div>
                <div className="text-[10px] text-[var(--text-muted)]">{tr("Nürnberg · 82% LF", "Nuremberg · 82% RH")}</div>
              </div>
            </div>
            <div className="rounded-lg px-2 py-1 bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px]">
              <div className="font-bold">{tr("1002 hPa (MSLP) · Tiefdruck", "1002 hPa (MSLP) · Low pressure")}</div>
              <div className="opacity-85">{tr("↘ 3h: −3,2 hPa (stark fallend)", "↘ 3h: −3.2 hPa (falling sharply)")}</div>
            </div>
          </div>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Beispiel der Wetter- & Meereshöhen-Luftdruck-Leiste (oben in „Jetzt“)",
              "Example of the weather & sea-level pressure bar (top of \u201eNow\u201c)"
            )}
          </figcaption>
        </figure>
      );

    case "head_interactive":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col items-center gap-1.5">
          <svg
            viewBox="0 0 360 155"
            className="w-full max-w-[300px] h-auto"
            aria-label={tr("Vorschau interaktiver Schädel mit R/L und Bereichs-Slider", "Preview of the interactive head with R/L and region slider")}
          >
            {/* Front view */}
            <text x="80" y="13" fontSize="9.5" fill="var(--text-muted)" textAnchor="middle">
              {tr("Vorne (Gegenüber)", "Front (facing you)")}
            </text>
            <text x="20" y="82" fontSize="11" fontWeight="700" fill="var(--text)" textAnchor="middle">R</text>
            <text x="140" y="82" fontSize="11" fontWeight="700" fill="var(--text)" textAnchor="middle">L</text>
            <ellipse cx="80" cy="78" rx="44" ry="54" fill="var(--surface-elevated)" stroke="var(--border)" strokeWidth="1.6" />
            {/* Forehead active (7) */}
            <path d="M50 44 Q80 50 110 44 L112 66 Q80 72 48 66 Z" fill="#f97316" fillOpacity="0.72" stroke="#f97316" strokeWidth="1.5" />
            <circle cx="80" cy="56" r="9.5" fill="#0f172a" stroke="#f97316" strokeWidth="1.6" />
            <text x="80" y="59.5" fontSize="9.5" fontWeight="800" fill="#ffffff" textAnchor="middle">7</text>
            {/* Left temple active (5) */}
            <path d="M113 56 Q123 68 121 86 L109 82 L111 66 Z" fill="#eab308" fillOpacity="0.72" stroke="#eab308" strokeWidth="1.4" />
            <circle cx="116" cy="72" r="8" fill="#0f172a" stroke="#eab308" strokeWidth="1.4" />
            <text x="116" y="75" fontSize="8.5" fontWeight="800" fill="#ffffff" textAnchor="middle">5</text>
            {/* Eyes */}
            <ellipse cx="64" cy="79" rx="11" ry="8" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.2" />
            <ellipse cx="96" cy="79" rx="11" ry="8" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.2" />

            {/* Back view */}
            <text x="270" y="13" fontSize="9.5" fill="var(--text-muted)" textAnchor="middle">
              {tr("Hinten & Nacken", "Back & neck")}
            </text>
            <text x="210" y="82" fontSize="11" fontWeight="700" fill="var(--text)" textAnchor="middle">L</text>
            <text x="330" y="82" fontSize="11" fontWeight="700" fill="var(--text)" textAnchor="middle">R</text>
            <ellipse cx="270" cy="76" rx="43" ry="52" fill="var(--surface-elevated)" stroke="var(--border)" strokeWidth="1.6" />
            {/* Occiput left/right */}
            <path d="M236 52 Q253 56 268 56 L268 92 Q253 90 238 96 Z" fill="#ef4444" fillOpacity="0.68" stroke="#ef4444" strokeWidth="1.4" />
            <circle cx="253" cy="74" r="9" fill="#0f172a" stroke="#ef4444" strokeWidth="1.5" />
            <text x="253" y="77.5" fontSize="9" fontWeight="800" fill="#ffffff" textAnchor="middle">8</text>
            <path d="M272 56 Q287 56 304 52 L302 96 Q287 90 272 92 Z" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.2" />
            {/* Suboccipital arch + neck */}
            <path d="M240 100 Q270 93 300 100 Q296 114 270 118 Q244 114 240 100 Z" fill="#84cc16" fillOpacity="0.65" stroke="#84cc16" strokeWidth="1.3" />
            <circle cx="270" cy="107" r="8" fill="#0f172a" stroke="#84cc16" strokeWidth="1.3" />
            <text x="270" y="110" fontSize="8.5" fontWeight="800" fill="#ffffff" textAnchor="middle">3</text>
            <rect x="251" y="121" width="38" height="22" rx="6" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.2" />
          </svg>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Blick von außen (R = deine rechte, L = deine linke Seite) · Klick auf Bereich öffnet den Level-Slider",
              "External view (R = your right, L = your left side) · Click a region to open the level slider"
            )}
          </figcaption>
        </figure>
      );

    case "nrs_scale":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-1.5">
          <div
            className="h-3 w-full rounded-full"
            style={{
              background:
                "linear-gradient(to right, #22c55e 0%, #84cc16 20%, #eab308 42%, #f97316 70%, #dc2626 100%)",
            }}
          />
          <div className="flex justify-between text-[10px] font-medium text-[var(--text-muted)]">
            <span>{tr("0 Keine", "0 None")}</span>
            <span>{tr("3 Leicht–Mäßig", "3 Mild–Moderate")}</span>
            <span>{tr("5 Mittelstark", "5 Moderately strong")}</span>
            <span>{tr("8 Sehr stark", "8 Very severe")}</span>
            <span>{tr("10 Stärkste", "10 Worst")}</span>
          </div>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr("Validierte Numerische Rating-Skala (NRS 0–10)", "Validated Numeric Rating Scale (NRS 0–10)")}
          </figcaption>
        </figure>
      );

    case "tag_chips":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-1.5">
          <div className="flex flex-wrap justify-center gap-1.5 text-[10px] font-semibold">
            <span className="rounded-full px-2 py-0.5 bg-sky-500/15 border border-sky-500/40 text-sky-300">
              {tr("Blau = Akutmedikation (MOH)", "Blue = acute medication (MOH)")}
            </span>
            <span className="rounded-full px-2 py-0.5 bg-teal-500/15 border border-teal-500/40 text-teal-300">
              {tr("Türkis = Prophylaxe (kein MOH)", "Teal = prophylaxis (no MOH)")}
            </span>
            <span className="rounded-full px-2 py-0.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
              {tr("Grün = Hilfe", "Green = relief")}
            </span>
            <span className="rounded-full px-2 py-0.5 bg-amber-500/15 border border-amber-500/40 text-amber-300">
              {tr("Amber = Ernährung", "Amber = nutrition")}
            </span>
            <span className="rounded-full px-2 py-0.5 bg-violet-500/15 border border-violet-500/40 text-violet-300">
              {tr("Violett = Auslöser / Symptome", "Violet = triggers / symptoms")}
            </span>
          </div>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Einheitliche Farbcodierung in Eingabe, Verlauf, Zeitstrahl & Arzt-PDF",
              "Consistent colour coding across logging, history, timeline & doctor PDF"
            )}
          </figcaption>
        </figure>
      );

    case "day_calendar_2col":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-3 text-[10px]">
            <div className="flex flex-col border-b border-[var(--text)]/35">
              <div className="flex items-center gap-2 py-1 border-t border-[var(--text)]/40">
                <span className="w-8 font-medium">8:00</span>
                <span className="flex-1 h-3" />
              </div>
              <div className="flex items-center gap-2 py-1 border-t border-[var(--border)]/60">
                <span className="w-8 text-[var(--text-muted)]">8:30</span>
                <span className="flex-1 h-3" />
              </div>
              <div className="flex items-center gap-2 py-1 border-t border-[var(--text)]/40 bg-orange-500/10">
                <span className="w-8 font-medium">9:00</span>
                <span className="rounded px-1.5 py-0.5 bg-orange-500/25 border border-orange-500/60 text-orange-200 font-semibold truncate">
                  {tr("6/10 · Stirn · Ibuprofen", "6/10 · Forehead · Ibuprofen")}
                </span>
              </div>
              <div className="flex items-center gap-2 py-1 border-t border-[var(--border)]/60">
                <span className="w-8 text-[var(--text-muted)]">9:30</span>
                <span className="flex-1 text-right text-[var(--brand)]">{tr("+ Eintragen", "+ Log")}</span>
              </div>
            </div>
            <div className="flex flex-col border-b border-[var(--text)]/35">
              <div className="flex items-center gap-2 py-1 border-t border-[var(--text)]/40">
                <span className="w-8 font-medium">15:00</span>
                <span className="flex-1 h-3" />
              </div>
              <div className="flex items-center gap-2 py-1 border-t border-[var(--border)]/60 bg-[var(--brand-soft)]/50 border-l-2 border-l-[var(--brand)] pl-1">
                <span className="w-8 font-bold text-[var(--brand)]">15:30</span>
                <span className="flex-1 text-[var(--text-muted)]">{tr("Aktuelle Zeit", "Current time")}</span>
              </div>
              <div className="flex items-center gap-2 py-1 border-t border-[var(--text)]/40">
                <span className="w-8 font-medium">16:00</span>
                <span className="flex-1 h-3" />
              </div>
              <div className="flex items-center gap-2 py-1 border-t border-[var(--border)]/60">
                <span className="w-8 text-[var(--text-muted)]">16:30</span>
                <span className="flex-1 h-3" />
              </div>
            </div>
          </div>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "2-Spalten-Tageskalender (links 6:00–14:30 · rechts 15:00–23:30) · Doppelklick auf jede 30-Min.-Zeile öffnet den geführten Assistenten (wie im Einfach-Modus)",
              "2-column day calendar (left 06:00–14:30 · right 15:00–23:30) · Double-click any 30-min row to open the guided assistant (same as Simple mode)"
            )}
          </figcaption>
        </figure>
      );

    case "week_book_year":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            {/* Week book mini */}
            <div className="rounded-lg border border-[var(--border)] grid grid-cols-2 divide-x divide-[var(--border)] overflow-hidden bg-[var(--surface-elevated)]/50">
              <div className="divide-y divide-[var(--border)] p-1 flex flex-col gap-0.5">
                <div className="font-semibold">{tr("Mo", "Mon")}</div>
                <div className="font-semibold text-orange-300">{tr("Di", "Tue")} · 7/10</div>
                <div className="font-semibold">{tr("Mi", "Wed")}</div>
              </div>
              <div className="divide-y divide-[var(--border)] p-1 flex flex-col gap-0.5">
                <div className="font-semibold">{tr("Do", "Thu")}</div>
                <div className="font-semibold">{tr("Fr", "Fri")}</div>
                <div className="font-semibold text-yellow-300">{tr("Sa", "Sat")} · 3/10</div>
                <div className="font-semibold">{tr("So", "Sun")}</div>
              </div>
            </div>
            {/* Month/year mini heatmap */}
            <div className="rounded-lg border border-[var(--border)] p-1.5 bg-[var(--surface-elevated)]/50 flex flex-col gap-1">
              <div className="font-semibold text-[var(--text)]">{tr("Monat / Jahr (Mo–So)", "Month / Year (Mon–Sun)")}</div>
              <div className="grid grid-cols-7 gap-0.5">
                {[0, 0, 6, 0, 0, 3, 0, 0, 8, 2, 0, 0, 0, 5].map((v, i) => (
                  <div
                    key={i}
                    className="h-3 rounded-[3px]"
                    style={{
                      backgroundColor:
                        v >= 7
                          ? "#ef4444"
                          : v >= 4
                          ? "#f97316"
                          : v > 0
                          ? "#eab308"
                          : "var(--surface)",
                    }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-[9px] text-[var(--text-muted)]">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 inline-block" /> {tr("Akutmed.", "Acute med.")}
                <span className="w-1.5 h-1.5 rounded-full bg-teal-400 inline-block" /> {tr("Proph.", "Prophyl.")}
              </div>
            </div>
          </div>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Links: Aufgeschlagene Wochen-Doppelseite (Mo–Mi | Do–So) · Rechts: Monats- & Jahres-Kalender",
              "Left: open weekly spread (Mon–Wed | Thu–Sun) · Right: month & year calendar"
            )}
          </figcaption>
        </figure>
      );

    case "timeline_chart":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col items-center gap-1.5">
          <svg
            viewBox="0 0 360 110"
            className="w-full max-w-[340px] h-auto"
            aria-label={tr("Vorschau Zeitstrahl mit Schmerzkurve, Luftdruck und Markern", "Preview of the timeline with pain curve, air pressure and markers")}
          >
            {/* Low-pressure band */}
            <rect x="24" y="68" width="304" height="22" fill="#f59e0b" fillOpacity="0.12" />
            {/* Grid */}
            <line x1="24" y1="20" x2="328" y2="20" stroke="var(--border)" strokeWidth="0.7" strokeDasharray="3 3" />
            <line x1="24" y1="55" x2="328" y2="55" stroke="var(--border)" strokeWidth="0.7" strokeDasharray="3 3" />
            <line x1="24" y1="90" x2="328" y2="90" stroke="var(--border)" strokeWidth="1" />
            {/* Y-axis labels */}
            <text x="18" y="23" fontSize="8" fill="var(--text-muted)" textAnchor="end">10</text>
            <text x="18" y="58" fontSize="8" fill="var(--text-muted)" textAnchor="end">5</text>
            <text x="18" y="92" fontSize="8" fill="var(--text-muted)" textAnchor="end">0</text>
            <text x="333" y="23" fontSize="7.5" fill="#38bdf8">1025</text>
            <text x="333" y="88" fontSize="7.5" fill="#38bdf8">998</text>
            {/* Air pressure dashed */}
            <path d="M24 38 C90 42, 130 72, 190 76 C245 78, 285 48, 328 40" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="4 3" />
            {/* Pain area + curve */}
            <path d="M24 90 L130 90 C145 90, 152 34, 165 34 C182 34, 196 64, 212 64 C228 64, 238 90, 252 90 L328 90 Z" fill="#f97316" fillOpacity="0.26" />
            <path d="M24 90 L130 90 C145 90, 152 34, 165 34 C182 34, 196 64, 212 64 C228 64, 238 90, 252 90 L328 90" fill="none" stroke="#f97316" strokeWidth="2.2" />
            {/* Vertical markers */}
            <line x1="176" y1="14" x2="176" y2="90" stroke="#38bdf8" strokeWidth="1.3" strokeDasharray="2 2" />
            <circle cx="176" cy="14" r="3" fill="#38bdf8" />
            <text x="181" y="17" fontSize="7.5" fill="#38bdf8">Ibuprofen</text>
            <line x1="112" y1="14" x2="112" y2="90" stroke="#a78bfa" strokeWidth="1.2" strokeDasharray="3 3" />
            <circle cx="112" cy="14" r="2.8" fill="#a78bfa" />
            <text x="64" y="17" fontSize="7.5" fill="#c4b5fd">{tr("Wenig Schlaf", "Little sleep")}</text>
            {/* Clickable readings */}
            <circle cx="165" cy="34" r="4.2" fill="#ef4444" stroke="#ffffff" strokeWidth="1.4" />
            <circle cx="212" cy="64" r="4.2" fill="#eab308" stroke="#ffffff" strokeWidth="1.4" />
          </svg>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Orange = Schmerzkurve (NRS 0–10) · Blau gestrichelt = Luftdruck (hPa MSLP) · Klick auf Messpunkt zeigt Kopf-Bereiche",
              "Orange = pain curve (NRS 0–10) · Dashed blue = air pressure (hPa MSLP) · Click a reading to show head regions"
            )}
          </figcaption>
        </figure>
      );

    case "head_heatmap":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col items-center gap-1.5">
          <svg viewBox="0 0 280 96" className="w-full max-w-[260px] h-auto" aria-label={tr("Vorschau Kopf-Heatmap", "Preview of head heatmap")}>
            <ellipse cx="66" cy="48" rx="30" ry="36" fill="var(--surface-elevated)" stroke="var(--border)" strokeWidth="1.4" />
            <path d="M46 28 Q66 33 86 28 L87 44 Q66 49 45 44 Z" fill="#ef4444" fillOpacity="0.78" stroke="#ef4444" strokeWidth="1.2" />
            <circle cx="66" cy="36" r="8" fill="#0f172a" />
            <text x="66" y="39" fontSize="7.5" fontWeight="700" fill="#fff" textAnchor="middle">6×</text>
            <text x="24" y="51" fontSize="9" fontWeight="700" fill="var(--text)">R</text>
            <text x="103" y="51" fontSize="9" fontWeight="700" fill="var(--text)">L</text>

            <ellipse cx="204" cy="48" rx="30" ry="36" fill="var(--surface-elevated)" stroke="var(--border)" strokeWidth="1.4" />
            <path d="M180 34 Q192 37 203 37 L203 62 Q192 60 182 64 Z" fill="#f97316" fillOpacity="0.72" stroke="#f97316" strokeWidth="1.2" />
            <circle cx="192" cy="49" r="7.5" fill="#0f172a" />
            <text x="192" y="52" fontSize="7" fontWeight="700" fill="#fff" textAnchor="middle">3×</text>
            <path d="M205 37 Q216 37 228 34 L226 64 Q216 60 205 62 Z" fill="#eab308" fillOpacity="0.68" stroke="#eab308" strokeWidth="1.2" />
            <circle cx="216" cy="49" r="7.5" fill="#0f172a" />
            <text x="216" y="52" fontSize="7" fontWeight="700" fill="#fff" textAnchor="middle">1×</text>
            <text x="162" y="51" fontSize="9" fontWeight="700" fill="var(--text)">L</text>
            <text x="241" y="51" fontSize="9" fontWeight="700" fill="var(--text)">R</text>
          </svg>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "N× = Anzahl Episoden · Relative Häufigkeit: gelb (selten) → orange (mittel) → rot (am häufigsten)",
              "N× = episode count · Relative frequency: yellow (rare) → orange (medium) → red (most frequent)"
            )}
          </figcaption>
        </figure>
      );

    case "weather_3track_baserate":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-2">
          {/* Mini baseline comparison */}
          <div className="rounded-lg p-2 bg-amber-500/10 border border-amber-500/40 flex flex-col gap-1 text-[10px]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--text)]">{tr("Luftdruckabfall (0–12h vorher)", "Pressure drop (0–12h before)")}</span>
              <span className="rounded-full px-1.5 py-0.2 bg-amber-500/25 text-amber-200 font-bold">{tr("2,7× häufiger", "2.7× more frequent")}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-16 text-[var(--text-muted)]">{tr("Attacken", "Attacks")}</span>
              <div className="flex-1 h-1.5 rounded-full bg-black/25 overflow-hidden">
                <div className="h-full bg-amber-400 rounded-full" style={{ width: "45%" }} />
              </div>
              <span className="font-semibold">45%</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-16 text-[var(--text-muted)]">{tr("Normalzeit", "Baseline time")}</span>
              <div className="flex-1 h-1.5 rounded-full bg-black/25 overflow-hidden">
                <div className="h-full bg-slate-400/70 rounded-full" style={{ width: "17%" }} />
              </div>
              <span className="text-[var(--text-muted)]">17%</span>
            </div>
          </div>
          {/* Mini 3-track heatmap */}
          <div className="flex flex-col gap-1 text-[9.5px]">
            <div className="flex items-center gap-2">
              <span className="w-16 font-semibold text-orange-300">{tr("1. Schmerz", "1. Pain")}</span>
              <div className="flex-1 grid grid-cols-10 gap-0.5">
                {[0, 0, 7, 4, 0, 0, 0, 8, 0, 0].map((v, i) => (
                  <div
                    key={i}
                    className="h-3.5 rounded-[3px]"
                    style={{
                      backgroundColor:
                        v >= 7 ? "#ef4444" : v >= 4 ? "#f97316" : "rgba(148,163,184,0.16)",
                    }}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-16 font-semibold text-sky-300">{tr("2. Luftdruck", "2. Pressure")}</span>
              <div className="flex-1 grid grid-cols-10 gap-0.5">
                {["#38bdf8", "#f59e0b", "#d946ef", "#eab308", "#64748b", "#38bdf8", "#f59e0b", "#d946ef", "#64748b", "#38bdf8"].map(
                  (c, i) => (
                    <div key={i} className="h-2.5 rounded-[3px]" style={{ backgroundColor: c, opacity: 0.78 }} />
                  )
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-16 font-semibold text-emerald-300">{tr("3. Höhe", "3. Elevation")}</span>
              <div className="flex-1 grid grid-cols-10 gap-0.5">
                {["", "", "#10b981", "#10b981", "", "", "", "#6366f1", "", ""].map(
                  (c, i) => (
                    <div
                      key={i}
                      className="h-2 rounded-[3px]"
                      style={{ backgroundColor: c || "rgba(148,163,184,0.14)" }}
                    />
                  )
                )}
              </div>
            </div>
          </div>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Oben: Basisraten-Faktor (Attacken vs. Normalzeit) · Unten: 3-Spuren-Zeit-Heatmap (umschaltbar auf 2D-Matrix)",
              "Top: baseline factor (attacks vs. baseline time) · Bottom: 3-track time heatmap (toggleable to 2D matrix)"
            )}
          </figcaption>
        </figure>
      );

    case "altitude_profile":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col items-center gap-1.5">
          <svg viewBox="0 0 340 85" className="w-full max-w-[320px] h-auto" aria-label={tr("Vorschau Höhenprofil-Linie", "Preview of the altitude profile line")}>
            <line x1="22" y1="68" x2="310" y2="68" stroke="var(--border)" strokeWidth="1" />
            {/* Green rising elevation level */}
            <path d="M22 68 L22 58 L110 50 L210 34 L310 14 L310 68 Z" fill="#10b981" fillOpacity="0.18" />
            <path d="M22 58 L110 50 L210 34 L310 14" fill="none" stroke="#10b981" strokeWidth="1.5" strokeDasharray="4 3" />
            {/* Orange avg pain line */}
            <path d="M55 48 C110 42, 165 36, 225 28 C260 24, 285 20, 295 18" fill="none" stroke="#f97316" strokeWidth="2.2" />
            <circle cx="55" cy="48" r="3.8" fill="#eab308" stroke="#fff" strokeWidth="1.2" />
            <circle cx="165" cy="36" r="3.8" fill="#f97316" stroke="#fff" strokeWidth="1.2" />
            <circle cx="295" cy="18" r="3.8" fill="#ef4444" stroke="#fff" strokeWidth="1.2" />
            <text x="24" y="80" fontSize="8" fill="var(--text-muted)">{tr("200 m (tief)", "200 m (low)")}</text>
            <text x="310" y="80" fontSize="8" fill="var(--text-muted)" textAnchor="end">{tr("1200 m (hoch)", "1200 m (high)")}</text>
          </svg>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Grün = Höhenniveau von links nach rechts · Orange = Ø Schmerzstärke (NRS) je Höhenstufe (umschaltbar auf Einzelpunkte)",
              "Green = elevation level from left to right · Orange = avg pain (NRS) per altitude band (toggleable to individual points)"
            )}
          </figcaption>
        </figure>
      );

    case "geo_heatmap":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col items-center gap-1.5">
          <svg viewBox="0 0 320 74" className="w-full max-w-[300px] h-auto" aria-label={tr("Vorschau Geo-Heatmap", "Preview of geo heatmap")}>
            <rect x="0" y="0" width="320" height="74" rx="8" fill="var(--surface-elevated)" />
            {/* Stylised roads/river */}
            <path d="M0 44 Q80 28, 160 40 T320 32" fill="none" stroke="var(--border)" strokeWidth="2" />
            <path d="M90 0 L125 74 M220 0 L195 74" fill="none" stroke="var(--border)" strokeWidth="1.2" />
            {/* Heatmap circles */}
            <circle cx="115" cy="38" r="22" fill="#ef4444" fillOpacity="0.28" />
            <circle cx="115" cy="38" r="10" fill="#ef4444" fillOpacity="0.72" stroke="#fff" strokeWidth="1.2" />
            <text x="115" y="41" fontSize="8" fontWeight="700" fill="#fff" textAnchor="middle">5×</text>
            <circle cx="215" cy="34" r="14" fill="#eab308" fillOpacity="0.3" />
            <circle cx="215" cy="34" r="7" fill="#eab308" fillOpacity="0.78" stroke="#fff" strokeWidth="1.1" />
            <text x="215" y="37" fontSize="7" fontWeight="700" fill="#0f172a" textAnchor="middle">2×</text>
          </svg>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Kreisgröße = Häufigkeit am Ort · Farbe = Ø Schmerzstärke (OpenStreetMap)",
              "Circle size = frequency at location · Colour = avg pain (OpenStreetMap)"
            )}
          </figcaption>
        </figure>
      );

    case "doctor_share_card":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-1.5 text-[10px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <code className="px-2 py-1 rounded bg-[var(--surface-elevated)] border border-[var(--border)] text-sky-300">
              https://kopf.nutria-hamlet.ts.net/arzt/…
            </code>
            <span className="rounded-lg px-2 py-1 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold tracking-widest">
              PIN: 482 917
            </span>
          </div>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Zeitlich begrenzter Nur-Lesen-Link + einmalig angezeigte 6-stellige PIN (jederzeit widerrufbar)",
              "Time-limited read-only link + one-time 6-digit PIN (revocable anytime)"
            )}
          </figcaption>
        </figure>
      );

    case "diary_mode_switch":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div className="rounded-lg p-2 bg-[var(--surface-elevated)] border border-[var(--border)]">
              <div className="font-bold">{tr("Klassisch (Liste)", "Classic (list)")}</div>
              <div className="text-[var(--text-muted)]">{tr("Bisherige Episoden-Liste", "Existing episode list")}</div>
            </div>
            <div className="rounded-lg p-2 bg-[var(--brand-soft)] border border-[var(--brand)]">
              <div className="font-bold text-[var(--text)]">{tr("Tagebuch (Kalender)", "Diary (calendar)")}</div>
              <div className="text-[var(--text-muted)]">{tr("Tag · Woche · Monat · Jahr", "Day · Week · Month · Year")}</div>
            </div>
          </div>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Umschaltbar in den Einstellungen – Auswahl bleibt dauerhaft gespeichert",
              "Toggleable in Settings – your choice is saved permanently"
            )}
          </figcaption>
        </figure>
      );

    case "view_mode_wizard":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-2">
          <div className="flex flex-wrap justify-center gap-1.5 text-[10px] font-semibold">
            <span className="rounded-full px-2 py-0.5 bg-[var(--brand-soft)] border border-[var(--brand)] text-[var(--text)]">
              {tr("Einfach (Assistent)", "Simple (wizard)")}
            </span>
            <span className="rounded-full px-2 py-0.5 bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text-muted)]">
              {tr("Erweitert", "Advanced")}
            </span>
            <span className="rounded-full px-2 py-0.5 bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text-muted)]">
              {tr("Profi", "Pro")}
            </span>
          </div>
          <div className="flex items-center justify-center gap-1 text-[10px] font-semibold flex-wrap">
            <span className="rounded px-1.5 py-0.5 bg-[var(--surface-elevated)] border border-[var(--border)]">
              {tr("Typ", "Type")}
            </span>
            <span className="text-[var(--text-muted)]">→</span>
            <span className="rounded px-1.5 py-0.5 bg-[var(--surface-elevated)] border border-[var(--border)]">
              {tr("Ort + Stärke", "Area + intensity")}
            </span>
            <span className="text-[var(--text-muted)]">→</span>
            <span className="rounded px-1.5 py-0.5 bg-[var(--surface-elevated)] border border-[var(--border)]">
              {tr("Zusatz · Befinden · Notiz · Einflüsse", "Extras · well-being · note · influences")}
            </span>
            <span className="text-[var(--text-muted)]">→</span>
            <span className="rounded px-1.5 py-0.5 bg-gradient-to-r from-orange-500 to-rose-500 text-white">
              {tr("Start", "Start")}
            </span>
          </div>
          <div className="rounded-lg p-1.5 bg-[var(--surface-elevated)] border border-[var(--border)] text-[10px] flex flex-col gap-1">
            <div className="text-[var(--text-muted)]">
              {tr("Bei aktiver Attacke:", "During an active attack:")}
            </div>
            <div className="flex flex-wrap justify-center gap-1 font-semibold">
              <span className="rounded px-1.5 py-0.5 bg-orange-500/15 border border-orange-500/40 text-orange-200">
                {tr("Stärke erfassen", "Record intensity")}
              </span>
              <span className="rounded px-1.5 py-0.5 bg-sky-500/15 border border-sky-500/40 text-sky-200">
                {tr("Medikament / Hilfe", "Medication / help")}
              </span>
              <span className="rounded px-1.5 py-0.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-200">
                {tr("Einfach beenden", "Simply end")}
              </span>
              <span className="rounded px-1.5 py-0.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-200">
                {tr("Beenden + Details", "End + details")}
              </span>
            </div>
          </div>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Umschalter (immer sichtbar + in den Einstellungen) · Einfach führt Schritt für Schritt, Zusatzschritte sind überspringbar, alle Ansichten speichern dieselben Daten",
              "Switcher (always visible + in Settings) · Simple guides step by step, extra steps are skippable, all views store the same data"
            )}
          </figcaption>
        </figure>
      );

    case "ai_causality_panel":
      return (
        <figure className="rounded-xl p-2.5 bg-[var(--surface)] border border-[var(--brand)]/40 flex flex-col gap-1.5 text-[10px]">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="font-bold text-[var(--brand)]">
              {tr("KI-Neurologie-Agent · Kausalitäts-Rangliste", "AI neurology agent · Causality ranking")}
            </span>
            <span className="rounded-full px-1.5 py-0.5 bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
              {tr("Ollama (Lokal) / Cloud API", "Ollama (local) / Cloud API")}
            </span>
          </div>
          <div className="space-y-1">
            <div className="rounded-lg p-1.5 bg-[var(--surface-elevated)] border border-[var(--border)]">
              <div className="flex justify-between font-semibold">
                <span>{tr("#1 Luftdruckabfall (3h ≤ −1 hPa)", "#1 Pressure drop (3h ≤ −1 hPa)")}</span>
                <span className="text-orange-400">68 %</span>
              </div>
              <div className="h-1.5 mt-1 rounded-full bg-black/25 overflow-hidden">
                <div className="h-full w-[68%] bg-orange-500 rounded-full" />
              </div>
            </div>
            <div className="rounded-lg p-1.5 bg-[var(--surface-elevated)] border border-[var(--border)]">
              <div className="flex justify-between font-semibold">
                <span>{tr("#2 Schlafmangel (< 6 Std.)", "#2 Sleep deficit (< 6 hrs)")}</span>
                <span className="text-amber-300">44 %</span>
              </div>
              <div className="h-1.5 mt-1 rounded-full bg-black/25 overflow-hidden">
                <div className="h-full w-[44%] bg-amber-400 rounded-full" />
              </div>
            </div>
          </div>
          <figcaption className="text-[10px] text-[var(--text-muted)] text-center">
            {tr(
              "Auf Anfrage sortiert nach kalibrierter Wahrscheinlichkeit (%) mit Datenbeleg, Bias-Check & Arztfragen",
              "On demand, ranked by calibrated probability (%) with supporting data, bias check & doctor questions"
            )}
          </figcaption>
        </figure>
      );
  }
}
