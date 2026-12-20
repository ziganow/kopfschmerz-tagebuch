import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { contextEvents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

const patchEventSchema = z.object({
  occurredAt: z.string().datetime().optional(),
  dosage: z.string().trim().max(40).nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const locale = getRequestLocale(req);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }
  const { id } = await context.params;
  const db = await getDb();
  const [existing] = await db
    .select()
    .from(contextEvents)
    .where(and(eq(contextEvents.id, id), eq(contextEvents.userId, user.id)))
    .limit(1);
  if (!existing) {
    return NextResponse.json(
      { error: translate(locale, "Eintrag nicht gefunden.", "Entry not found.") },
      { status: 404 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = patchEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: translate(locale, "Ungültige Eingaben", "Invalid input") },
      { status: 400 }
    );
  }

  const updates: Partial<typeof contextEvents.$inferInsert> = {};
  if (parsed.data.occurredAt !== undefined) updates.occurredAt = parsed.data.occurredAt;
  if (parsed.data.dosage !== undefined) updates.dosage = parsed.data.dosage;
  if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;

  if (Object.keys(updates).length > 0) {
    await db.update(contextEvents).set(updates).where(eq(contextEvents.id, id));
  }
  const [updated] = await db
    .select()
    .from(contextEvents)
    .where(eq(contextEvents.id, id))
    .limit(1);
  return NextResponse.json({ event: updated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const locale = getRequestLocale(req);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }
  const { id } = await context.params;
  const db = await getDb();
  const [existing] = await db
    .select({ id: contextEvents.id, label: contextEvents.label, category: contextEvents.category })
    .from(contextEvents)
    .where(and(eq(contextEvents.id, id), eq(contextEvents.userId, user.id)))
    .limit(1);
  if (!existing) {
    return NextResponse.json(
      { error: translate(locale, "Eintrag nicht gefunden.", "Entry not found.") },
      { status: 404 }
    );
  }
  await db.delete(contextEvents).where(eq(contextEvents.id, id));
  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: "event.deleted",
    severity: "info",
    summary: `Begleitinfo gelöscht: ${existing.label}`,
    details: { eventId: id, label: existing.label, category: existing.category },
  });
  return NextResponse.json({ ok: true });
}
