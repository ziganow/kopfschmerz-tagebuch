import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  episodes,
  prophylaxisDoses,
  prophylaxisPlans,
  type ContextEvent,
} from "@/db/schema";
import {
  HEAD_REGION_MAP,
  isMigraineType,
  normalizeHeadacheType,
} from "@/lib/constants";
import type {
  ProphylaxisAnalyticsDto,
  RegionInfluenceCellDto,
  RegionInfluenceMatrixDto,
} from "@/lib/client-types";
import type { EnrichedEpisode } from "./episodes-service";

const LOCAL_TZ = process.env.TZ || "Europe/Berlin";
const LOCAL_DAY_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: LOCAL_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toDayKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return "";
  return LOCAL_DAY_FMT.format(d);
}

function nextDayKey(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function parsePlanDateMs(val: string, defaultTimeSuffix: string): number {
  const s = val.trim();
  if (s.includes("T")) {
    return new Date(s).getTime();
  }
  return new Date(`${s}${defaultTimeSuffix}`).getTime();
}

function countWindowDays(
  epRows: Array<{ startedAt: string; endedAt: string | null; headacheType: string | null }>,
  winStartMs: number,
  winEndMs: number
): { headacheDays: number; migraineDays: number; episodes: number } {
  const hdSet = new Set<string>();
  const mmSet = new Set<string>();
  let count = 0;
  const fromKey = toDayKey(new Date(winStartMs));
  const toKey = toDayKey(new Date(winEndMs));

  for (const ep of epRows) {
    const s = new Date(ep.startedAt).getTime();
    const e = ep.endedAt ? new Date(ep.endedAt).getTime() : Math.min(Date.now(), winEndMs);
    if (e < winStartMs || s > winEndMs) continue;
    count += 1;
    const cs = Math.max(s, winStartMs);
    const ce = Math.min(e, winEndMs);
    let cur = toDayKey(new Date(cs));
    const endKey = toDayKey(new Date(Math.max(cs, ce)));
    const isMig = isMigraineType(ep.headacheType);
    let guard = 0;
    while (cur && cur <= endKey && guard < 366) {
      if (cur >= fromKey && cur <= toKey) {
        hdSet.add(cur);
        if (isMig) mmSet.add(cur);
      }
      if (cur === endKey) break;
      cur = nextDayKey(cur);
      guard += 1;
    }
  }
  return { headacheDays: hdSet.size, migraineDays: mmSet.size, episodes: count };
}

/**
 * Berechnet für alle Langzeit-Prophylaxen (z. B. Aimovig-Spritze alle 28 Tage)
 * den Vorher-/Während-Effekt (50%-Responder-Ziel nach DGN/DMKG) sowie einen möglichen
 * Wearing-Off-Effekt in den letzten 7 Tagen vor der nächsten Injektion.
 */
export async function computeProphylaxisAnalytics(
  userId: string,
  fromIso: string,
  toIso: string
): Promise<ProphylaxisAnalyticsDto[]> {
  const db = await getDb();
  const [plans, doses, allEpRows] = await Promise.all([
    db
      .select()
      .from(prophylaxisPlans)
      .where(eq(prophylaxisPlans.userId, userId))
      .orderBy(desc(prophylaxisPlans.startedAt)),
    db
      .select()
      .from(prophylaxisDoses)
      .where(eq(prophylaxisDoses.userId, userId))
      .orderBy(asc(prophylaxisDoses.takenAt)),
    db
      .select({
        startedAt: episodes.startedAt,
        endedAt: episodes.endedAt,
        headacheType: episodes.headacheType,
      })
      .from(episodes)
      .where(eq(episodes.userId, userId))
      .orderBy(asc(episodes.startedAt)),
  ]);

  return evaluateProphylaxisPlans(plans, doses, allEpRows, fromIso, toIso);
}

/**
 * Reine Berechnungslogik für Prophylaxe-Wirksamkeit (50%-Responder) & Wearing-Off.
 * Ideal auch für Unit-Tests ohne Datenbank.
 */
export function evaluateProphylaxisPlans(
  plans: Array<typeof prophylaxisPlans.$inferSelect>,
  doses: Array<typeof prophylaxisDoses.$inferSelect>,
  allEpRows: Array<{
    startedAt: string;
    endedAt: string | null;
    headacheType: string | null;
  }>,
  fromIso: string,
  toIso: string
): ProphylaxisAnalyticsDto[] {
  if (plans.length === 0) return [];

  const nowMs = Date.now();
  const earliestEpMs =
    allEpRows.length > 0 ? new Date(allEpRows[0].startedAt).getTime() : null;
  const fromMs = new Date(fromIso).getTime();
  const toMs = new Date(toIso).getTime();

  const dosesByPlan = new Map<string, Array<typeof prophylaxisDoses.$inferSelect>>();
  for (const d of doses) {
    const arr = dosesByPlan.get(d.planId) ?? [];
    arr.push(d);
    dosesByPlan.set(d.planId, arr);
  }

  const results: ProphylaxisAnalyticsDto[] = plans.map((plan) => {
    const pDosesAsc = dosesByPlan.get(plan.id) ?? [];
    const lastDose = pDosesAsc.length > 0 ? pDosesAsc[pDosesAsc.length - 1] : null;
    const active = !plan.endedAt;

    let nextDueAt: string | null = null;
    let daysUntilDue: number | null = null;
    if (active && plan.intervalDays && plan.intervalDays > 1) {
      const anchorMs = lastDose?.takenAt
        ? new Date(lastDose.takenAt).getTime()
        : parsePlanDateMs(plan.startedAt, "T09:00:00.000Z");
      if (!Number.isNaN(anchorMs)) {
        const nextMs = anchorMs + plan.intervalDays * 24 * 60 * 60 * 1000;
        nextDueAt = new Date(nextMs).toISOString();
        daysUntilDue = Math.ceil((nextMs - nowMs) / (24 * 60 * 60 * 1000));
      }
    }

    const dosesInRange = pDosesAsc
      .filter((d) => {
        const ts = new Date(d.takenAt).getTime();
        return ts >= fromMs && ts <= toMs;
      })
      .map((d) => ({
        id: d.id,
        planId: d.planId,
        takenAt: d.takenAt,
        dosage: d.dosage,
        injectionSite: d.injectionSite,
        notes: d.notes,
      }));

    // 1. Vorher vs. Während Prophylaxe (bis zu 90 Tage vor Start vs. Verlauf ab Start)
    const planStartMs = parsePlanDateMs(plan.startedAt, "T00:00:00Z");
    const planEndMs = plan.endedAt
      ? parsePlanDateMs(plan.endedAt, "T23:59:59Z")
      : nowMs;

    const rawBeforeStart = planStartMs - 90 * 24 * 60 * 60 * 1000;
    const effectiveBeforeStart =
      earliestEpMs != null ? Math.max(rawBeforeStart, earliestEpMs) : rawBeforeStart;
    const beforeDaysObserved =
      earliestEpMs != null && earliestEpMs < planStartMs
        ? Math.max(0, Math.round((planStartMs - effectiveBeforeStart) / 86_400_000))
        : 0;
    const duringDaysObserved =
      planEndMs > planStartMs
        ? Math.max(0, Math.round((planEndMs - planStartMs) / 86_400_000))
        : 0;

    let beforeHeadacheDaysPer30: number | null = null;
    let beforeMigraineDaysPer30: number | null = null;
    if (beforeDaysObserved >= 21) {
      const b = countWindowDays(allEpRows, effectiveBeforeStart, planStartMs - 1);
      beforeHeadacheDaysPer30 = Number(((b.headacheDays / beforeDaysObserved) * 30).toFixed(1));
      beforeMigraineDaysPer30 = Number(((b.migraineDays / beforeDaysObserved) * 30).toFixed(1));
    }

    let duringHeadacheDaysPer30: number | null = null;
    let duringMigraineDaysPer30: number | null = null;
    if (duringDaysObserved >= 21) {
      const dur = countWindowDays(allEpRows, planStartMs, planEndMs);
      duringHeadacheDaysPer30 = Number(((dur.headacheDays / duringDaysObserved) * 30).toFixed(1));
      duringMigraineDaysPer30 = Number(((dur.migraineDays / duringDaysObserved) * 30).toFixed(1));
    }

    const migraineReductionPct =
      beforeMigraineDaysPer30 != null &&
      duringMigraineDaysPer30 != null &&
      beforeMigraineDaysPer30 > 0
        ? Math.round(
            ((beforeMigraineDaysPer30 - duringMigraineDaysPer30) /
              beforeMigraineDaysPer30) *
              100
          )
        : null;

    const headacheReductionPct =
      beforeHeadacheDaysPer30 != null &&
      duringHeadacheDaysPer30 != null &&
      beforeHeadacheDaysPer30 > 0
        ? Math.round(
            ((beforeHeadacheDaysPer30 - duringHeadacheDaysPer30) /
              beforeHeadacheDaysPer30) *
              100
          )
        : null;

    const isResponder50 =
      duringDaysObserved >= 28 &&
      ((migraineReductionPct != null && migraineReductionPct >= 50) ||
        (migraineReductionPct == null &&
          headacheReductionPct != null &&
          headacheReductionPct >= 50));

    // 2. Wearing-Off-Analyse für Intervall-Therapien (>= 14 Tage, z. B. Aimovig alle 28 Tage)
    let wearingOff: ProphylaxisAnalyticsDto["wearingOff"] = null;
    if (plan.intervalDays && plan.intervalDays >= 14 && pDosesAsc.length >= 2) {
      const tailDays = Math.min(7, Math.max(5, Math.round(plan.intervalDays * 0.25)));
      let cyclesEvaluated = 0;
      let earlyDaysTotal = 0;
      let lateDaysTotal = 0;
      let earlyEpCount = 0;
      let lateEpCount = 0;

      for (let i = 0; i < pDosesAsc.length; i++) {
        const dStart = new Date(pDosesAsc[i].takenAt).getTime();
        const nextDoseTs =
          i + 1 < pDosesAsc.length
            ? new Date(pDosesAsc[i + 1].takenAt).getTime()
            : Math.min(nowMs, dStart + plan.intervalDays * 86_400_000);
        const cycleDays = (nextDoseTs - dStart) / 86_400_000;
        if (cycleDays < tailDays + 7 || cycleDays > plan.intervalDays * 1.6) continue;

        cyclesEvaluated += 1;
        const splitMs = nextDoseTs - tailDays * 86_400_000;
        earlyDaysTotal += (splitMs - dStart) / 86_400_000;
        lateDaysTotal += tailDays;

        for (const ep of allEpRows) {
          const epTs = new Date(ep.startedAt).getTime();
          if (epTs < dStart || epTs >= nextDoseTs) continue;
          if (epTs < splitMs) earlyEpCount += 1;
          else lateEpCount += 1;
        }
      }

      if (cyclesEvaluated >= 2 && earlyDaysTotal > 0 && lateDaysTotal > 0) {
        const earlyPerWeek = Number(((earlyEpCount / earlyDaysTotal) * 7).toFixed(2));
        const latePerWeek = Number(((lateEpCount / lateDaysTotal) * 7).toFixed(2));
        const ratio =
          earlyPerWeek > 0
            ? Number((latePerWeek / earlyPerWeek).toFixed(2))
            : latePerWeek > 0
            ? 2.5
            : 1.0;
        const detected = lateEpCount >= 3 && ratio >= 1.45;
        wearingOff = {
          cyclesEvaluated,
          earlyPhaseEpisodesPerWeek: earlyPerWeek,
          latePhaseEpisodesPerWeek: latePerWeek,
          ratio,
          detected,
          summary: detected
            ? `Hinweis auf Wearing-Off (${cyclesEvaluated} Zyklen): In den letzten ${tailDays} Tagen vor der nächsten Spritze treten ${ratio}× mehr Attacken/Woche auf (${latePerWeek} vs. ${earlyPerWeek}/Wo.).`
            : `Stabiler Zyklus über ${cyclesEvaluated} Injektionen: kein relevanter Wirkungsabfall in den letzten ${tailDays} Tagen (${latePerWeek} vs. ${earlyPerWeek} Attacken/Wo.).`,
        };
      }
    }

    return {
      id: plan.id,
      name: plan.name,
      category: plan.category,
      dosage: plan.dosage,
      intervalDays: plan.intervalDays,
      intervalLabel: plan.intervalLabel,
      startedAt: plan.startedAt,
      endedAt: plan.endedAt,
      active,
      notes: plan.notes,
      totalDoses: pDosesAsc.length,
      dosesInRange,
      lastDoseAt: lastDose?.takenAt ?? null,
      nextDueAt,
      daysUntilDue,
      efficacy: {
        beforeDaysObserved,
        duringDaysObserved,
        beforeHeadacheDaysPer30,
        duringHeadacheDaysPer30,
        beforeMigraineDaysPer30,
        duringMigraineDaysPer30,
        migraineReductionPct,
        headacheReductionPct,
        isResponder50,
      },
      wearingOff,
    };
  });

  return results.sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return b.startedAt.localeCompare(a.startedAt);
  });
}

/**
 * Erstellt die 2D-Korrelations-Heatmap: Schmerzbereiche am Kopf × Einflussfaktoren
 * (Wetter & Luftdruck, Kopfschmerzart & Höhe ü. NN, Auslöser & Ernährung).
 */
export function buildRegionInfluenceMatrix(
  enrichedEpisodes: EnrichedEpisode[],
  rangeEvents: ContextEvent[],
  topTriggers: Array<{ label: string; category: string; count: number }>
): RegionInfluenceMatrixDto {
  const regionTotals = new Map<string, number>();
  for (const ep of enrichedEpisodes) {
    for (const r of ep.allRegions) {
      regionTotals.set(r, (regionTotals.get(r) ?? 0) + 1);
    }
  }

  const regions = Array.from(regionTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([regionId, totalEpisodes]) => ({
      regionId,
      label: HEAD_REGION_MAP[regionId]?.label ?? regionId,
      totalEpisodes,
    }));

  const weatherCols = [
    { id: "drop_3h", label: "Druckabfall (3h ≤ −1 hPa)", shortLabel: "Druckabfall" },
    { id: "low_p", label: "Tiefdruck (≤ 1005 hPa)", shortLabel: "Tiefdruck" },
    { id: "rain_storm", label: "Regen / Schnee / Sturm", shortLabel: "Regen/Sturm" },
    { id: "high_hum", label: "Hohe Feuchte (≥ 80 %)", shortLabel: "Feuchte ≥80%" },
    { id: "dry_normal", label: "Trocken & stabil", shortLabel: "Trocken/Stabil" },
  ];

  const typeAltCols = [
    { id: "migraine", label: "Migräne (inkl. Aura)", shortLabel: "Migräne" },
    { id: "headache", label: "Kopfschmerz (normal)", shortLabel: "Kopfschmerz" },
    { id: "cluster", label: "Cluster", shortLabel: "Cluster" },
    { id: "elev_low", label: "Tiefland (< 200 m)", shortLabel: "< 200 m" },
    { id: "elev_mid", label: "Hügelland (200–500 m)", shortLabel: "200–500 m" },
    { id: "elev_high", label: "Höher (> 500 m)", shortLabel: "> 500 m" },
  ];

  const triggerCols = topTriggers.slice(0, 6).map((t) => ({
    id: t.label,
    label: t.label,
    shortLabel: t.label.length > 14 ? `${t.label.slice(0, 13)}…` : t.label,
  }));

  // 0–24h Trigger-Zuordnung pro Episode (inkl. verknüpfte Events)
  const triggerEvents = rangeEvents.filter(
    (e) => e.category === "trigger" || e.category === "nutrition"
  );

  const buildGroup = (
    cols: Array<{ id: string; label: string; shortLabel: string }>,
    getEpisodeColIds: (ep: EnrichedEpisode) => string[]
  ) => {
    const colEpCounts = new Map<string, number>();
    const acc = new Map<string, Map<string, { count: number; nrsSum: number }>>();

    for (const ep of enrichedEpisodes) {
      const matchedCols = Array.from(new Set(getEpisodeColIds(ep)));
      for (const colId of matchedCols) {
        colEpCounts.set(colId, (colEpCounts.get(colId) ?? 0) + 1);
      }
      if (ep.allRegions.length === 0) continue;
      for (const reg of ep.allRegions) {
        const regLvl = ep.regionLevels?.[reg] ?? ep.peakIntensity;
        let regMap = acc.get(reg);
        if (!regMap) {
          regMap = new Map();
          acc.set(reg, regMap);
        }
        for (const colId of matchedCols) {
          const prev = regMap.get(colId) ?? { count: 0, nrsSum: 0 };
          prev.count += 1;
          prev.nrsSum += regLvl;
          regMap.set(colId, prev);
        }
      }
    }

    const cells: Record<string, Record<string, RegionInfluenceCellDto>> = {};
    for (const r of regions) {
      cells[r.regionId] = {};
      for (const c of cols) {
        const entry = acc.get(r.regionId)?.get(c.id);
        const colTotal = colEpCounts.get(c.id) ?? 0;
        if (entry && entry.count > 0) {
          cells[r.regionId][c.id] = {
            count: entry.count,
            regionPct: Math.round((entry.count / Math.max(1, r.totalEpisodes)) * 100),
            influencePct: Math.round((entry.count / Math.max(1, colTotal)) * 100),
            avgIntensity: Number((entry.nrsSum / entry.count).toFixed(1)),
          };
        }
      }
    }

    return {
      columns: cols.map((c) => ({
        ...c,
        totalEpisodes: colEpCounts.get(c.id) ?? 0,
      })),
      cells,
    };
  };

  const weatherGroup = buildGroup(weatherCols, (ep) => {
    const w = ep.startWeather;
    if (!w) return [];
    const hits: string[] = [];
    if (w.pressureDelta3h != null && w.pressureDelta3h <= -1) hits.push("drop_3h");
    if (w.pressureHpa != null && w.pressureHpa <= 1005) hits.push("low_p");
    if (
      (w.precipitationMm != null && w.precipitationMm >= 0.2) ||
      w.condition === "rain" ||
      w.condition === "snow" ||
      w.condition === "storm"
    ) {
      hits.push("rain_storm");
    }
    if (w.humidityPct != null && w.humidityPct >= 80) hits.push("high_hum");
    if (hits.length === 0) hits.push("dry_normal");
    return hits;
  });

  const typeAltGroup = buildGroup(typeAltCols, (ep) => {
    const hits: string[] = [];
    const t = normalizeHeadacheType(ep.headacheType);
    if (isMigraineType(t)) hits.push("migraine");
    else if (t === "cluster") hits.push("cluster");
    else hits.push("headache");

    const elev =
      ep.readings.find((r) => r.elevationM != null)?.elevationM ??
      ep.startWeather?.elevationM ??
      null;
    if (elev != null) {
      if (elev < 200) hits.push("elev_low");
      else if (elev < 500) hits.push("elev_mid");
      else hits.push("elev_high");
    }
    return hits;
  });

  const triggerGroup = buildGroup(triggerCols, (ep) => {
    const epStartMs = new Date(ep.startedAt).getTime();
    const hits = new Set<string>();
    for (const ev of ep.events) {
      if (ev.category === "trigger" || ev.category === "nutrition") {
        hits.add(ev.label);
      }
    }
    for (const ev of triggerEvents) {
      const evMs = new Date(ev.occurredAt).getTime();
      const diffH = (epStartMs - evMs) / 3_600_000;
      if (diffH >= -1 && diffH <= 24) {
        hits.add(ev.label);
      }
    }
    return Array.from(hits);
  });

  return {
    regions,
    groups: {
      weather: weatherGroup,
      typeAndAltitude: typeAltGroup,
      triggers: triggerGroup,
    },
  };
}
