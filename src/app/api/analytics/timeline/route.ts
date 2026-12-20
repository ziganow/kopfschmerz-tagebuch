import { NextResponse } from "next/server";
import { getActiveDoctorShare, getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { buildTimelineAnalytics } from "@/lib/episodes-service";
import {
  applyDoctorSharePermissions,
  parseDoctorPermissions,
} from "@/lib/doctor-permissions";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

export async function GET(req: Request) {
  const locale = getRequestLocale(req);
  const { searchParams } = new URL(req.url);
  const shareToken = searchParams.get("shareToken") ?? undefined;

  let targetUserId: string | null = null;
  let maxRangeDays: number | null = null;
  let doctorCtx: Awaited<ReturnType<typeof getActiveDoctorShare>> = null;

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
    targetUserId = doctorCtx.patient.id;
    maxRangeDays = doctorCtx.share.rangeDays ?? null;
  } else {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
        { status: 401 }
      );
    }
    targetUserId = user.id;
  }

  const now = new Date();
  const daysParam = searchParams.get("days");
  let fromParam = searchParams.get("from");
  let toParam = searchParams.get("to");

  let toDate = toParam ? new Date(toParam) : now;
  if (Number.isNaN(toDate.getTime())) toDate = now;

  let fromDate: Date;
  if (fromParam && !Number.isNaN(new Date(fromParam).getTime())) {
    fromDate = new Date(fromParam);
  } else {
    const days = Math.min(365, Math.max(1, Number(daysParam || 30)));
    fromDate = new Date(toDate.getTime() - days * 24 * 60 * 60 * 1000);
  }

  // Falls Arzt-Freigabe auf einen Maximalzeitraum beschränkt ist
  if (maxRangeDays != null) {
    const minAllowed = new Date(now.getTime() - maxRangeDays * 24 * 60 * 60 * 1000);
    if (fromDate < minAllowed) {
      fromDate = minAllowed;
    }
  }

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

  if (doctorCtx) {
    const perms = parseDoctorPermissions(doctorCtx.share.permissionsJson);
    const analytics = applyDoctorSharePermissions(rawAnalytics, perms);
    const tz = process.env.TZ || "Europe/Berlin";
    const fromDe = fromDate.toLocaleDateString("de-DE", { timeZone: tz });
    const toDe = toDate.toLocaleDateString("de-DE", { timeZone: tz });
    await logActivity({
      req,
      ownerUserId: doctorCtx.patient.id,
      actorType: "doctor",
      actorLabel: `Arzt: ${doctorCtx.share.label}`,
      action: "doctor.analytics.viewed",
      severity: "security",
      summary: `Arzt „${doctorCtx.share.label}“ hat Auswertung angesehen (${fromDe} – ${toDe}, ${analytics.stats.episodeCount} Episoden)`,
      shareId: doctorCtx.share.id,
      details: {
        freigabe: doctorCtx.share.label,
        zeitraumVon: fromDate.toISOString(),
        zeitraumBis: toDate.toISOString(),
        episodenAngezeigt: analytics.stats.episodeCount,
        kopfschmerztage: analytics.stats.headacheDays,
        medikamententage: analytics.stats.medicationDays,
      },
    });
    return NextResponse.json({
      ...analytics,
      doctorPermissions: perms,
    });
  }

  return NextResponse.json(rawAnalytics);
}
