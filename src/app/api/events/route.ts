import { NextResponse } from "next/server";
import { and, desc, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { contextEvents, episodes } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { insertContextEvents } from "@/lib/episodes-service";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

const createEventsSchema = z.object({
  episodeId: z.string().nullable().optional(),
  items: z
    .array(
      z.object({
        tagId: z.string().nullable().optional(),
        category: z.enum(["medication", "prophylaxis", "relief", "nutrition", "trigger"]),
        label: z.string().trim().min(1).max(80),
        dosage: z.string().trim().max(40).nullable().optional(),
        occurredAt: z.string().datetime().optional(),
        notes: z.string().trim().max(300).nullable().optional(),
      })
    )
    .min(1),
});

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
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const db = await getDb();
  const conditions = [eq(contextEvents.userId, user.id)];
  if (from) conditions.push(gte(contextEvents.occurredAt, from));
  if (to) conditions.push(lte(contextEvents.occurredAt, to));

  const list = await db
    .select()
    .from(contextEvents)
    .where(and(...conditions))
    .orderBy(desc(contextEvents.occurredAt))
    .limit(200);

  return NextResponse.json({ events: list });
}

export async function POST(req: Request) {
  const locale = getRequestLocale(req);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = createEventsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          translate(locale, "Ungültige Eingaben", "Invalid input"),
      },
      { status: 400 }
    );
  }

  const episodeId: string | null = parsed.data.episodeId ?? null;
  if (episodeId) {
    const db = await getDb();
    const [ep] = await db
      .select({ id: episodes.id })
      .from(episodes)
      .where(and(eq(episodes.id, episodeId), eq(episodes.userId, user.id)))
      .limit(1);
    if (!ep) {
      return NextResponse.json(
        { error: translate(locale, "Episode nicht gefunden.", "Episode not found.") },
        { status: 404 }
      );
    }
  }

  const created = await insertContextEvents(user.id, episodeId, parsed.data.items);
  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: "event.logged",
    severity: "info",
    summary: `Eintrag gespeichert: ${created
      .map((e) => `${e.label}${e.dosage ? ` (${e.dosage})` : ""}`)
      .join(", ")}`,
    details: {
      episodeId,
      items: created.map((e) => ({
        category: e.category,
        label: e.label,
        dosage: e.dosage,
        occurredAt: e.occurredAt,
      })),
    },
  });
  return NextResponse.json({ events: created }, { status: 201 });
}
