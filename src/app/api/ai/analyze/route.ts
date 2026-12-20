import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { aiConfigs, aiReports, contextEvents, episodes } from "@/db/schema";
import { getActiveDoctorShare, getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { buildTimelineAnalytics } from "@/lib/episodes-service";
import { decryptSecret } from "@/lib/ai-crypto";
import {
  applyDoctorSharePermissions,
  parseDoctorPermissions,
} from "@/lib/doctor-permissions";
import {
  AI_PROVIDER_PRESETS,
  normalizeBaseUrl,
  runAiCompletion,
} from "@/lib/ai-providers";
import {
  buildClinicalPromptPayload,
  getNeurologySystemPrompt,
  parseAiCausalityResponse,
  type AiCausalityReport,
} from "@/lib/ai-agent";
import { normalizeLocale, translate } from "@/lib/i18n/types";
import { getRequestLocale } from "@/lib/i18n/server";

const analyzeSchema = z.object({
  shareToken: z.string().optional(),
  scope: z.enum(["range", "all"]).optional().default("range"),
  days: z.number().int().min(1).max(365).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  customQuestion: z.string().trim().max(400).optional().nullable(),
  locale: z.string().optional(),
});

function serializeReportRow(row: typeof aiReports.$inferSelect) {
  let report: AiCausalityReport;
  try {
    report = JSON.parse(row.reportJson) as AiCausalityReport;
  } catch {
    report = parseAiCausalityResponse(row.reportJson);
  }
  return {
    id: row.id,
    createdAt: row.createdAt,
    provider: row.provider,
    providerLabel: AI_PROVIDER_PRESETS[row.provider]?.shortLabel ?? row.provider,
    model: row.model,
    fromIso: row.fromIso,
    toIso: row.toIso,
    episodeCount: row.episodeCount,
    customQuestion: row.customQuestion,
    report,
  };
}

export async function GET(req: Request) {
  const locale = getRequestLocale(req);
  const { searchParams } = new URL(req.url);
  const shareToken = searchParams.get("shareToken") ?? undefined;

  let targetUserId: string;
  let maxRangeDays: number | null = null;

  if (shareToken) {
    const doctorCtx = await getActiveDoctorShare(shareToken);
    if (!doctorCtx) {
      return NextResponse.json(
        {
          error: translate(
            locale,
            "Arzt-Sitzung ungültig oder abgelaufen.",
            "Doctor session invalid or expired."
          ),
        },
        { status: 401 }
      );
    }
    const perms = parseDoctorPermissions(doctorCtx.share.permissionsJson);
    if (!perms.allowAiAnalysis) {
      return NextResponse.json(
        {
          error: translate(
            locale,
            "Der Zugriff auf die KI-Kausalitätsanalyse wurde für diese Freigabe vom Patienten deaktiviert.",
            "Access to the AI causality analysis has been disabled for this share by the patient."
          ),
          blockedByPermissions: true,
        },
        { status: 403 }
      );
    }
    targetUserId = doctorCtx.patient.id;
    maxRangeDays = doctorCtx.share.rangeDays ?? null;
  } else {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json(
        { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
        { status: 401 }
      );
    }
    targetUserId = me.id;
  }

  const db = await getDb();
  const minAllowedIso =
    maxRangeDays != null
      ? new Date(Date.now() - maxRangeDays * 24 * 60 * 60 * 1000).toISOString()
      : null;

  const epWhere = minAllowedIso
    ? and(eq(episodes.userId, targetUserId), gte(episodes.startedAt, minAllowedIso))
    : eq(episodes.userId, targetUserId);

  const [rows, countRows, earliestEpRows, cfgRows] = await Promise.all([
    db
      .select()
      .from(aiReports)
      .where(eq(aiReports.userId, targetUserId))
      .orderBy(desc(aiReports.createdAt))
      .limit(12),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(episodes)
      .where(epWhere),
    db
      .select({ startedAt: episodes.startedAt })
      .from(episodes)
      .where(epWhere)
      .orderBy(asc(episodes.startedAt))
      .limit(1),
    db
      .select()
      .from(aiConfigs)
      .where(eq(aiConfigs.userId, targetUserId))
      .limit(1),
  ]);

  const cfg = cfgRows[0] ?? null;
  const preset = cfg ? AI_PROVIDER_PRESETS[cfg.provider] : AI_PROVIDER_PRESETS.ollama;
  const hasKey = cfg ? Boolean(decryptSecret(cfg.apiKeyEncrypted)) : false;
  const configured = cfg ? (preset.requiresApiKey ? hasKey : true) : false;

  return NextResponse.json({
    reports: rows.map(serializeReportRow),
    dbStats: {
      totalEpisodes: countRows[0]?.count ?? 0,
      earliestEpisodeAt: earliestEpRows[0]?.startedAt ?? null,
      maxRangeDays,
    },
    aiStatus: {
      configured,
      provider: cfg?.provider ?? "ollama",
      model: cfg?.model ?? preset.defaultModel,
      anonymizeCloudData: cfg?.anonymizeCloudData ?? true,
    },
  });
}

export async function POST(req: Request) {
  const locale = getRequestLocale(req);
  const body = await req.json().catch(() => ({}));
  const parsed = analyzeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          translate(locale, "Ungültige Anfrage.", "Invalid request."),
      },
      { status: 400 }
    );
  }

  let targetUserId: string;
  let maxRangeDays: number | null = null;
  let doctorCtx: Awaited<ReturnType<typeof getActiveDoctorShare>> = null;
  let patientUser: Awaited<ReturnType<typeof getCurrentUser>> = null;

  let doctorPerms = null as ReturnType<typeof parseDoctorPermissions> | null;

  if (parsed.data.shareToken) {
    doctorCtx = await getActiveDoctorShare(parsed.data.shareToken);
    if (!doctorCtx) {
      return NextResponse.json(
        {
          error: translate(
            locale,
            "Arzt-Sitzung ungültig oder abgelaufen.",
            "Doctor session invalid or expired."
          ),
        },
        { status: 401 }
      );
    }
    doctorPerms = parseDoctorPermissions(doctorCtx.share.permissionsJson);
    if (!doctorPerms.allowAiAnalysis) {
      return NextResponse.json(
        {
          error: translate(
            locale,
            "Der Zugriff auf die KI-Kausalitätsanalyse wurde für diese Freigabe vom Patienten deaktiviert.",
            "Access to the AI causality analysis has been disabled for this share by the patient."
          ),
        },
        { status: 403 }
      );
    }
    targetUserId = doctorCtx.patient.id;
    maxRangeDays = doctorCtx.share.rangeDays ?? null;
  } else {
    patientUser = await getCurrentUser();
    if (!patientUser) {
      return NextResponse.json(
        { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
        { status: 401 }
      );
    }
    targetUserId = patientUser.id;
  }

  const db = await getDb();
  const [cfg] = await db
    .select()
    .from(aiConfigs)
    .where(eq(aiConfigs.userId, targetUserId))
    .limit(1);

  if (!cfg) {
    return NextResponse.json(
      {
        error: doctorCtx
          ? translate(
              locale,
              "Der Patient hat noch keinen KI-Anbieter (Ollama / API-Key) in seinen Einstellungen verbunden.",
              "The patient has not yet connected an AI provider (Ollama / API key) in their settings."
            )
          : translate(
              locale,
              "Kein KI-Anbieter eingerichtet. Bitte unter Einstellungen → KI-Kausalitäts-Agent entweder lokales Ollama oder einen API-Key (Gemini, Anthropic, OpenAI) verbinden.",
              "No AI provider configured. Under Settings → AI causality agent, connect either local Ollama or an API key (Gemini, Anthropic, OpenAI)."
            ),
      },
      { status: 400 }
    );
  }

  const preset = AI_PROVIDER_PRESETS[cfg.provider];
  const apiKey = decryptSecret(cfg.apiKeyEncrypted);
  if (preset.requiresApiKey && !apiKey) {
    return NextResponse.json(
      {
        error: doctorCtx
          ? translate(
              locale,
              `Für ${preset.shortLabel} ist beim Patienten noch kein API-Key hinterlegt.`,
              `No API key is stored for ${preset.shortLabel} on the patient's side yet.`
            )
          : translate(
              locale,
              `Für ${preset.shortLabel} ist noch kein API-Key hinterlegt. Bitte in den Einstellungen speichern.`,
              `No API key is stored for ${preset.shortLabel} yet. Please save it in the settings.`
            ),
      },
      { status: 400 }
    );
  }

  // Zeitraum auflösen ("all" = alle freigegebenen Daten dieses Nutzers in der DB, sonst aktiver Zeitraum)
  const now = new Date();
  let fromDate: Date;
  let toDate: Date = now;
  const scope = parsed.data.scope ?? "range";

  if (scope === "all") {
    const [firstEpRows, firstEvRows] = await Promise.all([
      db
        .select({ startedAt: episodes.startedAt })
        .from(episodes)
        .where(eq(episodes.userId, targetUserId))
        .orderBy(asc(episodes.startedAt))
        .limit(1),
      db
        .select({ occurredAt: contextEvents.occurredAt })
        .from(contextEvents)
        .where(eq(contextEvents.userId, targetUserId))
        .orderBy(asc(contextEvents.occurredAt))
        .limit(1),
    ]);
    const candidates = [
      firstEpRows[0]?.startedAt,
      firstEvRows[0]?.occurredAt,
    ]
      .filter((v): v is string => Boolean(v))
      .map((v) => new Date(v).getTime())
      .filter((ts) => Number.isFinite(ts));

    if (candidates.length === 0) {
      return NextResponse.json(
        {
          error: translate(
            locale,
            "In der Datenbank sind noch keine Episoden oder Einträge gespeichert.",
            "No episodes or entries have been stored in the database yet."
          ),
        },
        { status: 400 }
      );
    }
    const earliestTs = Math.min(...candidates);
    // 24 Std. Vorlauf vor dem allerersten Eintrag für vollen Wetter-Kontext
    fromDate = new Date(earliestTs - 24 * 60 * 60 * 1000);
    toDate = now;
  } else if (parsed.data.from && parsed.data.to) {
    fromDate = new Date(parsed.data.from);
    toDate = new Date(parsed.data.to);
    if (Number.isNaN(fromDate.getTime())) {
      fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }
    if (Number.isNaN(toDate.getTime())) {
      toDate = now;
    }
  } else {
    const days = parsed.data.days ?? 30;
    toDate = now;
    fromDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  }

  // Bei Arzt-Freigabe strikt an das freigegebene Zeitraum-Limit binden
  if (maxRangeDays != null) {
    const minAllowed = new Date(now.getTime() - maxRangeDays * 24 * 60 * 60 * 1000);
    if (fromDate < minAllowed) fromDate = minAllowed;
  }

  const fromIso = fromDate.toISOString();
  const toIso = toDate.toISOString();

  const rawAnalytics = await buildTimelineAnalytics(targetUserId, { fromIso, toIso });
  const analytics = doctorPerms
    ? applyDoctorSharePermissions(rawAnalytics, doctorPerms)
    : rawAnalytics;
  if (analytics.episodes.length === 0 && analytics.events.length === 0) {
    return NextResponse.json(
      {
        error: translate(
          locale,
          "Im gewählten Zeitraum sind keine Episoden oder Einträge vorhanden. Bitte einen größeren Zeitraum wählen.",
          "There are no episodes or entries in the selected period. Please choose a larger period."
        ),
      },
      { status: 400 }
    );
  }

  const aiLocale = normalizeLocale(parsed.data.locale ?? locale, locale);
  // Bei Arzt-Abfrage ohne Standort-Freigabe immer anonymisieren, damit keine Ortsnamen im Prompt landen
  const anonymize =
    (!preset.isLocal && cfg.anonymizeCloudData) ||
    Boolean(doctorPerms && !doctorPerms.allowLocationAndGeo);
  const userPrompt = buildClinicalPromptPayload(analytics, {
    anonymize,
    customQuestion: parsed.data.customQuestion,
    locale: aiLocale,
  });

  let completion;
  try {
    completion = await runAiCompletion(
      {
        provider: cfg.provider,
        model: cfg.model,
        baseUrl: normalizeBaseUrl(cfg.provider, cfg.baseUrl, aiLocale),
        apiKey,
      },
      getNeurologySystemPrompt(aiLocale),
      userPrompt
    );
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : translate(
            aiLocale,
            "KI-Abfrage fehlgeschlagen.",
            "AI request failed."
          );
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  const report = parseAiCausalityResponse(completion.content, aiLocale);
  const reportId = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  await db.insert(aiReports).values({
    id: reportId,
    userId: targetUserId,
    createdAt,
    provider: cfg.provider,
    model: completion.modelUsed || cfg.model,
    fromIso,
    toIso,
    episodeCount: analytics.episodes.length,
    customQuestion: parsed.data.customQuestion?.trim() || null,
    reportJson: JSON.stringify(report),
  });

  if (doctorCtx) {
    await logActivity({
      req,
      ownerUserId: doctorCtx.patient.id,
      actorType: "doctor",
      actorLabel: `Arzt: ${doctorCtx.share.label}`,
      action: "doctor.ai.analysis.generated",
      severity: "security",
      summary: `Arzt „${doctorCtx.share.label}“ hat KI-Kausalitätsanalyse erstellt (${preset.shortLabel} · ${completion.modelUsed || cfg.model}, ${analytics.episodes.length} Episoden)`,
      shareId: doctorCtx.share.id,
      details: {
        freigabe: doctorCtx.share.label,
        provider: cfg.provider,
        model: completion.modelUsed || cfg.model,
        scope,
        anonymized: anonymize,
        zeitraumVon: fromIso,
        zeitraumBis: toIso,
        episodenAngezeigt: analytics.episodes.length,
        hypothesen: report.hypotheses.length,
      },
    });
  } else if (patientUser) {
    await logActivity({
      req,
      ownerUserId: patientUser.id,
      actorType: patientUser.role,
      actorLabel: `${patientUser.displayName} (${patientUser.username})`,
      action: "ai.analysis.generated",
      severity: "info",
      summary: `KI-Kausalitätsanalyse erstellt (${preset.shortLabel} · ${completion.modelUsed || cfg.model}, ${scope === "all" ? "gesamte DB" : "aktiver Zeitraum"}, ${analytics.episodes.length} Episoden)`,
      details: {
        provider: cfg.provider,
        model: completion.modelUsed || cfg.model,
        scope,
        anonymized: anonymize,
        zeitraumVon: fromIso,
        zeitraumBis: toIso,
        episodenAngezeigt: analytics.episodes.length,
        hypothesen: report.hypotheses.length,
      },
    });
  }

  return NextResponse.json({
    id: reportId,
    createdAt,
    provider: cfg.provider,
    providerLabel: preset.shortLabel,
    model: completion.modelUsed || cfg.model,
    fromIso,
    toIso,
    episodeCount: analytics.episodes.length,
    customQuestion: parsed.data.customQuestion?.trim() || null,
    anonymized: anonymize,
    usage: completion.usage ?? null,
    report,
  });
}

export async function DELETE(req: Request) {
  const locale = getRequestLocale(req);
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json(
      { error: translate(locale, "Berichts-ID fehlt.", "Report ID is missing.") },
      { status: 400 }
    );
  }

  const db = await getDb();
  await db
    .delete(aiReports)
    .where(and(eq(aiReports.id, id), eq(aiReports.userId, me.id)));

  return NextResponse.json({ ok: true });
}
