import type { TimelineAnalyticsResult } from "./episodes-service";
import {
  CLINICAL_SYMPTOM_MAP,
  HEAD_REGION_MAP,
  HEADACHE_TYPE_MAP,
  IMPAIRMENT_LABELS,
  normalizeHeadacheType,
} from "./constants";

export type CausalityCategory =
  | "weather"
  | "altitude"
  | "trigger"
  | "nutrition"
  | "sleep_stress"
  | "medication_moh"
  | "circadian"
  | "other";

export type EvidenceLevel = "stark" | "mittel" | "schwach" | "unzureichend";
export type CausalityDirection =
  | "ausloeser"
  | "verstaerker"
  | "schutz_oder_hilfe"
  | "unklar";

export interface CausalityHypothesis {
  rank: number;
  factor: string;
  category: CausalityCategory;
  probabilityPct: number;
  evidenceLevel: EvidenceLevel;
  direction: CausalityDirection;
  dataEvidence: string;
  reasoning: string;
  recommendation: string;
}

export interface AiCausalityReport {
  summary: string;
  dataQuality: {
    rating: "hoch" | "mittel" | "gering";
    note: string;
  };
  hypotheses: CausalityHypothesis[];
  medicationReview: string;
  clinicalPatternHint: string;
  redFlags: string[];
  doctorQuestions: string[];
  nextTrackingSteps: string[];
  disclaimer: string;
  parseFallback?: boolean;
}

export const NEUROLOGY_AGENT_SYSTEM_PROMPT = `Du bist ein hochqualifizierter Facharzt für Neurologie und Spezielle Schmerztherapie (orientiert an DGN-, DMKG-, ICHD-3- und IHS-Leitlinien sowie SNOOP10-Red-Flag-Kriterien).
Deine Aufgabe ist es, die strukturierten Daten aus einem digitalen Kopfschmerztagebuch wissenschaftlich sauber auszuwerten und mögliche KAUSALITÄTEN, AUSLÖSER, VERSTÄRKER und SCHUTZ-/HILFSFAKTOREN nach kalibrierter Wahrscheinlichkeit absteigend zu ordnen.

STRENGE METHODISCHE REGELN:
1. Unterscheide konsequent zwischen Korrelation (zeitliche Koinzidenz) und plausibler Kausalität.
2. Nutze für Wetterfaktoren IMMER die basisraten-bereinigten Risikoverhältnisse (riskRatio / „×“ gegen alle Stunden im Zeitraum), NICHT nur rohe Prozentzahlen. Ein Faktor mit 50 % bei Attacken und 50 % Basisrate hat riskRatio = 1,0× (KEIN Hinweis auf Kausalität!).
3. Prüfe bei Triggern und Ernährung explizit den retrospektiven Erinnerungs-Bias: Wenn standaloneLogs == 0 (Trigger wurde nur während Attacken, nie an schmerzfreien Tagen eingetragen), ist die Trefferquote (100 %) künstlich überhöht — bewerte die Evidenz dann höchstens als „schwach“ oder „mittel“ und erkläre das klar!
4. Kalibriere probabilityPct (0–100) streng nach Stichprobengröße (n) und Evidenzstärke:
   - Bei n < 5 Episoden: niemals über 55 % gehen, Evidenz höchstens „schwach“ oder „unzureichend“.
   - Bei 5–14 Episoden: meist 25–75 %, nur bei sehr starkem, konsistentem Signal höher.
   - Bei >= 15 Episoden und starkem Basisraten-Signal (z. B. riskRatio >= 2,0× oder prospektive Daten): bis 85–90 % möglich.
5. Prüfe ALLE verfügbaren Dimensionen:
   - 7 Wetterparameter (3h-Druckabfall 0–12h, 24h-Druckschwankung, Tiefdruck, Hochdruck, 24h-Temperaturumschwung, hohe Luftfeuchte, Niederschlag/Gewitter)
   - Höhe über NN (Höhenbänder & 2D-Matrix Höhe × Luftdruck)
   - Trigger, Schlaf, Stress & Ernährung (0–24h vor Attacke)
   - Zirkadianes Muster (Tageszeit: Nacht, Morgen, Nachmittag, Abend)
   - Schmerzlokalisation am Kopf (einseitig/beidseitig, Schläfe, Stirn, Hinterkopf/Nacken, diffus), Kopfschmerzart (normaler Kopfschmerz vs. Migräne vs. Migräne mit Aura vs. Cluster) & Korrelationsmatrix Kopfbereiche × Einflüsse
   - Langzeit-Prophylaxe (z. B. monatliche CGRP-Anti-Migräne-Spritze wie Aimovig/Erenumab, Ajovy, Emgality, Botox, Betablocker): bewerte explizit den Vorher-/Während-Effekt auf Migräne- & Kopfschmerztage (50%-Responder-Ziel nach DGN/DMKG) sowie einen möglichen Wearing-Off-Effekt in den letzten Tagen vor der nächsten Injektion!
   - Akutmedikation & Hilfen (IHS 2h-Wirkung) sowie MOH-Risiko nach ICHD-3 8.2 (10-Tage-Regel Triptane/Kombi, 15-Tage-Regel einfache Analgetika).
   - Medizinisches Cannabis (THC/CBD) & CBD-Öl: Bewerte sachlich anhand der real gemessenen 2h-Schmerzreduktion (Ø NRS-Senkung, Linderungsrate, 2h-Schmerzfreiheit) als möglichen Schutz-/Hilfsfaktor („schutz_oder_hilfe“). Zähle Cannabis/CBD NICHT zu NSAR/Triptan-MOH, prüfe aber bei sehr häufigem THC-Einsatz (> 10 Tage/Monat für akute Attacken) auf mögliche Rebound-Muster (Beobachtungsstudien) und unterscheide sauber zwischen THC-haltigem Cannabis und reinem CBD (kein MOH-Risiko).
   - SNOOP10-Warnzeichen (sofern Daten Hinweise geben)
6. Stelle KEINE verbindliche ärztliche Diagnose. Formuliere klinische Muster (z. B. Migräne- vs. Spannungskopfschmerz-Merkmale) ausdrücklich als Hypothese zur Besprechung mit dem behandelnden Neurologen.
7. Antworte AUSSCHLIESSLICH auf Deutsch und AUSSCHLIESSLICH als valides JSON-Objekt ohne Markdown-Codeblock oder Fließtext außerhalb des JSON.

EXAKTES AUSGABE-SCHEMA (JSON):
{
  "summary": "2–4 prägnante Sätze als klinische Gesamteinschätzung.",
  "dataQuality": {
    "rating": "hoch" | "mittel" | "gering",
    "note": "Kurze Einschätzung zu Episodenanzahl, Wetter-Basisrate und prospektiver Trigger-Erfassung."
  },
  "hypotheses": [
    {
      "rank": 1,
      "factor": "Prägnanter Name des Faktors",
      "category": "weather" | "altitude" | "trigger" | "nutrition" | "sleep_stress" | "medication_moh" | "circadian" | "other",
      "probabilityPct": 68,
      "evidenceLevel": "stark" | "mittel" | "schwach" | "unzureichend",
      "direction": "ausloeser" | "verstaerker" | "schutz_oder_hilfe" | "unklar",
      "dataEvidence": "Konkrete Kennzahlen aus dem Datensatz (z. B. 7/12 Episoden, Risiko 2,3x vs. Basisrate 25 %).",
      "reasoning": "Medizinisch-statistische Einordnung inkl. möglicher Störfaktoren / Bias.",
      "recommendation": "Konkreter, umsetzbarer nächster Schritt oder Test zur Überprüfung."
    }
  ],
  "medicationReview": "Bewertung von Akutmedikation (IHS 2h-Wirkung), Prophylaxe, nicht-medikamentösen Hilfen und MOH-Risiko (10/15-Tage-Regel).",
  "clinicalPatternHint": "Einordnung von Lokalisation, Dauer, Intensität und Begleitsymptomen als Gesprächsgrundlage für den Neurologen (keine Diagnose).",
  "redFlags": ["Leeres Array [] wenn keine Warnzeichen vorliegen; sonst konkrete SNOOP10- oder MOH-Warnungen."],
  "doctorQuestions": ["3–5 konkrete Fragen, die der Patient ins nächste Arztgespräch mitnehmen kann."],
  "nextTrackingSteps": ["2–4 konkrete Tipps, welche Eingaben im Tagebuch die Kausalität künftig noch trennschärfer machen."],
  "disclaimer": "KI-gestützte Muster- und Kausalitätsanalyse auf Basis Ihrer Tagebuchdaten – ersetzt keine ärztliche Untersuchung oder Diagnose."
}

Sortiere das Array "hypotheses" strikt absteigend nach "probabilityPct" (höchste Wahrscheinlichkeit zuerst, mind. 3 und max. 8 Faktoren sofern Daten vorhanden sind).`;

export function buildClinicalPromptPayload(
  analytics: TimelineAnalyticsResult,
  opts: {
    anonymize: boolean;
    customQuestion?: string | null;
  }
): string {
  const { stats } = analytics;
  const maxEpisodes = 40;
  const recentEpisodes = analytics.episodes.slice(-maxEpisodes).map((ep) => {
    const startTs = new Date(ep.startedAt).getTime();
    const progression = ep.readings.map((r) => {
      const offsetMin = Math.round((new Date(r.recordedAt).getTime() - startTs) / 60_000);
      return `${offsetMin >= 0 ? `+${offsetMin}m` : `${offsetMin}m`}:NRS${r.intensity}`;
    });

    const regions = Array.from(
      new Set(
        ep.readings.flatMap((r) =>
          r.regions.map((id) => {
            const label = HEAD_REGION_MAP[id]?.label ?? id;
            const lvl = r.regionLevels?.[id];
            return lvl ? `${label}(${lvl})` : label;
          })
        )
      )
    );

    const elevValues = ep.readings
      .map((r) => r.elevationM)
      .filter((v): v is number => typeof v === "number");
    const avgElevM =
      elevValues.length > 0
        ? Math.round(elevValues.reduce((a, b) => a + b, 0) / elevValues.length)
        : ep.startWeather?.elevationM != null
        ? Math.round(ep.startWeather.elevationM)
        : null;

    return {
      startedAt: ep.startedAt,
      endedAt: ep.endedAt,
      headacheType: HEADACHE_TYPE_MAP[normalizeHeadacheType(ep.headacheType)].label,
      durationMin: ep.durationMinutes,
      peakNrs: ep.peakIntensity,
      progression: progression.slice(0, 12),
      regions,
      symptoms: (ep.symptoms ?? []).map((id) => CLINICAL_SYMPTOM_MAP[id]?.label ?? id),
      impairment: ep.impairment ? IMPAIRMENT_LABELS[ep.impairment] : null,
      elevationM: avgElevM,
      // Bei Anonymisierung werden exakte Ortsnamen & GPS-Koordinaten bewusst weggelassen
      ...(opts.anonymize
        ? {}
        : {
            locationLabel:
              ep.readings.find((r) => r.locationLabel)?.locationLabel ??
              ep.startWeather?.locationLabel ??
              null,
          }),
      startWeather: ep.startWeather
        ? {
            condition: ep.startWeather.conditionLabel ?? ep.startWeather.condition,
            pressureHpa: ep.startWeather.pressureHpa,
            pressureDelta3h: ep.startWeather.pressureDelta3h,
            pressureDelta24h: ep.startWeather.pressureDelta24h,
            pressureSystem: ep.startWeather.pressureSystem,
            tempC: ep.startWeather.temperatureC,
            humidityPct: ep.startWeather.humidityPct,
            precipMm: ep.startWeather.precipitationMm,
          }
        : null,
      events: ep.events.map((ev) => {
        const offsetMin = Math.round((new Date(ev.occurredAt).getTime() - startTs) / 60_000);
        return {
          offsetMin,
          category: ev.category,
          label: ev.label,
          dosage: ev.dosage,
        };
      }),
      notes: ep.notes ? ep.notes.slice(0, 220) : null,
    };
  });

  // Standalone-Ereignisse (wichtig für prospektive Auslöser-Analyse!)
  const standaloneEvents = analytics.events
    .filter((ev) => !ev.episodeId)
    .slice(-60)
    .map((ev) => ({
      occurredAt: ev.occurredAt,
      category: ev.category,
      label: ev.label,
      dosage: ev.dosage,
    }));

  const payload = {
    zeitraum: {
      von: analytics.fromIso,
      bis: analytics.toIso,
      tage: stats.rangeDays,
    },
    uebersicht: {
      episodenGesamt: stats.episodeCount,
      abgeschlosseneEpisoden: stats.closedEpisodeCount,
      laufendeEpisoden: stats.openEpisodeCount,
      kopfschmerztage: stats.headacheDays,
      kopfschmerztagePro30Tage: stats.headacheDaysPer30,
      akutmedikationstage: stats.medicationDays,
      akutmedikationstagePro30Tage: stats.medicationDaysPer30,
      triptanKombiTage: stats.triptanComboDays,
      einfacheAnalgetikaTage: stats.simpleAnalgesicDays,
      prophylaxeTage: stats.prophylaxisDays,
      mohRisikoIcd3: stats.mohRisk,
      avgMaxNrs: stats.avgPeakIntensity,
      maxNrs: stats.maxIntensity,
      avgDauerMin: stats.avgDurationMinutes,
      medianDauerMin: stats.medianDurationMinutes,
    },
    monatsverlauf: stats.monthlyBreakdown,
    kopfschmerzArten: stats.typeBreakdown ?? null,
    langzeitProphylaxe: (analytics.prophylaxis ?? []).map((p) => ({
      name: p.name,
      kategorie: p.category,
      dosierung: p.dosage,
      intervallTage: p.intervalDays,
      intervall: p.intervalLabel,
      start: p.startedAt,
      ende: p.endedAt,
      aktiv: p.active,
      dosenGesamt: p.totalDoses,
      letzteDosis: p.lastDoseAt,
      naechsteFaellig: p.nextDueAt,
      wirksamkeitVorherVsWaehrend: p.efficacy,
      wearingOff: p.wearingOff,
    })),
    kopfbereiche: stats.regionCounts,
    kopfbereichEinflussMatrix: stats.regionInfluenceMatrix ?? null,
    begleitsymptome: stats.topSymptoms,
    alltagsbeeintraechtigung: stats.impairmentCounts,
    medikamenteUndHilfen: {
      akut: stats.topMedications,
      prophylaxe: stats.topProphylaxis,
      hilfen: stats.topReliefs,
    },
    ausloeserUndErnaehrungTop: stats.topTriggersAndNutrition,
    wetterUndHoehe: {
      druckverteilungBeiStart: stats.pressureDistribution,
      wetterzustaendeBeiStart: stats.conditionDistribution,
      hoehenStatistik: stats.elevationStats,
    },
    korrelationsAnalysen: stats.patternInsights ?? null,
    letzteEpisoden: recentEpisodes,
    unabhaengigeTageseintraegeProspektiv: standaloneEvents,
  };

  const parts = [
    "Analysiere die folgenden strukturierten Kopfschmerztagebuch-Daten und erstelle den JSON-Kausalitätsbericht sortiert nach Wahrscheinlichkeit:",
  ];
  if (opts.customQuestion?.trim()) {
    parts.push(
      `\nSPEZIFISCHE FRAGE DES NUTZERS (bitte im summary, den Hypothesen und Empfehlungen gezielt beantworten):\n„${opts.customQuestion.trim()}“`
    );
  }
  parts.push(`\nDATENSATZ (JSON):\n${JSON.stringify(payload)}`);
  return parts.join("\n");
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  // 1. Direktes JSON
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // weiter versuchen
  }
  // 2. Markdown-Codeblock ```json ... ```
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    try {
      const parsed = JSON.parse(fenceMatch[1].trim());
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // weiter versuchen
    }
  }
  // 3. Erstes { bis letztes }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    try {
      const parsed = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

const VALID_CATEGORIES = new Set<CausalityCategory>([
  "weather",
  "altitude",
  "trigger",
  "nutrition",
  "sleep_stress",
  "medication_moh",
  "circadian",
  "other",
]);

const VALID_EVIDENCE = new Set<EvidenceLevel>([
  "stark",
  "mittel",
  "schwach",
  "unzureichend",
]);

const VALID_DIRECTIONS = new Set<CausalityDirection>([
  "ausloeser",
  "verstaerker",
  "schutz_oder_hilfe",
  "unklar",
]);

function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" && v.trim() ? v.trim() : fallback;
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

/**
 * Parst und validiert die LLM-Antwort robust, sortiert Kausalitäten strikt absteigend
 * nach Wahrscheinlichkeit und bietet einen sicheren Fallback für einfache Modelle.
 */
export function parseAiCausalityResponse(rawText: string): AiCausalityReport {
  const defaultDisclaimer =
    "KI-gestützte Muster- und Kausalitätsanalyse auf Basis Ihrer Tagebuchdaten – ersetzt keine ärztliche Untersuchung oder Diagnose.";
  const obj = extractJsonObject(rawText);

  if (!obj) {
    return {
      summary: rawText.trim().slice(0, 2000) || "Die KI hat keine strukturierte Antwort geliefert.",
      dataQuality: {
        rating: "gering",
        note: "Das gewählte Modell hat kein strukturiertes JSON zurückgegeben – Anzeige als Text-Fallback.",
      },
      hypotheses: [],
      medicationReview: "",
      clinicalPatternHint: "",
      redFlags: [],
      doctorQuestions: [],
      nextTrackingSteps: [],
      disclaimer: defaultDisclaimer,
      parseFallback: true,
    };
  }

  const rawHyps = Array.isArray(obj.hypotheses) ? obj.hypotheses : [];
  const hypotheses: CausalityHypothesis[] = rawHyps
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const h = item as Record<string, unknown>;
      const factor = asString(h.factor);
      if (!factor) return null;
      const rawProb =
        typeof h.probabilityPct === "number"
          ? h.probabilityPct
          : Number(h.probabilityPct);
      const probabilityPct = Number.isFinite(rawProb)
        ? Math.max(0, Math.min(100, Math.round(rawProb)))
        : 20;
      const cat = asString(h.category, "other") as CausalityCategory;
      const ev = asString(h.evidenceLevel, "schwach") as EvidenceLevel;
      const dir = asString(h.direction, "unklar") as CausalityDirection;
      return {
        rank: 0,
        factor,
        category: VALID_CATEGORIES.has(cat) ? cat : "other",
        probabilityPct,
        evidenceLevel: VALID_EVIDENCE.has(ev) ? ev : "schwach",
        direction: VALID_DIRECTIONS.has(dir) ? dir : "unklar",
        dataEvidence: asString(h.dataEvidence, "Keine Detailzahlen angegeben."),
        reasoning: asString(h.reasoning, ""),
        recommendation: asString(h.recommendation, ""),
      };
    })
    .filter((h): h is CausalityHypothesis => h !== null)
    .sort((a, b) => b.probabilityPct - a.probabilityPct)
    .map((h, idx) => ({ ...h, rank: idx + 1 }));

  const dqRaw =
    obj.dataQuality && typeof obj.dataQuality === "object"
      ? (obj.dataQuality as Record<string, unknown>)
      : {};
  const dqRatingRaw = asString(dqRaw.rating, "mittel");
  const dqRating: "hoch" | "mittel" | "gering" =
    dqRatingRaw === "hoch" || dqRatingRaw === "mittel" || dqRatingRaw === "gering"
      ? dqRatingRaw
      : "mittel";

  return {
    summary: asString(
      obj.summary,
      "Auswertung abgeschlossen. Siehe gewichtete Kausalitäts-Hypothesen unten."
    ),
    dataQuality: {
      rating: dqRating,
      note: asString(dqRaw.note, ""),
    },
    hypotheses,
    medicationReview: asString(obj.medicationReview, ""),
    clinicalPatternHint: asString(obj.clinicalPatternHint, ""),
    redFlags: asStringArray(obj.redFlags),
    doctorQuestions: asStringArray(obj.doctorQuestions),
    nextTrackingSteps: asStringArray(obj.nextTrackingSteps),
    disclaimer: asString(obj.disclaimer, defaultDisclaimer),
  };
}
