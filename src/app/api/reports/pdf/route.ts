import React from "react";
import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { renderToBuffer } from "@react-pdf/renderer";
import { getDb } from "@/db";
import { aiReports } from "@/db/schema";
import { getActiveDoctorShare, getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { buildTimelineAnalytics } from "@/lib/episodes-service";
import { parseAiCausalityResponse, type AiCausalityReport } from "@/lib/ai-agent";
import { AI_PROVIDER_PRESETS } from "@/lib/ai-providers";
import {
  applyDoctorSharePermissions,
  parseDoctorPermissions,
  type DoctorSharePermissions,
} from "@/lib/doctor-permissions";
import {
  HeadachePdfReport,
  type PdfAiAnalysisAttachment,
} from "@/lib/pdf-report";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const locale = getRequestLocale(req);
  const { searchParams } = new URL(req.url);
  const shareToken = searchParams.get("shareToken") ?? undefined;

  let targetUserId: string | null = null;
  let patientName = "Patient";
  let patientBirthDate: string | null = null;
  let isDoctorView = false;
  let maxRangeDays: number | null = null;
  let doctorCtx: Awaited<ReturnType<typeof getActiveDoctorShare>> = null;
  let doctorPerms: DoctorSharePermissions | null = null;
  let patientUser: Awaited<ReturnType<typeof getCurrentUser>> = null;

  if (shareToken) {
    doctorCtx = await getActiveDoctorShare(shareToken);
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
    targetUserId = doctorCtx.patient.id;
    patientName = doctorCtx.patient.displayName;
    patientBirthDate = doctorPerms.allowBirthDate
      ? doctorCtx.patient.birthDate ?? null
      : null;
    isDoctorView = true;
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
    patientName = patientUser.displayName;
    patientBirthDate = patientUser.birthDate ?? null;
  }

  const now = new Date();
  const toParam = searchParams.get("to");
  const fromParam = searchParams.get("from");
  let toDate = toParam ? new Date(toParam) : now;
  if (Number.isNaN(toDate.getTime())) toDate = now;

  let fromDate =
    fromParam && !Number.isNaN(new Date(fromParam).getTime())
      ? new Date(fromParam)
      : new Date(toDate.getTime() - 30 * 24 * 60 * 60 * 1000);

  if (maxRangeDays != null) {
    const minAllowed = new Date(now.getTime() - maxRangeDays * 24 * 60 * 60 * 1000);
    if (fromDate < minAllowed) fromDate = minAllowed;
  }

  const showWeather = searchParams.get("weather") !== "false";
  const showMeds = searchParams.get("meds") !== "false";
  const showTriggers =
    searchParams.get("triggers") !== "false" &&
    (!doctorPerms || doctorPerms.allowNutritionAndTriggers);
  const requestedAiReportId = searchParams.get("aiReportId") ?? undefined;
  const rawTypeFilter = searchParams.get("headacheType");
  const headacheTypeFilter: "all" | "headache" | "migraine" | "cluster" =
    rawTypeFilter === "headache" ||
    rawTypeFilter === "migraine" ||
    rawTypeFilter === "cluster"
      ? rawTypeFilter
      : "all";

  const rawAnalytics = await buildTimelineAnalytics(targetUserId, {
    fromIso: fromDate.toISOString(),
    toIso: toDate.toISOString(),
    headacheTypeFilter,
    locale,
  });
  const analytics = doctorPerms
    ? applyDoctorSharePermissions(rawAnalytics, doctorPerms)
    : rawAnalytics;

  // Falls bereits eine KI-Kausalitätsanalyse ausgeführt wurde (und für Arzt freigegeben ist), automatisch in den PDF-Bericht aufnehmen
  const allowAiInPdf = !doctorPerms || doctorPerms.allowAiAnalysis;
  const db = await getDb();
  let aiRow: typeof aiReports.$inferSelect | undefined;
  if (allowAiInPdf) {
    if (requestedAiReportId) {
      const [picked] = await db
        .select()
        .from(aiReports)
        .where(
          and(
            eq(aiReports.id, requestedAiReportId),
            eq(aiReports.userId, targetUserId)
          )
        )
        .limit(1);
      aiRow = picked;
    }
    if (!aiRow) {
      const [latest] = await db
        .select()
        .from(aiReports)
        .where(eq(aiReports.userId, targetUserId))
        .orderBy(desc(aiReports.createdAt))
        .limit(1);
      aiRow = latest;
    }
  }

  let aiAnalysis: PdfAiAnalysisAttachment | null = null;
  if (aiRow) {
    let parsedReport: AiCausalityReport;
    try {
      parsedReport = JSON.parse(aiRow.reportJson) as AiCausalityReport;
    } catch {
      parsedReport = parseAiCausalityResponse(aiRow.reportJson);
    }
    aiAnalysis = {
      createdAt: aiRow.createdAt,
      providerLabel: AI_PROVIDER_PRESETS[aiRow.provider]?.shortLabel ?? aiRow.provider,
      model: aiRow.model,
      fromIso: aiRow.fromIso,
      toIso: aiRow.toIso,
      episodeCount: aiRow.episodeCount,
      customQuestion: aiRow.customQuestion,
      report: parsedReport,
    };
  }

  const pdfBuffer = await renderToBuffer(
    React.createElement(HeadachePdfReport, {
      patientName,
      patientBirthDate,
      analytics,
      showWeather,
      showMeds,
      showTriggers,
      isDoctorView,
      aiAnalysis,
      locale,
    }) as React.ReactElement<React.ComponentProps<typeof import("@react-pdf/renderer").Document>>
  );

  const tz = process.env.TZ || "Europe/Berlin";
  const fromDe = fromDate.toLocaleDateString("de-DE", { timeZone: tz });
  const toDe = toDate.toLocaleDateString("de-DE", { timeZone: tz });
  const overlays = [
    showWeather ? "Wetter/Luftdruck" : null,
    showMeds ? "Medikamente/Hilfen" : null,
    showTriggers ? "Ernährung/Auslöser" : null,
  ]
    .filter(Boolean)
    .join(", ");

  if (doctorCtx) {
    await logActivity({
      req,
      ownerUserId: doctorCtx.patient.id,
      actorType: "doctor",
      actorLabel: `Arzt: ${doctorCtx.share.label}`,
      action: "doctor.pdf.exported",
      severity: "security",
      summary: `Arzt „${doctorCtx.share.label}“ hat PDF-Bericht exportiert (${fromDe} – ${toDe}, ${analytics.stats.episodeCount} Episoden)`,
      shareId: doctorCtx.share.id,
      details: {
        freigabe: doctorCtx.share.label,
        zeitraumVon: fromDate.toISOString(),
        zeitraumBis: toDate.toISOString(),
        ueberlagerungen: overlays || "nur Schmerzkurve",
        episoden: analytics.stats.episodeCount,
        mitKiAnalyse: Boolean(aiAnalysis),
        pdfGroesseBytes: pdfBuffer.byteLength,
      },
    });
  } else if (patientUser) {
    await logActivity({
      req,
      ownerUserId: patientUser.id,
      actorType: patientUser.role,
      actorLabel: `${patientUser.displayName} (${patientUser.username})`,
      action: "pdf.exported",
      severity: "info",
      summary: `PDF-Bericht exportiert (${fromDe} – ${toDe}, ${analytics.stats.episodeCount} Episoden)`,
      details: {
        zeitraumVon: fromDate.toISOString(),
        zeitraumBis: toDate.toISOString(),
        ueberlagerungen: overlays || "nur Schmerzkurve",
        episoden: analytics.stats.episodeCount,
        mitKiAnalyse: Boolean(aiAnalysis),
        pdfGroesseBytes: pdfBuffer.byteLength,
      },
    });
  }

  const dateSlug = now.toISOString().slice(0, 10);
  const filePrefix = locale === "en" ? "headache-report" : "kopfschmerz-bericht";
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filePrefix}-${dateSlug}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
