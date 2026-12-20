import type { TimelineAnalyticsResult } from "./episodes-service";
import {
  CLINICAL_SYMPTOM_MAP,
  HEAD_REGION_MAP,
  HEADACHE_TYPE_MAP,
  IMPAIRMENT_LABELS,
  normalizeHeadacheType,
  parseCustomSymptomId,
} from "./constants";
import type { Locale } from "@/lib/i18n/types";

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
   - Wetterfühligkeit mit VORLAUF (patternInsights.weatherLeadTime): Manche Attacken beginnen 1–3 Tage VOR einem Wetterumschwung (Kombination aus Druck-, Temperatur- und Regenwechsel). Bewerte das Vorlauf-Risiko (episodePct vs. baselinePct, riskRatio) UND die Trefferquote der „Vorhersage“ (hitRatePct: bei wie vielen Wetterumschwüngen 1–3 Tage vorher eine Attacke begann) sowie die Verteilung byLeadDay. Ein hoher Vorlauf-Wert bei hoher Trefferquote spricht für wettervorauseilende (prodromale) Kopfschmerzen.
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

const NEUROLOGY_AGENT_SYSTEM_PROMPT_EN = `You are a highly qualified board-certified specialist in Neurology and Special Pain Therapy (aligned with DGN, DMKG, ICHD-3, and IHS guidelines as well as SNOOP10 red-flag criteria).
Your task is to evaluate structured data from a digital headache diary with strict scientific rigor and rank plausible CAUSALITIES, TRIGGERS, AGGRAVATORS, and PROTECTIVE/RELIEF FACTORS in descending order of calibrated probability.

STRICT METHODOLOGICAL RULES:
1. Consistently distinguish between correlation (temporal coincidence) and plausible causality.
2. For weather factors, ALWAYS use the base-rate-adjusted risk ratios (riskRatio / "×" compared against all hours in the period), NOT raw percentages alone. A factor occurring in 50% of attacks and 50% of baseline hours has riskRatio = 1.0× (NO evidence of causality!).
3. For triggers and nutrition, explicitly check for retrospective recall bias: if standaloneLogs == 0 (the trigger was only logged during attacks and never on headache-free days), the hit rate (100%) is artificially inflated — rate evidence at most "schwach" or "mittel" and explain this clearly!
4. Calibrate probabilityPct (0–100) strictly by sample size (n) and evidence strength:
   - If n < 5 episodes: never exceed 55%, evidence at most "schwach" or "unzureichend".
   - If 5–14 episodes: typically 25–75%, higher only with a very strong, consistent signal.
   - If >= 15 episodes with a strong base-rate signal (e.g. riskRatio >= 2.0× or prospective logs): up to 85–90% is possible.
5. Evaluate ALL available dimensions:
   - 7 weather parameters (3h pressure drop 0–12h prior, 24h pressure swing, low pressure, high pressure, 24h temperature swing, high humidity, precipitation/storm)
   - Weather sensitivity with a LEAD TIME (patternInsights.weatherLeadTime): some attacks begin 1–3 days BEFORE a weather change (combination of pressure, temperature, and rain). Evaluate the lead-time risk (episodePct vs. baselinePct, riskRatio) AND the "forecast" hit rate (hitRatePct: in how many weather changes an attack had started 1–3 days beforehand) as well as the byLeadDay distribution. A high lead-time value with a high hit rate suggests weather-anticipating (prodromal) headaches.
   - Elevation above sea level (altitude bands & 2D matrix altitude × pressure)
   - Triggers, sleep, stress & nutrition (0–24h prior to attack)
   - Circadian pattern (time of day: night, morning, afternoon, evening)
   - Head pain localization (unilateral/bilateral, temple, forehead, occiput/neck, diffuse), headache type (tension/standard headache vs. migraine vs. migraine with aura vs. cluster) & Region × Influence correlation matrix
   - Long-term prophylaxis (e.g. monthly CGRP anti-migraine injection such as Aimovig/erenumab, Ajovy, Emgality, Botox, beta-blockers): explicitly evaluate the before-vs-during effect on migraine & headache days (50% responder threshold per DGN/DMKG) as well as any wearing-off effect in the final days before the next injection!
   - Acute medication & reliefs (IHS 2h efficacy endpoint) and MOH risk per ICHD-3 8.2 (10-day rule for triptans/combination analgesics, 15-day rule for simple analgesics).
   - Medical cannabis (THC/CBD) & CBD oil: evaluate objectively using measured 2h pain reduction (avg NRS drop, relief rate, 2h pain-freedom) as a possible protective/relief factor ("schutz_oder_hilfe"). Do NOT count cannabis/CBD toward NSAID/triptan MOH, but if THC is used very frequently (> 10 days/month for acute attacks), check for possible rebound patterns (observational studies) and clearly distinguish THC-containing cannabis from pure CBD (no MOH risk).
   - SNOOP10 warning signs (if indicated by the data)
6. Do NOT make a binding medical diagnosis. Frame clinical patterns (e.g. migraine vs. tension-type headache features) explicitly as hypotheses to discuss with the treating neurologist.
7. Write ALL narrative string values in **English**, and reply EXCLUSIVELY as a valid JSON object without Markdown code fences or surrounding prose.
8. CRITICAL SCHEMA RULE: Keep ALL JSON property names AND the exact enum literals ("hoch"|"mittel"|"gering", "stark"|"mittel"|"schwach"|"unzureichend", "ausloeser"|"verstaerker"|"schutz_oder_hilfe"|"unklar", and category values) UNCHANGED so downstream parsers work reliably!

EXACT OUTPUT SCHEMA (JSON):
{
  "summary": "2–4 concise sentences in English summarizing the clinical assessment.",
  "dataQuality": {
    "rating": "hoch" | "mittel" | "gering",
    "note": "Brief English assessment of episode count, weather base-rate coverage, and prospective trigger logging."
  },
  "hypotheses": [
    {
      "rank": 1,
      "factor": "Concise English name of the factor",
      "category": "weather" | "altitude" | "trigger" | "nutrition" | "sleep_stress" | "medication_moh" | "circadian" | "other",
      "probabilityPct": 68,
      "evidenceLevel": "stark" | "mittel" | "schwach" | "unzureichend",
      "direction": "ausloeser" | "verstaerker" | "schutz_oder_hilfe" | "unklar",
      "dataEvidence": "Concrete metrics from the dataset in English (e.g. 7/12 episodes, risk 2.3x vs. 25% baseline).",
      "reasoning": "Medical-statistical interpretation in English including potential confounders / bias.",
      "recommendation": "Concrete, actionable next step or verification test in English."
    }
  ],
  "medicationReview": "English review of acute medication (IHS 2h efficacy), prophylaxis, non-pharmacological reliefs, and MOH risk (10/15-day rule).",
  "clinicalPatternHint": "English summary of localization, duration, intensity, and associated symptoms as a discussion basis for the neurologist (not a diagnosis).",
  "redFlags": ["Empty array [] if no warning signs are present; otherwise concrete SNOOP10 or MOH warnings in English."],
  "doctorQuestions": ["3–5 concrete questions in English the patient can bring to their next neurologist appointment."],
  "nextTrackingSteps": ["2–4 concrete tips in English on what diary entries will make future causality analysis even sharper."],
  "disclaimer": "AI-assisted pattern and causality analysis based on your diary data — does not replace medical examination or diagnosis."
}

Sort the "hypotheses" array strictly descending by "probabilityPct" (highest probability first, at least 3 and at most 8 factors when sufficient data is present).`;

/** Returns the localized Neurology Agent system prompt while preserving strict JSON schema keys & enums. */
export function getNeurologySystemPrompt(locale: Locale = "de"): string {
  return locale === "en"
    ? NEUROLOGY_AGENT_SYSTEM_PROMPT_EN
    : NEUROLOGY_AGENT_SYSTEM_PROMPT;
}

export function buildClinicalPromptPayload(
  analytics: TimelineAnalyticsResult,
  opts: {
    anonymize: boolean;
    customQuestion?: string | null;
    locale?: Locale;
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
      symptoms: (ep.symptoms ?? []).map(
        (id) => CLINICAL_SYMPTOM_MAP[id]?.label ?? parseCustomSymptomId(id)?.text ?? id
      ),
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

  const isEn = opts.locale === "en";
  const parts = [
    isEn
      ? "Analyze the following structured headache diary data and produce the JSON causality report sorted by probability (write all narrative text in English while keeping all JSON keys and enum literals unchanged):"
      : "Analysiere die folgenden strukturierten Kopfschmerztagebuch-Daten und erstelle den JSON-Kausalitätsbericht sortiert nach Wahrscheinlichkeit:",
  ];
  if (opts.customQuestion?.trim()) {
    parts.push(
      isEn
        ? `\nSPECIFIC USER QUESTION (please address explicitly in summary, hypotheses, and recommendations):\n"${opts.customQuestion.trim()}"`
        : `\nSPEZIFISCHE FRAGE DES NUTZERS (bitte im summary, den Hypothesen und Empfehlungen gezielt beantworten):\n„${opts.customQuestion.trim()}“`
    );
  }
  parts.push(
    isEn
      ? `\nDATASET (JSON):\n${JSON.stringify(payload)}`
      : `\nDATENSATZ (JSON):\n${JSON.stringify(payload)}`
  );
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
export function parseAiCausalityResponse(
  rawText: string,
  locale: Locale = "de"
): AiCausalityReport {
  const isEn = locale === "en";
  const defaultDisclaimer = isEn
    ? "AI-assisted pattern and causality analysis based on your diary data — does not replace medical examination or diagnosis."
    : "KI-gestützte Muster- und Kausalitätsanalyse auf Basis Ihrer Tagebuchdaten – ersetzt keine ärztliche Untersuchung oder Diagnose.";
  const obj = extractJsonObject(rawText);

  if (!obj) {
    return {
      summary:
        rawText.trim().slice(0, 2000) ||
        (isEn
          ? "The AI did not return a structured response."
          : "Die KI hat keine strukturierte Antwort geliefert."),
      dataQuality: {
        rating: "gering",
        note: isEn
          ? "The selected model did not return structured JSON — showing text fallback."
          : "Das gewählte Modell hat kein strukturiertes JSON zurückgegeben – Anzeige als Text-Fallback.",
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
        dataEvidence: asString(
          h.dataEvidence,
          isEn ? "No detailed metrics provided." : "Keine Detailzahlen angegeben."
        ),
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
      isEn
        ? "Analysis completed. See ranked causality hypotheses below."
        : "Auswertung abgeschlossen. Siehe gewichtete Kausalitäts-Hypothesen unten."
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
