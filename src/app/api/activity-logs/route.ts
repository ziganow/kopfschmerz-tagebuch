import { NextResponse } from "next/server";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { getDb } from "@/db";
import { activityLogs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

function csvEscape(value: unknown): string {
  const str = value == null ? "" : String(value);
  if (str.includes('"') || str.includes(";") || str.includes("\n")) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export async function GET(req: Request) {
  const locale = getRequestLocale(req);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const filter = searchParams.get("filter") || "all";
  const format = searchParams.get("format") || "json";
  const limitParam = Number(searchParams.get("limit") || 200);
  const limit = Math.min(500, Math.max(10, Number.isFinite(limitParam) ? limitParam : 200));

  const db = await getDb();

  // Admins sehen zusätzlich herrenlose Sicherheits-Events (z.B. Fehl-Logins unbekannter Nutzer / ungültige Arzt-Links)
  const ownerCondition =
    user.role === "admin"
      ? or(eq(activityLogs.ownerUserId, user.id), isNull(activityLogs.ownerUserId))
      : eq(activityLogs.ownerUserId, user.id);

  const rows = await db
    .select()
    .from(activityLogs)
    .where(ownerCondition)
    .orderBy(desc(activityLogs.createdAt))
    .limit(limit);

  const filtered = rows.filter((r) => {
    if (filter === "doctor") {
      return r.actorType === "doctor" || r.action.startsWith("doctor");
    }
    if (filter === "security") {
      return (
        r.severity === "warning" ||
        r.severity === "security" ||
        r.action.startsWith("auth.") ||
        r.action.startsWith("doctor") ||
        r.action.startsWith("user.")
      );
    }
    if (filter === "diary") {
      return (
        r.action.startsWith("episode.") ||
        r.action.startsWith("reading.") ||
        r.action.startsWith("event.") ||
        r.action.startsWith("tag.") ||
        r.action === "pdf.exported"
      );
    }
    return true;
  });

  if (format === "csv") {
    const header = [
      translate(locale, "Zeitstempel", "Timestamp"),
      translate(locale, "Akteur-Typ", "Actor Type"),
      translate(locale, "Akteur", "Actor"),
      translate(locale, "Aktion", "Action"),
      translate(locale, "Stufe", "Level"),
      translate(locale, "Zusammenfassung", "Summary"),
      translate(locale, "IP-Adresse", "IP Address"),
      "User-Agent",
      translate(locale, "Details", "Details"),
    ].join(";");
    const tz = process.env.TZ || "Europe/Berlin";
    const dateLocale = locale === "en" ? "en-GB" : "de-DE";
    const lines = filtered.map((r) => {
      const localTs = new Date(r.createdAt).toLocaleString(dateLocale, {
        timeZone: tz,
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      return [
        csvEscape(localTs),
        csvEscape(r.actorType),
        csvEscape(r.actorLabel),
        csvEscape(r.action),
        csvEscape(r.severity),
        csvEscape(r.summary),
        csvEscape(r.ipAddress),
        csvEscape(r.userAgent),
        csvEscape(r.detailsJson),
      ].join(";");
    });
    const csvContent = "\uFEFF" + [header, ...lines].join("\n");
    const dateSlug = new Date().toISOString().slice(0, 10);
    const filePrefix =
      locale === "en" ? "headache-activity-log" : "kopfschmerz-aktivitaetslog";
    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filePrefix}-${dateSlug}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const parsedLogs = filtered.map((r) => {
    let details: Record<string, unknown> | null = null;
    if (r.detailsJson) {
      try {
        details = JSON.parse(r.detailsJson);
      } catch {
        details = null;
      }
    }
    return {
      id: r.id,
      createdAt: r.createdAt,
      actorType: r.actorType,
      actorLabel: r.actorLabel,
      action: r.action,
      severity: r.severity,
      summary: r.summary,
      details,
      ipAddress: r.ipAddress,
      userAgent: r.userAgent,
      shareId: r.shareId,
    };
  });

  const counts = {
    total: rows.length,
    doctor: rows.filter((r) => r.actorType === "doctor" || r.action.startsWith("doctor")).length,
    warnings: rows.filter((r) => r.severity === "warning").length,
  };

  return NextResponse.json({ logs: parsedLogs, counts });
}
