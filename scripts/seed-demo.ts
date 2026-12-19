import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, seedDefaultTagsForUser } from "../src/db";
import {
  activityLogs,
  aiReports,
  contextEvents,
  doctorShares,
  episodes,
  painReadings,
  prophylaxisDoses,
  prophylaxisPlans,
  tags,
  users,
  weatherHourly,
  weatherSnapshots,
} from "../src/db/schema";
import { hashSecret } from "../src/lib/auth";
import { classifyPressure, interpretWmoCode } from "../src/lib/constants";

// Deterministischer PRNG (Mulberry32) für exakt reproduzierbare statistische Muster
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface LocationSpec {
  id: "spain" | "munich" | "leverkusen" | "nuremberg";
  label: string;
  lat: number;
  lon: number;
  baseElevationM: number;
  rainProb: number;
  dryHeadacheProb: number;
  baseNrsMin: number;
  baseNrsMax: number;
  tempOffsetC: number;
}

const LOCATIONS: Record<LocationSpec["id"], LocationSpec> = {
  spain: {
    id: "spain",
    label: "Mar de Pulpí, Spanien",
    lat: 37.3675,
    lon: -1.6625,
    baseElevationM: 18,
    rainProb: 0.08,
    dryHeadacheProb: 0.07,
    baseNrsMin: 2,
    baseNrsMax: 5,
    tempOffsetC: 9,
  },
  leverkusen: {
    id: "leverkusen",
    label: "Leverkusen",
    lat: 51.0459,
    lon: 7.0192,
    baseElevationM: 62,
    rainProb: 0.22,
    dryHeadacheProb: 0.09,
    baseNrsMin: 3,
    baseNrsMax: 5,
    tempOffsetC: 1,
  },
  nuremberg: {
    id: "nuremberg",
    label: "Nürnberg",
    // Vollständig per user_id isoliert – reguläre Nürnberg-Koordinaten möglich
    lat: 49.4521,
    lon: 11.0767,
    baseElevationM: 315,
    rainProb: 0.19,
    dryHeadacheProb: 0.155,
    baseNrsMin: 4,
    baseNrsMax: 7,
    tempOffsetC: 0,
  },
  munich: {
    id: "munich",
    label: "München",
    lat: 48.1351,
    lon: 11.582,
    baseElevationM: 545,
    rainProb: 0.21,
    // Deutlich erhöhte Basiswahrscheinlichkeit (+~30% Effekt durch höhere Lage ü. NN)
    dryHeadacheProb: 0.39,
    baseNrsMin: 6,
    baseNrsMax: 9,
    tempOffsetC: -1,
  },
};

const REGION_PROFILES: Array<{
  regions: string[];
  symptoms: string[];
  noteRain: string;
  noteAlt: string;
  noteGeneral: string;
}> = [
  {
    regions: ["forehead", "temple_left", "temple_right"],
    symptoms: ["pressing", "photophobia"],
    noteRain: "Drückend in Stirn und Schläfen kurz vor einsetzendem Regen.",
    noteAlt: "Spürbarer Druck bei Höhenlage und Wetterwechsel.",
    noteGeneral: "Beidseitiger Stirn- und Schläfendruck über den Tag.",
  },
  {
    regions: ["temple_right", "eye_right"],
    symptoms: ["pulsating", "photophobia", "nausea"],
    noteRain: "Einseitiges Pochen rechts mit Lichtempfindlichkeit bei Tiefdruckfront.",
    noteAlt: "Starke pulsierende Attacke rechts in München (Höhenlage).",
    noteGeneral: "Einseitige Schläfen- und Augenschmerzen rechts.",
  },
  {
    regions: ["temple_left", "eye_left", "forehead"],
    symptoms: ["pulsating", "phonophobia", "photophobia"],
    noteRain: "Pochend links und hinter dem Auge – Barometer fiel deutlich vor Regen.",
    noteAlt: "Starker Druck links bei höherer Lage über NN.",
    noteGeneral: "Pochende Schmerzen linke Schläfe/Stirn.",
  },
  {
    regions: ["occiput_left", "occiput_right", "neck"],
    symptoms: ["pressing", "neck_stiffness"],
    noteRain: "Dumpfer Hinterkopf- und Nackenschmerz beim Heranziehen der Regenfront.",
    noteAlt: "Ziehender Hinterkopfschmerz und Nackenverspannung in München.",
    noteGeneral: "Spannung vom Nacken in den Hinterkopf ziehend.",
  },
  {
    regions: ["sinus", "forehead"],
    symptoms: ["pressing", "activity_worsening"],
    noteRain: "Starkes Druckgefühl über Stirn und Nebenhöhlen vor dem Regen.",
    noteAlt: "Druckgefühl Stirn/Nebenhöhlen auf höherem Niveau.",
    noteGeneral: "Dumpfer Druck im Stirn- und Gesichtsbereich.",
  },
  {
    regions: ["crown", "occiput_base", "forehead"],
    symptoms: ["pressing", "fatigue"],
    noteRain: "Diffuser Scheitel- und Hinterkopfdruck bei feuchter Regenfront.",
    noteAlt: "Starker diffuser Kopfdruck in Höhenlage.",
    noteGeneral: "Erschöpfung und dumpfer Druck am Oberkopf.",
  },
];

function buildTravelSchedule(totalDays: number): LocationSpec["id"][] {
  const days: LocationSpec["id"][] = new Array(totalDays).fill("nuremberg");

  const placeTrip = (
    startDay: number,
    lengthDays: number,
    loc: LocationSpec["id"]
  ) => {
    for (let i = 0; i < lengthDays; i++) {
      const idx = startDay + i;
      if (idx >= 0 && idx < totalDays - 5) {
        days[idx] = loc;
      }
    }
  };

  // 6× Spanien / Mar de Pulpí (je ~7 Tage, 3 pro Jahr)
  const spainStarts = [35, 160, 290, 405, 535, 655];
  for (const s of spainStarts) placeTrip(s, 7, "spain");

  // 4× München (je ~7 Tage, 2 pro Jahr)
  const munichStarts = [85, 240, 455, 610];
  for (const s of munichStarts) placeTrip(s, 7, "munich");

  // 6× Leverkusen (je ~5 Tage, 3 pro Jahr)
  const levStarts = [15, 125, 210, 355, 495, 688];
  for (const s of levStarts) placeTrip(s, 5, "leverkusen");

  return days;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

async function seedDemo() {
  const rng = createRng(20261214);
  const db = await getDb();

  console.log("Starte Seed für Demo-Benutzer (demo / demo_01)...");

  // 1. Bestehenden demo-Benutzer (falls vorhanden) isoliert bereinigen – andere Nutzer bleiben 100% unberührt!
  const [existingDemo] = await db
    .select()
    .from(users)
    .where(eq(users.username, "demo"))
    .limit(1);

  let demoUserId: string;
  const now = new Date();
  const nowIso = now.toISOString();

  if (existingDemo) {
    demoUserId = existingDemo.id;
    console.log(`Bereinige bestehende Daten für Demo-Benutzer (${demoUserId})...`);
    await db.delete(episodes).where(eq(episodes.userId, demoUserId));
    await db.delete(prophylaxisDoses).where(eq(prophylaxisDoses.userId, demoUserId));
    await db.delete(prophylaxisPlans).where(eq(prophylaxisPlans.userId, demoUserId));
    await db.delete(weatherSnapshots).where(eq(weatherSnapshots.userId, demoUserId));
    await db.delete(weatherHourly).where(eq(weatherHourly.userId, demoUserId));
    await db.delete(contextEvents).where(eq(contextEvents.userId, demoUserId));
    await db.delete(tags).where(eq(tags.userId, demoUserId));
    await db.delete(aiReports).where(eq(aiReports.userId, demoUserId));
    await db.delete(doctorShares).where(eq(doctorShares.userId, demoUserId));
    await db.delete(activityLogs).where(eq(activityLogs.ownerUserId, demoUserId));
    await db
      .update(users)
      .set({
        displayName: "Demo Patient",
        passwordHash: hashSecret("demo_01"),
        defaultLat: LOCATIONS.nuremberg.lat,
        defaultLon: LOCATIONS.nuremberg.lon,
        defaultLocationName: LOCATIONS.nuremberg.label,
        birthDate: "1984-06-15",
      })
      .where(eq(users.id, demoUserId));
  } else {
    demoUserId = crypto.randomUUID();
    await db.insert(users).values({
      id: demoUserId,
      username: "demo",
      displayName: "Demo Patient",
      passwordHash: hashSecret("demo_01"),
      role: "patient",
      defaultLat: LOCATIONS.nuremberg.lat,
      defaultLon: LOCATIONS.nuremberg.lon,
      defaultLocationName: LOCATIONS.nuremberg.label,
      birthDate: "1984-06-15",
      preferencesJson: JSON.stringify({
        timeline: {
          rangeMode: "preset",
          days: 90,
          showWeather: true,
          showMeds: true,
          showTriggers: true,
          altitudeChartMode: "line",
          patternHeatmapMode: "tracks",
        },
        historyMode: "diary",
        diarySubView: "month",
      }),
      createdAt: nowIso,
    });
  }

  // Nutzereigenen Wetter-Cache für Demo neu aufbauen
  await db.delete(weatherHourly).where(eq(weatherHourly.userId, demoUserId));

  await seedDefaultTagsForUser(demoUserId);
  const demoTags = await db.select().from(tags).where(eq(tags.userId, demoUserId));
  const tagByName = new Map(demoTags.map((t) => [t.name, t]));
  const tagUsageCounts = new Map<string, { count: number; lastUsedAt: string }>();

  const bumpTag = (tagName: string, usedAt: string) => {
    const t = tagByName.get(tagName);
    if (!t) return null;
    const prev = tagUsageCounts.get(t.id);
    tagUsageCounts.set(t.id, {
      count: (prev?.count ?? 0) + 1,
      lastUsedAt: !prev || usedAt > prev.lastUsedAt ? usedAt : prev.lastUsedAt,
    });
    return t;
  };

  // 2. 730 Tage (2 Jahre rückwärts ab heute) simulieren
  const TOTAL_DAYS = 730;
  const travelDays = buildTravelSchedule(TOTAL_DAYS);

  // Starttag auf 00:00 UTC vor 730 Tagen
  const endDayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0)
  );
  const startDayUtc = new Date(
    endDayUtc.getTime() - (TOTAL_DAYS - 1) * 24 * 60 * 60 * 1000
  );

  // Pro Tag festlegen, ob Regen ansteht (mit realistischer Clusterung, aber klar ~19% insgesamt)
  const dayRainEvent: Array<{
    hasRain: boolean;
    rainStartHour: number;
    loc: LocationSpec;
  }> = [];

  for (let d = 0; d < TOTAL_DAYS; d++) {
    const loc = LOCATIONS[travelDays[d]];
    const hasRain = rng() < loc.rainProb;
    const rainStartHour = 8 + Math.floor(rng() * 12); // 08:00–19:00 UTC
    dayRainEvent.push({ hasRain, rainStartHour, loc });
  }

  // 3. Stündliches Wetter (weather_hourly) für Demo-Nürnberg (49.43 / 11.09) erzeugen
  const hourlyRows: Array<typeof weatherHourly.$inferInsert> = [];
  const dayHourWeatherLookup = new Map<
    string,
    {
      tempC: number;
      humidityPct: number;
      pressureHpa: number;
      delta3h: number;
      delta24h: number;
      precipMm: number;
      weatherCode: number;
      condition: string;
      conditionLabel: string;
    }
  >();

  let prevPressures: number[] = [];
  for (let d = 0; d < TOTAL_DAYS; d++) {
    const dayDate = new Date(startDayUtc.getTime() + d * 24 * 60 * 60 * 1000);
    const { hasRain, rainStartHour, loc } = dayRainEvent[d];
    const dayOfYear = Math.floor(
      (dayDate.getTime() - Date.UTC(dayDate.getUTCFullYear(), 0, 1)) /
        (24 * 60 * 60 * 1000)
    );
    const seasonalTemp = 10 + 10 * Math.sin(((dayOfYear - 105) / 365) * Math.PI * 2);

    // Tages-Basisdruck
    const dryBaseP = 1015 + Math.sin(d * 0.23) * 6 + (rng() - 0.5) * 4;

    for (let h = 0; h < 24; h++) {
      const hourDate = new Date(dayDate.getTime() + h * 60 * 60 * 1000);
      if (hourDate.getTime() > now.getTime()) break;

      const hourIso = hourDate.toISOString();
      const diurnalTemp = -3.5 * Math.cos(((h - 4) / 24) * Math.PI * 2);

      let pressureHpa = dryBaseP + Math.sin(h * 0.26) * 0.7;
      let humidityPct = 56 + (rng() - 0.5) * 14;
      let precipMm = 0;
      let weatherCode = rng() < 0.55 ? 0 : rng() < 0.8 ? 2 : 3;

      if (hasRain) {
        const hrsToRain = rainStartHour - h;
        if (hrsToRain > 0 && hrsToRain <= 8) {
          // Anstehender Regen: deutlicher Druckabfall vor dem Regen!
          const progress = (8 - hrsToRain) / 8;
          pressureHpa = 1016 - progress * 13.5 + (rng() - 0.5) * 0.8;
          humidityPct = 66 + progress * 22;
          weatherCode = hrsToRain <= 2 ? 51 : 3;
          precipMm = hrsToRain <= 1 ? 0.5 : 0;
        } else if (hrsToRain <= 0 && hrsToRain >= -6) {
          // Aktiver Regen
          pressureHpa = 1001.5 + Math.abs(hrsToRain) * 0.6 + (rng() - 0.5) * 1.2;
          humidityPct = 86 + rng() * 9;
          precipMm = Number((1.4 + rng() * 3.8).toFixed(1));
          weatherCode = precipMm > 3.5 ? 63 : 61;
        } else if (hrsToRain < -6) {
          // Abklingend
          pressureHpa = 1006 + Math.min(8, Math.abs(hrsToRain + 6) * 1.1);
          humidityPct = 74 + (rng() - 0.5) * 8;
          weatherCode = 2;
        }
      }

      pressureHpa = Number(pressureHpa.toFixed(1));
      humidityPct = Math.round(clamp(humidityPct, 32, 98));
      const tempC = Number(
        (seasonalTemp + diurnalTemp + loc.tempOffsetC + (hasRain ? -1.8 : 0.8)).toFixed(1)
      );
      const wmo = interpretWmoCode(weatherCode);

      const p3h = prevPressures.length >= 3 ? prevPressures[prevPressures.length - 3] : pressureHpa;
      const p24h = prevPressures.length >= 24 ? prevPressures[prevPressures.length - 24] : pressureHpa;
      const delta3h = Number((pressureHpa - p3h).toFixed(1));
      const delta24h = Number((pressureHpa - p24h).toFixed(1));
      prevPressures.push(pressureHpa);
      if (prevPressures.length > 30) prevPressures.shift();

      dayHourWeatherLookup.set(`${d}:${h}`, {
        tempC,
        humidityPct,
        pressureHpa,
        delta3h,
        delta24h,
        precipMm,
        weatherCode,
        condition: wmo.condition,
        conditionLabel: wmo.label,
      });

      hourlyRows.push({
        id: crypto.randomUUID(),
        userId: demoUserId,
        latKey: LOCATIONS.nuremberg.lat.toFixed(2),
        lonKey: LOCATIONS.nuremberg.lon.toFixed(2),
        hourIso,
        temperatureC: tempC,
        humidityPct,
        pressureHpa,
        precipitationMm: precipMm,
        weatherCode,
        condition: wmo.condition,
        conditionLabel: wmo.label,
      });
    }
  }

  console.log(`Speichere ${hourlyRows.length} nutzerisolierte stündliche Wetterzeilen (user_id=${demoUserId})...`);
  for (let i = 0; i < hourlyRows.length; i += 500) {
    await db
      .insert(weatherHourly)
      .values(hourlyRows.slice(i, i + 500))
      .onConflictDoNothing();
  }

  // 3b. Langzeit-Prophylaxe für Demo anlegen: Aimovig (Erenumab) 70 mg alle 28 Tage (Start vor 365 Tagen)
  const AIMOVIG_START_DAY = 365;
  const aimovigStartDate = new Date(
    startDayUtc.getTime() + AIMOVIG_START_DAY * 24 * 60 * 60 * 1000 + 9 * 60 * 60 * 1000
  );
  const aimovigPlanId = crypto.randomUUID();
  const injectionSites = [
    "Oberschenkel links",
    "Oberschenkel rechts",
    "Bauch links",
    "Bauch rechts",
  ];
  const aimovigDoseDays: number[] = [];
  const aimovigDoseRows: Array<typeof prophylaxisDoses.$inferInsert> = [];
  for (let dayIdx = AIMOVIG_START_DAY; dayIdx < TOTAL_DAYS; dayIdx += 28) {
    const doseDate = new Date(
      startDayUtc.getTime() + dayIdx * 24 * 60 * 60 * 1000 + 9 * 60 * 60 * 1000
    );
    if (doseDate.getTime() > now.getTime()) break;
    aimovigDoseDays.push(dayIdx);
    const doseIso = doseDate.toISOString();
    aimovigDoseRows.push({
      id: crypto.randomUUID(),
      planId: aimovigPlanId,
      userId: demoUserId,
      takenAt: doseIso,
      dosage: "70 mg",
      injectionSite: injectionSites[aimovigDoseRows.length % injectionSites.length],
      notes:
        aimovigDoseRows.length === 0
          ? "Erstgabe Aimovig 70 mg Fertigpen – gut vertragen."
          : null,
      createdAt: doseIso,
    });
  }

  await db.insert(prophylaxisPlans).values({
    id: aimovigPlanId,
    userId: demoUserId,
    name: "Aimovig (Erenumab)",
    category: "cgrp_injection",
    dosage: "70 mg",
    intervalDays: 28,
    intervalLabel: "alle 28 Tage",
    startedAt: aimovigStartDate.toISOString().slice(0, 10),
    endedAt: null,
    notes: "Monatliche CGRP-Antikörper-Spritze (Fertigpen) zur Migräne-Prophylaxe.",
    createdAt: aimovigStartDate.toISOString(),
    updatedAt: nowIso,
  });
  if (aimovigDoseRows.length > 0) {
    await db.insert(prophylaxisDoses).values(aimovigDoseRows);
  }

  // 4. Episoden, Messpunkte, Wetter-Snapshots und Ereignisse für alle 730 Tage erzeugen
  const epInserts: Array<typeof episodes.$inferInsert> = [];
  const snapInserts: Array<typeof weatherSnapshots.$inferInsert> = [];
  const readingInserts: Array<typeof painReadings.$inferInsert> = [];
  const eventInserts: Array<typeof contextEvents.$inferInsert> = [];

  let rainDaysCount = 0;
  let rainHeadacheCount = 0;
  let dryDaysCount = 0;
  let dryHeadacheCount = 0;
  let migraineEpisodesCount = 0;
  let normalHeadacheEpisodesCount = 0;
  let clusterEpisodesCount = 0;
  const locStats: Record<string, { days: number; attacks: number; nrsSum: number }> = {
    spain: { days: 0, attacks: 0, nrsSum: 0 },
    leverkusen: { days: 0, attacks: 0, nrsSum: 0 },
    nuremberg: { days: 0, attacks: 0, nrsSum: 0 },
    munich: { days: 0, attacks: 0, nrsSum: 0 },
  };

  const monthMedCount = new Map<string, number>();

  for (let d = 0; d < TOTAL_DAYS; d++) {
    const dayDate = new Date(startDayUtc.getTime() + d * 24 * 60 * 60 * 1000);
    const { hasRain, rainStartHour, loc } = dayRainEvent[d];
    locStats[loc.id].days += 1;

    let hasHeadache = false;
    let causeKind: "rain" | "altitude" | "general" = "general";

    const isUnderAimovig = d >= AIMOVIG_START_DAY;
    const daysSinceLastShot = isUnderAimovig ? (d - AIMOVIG_START_DAY) % 28 : -1;
    const isWearingOffWindow = isUnderAimovig && daysSinceLastShot >= 21;

    if (hasRain) {
      rainDaysCount += 1;
      // 90% Kopfschmerz-Wahrscheinlichkeit bei anstehendem Regen!
      if (rng() < 0.9) {
        hasHeadache = true;
        causeKind = "rain";
        rainHeadacheCount += 1;
      }
    } else {
      dryDaysCount += 1;
      // Höhenabhängige Zusatzwahrscheinlichkeit (München ~39%, Nürnberg ~15.5%, Tiefland ~7-9%)
      // In Jahr 2 unter Aimovig etwas weniger trockene Migräne-Tage in Woche 1–3, leicht erhöht in Wearing-Off Woche 4
      let dryProb = loc.dryHeadacheProb;
      if (isUnderAimovig) {
        dryProb = isWearingOffWindow ? loc.dryHeadacheProb * 1.45 : loc.dryHeadacheProb * 0.62;
      }
      if (rng() < dryProb) {
        hasHeadache = true;
        causeKind = loc.id === "munich" ? "altitude" : "general";
        dryHeadacheCount += 1;
      }
    }

    // Prospektive Tageseinträge auch an schmerzfreien Tagen (für realistischen Bias-Check!)
    if (!hasHeadache && rng() < 0.24) {
      const standHour = 8 + Math.floor(rng() * 12);
      const standDate = new Date(dayDate.getTime() + standHour * 60 * 60 * 1000);
      if (standDate.getTime() < now.getTime()) {
        const standIso = standDate.toISOString();
        const pool = [
          { name: "Magnesium", cat: "prophylaxis" as const, dosage: "400 mg" },
          { name: "Stress", cat: "trigger" as const, dosage: null },
          { name: "Schlecht geschlafen", cat: "trigger" as const, dosage: null },
          { name: "Kaffee / Koffein", cat: "nutrition" as const, dosage: null },
          { name: "Alkohol", cat: "nutrition" as const, dosage: null },
          { name: "Wenig getrunken", cat: "nutrition" as const, dosage: null },
        ];
        const pick = pool[Math.floor(rng() * pool.length)];
        const tag = bumpTag(pick.name, standIso);
        eventInserts.push({
          id: crypto.randomUUID(),
          userId: demoUserId,
          episodeId: null,
          tagId: tag?.id ?? null,
          category: pick.cat,
          label: pick.name,
          dosage: pick.dosage,
          occurredAt: standIso,
          notes: null,
          createdAt: standIso,
        });
      }
    }

    if (!hasHeadache) continue;

    // Startzeit: bei anstehendem Regen genau 0–1 Std. um den Regeneintritt herum
    const startHour =
      causeKind === "rain"
        ? clamp(rainStartHour - (rng() < 0.5 ? 0 : 1), 6, 22)
        : 7 + Math.floor(rng() * 14);
    const startMin = Math.floor(rng() * 60);
    const startDate = new Date(
      dayDate.getTime() + startHour * 60 * 60 * 1000 + startMin * 60 * 1000
    );
    if (startDate.getTime() > now.getTime() - 2 * 60 * 60 * 1000) continue;

    const weatherLookup = dayHourWeatherLookup.get(`${d}:${startHour}`);
    const jitterLat = Number((loc.lat + (rng() - 0.5) * 0.015).toFixed(4));
    const jitterLon = Number((loc.lon + (rng() - 0.5) * 0.015).toFixed(4));
    const elevM = Math.round(loc.baseElevationM + (rng() - 0.5) * 24);

    // Schmerzstärke: steigt deutlich mit Höhe ü. NN + extra stark bei Regenfront
    let peakNrs =
      loc.baseNrsMin +
      Math.floor(rng() * (loc.baseNrsMax - loc.baseNrsMin + 1));
    if (causeKind === "rain") {
      peakNrs = clamp(peakNrs + (rng() < 0.6 ? 1 : 0), 3, 9);
    }
    if (loc.id === "munich") {
      peakNrs = clamp(peakNrs + (rng() < 0.5 ? 1 : 0), 6, 10);
    }
    if (loc.id === "spain" && causeKind !== "rain") {
      peakNrs = clamp(peakNrs, 2, 4);
    }

    locStats[loc.id].attacks += 1;
    locStats[loc.id].nrsSum += peakNrs;

    const startNrs = clamp(peakNrs - (rng() < 0.45 ? 1 : 0), 1, 10);
    const durationMin = 90 + Math.floor(rng() * 240); // 1,5 – 5,5 Std.
    const endDate = new Date(startDate.getTime() + durationMin * 60 * 1000);
    const safeEndDate = endDate.getTime() > now.getTime() ? now : endDate;

    // Realistische Kopfschmerzart-Zuweisung (Migräne vs. Normaler Kopfschmerz vs. Cluster)
    // Unter Aimovig (Jahr 2) sinken Migräne-Attacken deutlich (~55% MMD-Reduktion), in Woche 4 (Wearing-Off) etwas mehr Migräne-Durchbrüche!
    let headacheType: "headache" | "migraine" | "migraine_aura" | "cluster" = "headache";
    const migraineShare = !isUnderAimovig
      ? 0.62
      : isWearingOffWindow
      ? 0.56
      : 0.22;

    const typeRoll = rng();
    if (peakNrs >= 8 && causeKind !== "rain" && rng() < 0.08) {
      headacheType = "cluster";
      clusterEpisodesCount += 1;
    } else if (typeRoll < migraineShare) {
      headacheType = peakNrs >= 7 && rng() < 0.24 ? "migraine_aura" : "migraine";
      migraineEpisodesCount += 1;
    } else {
      headacheType = "headache";
      normalHeadacheEpisodesCount += 1;
    }

    // Passendes Regionen-Profil zur Kopfschmerzart wählen (für realistische Schmerzbereich×Einfluss-Heatmap!)
    const profileIdx =
      headacheType === "cluster"
        ? 1 // einseitig Auge/Schläfe rechts
        : headacheType === "migraine" || headacheType === "migraine_aura"
        ? rng() < 0.48
          ? 1
          : rng() < 0.85
          ? 2
          : 0
        : causeKind === "rain"
        ? rng() < 0.45
          ? 4 // Stirn/Nebenhöhlen bei Regenfront
          : rng() < 0.8
          ? 0
          : 3
        : [0, 3, 4, 5][Math.floor(rng() * 4)];
    const profile = REGION_PROFILES[profileIdx];
    const episodeSymptoms = [...profile.symptoms];
    if (headacheType === "migraine_aura" && !episodeSymptoms.includes("aura_visual")) {
      episodeSymptoms.push("aura_visual");
    }
    if (headacheType === "cluster") {
      episodeSymptoms.push("stabbing", "tearing_red_eye");
    }
    const buildRegionLevels = (lvl: number) => {
      const obj: Record<string, number> = {};
      profile.regions.forEach((rId, idx) => {
        obj[rId] = clamp(lvl - (idx === 0 ? 0 : idx === 1 ? 1 : 2), 1, 10);
      });
      return obj;
    };

    const startIso = startDate.toISOString();
    const endIso = safeEndDate.toISOString();
    const epId = crypto.randomUUID();

    // Wetter-Snapshot bei Attackenbeginn
    const snapId = crypto.randomUUID();
    const pHpa = weatherLookup?.pressureHpa ?? (causeKind === "rain" ? 1002.4 : 1017.5);
    const d3h =
      causeKind === "rain"
        ? Math.min(-1.8, weatherLookup?.delta3h ?? -2.8)
        : weatherLookup?.delta3h ?? 0.2;
    const d24h =
      causeKind === "rain"
        ? Math.min(-6.5, weatherLookup?.delta24h ?? -9.5)
        : weatherLookup?.delta24h ?? 0.8;
    const wCode = causeKind === "rain" ? (rng() < 0.4 ? 63 : 61) : weatherLookup?.weatherCode ?? 1;
    const wmo = interpretWmoCode(wCode);

    snapInserts.push({
      id: snapId,
      userId: demoUserId,
      capturedAt: startIso,
      latitude: jitterLat,
      longitude: jitterLon,
      elevationM: elevM,
      locationLabel: loc.label,
      temperatureC: weatherLookup?.tempC ?? 14,
      humidityPct:
        causeKind === "rain"
          ? Math.max(82, weatherLookup?.humidityPct ?? 86)
          : weatherLookup?.humidityPct ?? 55,
      pressureHpa: pHpa,
      pressureDelta3h: Number(d3h.toFixed(1)),
      pressureDelta24h: Number(d24h.toFixed(1)),
      pressureSystem: classifyPressure(pHpa).system,
      precipitationMm:
        causeKind === "rain"
          ? Math.max(1.2, weatherLookup?.precipMm ?? 2.4)
          : 0,
      windSpeedKmh: Number((8 + rng() * 16).toFixed(1)),
      weatherCode: wCode,
      condition: wmo.condition,
      conditionLabel: wmo.label,
      source: "open-meteo",
    });

    const impairment: "none" | "mild" | "severe" =
      peakNrs >= 7 ? "severe" : peakNrs >= 4 ? "mild" : "none";

    epInserts.push({
      id: epId,
      userId: demoUserId,
      startedAt: startIso,
      endedAt: endIso,
      headacheType,
      peakIntensity: peakNrs,
      symptomsJson: JSON.stringify(episodeSymptoms),
      impairment,
      notes:
        causeKind === "rain"
          ? profile.noteRain
          : causeKind === "altitude"
          ? profile.noteAlt
          : profile.noteGeneral,
      createdAt: startIso,
      updatedAt: endIso,
    });

    // Messpunkt 1: Start
    readingInserts.push({
      id: crypto.randomUUID(),
      episodeId: epId,
      recordedAt: startIso,
      intensity: startNrs,
      regionsJson: JSON.stringify(profile.regions),
      regionLevelsJson: JSON.stringify(buildRegionLevels(startNrs)),
      latitude: jitterLat,
      longitude: jitterLon,
      elevationM: elevM,
      locationLabel: loc.label,
      weatherSnapshotId: snapId,
    });

    // Optional: Akutmedikation oder Hilfe + 2h-Verlaufsmessung
    const monthKey = startIso.slice(0, 7);
    const usedMedThisMonth = monthMedCount.get(monthKey) ?? 0;
    const takeMed = peakNrs >= 5 && usedMedThisMonth < 7 && rng() < 0.72;

    if (takeMed) {
      monthMedCount.set(monthKey, usedMedThisMonth + 1);
      const medTime = new Date(startDate.getTime() + 25 * 60 * 1000);
      const medIso = medTime.toISOString();
      const medPick =
        peakNrs >= 8
          ? { name: "Sumatriptan", dosage: "50 mg", drop: 5 }
          : rng() < 0.65
          ? { name: "Ibuprofen", dosage: "400 mg", drop: 4 }
          : { name: "Paracetamol", dosage: "1000 mg", drop: 2 };
      const medTag = bumpTag(medPick.name, medIso);
      eventInserts.push({
        id: crypto.randomUUID(),
        userId: demoUserId,
        episodeId: epId,
        tagId: medTag?.id ?? null,
        category: "medication",
        label: medPick.name,
        dosage: medPick.dosage,
        occurredAt: medIso,
        notes: null,
        createdAt: medIso,
      });

      // Messpunkt 2: 90 Min. nach Medikation (messbarer 2h-Effekt)
      const midTime = new Date(
        Math.min(safeEndDate.getTime() - 15 * 60 * 1000, medTime.getTime() + 90 * 60 * 1000)
      );
      if (midTime.getTime() > startDate.getTime() + 30 * 60 * 1000) {
        const afterNrs = clamp(peakNrs - medPick.drop + (rng() < 0.3 ? 1 : 0), 0, 10);
        readingInserts.push({
          id: crypto.randomUUID(),
          episodeId: epId,
          recordedAt: midTime.toISOString(),
          intensity: afterNrs,
          regionsJson: JSON.stringify(afterNrs === 0 ? [] : profile.regions.slice(0, 2)),
          regionLevelsJson: JSON.stringify(
            afterNrs === 0 ? {} : buildRegionLevels(afterNrs)
          ),
          latitude: jitterLat,
          longitude: jitterLon,
          elevationM: elevM,
          locationLabel: loc.label,
          weatherSnapshotId: null,
        });
      }
    } else if (rng() < 0.65) {
      const reliefTime = new Date(startDate.getTime() + 20 * 60 * 1000);
      const reliefIso = reliefTime.toISOString();
      const reliefRoll = rng();
      const reliefChoice =
        reliefRoll < 0.24
          ? {
              name: "Medizinisches Cannabis (THC/CBD)",
              dosage: "5 mg / 2 Züge",
              drop: peakNrs >= 6 ? 4 : 3,
            }
          : reliefRoll < 0.4
          ? {
              name: "CBD-Öl",
              dosage: "20 mg",
              drop: 2,
            }
          : {
              name: ["Pfefferminzöl (10% lokal)", "Kühlen / Kühlpad", "Hinlegen / Ruhe"][
                Math.floor(rng() * 3)
              ],
              dosage: null,
              drop: 2,
            };
      const reliefTag = bumpTag(reliefChoice.name, reliefIso);
      eventInserts.push({
        id: crypto.randomUUID(),
        userId: demoUserId,
        episodeId: epId,
        tagId: reliefTag?.id ?? null,
        category: "relief",
        label: reliefChoice.name,
        dosage: reliefChoice.dosage,
        occurredAt: reliefIso,
        notes: null,
        createdAt: reliefIso,
      });

      const midTime = new Date(
        Math.min(safeEndDate.getTime() - 15 * 60 * 1000, reliefTime.getTime() + 75 * 60 * 1000)
      );
      if (midTime.getTime() > startDate.getTime() + 30 * 60 * 1000) {
        const afterNrs = clamp(peakNrs - reliefChoice.drop, 0, 10);
        readingInserts.push({
          id: crypto.randomUUID(),
          episodeId: epId,
          recordedAt: midTime.toISOString(),
          intensity: afterNrs,
          regionsJson: JSON.stringify(afterNrs === 0 ? [] : profile.regions),
          regionLevelsJson: JSON.stringify(
            afterNrs === 0 ? {} : buildRegionLevels(afterNrs)
          ),
          latitude: jitterLat,
          longitude: jitterLon,
          elevationM: elevM,
          locationLabel: loc.label,
          weatherSnapshotId: null,
        });
      }
    }

    // Kontext-Trigger (bei Regen oft Wetterumschwung, sonst gelegentlich Stress/Schlaf)
    if (causeKind === "rain" && rng() < 0.55) {
      const tTag = bumpTag("Wetterumschwung", startIso);
      eventInserts.push({
        id: crypto.randomUUID(),
        userId: demoUserId,
        episodeId: epId,
        tagId: tTag?.id ?? null,
        category: "trigger",
        label: "Wetterumschwung",
        dosage: null,
        occurredAt: startIso,
        notes: null,
        createdAt: startIso,
      });
    } else if (rng() < 0.25) {
      const trigName = rng() < 0.5 ? "Stress" : "Schlecht geschlafen";
      const tTag = bumpTag(trigName, startIso);
      eventInserts.push({
        id: crypto.randomUUID(),
        userId: demoUserId,
        episodeId: epId,
        tagId: tTag?.id ?? null,
        category: "trigger",
        label: trigName,
        dosage: null,
        occurredAt: startIso,
        notes: null,
        createdAt: startIso,
      });
    }

    // End-Messpunkt (0 = abgeklungen)
    readingInserts.push({
      id: crypto.randomUUID(),
      episodeId: epId,
      recordedAt: endIso,
      intensity: 0,
      regionsJson: "[]",
      regionLevelsJson: "{}",
      latitude: jitterLat,
      longitude: jitterLon,
      elevationM: elevM,
      locationLabel: loc.label,
      weatherSnapshotId: null,
    });
  }

  console.log(
    `Schreibe ${epInserts.length} Episoden, ${readingInserts.length} Messpunkte, ${snapInserts.length} Wetter-Snapshots und ${eventInserts.length} Ereignisse...`
  );

  for (let i = 0; i < snapInserts.length; i += 200) {
    await db.insert(weatherSnapshots).values(snapInserts.slice(i, i + 200));
  }
  for (let i = 0; i < epInserts.length; i += 200) {
    await db.insert(episodes).values(epInserts.slice(i, i + 200));
  }
  for (let i = 0; i < readingInserts.length; i += 300) {
    await db.insert(painReadings).values(readingInserts.slice(i, i + 300));
  }
  for (let i = 0; i < eventInserts.length; i += 300) {
    await db.insert(contextEvents).values(eventInserts.slice(i, i + 300));
  }

  for (const [tagId, info] of tagUsageCounts.entries()) {
    await db
      .update(tags)
      .set({ usageCount: info.count, lastUsedAt: info.lastUsedAt })
      .where(eq(tags.id, tagId));
  }

  const totalAttackPct = ((epInserts.length / TOTAL_DAYS) * 100).toFixed(1);
  const rainAttackPct =
    rainDaysCount > 0
      ? ((rainHeadacheCount / rainDaysCount) * 100).toFixed(1)
      : "0";
  const dryAttackPct =
    dryDaysCount > 0
      ? ((dryHeadacheCount / dryDaysCount) * 100).toFixed(1)
      : "0";

  console.log("\n=== DEMO-DATEN ERFOLGREICH ERZEUGT ===");
  console.log(`Login: demo / demo_01 (User-ID: ${demoUserId})`);
  console.log(`Zeitraum: ${startDayUtc.toISOString().slice(0, 10)} bis ${endDayUtc.toISOString().slice(0, 10)} (${TOTAL_DAYS} Tage)`);
  console.log(`Episoden gesamt: ${epInserts.length} (${totalAttackPct}% der Tage)`);
  console.log(
    `  Arten: Migräne (inkl. Aura) ${migraineEpisodesCount} · Normaler Kopfschmerz ${normalHeadacheEpisodesCount} · Cluster ${clusterEpisodesCount}`
  );
  console.log(
    `  Langzeit-Prophylaxe: Aimovig (Erenumab) 70 mg alle 28 Tage (${aimovigDoseRows.length} Spritzen seit ${aimovigStartDate.toISOString().slice(0, 10)})`
  );
  console.log(`Bei anstehendem Regen: ${rainHeadacheCount}/${rainDaysCount} (${rainAttackPct}%)`);
  console.log(`An trockenen Tagen: ${dryHeadacheCount}/${dryDaysCount} (${dryAttackPct}%)`);
  for (const [id, st] of Object.entries(locStats)) {
    const pct = st.days > 0 ? ((st.attacks / st.days) * 100).toFixed(1) : "0";
    const avgNrs = st.attacks > 0 ? (st.nrsSum / st.attacks).toFixed(1) : "0";
    console.log(
      `  - ${LOCATIONS[id as LocationSpec["id"]].label} (${LOCATIONS[id as LocationSpec["id"]].baseElevationM} m): ${st.days} Tage, ${st.attacks} Episoden (${pct}%), Ø NRS ${avgNrs}`
    );
  }
  process.exit(0);
}

seedDemo().catch((err) => {
  console.error("Fehler beim Demo-Seed:", err);
  process.exit(1);
});
