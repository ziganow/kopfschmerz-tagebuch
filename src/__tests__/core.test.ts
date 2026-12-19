import React from "react";
import { describe, it, expect } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import {
  checkRateLimit,
  hashSecret,
  resetRateLimit,
  verifySecret,
} from "@/lib/auth";
import {
  classifyMedicationMoh,
  classifyPressure,
  classifyPressureTrend,
  interpretWmoCode,
} from "@/lib/constants";
import { parseOpenMeteoHourly } from "@/lib/weather";
import {
  computeTimelineStats,
  type EnrichedEpisode,
  type TimelineAnalyticsResult,
} from "@/lib/episodes-service";
import { HeadachePdfReport } from "@/lib/pdf-report";
import { encryptSecret, decryptSecret, maskApiKey } from "@/lib/ai-crypto";
import { parseAiCausalityResponse } from "@/lib/ai-agent";
import { applyDoctorSharePermissions } from "@/lib/doctor-permissions";
import {
  buildRegionInfluenceMatrix,
  evaluateProphylaxisPlans,
} from "@/lib/clinical-analytics";

describe("Kopfschmerztagebuch Kernfunktionen", () => {
  it("hasht und verifiziert Passwörter & Arzt-PINs sicher mit scrypt", () => {
    const hash = hashSecret("mein-sicheres-passwort-123");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(verifySecret("mein-sicheres-passwort-123", hash)).toBe(true);
    expect(verifySecret("falsches-passwort", hash)).toBe(false);
  });

  it("begrenzt Login-/PIN-Fehlversuche per Rate-Limiting", () => {
    const key = "test-rate-limit";
    resetRateLimit(key);
    expect(checkRateLimit(key, 3, 60_000)).toBe(true);
    expect(checkRateLimit(key, 3, 60_000)).toBe(true);
    expect(checkRateLimit(key, 3, 60_000)).toBe(true);
    expect(checkRateLimit(key, 3, 60_000)).toBe(false);
  });

  it("klassifiziert Wettercodes und Hoch-/Tiefdruck sowie Drucktendenz korrekt", () => {
    expect(interpretWmoCode(0).condition).toBe("sun");
    expect(interpretWmoCode(63).condition).toBe("rain");
    expect(interpretWmoCode(73).condition).toBe("snow");
    expect(interpretWmoCode(95).condition).toBe("storm");

    expect(classifyPressure(1024).system).toBe("high");
    expect(classifyPressure(1013).system).toBe("normal");
    expect(classifyPressure(998).system).toBe("low");

    expect(classifyPressureTrend(-4.2)).toBe("stark fallend");
    expect(classifyPressureTrend(-1.5)).toBe("fallend");
    expect(classifyPressureTrend(0.3)).toBe("stabil");
    expect(classifyPressureTrend(3.5)).toBe("stark steigend");
  });

  it("parst Open-Meteo Stundenwerte inkl. Luftdruck & Wetterzustand", () => {
    const rows = parseOpenMeteoHourly({
      hourly: {
        time: ["2026-12-13T08:00", "2026-12-13T09:00"],
        temperature_2m: [4.2, 5.1],
        relative_humidity_2m: [80, 78],
        pressure_msl: [1002.5, 999.0],
        precipitation: [1.2, 0.0],
        weather_code: [61, 3],
        wind_speed_10m: [14.0, 12.5],
      },
    });
    expect(rows).toHaveLength(2);
    expect(rows[0].condition).toBe("rain");
    expect(rows[0].pressureHpa).toBe(1002.5);
    expect(rows[1].condition).toBe("cloudy");
  });

  it("berechnet Zeitstrahl-Kennzahlen (7 -> 3 -> 0) und erzeugt einen gültigen Vektor-PDF-Bericht", async () => {
    const now = new Date();
    const startIso = new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString();
    const medIso = new Date(now.getTime() - 2.5 * 60 * 60 * 1000).toISOString();
    const dropIso = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
    const stopIso = new Date(now.getTime() - 1 * 60 * 60 * 1000).toISOString();

    const weatherSnap = {
      id: "w1",
      userId: "u1",
      capturedAt: startIso,
      latitude: 48.14,
      longitude: 11.58,
      elevationM: 519,
      locationLabel: "München",
      temperatureC: 6.5,
      humidityPct: 82,
      pressureHpa: 1001.2,
      pressureDelta3h: -3.4,
      pressureDelta24h: -8.1,
      pressureSystem: "low" as const,
      precipitationMm: 2.1,
      windSpeedKmh: 18,
      weatherCode: 61,
      condition: "rain",
      conditionLabel: "Regen",
      source: "open-meteo",
    };

    const evList = [
      {
        id: "ev1",
        userId: "u1",
        episodeId: "ep1",
        tagId: "t1",
        category: "medication" as const,
        label: "Paracetamol",
        dosage: "1000 mg",
        occurredAt: medIso,
        notes: null,
        createdAt: medIso,
      },
      {
        id: "ev1b",
        userId: "u1",
        episodeId: null,
        tagId: "t1b",
        category: "prophylaxis" as const,
        label: "Magnesium",
        dosage: "400 mg",
        occurredAt: startIso,
        notes: "Tägliche Prophylaxe",
        createdAt: startIso,
      },
      {
        id: "ev2",
        userId: "u1",
        episodeId: "ep1",
        tagId: "t2",
        category: "trigger" as const,
        label: "Schlecht geschlafen",
        dosage: null,
        occurredAt: startIso,
        notes: null,
        createdAt: startIso,
      },
    ];

    const ep: EnrichedEpisode = {
      id: "ep1",
      userId: "u1",
      startedAt: startIso,
      endedAt: stopIso,
      headacheType: "migraine",
      peakIntensity: 7,
      notes: "Pochend nach Wetterwechsel",
      symptomsJson: JSON.stringify(["pulsating", "photophobia", "nausea"]),
      symptoms: ["pulsating", "photophobia", "nausea"],
      impairment: "mild",
      createdAt: startIso,
      updatedAt: stopIso,
      latestIntensity: 0,
      durationMinutes: 120,
      allRegions: ["forehead", "temple_left"],
      regionLevels: { forehead: 7, temple_left: 5 },
      startWeather: weatherSnap,
      events: evList.filter((e) => e.episodeId === "ep1"),
      readings: [
        {
          id: "r1",
          episodeId: "ep1",
          recordedAt: startIso,
          intensity: 7,
          regions: ["forehead", "temple_left"],
          regionLevels: { forehead: 7, temple_left: 5 },
          latitude: 48.14,
          longitude: 11.58,
          elevationM: 519,
          locationLabel: "München",
          weatherSnapshotId: "w1",
          weather: weatherSnap,
        },
        {
          id: "r2",
          episodeId: "ep1",
          recordedAt: dropIso,
          intensity: 3,
          regions: ["forehead"],
          regionLevels: { forehead: 3 },
          latitude: 48.14,
          longitude: 11.58,
          elevationM: 519,
          locationLabel: "München",
          weatherSnapshotId: null,
          weather: null,
        },
        {
          id: "r3",
          episodeId: "ep1",
          recordedAt: stopIso,
          intensity: 0,
          regions: [],
          regionLevels: {},
          latitude: 48.14,
          longitude: 11.58,
          elevationM: 519,
          locationLabel: "München",
          weatherSnapshotId: null,
          weather: null,
        },
      ],
    };

    const fromIso = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const toIso = now.toISOString();
    const stats = computeTimelineStats([ep], evList, fromIso, toIso);
    expect(stats.episodeCount).toBe(1);
    expect(stats.headacheDays).toBe(1);
    // Paracetamol = 1 einfacher Analgetika-Tag; Magnesium (Prophylaxe) zählt NICHT zu MOH-Akutmed.-Tagen!
    expect(stats.medicationDays).toBe(1);
    expect(stats.simpleAnalgesicDays).toBe(1);
    expect(stats.triptanComboDays).toBe(0);
    expect(stats.prophylaxisDays).toBe(1);
    expect(stats.medianDurationMinutes).toBe(120);
    expect(stats.topSymptoms.length).toBe(3);
    expect(stats.monthlyBreakdown.length).toBe(1);
    expect(stats.maxIntensity).toBe(7);
    expect(stats.pressureDistribution.low).toBe(1);
    expect(stats.pressureDistribution.dropping).toBe(1);
    // Neue klinische Korrelationen: 2h-Wirkung (Paracetamol 7 -> 3 -> 0), Tageszeit, Trigger & 7 Wetter-Faktoren
    expect(stats.patternInsights?.signals.length).toBe(7);
    const paraEff = stats.patternInsights?.medicationEfficacy.find(
      (m) => m.label === "Paracetamol"
    );
    expect(paraEff?.evaluatedUses).toBe(1);
    expect(paraEff?.painFree2hPct).toBe(100);
    expect(paraEff?.reliefRatePct).toBe(100);
    expect(
      stats.patternInsights?.timeOfDayDistribution.reduce((a, b) => a + b.count, 0)
    ).toBe(1);
    expect(stats.patternInsights?.triggerCorrelations[0]?.label).toBe(
      "Schlecht geschlafen"
    );

    const analytics: TimelineAnalyticsResult = {
      fromIso,
      toIso,
      episodes: [ep],
      events: evList,
      weatherHourly: [],
      stats,
    };

    const pdfBuf = await renderToBuffer(
      React.createElement(HeadachePdfReport, {
        patientName: "Max Mustermann",
        patientBirthDate: "1985-04-12",
        analytics,
        showWeather: true,
        showMeds: true,
        showTriggers: true,
        isDoctorView: true,
        aiAnalysis: {
          createdAt: stopIso,
          providerLabel: "Ollama (Lokal)",
          model: "qwen3.5:9b",
          fromIso,
          toIso,
          episodeCount: 1,
          customQuestion: "Spielt Regen (Δ <= -2 hPa → Regen) eine Rolle?",
          report: {
            summary: "Hinweis auf Wetterwechsel (Druckabfall ≤ −2 hPa → Attacke).",
            dataQuality: { rating: "gering", note: "Kleine Stichprobe (n = 1)." },
            hypotheses: [
              {
                rank: 1,
                factor: "Luftdruckabfall ≤ -1 hPa (3h)",
                category: "weather",
                probabilityPct: 52,
                evidenceLevel: "schwach",
                direction: "ausloeser",
                dataEvidence: "1/1 Episode bei Druckabfall (-3,4 hPa)",
                reasoning: "Plausibler Zusammenhang, aber kleine Stichprobe.",
                recommendation: "Weitere 10–15 Episoden erfassen.",
              },
            ],
            medicationReview: "Paracetamol 1000 mg senkte NRS von 7 → 3 → 0.",
            clinicalPatternHint: "Pochend mit Lichtscheu & Übelkeit.",
            redFlags: [],
            doctorQuestions: ["Ist bei stärkeren Attacken ein Triptan sinnvoll?"],
            nextTrackingSteps: ["Auslöser auch an schmerzfreien Tagen notieren."],
            disclaimer: "KI-gestützte Musteranalyse – ersetzt keine ärztliche Diagnose.",
          },
        },
      }) as React.ReactElement<React.ComponentProps<typeof import("@react-pdf/renderer").Document>>
    );
    expect(pdfBuf.byteLength).toBeGreaterThan(2500);
    expect(pdfBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("verschlüsselt API-Keys sicher mit AES-256-GCM und maskiert Vorschauen", () => {
    const rawKey = "sk-test-secret-key-9876543210";
    const enc = encryptSecret(rawKey);
    expect(enc.startsWith("enc:v1:")).toBe(true);
    expect(enc).not.toContain(rawKey);
    expect(decryptSecret(enc)).toBe(rawKey);
    expect(decryptSecret("kaputt")).toBeNull();
    expect(maskApiKey(rawKey)).toBe("sk-t…3210");
  });

  it("parst KI-Kausalitätsantworten robust und sortiert strikt nach Wahrscheinlichkeit", () => {
    const wrappedJson = [
      "```json",
      JSON.stringify({
        summary: "Deutlicher Hinweis auf Luftdruckabfall als Hauptauslöser.",
        dataQuality: { rating: "mittel", note: "12 Episoden mit 720 Wetterstunden." },
        hypotheses: [
          {
            rank: 2,
            factor: "Schlafmangel",
            category: "sleep_stress",
            probabilityPct: 35,
            evidenceLevel: "schwach",
            direction: "ausloeser",
            dataEvidence: "3/12 Episoden",
            reasoning: "Nur retrospektiv dokumentiert.",
            recommendation: "Auch an schmerzfreien Tagen erfassen.",
          },
          {
            rank: 1,
            factor: "Luftdruckabfall (3h <= -1 hPa)",
            category: "weather",
            probabilityPct: 78,
            evidenceLevel: "stark",
            direction: "ausloeser",
            dataEvidence: "8/12 Episoden, Risiko 2,4x",
            reasoning: "Konsistent gegen 30-Tage-Basisrate erhöht.",
            recommendation: "Bei fallendem Barometer frühzeitig Gegenmaßnahmen testen.",
          },
        ],
        medicationReview: "Ibuprofen zeigt gute 2h-Linderung, kein MOH-Risiko.",
        clinicalPatternHint: "Einseitiges Pochen mit Lichtscheu – mit Neurologen besprechen.",
        redFlags: [],
        doctorQuestions: ["Ist eine Triptan-Bedarfsmedikation sinnvoll?"],
        nextTrackingSteps: ["Schlafqualität täglich prospektiv eintragen."],
      }),
      "```",
    ].join("\n");

    const parsed = parseAiCausalityResponse(wrappedJson);
    expect(parsed.parseFallback).toBeUndefined();
    expect(parsed.hypotheses).toHaveLength(2);
    expect(parsed.hypotheses[0].factor).toBe("Luftdruckabfall (3h <= -1 hPa)");
    expect(parsed.hypotheses[0].rank).toBe(1);
    expect(parsed.hypotheses[0].probabilityPct).toBe(78);
    expect(parsed.hypotheses[1].factor).toBe("Schlafmangel");
    expect(parsed.hypotheses[1].rank).toBe(2);

    const fallback = parseAiCausalityResponse("Freitext-Antwort ohne JSON");
    expect(fallback.parseFallback).toBe(true);
    expect(fallback.summary).toContain("Freitext-Antwort");
  });

  it("filtert gesperrte persönliche Bereiche pro Arzt-Freigabe strikt serverseitig heraus", () => {
    const nowIso = new Date().toISOString();
    const mockAnalytics: TimelineAnalyticsResult = {
      fromIso: nowIso,
      toIso: nowIso,
      weatherHourly: [],
      episodes: [
        {
          id: "ep1",
          userId: "u1",
          startedAt: nowIso,
          endedAt: nowIso,
          headacheType: "migraine",
          peakIntensity: 6,
          notes: "Sehr persönlicher Streit im Büro",
          symptomsJson: '["pulsating"]',
          symptoms: ["pulsating"],
          impairment: "mild",
          createdAt: nowIso,
          updatedAt: nowIso,
          latestIntensity: 0,
          durationMinutes: 60,
          allRegions: ["forehead"],
          regionLevels: { forehead: 6 },
          startWeather: {
            id: "ws1",
            userId: "u1",
            capturedAt: nowIso,
            latitude: 49.45,
            longitude: 11.08,
            elevationM: 315,
            locationLabel: "Nürnberg",
            temperatureC: 12,
            humidityPct: 70,
            pressureHpa: 1004,
            pressureDelta3h: -2.1,
            pressureDelta24h: -5,
            pressureSystem: "low",
            precipitationMm: 1.2,
            windSpeedKmh: 10,
            weatherCode: 61,
            condition: "rain",
            conditionLabel: "Regen",
            source: "open-meteo",
          },
          readings: [
            {
              id: "r1",
              episodeId: "ep1",
              recordedAt: nowIso,
              intensity: 6,
              regions: ["forehead"],
              regionLevels: { forehead: 6 },
              latitude: 49.45,
              longitude: 11.08,
              elevationM: 315,
              locationLabel: "Nürnberg",
              weatherSnapshotId: "ws1",
              weather: null,
            },
          ],
          events: [
            {
              id: "ev-med",
              userId: "u1",
              episodeId: "ep1",
              tagId: null,
              category: "medication",
              label: "Ibuprofen",
              dosage: "400 mg",
              occurredAt: nowIso,
              notes: "Vertrauliche Med-Notiz",
              createdAt: nowIso,
            },
            {
              id: "ev-nut",
              userId: "u1",
              episodeId: "ep1",
              tagId: null,
              category: "nutrition",
              label: "Alkohol",
              dosage: null,
              occurredAt: nowIso,
              notes: "2 Glas Rotwein",
              createdAt: nowIso,
            },
          ],
        },
      ],
      events: [
        {
          id: "ev-med",
          userId: "u1",
          episodeId: "ep1",
          tagId: null,
          category: "medication",
          label: "Ibuprofen",
          dosage: "400 mg",
          occurredAt: nowIso,
          notes: "Vertrauliche Med-Notiz",
          createdAt: nowIso,
        },
        {
          id: "ev-nut",
          userId: "u1",
          episodeId: "ep1",
          tagId: null,
          category: "nutrition",
          label: "Alkohol",
          dosage: null,
          occurredAt: nowIso,
          notes: "2 Glas Rotwein",
          createdAt: nowIso,
        },
      ],
      stats: {
        rangeDays: 30,
        episodeCount: 1,
        closedEpisodeCount: 1,
        openEpisodeCount: 0,
        headacheDays: 1,
        headacheDaysPer30: 1,
        medicationDays: 1,
        medicationDaysPer30: 1,
        triptanComboDays: 0,
        triptanComboDaysPer30: 0,
        simpleAnalgesicDays: 1,
        simpleAnalgesicDaysPer30: 1,
        prophylaxisDays: 0,
        mohRisk: "none",
        avgPeakIntensity: 6,
        maxIntensity: 6,
        avgDurationMinutes: 60,
        medianDurationMinutes: 60,
        regionCounts: [{ regionId: "forehead", label: "Stirn", count: 1, avgLevel: 6, maxLevel: 6 }],
        topSymptoms: [],
        impairmentCounts: { none: 0, mild: 1, severe: 0, unspecified: 0 },
        topMedications: [{ label: "Ibuprofen", count: 1, mohClass: "simple_analgesic" }],
        topProphylaxis: [],
        topReliefs: [],
        topTriggersAndNutrition: [{ label: "Alkohol", category: "nutrition", count: 1 }],
        monthlyBreakdown: [],
        pressureDistribution: { high: 0, normal: 0, low: 1, dropping: 1 },
        conditionDistribution: [],
        elevationStats: { minM: 315, avgM: 315, maxM: 315, sampleCount: 1, bands: [] },
      },
    };

    const sanitized = applyDoctorSharePermissions(mockAnalytics, {
      allowAiAnalysis: false,
      allowNutritionAndTriggers: false,
      allowLocationAndGeo: false,
      allowPersonalNotes: false,
      allowBirthDate: false,
    });

    // Standarddaten bleiben erhalten:
    expect(sanitized.episodes).toHaveLength(1);
    expect(sanitized.episodes[0].peakIntensity).toBe(6);
    expect(sanitized.episodes[0].events).toHaveLength(1);
    expect(sanitized.episodes[0].events[0].label).toBe("Ibuprofen");
    expect(sanitized.episodes[0].readings[0].elevationM).toBe(315);

    // Gesperrte persönliche Daten sind strikt entfernt:
    expect(sanitized.episodes[0].notes).toBeNull();
    expect(sanitized.episodes[0].events[0].notes).toBeNull();
    expect(sanitized.events.some((e) => e.category === "nutrition")).toBe(false);
    expect(sanitized.stats.topTriggersAndNutrition).toHaveLength(0);
    expect(sanitized.episodes[0].readings[0].latitude).toBeNull();
    expect(sanitized.episodes[0].readings[0].longitude).toBeNull();
    expect(sanitized.episodes[0].readings[0].locationLabel).toBeNull();
    expect(sanitized.episodes[0].startWeather?.locationLabel).toBeNull();
  });

  it("wertet Aimovig-Prophylaxe (50%-Responder & Wearing-Off) sowie Schmerzbereich×Einfluss-Matrix korrekt aus", () => {
    const baseMs = Date.UTC(2026, 6, 1, 10, 0, 0);
    const dayMs = 86_400_000;
    const planStartIso = new Date(baseMs).toISOString();

    const makeEp = (
      id: string,
      dayOffset: number,
      headacheType: "headache" | "migraine" | "migraine_aura" | "cluster",
      region: string,
      condition: string
    ): EnrichedEpisode => {
      const startIso = new Date(baseMs + dayOffset * dayMs).toISOString();
      const endIso = new Date(baseMs + dayOffset * dayMs + 2 * 3600_000).toISOString();
      return {
        id,
        userId: "u1",
        startedAt: startIso,
        endedAt: endIso,
        headacheType,
        peakIntensity: headacheType === "migraine" ? 7 : 4,
        notes: null,
        symptomsJson: "[]",
        symptoms: [],
        impairment: "mild",
        createdAt: startIso,
        updatedAt: endIso,
        latestIntensity: 0,
        durationMinutes: 120,
        allRegions: [region],
        regionLevels: { [region]: headacheType === "migraine" ? 7 : 4 },
        startWeather: {
          id: `w-${id}`,
          userId: "u1",
          capturedAt: startIso,
          latitude: 49.45,
          longitude: 11.08,
          elevationM: 520,
          locationLabel: "München",
          temperatureC: 14,
          humidityPct: 82,
          pressureHpa: condition === "rain" ? 1001 : 1016,
          pressureDelta3h: condition === "rain" ? -2.5 : 0.2,
          pressureDelta24h: condition === "rain" ? -7 : 0.5,
          pressureSystem: condition === "rain" ? "low" : "normal",
          precipitationMm: condition === "rain" ? 2.4 : 0,
          windSpeedKmh: 12,
          weatherCode: condition === "rain" ? 61 : 0,
          condition,
          conditionLabel: condition === "rain" ? "Regen" : "Sonnig",
          source: "open-meteo",
        },
        readings: [],
        events: [],
      };
    };

    // 10 Migräne-Episoden in den 60 Tagen VOR Aimovig (5/30 T.)
    // 4 Migräne-Episoden in den 84 Tagen UNTER Aimovig (~1.4/30 T. => >50% Reduktion!), davon 3 in Woche 4 (Wearing-Off)
    const eps: EnrichedEpisode[] = [
      ...[-55, -49, -43, -37, -31, -25, -19, -13, -7, -2].map((d, i) =>
        makeEp(`pre-${i}`, d, "migraine", "temple_right", "rain")
      ),
      makeEp("post-early", 5, "migraine", "temple_right", "rain"),
      makeEp("post-wo-1", 24, "migraine", "temple_right", "rain"),
      makeEp("post-wo-2", 52, "migraine", "eye_right", "rain"),
      makeEp("post-wo-3", 80, "migraine", "temple_right", "sun"),
      makeEp("post-norm", 12, "headache", "forehead", "sun"),
    ];

    const fromIso = new Date(baseMs - 60 * dayMs).toISOString();
    const toIso = new Date(baseMs + 85 * dayMs).toISOString();
    const stats = computeTimelineStats(eps, [], fromIso, toIso);

    expect(stats.typeBreakdown?.migraineAll.episodes).toBe(14);
    expect(stats.typeBreakdown?.headache.episodes).toBe(1);
    expect(stats.typeBreakdown?.cluster.episodes).toBe(0);

    const matrix = buildRegionInfluenceMatrix(eps, [], []);
    expect(matrix.regions[0].regionId).toBe("temple_right");
    expect(matrix.groups.weather.cells["temple_right"]?.["rain_storm"]?.count).toBeGreaterThanOrEqual(11);
    expect(matrix.groups.typeAndAltitude.cells["forehead"]?.["headache"]?.count).toBe(1);

    const prophAnalytics = evaluateProphylaxisPlans(
      [
        {
          id: "plan-aimovig",
          userId: "u1",
          name: "Aimovig (Erenumab)",
          category: "cgrp_injection",
          dosage: "70 mg",
          intervalDays: 28,
          intervalLabel: "alle 28 Tage",
          startedAt: planStartIso,
          endedAt: null,
          notes: null,
          createdAt: planStartIso,
          updatedAt: planStartIso,
        },
      ],
      [
        { id: "d1", planId: "plan-aimovig", userId: "u1", takenAt: new Date(baseMs).toISOString(), dosage: "70 mg", injectionSite: "Oberschenkel links", notes: null, createdAt: planStartIso },
        { id: "d2", planId: "plan-aimovig", userId: "u1", takenAt: new Date(baseMs + 28 * dayMs).toISOString(), dosage: "70 mg", injectionSite: "Oberschenkel rechts", notes: null, createdAt: planStartIso },
        { id: "d3", planId: "plan-aimovig", userId: "u1", takenAt: new Date(baseMs + 56 * dayMs).toISOString(), dosage: "70 mg", injectionSite: "Bauch links", notes: null, createdAt: planStartIso },
      ],
      eps,
      fromIso,
      toIso
    );

    expect(prophAnalytics).toHaveLength(1);
    expect(prophAnalytics[0].efficacy.isResponder50).toBe(true);
    expect(prophAnalytics[0].efficacy.migraineReductionPct).toBeGreaterThanOrEqual(50);
    expect(prophAnalytics[0].wearingOff?.detected).toBe(true);
  });

  it("wertet Medizinisches Cannabis & CBD-Öl als Schmerzreduktion (2h-Wirkung) ohne falsche NSAR-MOH-Zählung", () => {
    expect(classifyMedicationMoh("Medizinisches Cannabis (THC/CBD)", "medication")).toBe("non_moh");
    expect(classifyMedicationMoh("CBD-Öl", "medication")).toBe("non_moh");
    expect(classifyMedicationMoh("Dronabinol", "medication")).toBe("non_moh");
    expect(classifyMedicationMoh("Ibuprofen", "medication")).toBe("simple_analgesic");

    const startMs = Date.UTC(2026, 10, 10, 14, 0, 0);
    const startIso = new Date(startMs).toISOString();
    const cannabisIso = new Date(startMs + 20 * 60_000).toISOString();
    const afterIso = new Date(startMs + 95 * 60_000).toISOString();
    const endIso = new Date(startMs + 150 * 60_000).toISOString();

    const ev = {
      id: "ev-cann",
      userId: "u1",
      episodeId: "ep-cann",
      tagId: "t-cann",
      category: "relief" as const,
      label: "Medizinisches Cannabis (THC/CBD)",
      dosage: "5 mg / 2 Züge",
      occurredAt: cannabisIso,
      notes: null,
      createdAt: cannabisIso,
    };

    const ep: EnrichedEpisode = {
      id: "ep-cann",
      userId: "u1",
      startedAt: startIso,
      endedAt: endIso,
      headacheType: "migraine",
      peakIntensity: 8,
      notes: null,
      symptomsJson: "[]",
      symptoms: [],
      impairment: "severe",
      createdAt: startIso,
      updatedAt: endIso,
      latestIntensity: 0,
      durationMinutes: 150,
      allRegions: ["temple_right"],
      regionLevels: { temple_right: 8 },
      startWeather: null,
      events: [ev],
      readings: [
        {
          id: "rc1",
          episodeId: "ep-cann",
          recordedAt: startIso,
          intensity: 8,
          regions: ["temple_right"],
          regionLevels: { temple_right: 8 },
          latitude: null,
          longitude: null,
          elevationM: null,
          locationLabel: null,
          weatherSnapshotId: null,
          weather: null,
        },
        {
          id: "rc2",
          episodeId: "ep-cann",
          recordedAt: afterIso,
          intensity: 3,
          regions: ["temple_right"],
          regionLevels: { temple_right: 3 },
          latitude: null,
          longitude: null,
          elevationM: null,
          locationLabel: null,
          weatherSnapshotId: null,
          weather: null,
        },
        {
          id: "rc3",
          episodeId: "ep-cann",
          recordedAt: endIso,
          intensity: 0,
          regions: [],
          regionLevels: {},
          latitude: null,
          longitude: null,
          elevationM: null,
          locationLabel: null,
          weatherSnapshotId: null,
          weather: null,
        },
      ],
    };

    const stats = computeTimelineStats([ep], [ev], startIso, endIso);
    expect(stats.medicationDays).toBe(0);
    const cannEff = stats.patternInsights?.medicationEfficacy.find(
      (m) => m.label === "Medizinisches Cannabis (THC/CBD)"
    );
    expect(cannEff?.evaluatedUses).toBe(1);
    expect(cannEff?.avgDeltaNrs).toBe(-8);
    expect(cannEff?.reliefRatePct).toBe(100);
    expect(cannEff?.painFree2hPct).toBe(100);
  });
});
