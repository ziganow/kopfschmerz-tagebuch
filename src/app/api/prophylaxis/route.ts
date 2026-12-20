import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { prophylaxisDoses, prophylaxisPlans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate, type Locale } from "@/lib/i18n/types";

function makeCreatePlanSchema(locale: Locale) {
  return z.object({
    kind: z.literal("plan").optional().default("plan"),
    name: z
      .string()
      .trim()
      .min(
        2,
        translate(
          locale,
          "Bitte Namen des Medikaments angeben",
          "Please enter the medication name"
        )
      )
      .max(100),
    category: z
      .enum(["cgrp_injection", "oral_daily", "botox", "infusion", "supplement", "other"])
      .default("cgrp_injection"),
    dosage: z.string().trim().max(50).nullable().optional(),
    intervalDays: z.number().int().min(1).max(365).nullable().optional(),
    intervalLabel: z.string().trim().max(60).nullable().optional(),
    startedAt: z
      .string()
      .regex(
        /^\d{4}-\d{2}-\d{2}$/,
        translate(
          locale,
          "Startdatum bitte im Format JJJJ-MM-TT",
          "Please enter start date in YYYY-MM-DD format"
        )
      ),
    endedAt: z
      .string()
      .regex(
        /^\d{4}-\d{2}-\d{2}$/,
        translate(
          locale,
          "Enddatum bitte im Format JJJJ-MM-TT",
          "Please enter end date in YYYY-MM-DD format"
        )
      )
      .nullable()
      .optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    logInitialDose: z.boolean().optional().default(false),
    initialDoseAt: z.string().datetime().optional(),
    injectionSite: z.string().trim().max(60).nullable().optional(),
  });
}

const createDoseSchema = z.object({
  kind: z.literal("dose"),
  planId: z.string().min(1),
  takenAt: z.string().datetime().optional(),
  dosage: z.string().trim().max(50).nullable().optional(),
  injectionSite: z.string().trim().max(60).nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

const updatePlanSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(100).optional(),
  dosage: z.string().trim().max(50).nullable().optional(),
  intervalDays: z.number().int().min(1).max(365).nullable().optional(),
  intervalLabel: z.string().trim().max(60).nullable().optional(),
  startedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

function computeDueInfo(
  plan: typeof prophylaxisPlans.$inferSelect,
  doses: Array<typeof prophylaxisDoses.$inferSelect>
) {
  const lastDoseAt = doses[0]?.takenAt ?? null;
  if (plan.endedAt || !plan.intervalDays || plan.intervalDays <= 1) {
    return { lastDoseAt, nextDueAt: null, daysUntilDue: null };
  }
  const anchorIso = lastDoseAt ?? `${plan.startedAt}T09:00:00.000Z`;
  const anchorMs = new Date(anchorIso).getTime();
  if (Number.isNaN(anchorMs)) {
    return { lastDoseAt, nextDueAt: null, daysUntilDue: null };
  }
  const nextMs = anchorMs + plan.intervalDays * 24 * 60 * 60 * 1000;
  const daysUntilDue = Math.ceil((nextMs - Date.now()) / (24 * 60 * 60 * 1000));
  return {
    lastDoseAt,
    nextDueAt: new Date(nextMs).toISOString(),
    daysUntilDue,
  };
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

  const db = await getDb();
  const [plans, doses] = await Promise.all([
    db
      .select()
      .from(prophylaxisPlans)
      .where(eq(prophylaxisPlans.userId, user.id))
      .orderBy(desc(prophylaxisPlans.startedAt)),
    db
      .select()
      .from(prophylaxisDoses)
      .where(eq(prophylaxisDoses.userId, user.id))
      .orderBy(desc(prophylaxisDoses.takenAt)),
  ]);

  const dosesByPlan = new Map<string, Array<typeof prophylaxisDoses.$inferSelect>>();
  for (const d of doses) {
    const arr = dosesByPlan.get(d.planId) ?? [];
    arr.push(d);
    dosesByPlan.set(d.planId, arr);
  }

  const enriched = plans
    .map((p) => {
      const pDoses = dosesByPlan.get(p.id) ?? [];
      const due = computeDueInfo(p, pDoses);
      return {
        id: p.id,
        userId: p.userId,
        name: p.name,
        category: p.category,
        dosage: p.dosage,
        intervalDays: p.intervalDays,
        intervalLabel: p.intervalLabel,
        startedAt: p.startedAt,
        endedAt: p.endedAt,
        notes: p.notes,
        doses: pDoses.map((d) => ({
          id: d.id,
          planId: d.planId,
          takenAt: d.takenAt,
          dosage: d.dosage,
          injectionSite: d.injectionSite,
          notes: d.notes,
        })),
        ...due,
      };
    })
    .sort((a, b) => {
      const aActive = a.endedAt ? 1 : 0;
      const bActive = b.endedAt ? 1 : 0;
      if (aActive !== bActive) return aActive - bActive;
      return b.startedAt.localeCompare(a.startedAt);
    });

  return NextResponse.json({ plans: enriched });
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
  const db = await getDb();
  const now = new Date().toISOString();

  // Fall A: Einzelne Spritze / Dosis zu bestehendem Plan loggen
  if (body && body.kind === "dose") {
    const parsed = createDoseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            translate(locale, "Ungültige Dosis-Angaben.", "Invalid dose details."),
        },
        { status: 400 }
      );
    }

    const [plan] = await db
      .select()
      .from(prophylaxisPlans)
      .where(
        and(
          eq(prophylaxisPlans.id, parsed.data.planId),
          eq(prophylaxisPlans.userId, user.id)
        )
      )
      .limit(1);

    if (!plan) {
      return NextResponse.json(
        {
          error: translate(
            locale,
            "Langzeit-Therapie nicht gefunden.",
            "Long-term therapy not found."
          ),
        },
        { status: 404 }
      );
    }

    const doseId = crypto.randomUUID();
    const takenAt = parsed.data.takenAt ?? now;
    const dosage = parsed.data.dosage ?? plan.dosage ?? null;

    await db.insert(prophylaxisDoses).values({
      id: doseId,
      planId: plan.id,
      userId: user.id,
      takenAt,
      dosage,
      injectionSite: parsed.data.injectionSite ?? null,
      notes: parsed.data.notes ?? null,
      createdAt: now,
    });

    await logActivity({
      req,
      ownerUserId: user.id,
      actorType: user.role,
      actorLabel: `${user.displayName} (${user.username})`,
      action: "prophylaxis.dose.logged",
      severity: "info",
      summary: `Langzeit-Prophylaxe dokumentiert: ${plan.name}${dosage ? ` (${dosage})` : ""}`,
      details: {
        planName: plan.name,
        dosage,
        takenAt,
        injectionSite: parsed.data.injectionSite ?? null,
      },
    });

    return NextResponse.json({ ok: true, doseId }, { status: 201 });
  }

  // Fall B: Neuen Langzeit-Prophylaxe-Plan anlegen
  const parsed = makeCreatePlanSchema(locale).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          translate(locale, "Ungültige Eingaben.", "Invalid input."),
      },
      { status: 400 }
    );
  }

  const planId = crypto.randomUUID();
  await db.insert(prophylaxisPlans).values({
    id: planId,
    userId: user.id,
    name: parsed.data.name,
    category: parsed.data.category,
    dosage: parsed.data.dosage ?? null,
    intervalDays: parsed.data.intervalDays ?? null,
    intervalLabel: parsed.data.intervalLabel ?? null,
    startedAt: parsed.data.startedAt,
    endedAt: parsed.data.endedAt ?? null,
    notes: parsed.data.notes ?? null,
    createdAt: now,
    updatedAt: now,
  });

  if (parsed.data.logInitialDose) {
    const takenAt = parsed.data.initialDoseAt ?? `${parsed.data.startedAt}T09:00:00.000Z`;
    await db.insert(prophylaxisDoses).values({
      id: crypto.randomUUID(),
      planId,
      userId: user.id,
      takenAt,
      dosage: parsed.data.dosage ?? null,
      injectionSite: parsed.data.injectionSite ?? null,
      notes: "Start-Dosis",
      createdAt: now,
    });
  }

  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: "prophylaxis.plan.created",
    severity: "info",
    summary: `Langzeit-Prophylaxe angelegt: ${parsed.data.name}${
      parsed.data.dosage ? ` (${parsed.data.dosage})` : ""
    }`,
    details: {
      name: parsed.data.name,
      category: parsed.data.category,
      dosage: parsed.data.dosage ?? null,
      intervalDays: parsed.data.intervalDays ?? null,
      startedAt: parsed.data.startedAt,
    },
  });

  return NextResponse.json({ ok: true, id: planId }, { status: 201 });
}

export async function PATCH(req: Request) {
  const locale = getRequestLocale(req);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = updatePlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          translate(locale, "Ungültige Eingaben.", "Invalid input."),
      },
      { status: 400 }
    );
  }

  const db = await getDb();
  const [existing] = await db
    .select()
    .from(prophylaxisPlans)
    .where(
      and(
        eq(prophylaxisPlans.id, parsed.data.id),
        eq(prophylaxisPlans.userId, user.id)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json(
      {
        error: translate(
          locale,
          "Langzeit-Therapie nicht gefunden.",
          "Long-term therapy not found."
        ),
      },
      { status: 404 }
    );
  }

  const updates: Partial<typeof prophylaxisPlans.$inferInsert> = {
    updatedAt: new Date().toISOString(),
  };
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.dosage !== undefined) updates.dosage = parsed.data.dosage;
  if (parsed.data.intervalDays !== undefined) updates.intervalDays = parsed.data.intervalDays;
  if (parsed.data.intervalLabel !== undefined) updates.intervalLabel = parsed.data.intervalLabel;
  if (parsed.data.startedAt !== undefined) updates.startedAt = parsed.data.startedAt;
  if (parsed.data.endedAt !== undefined) updates.endedAt = parsed.data.endedAt;
  if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;

  await db
    .update(prophylaxisPlans)
    .set(updates)
    .where(eq(prophylaxisPlans.id, existing.id));

  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: "prophylaxis.plan.updated",
    severity: "info",
    summary: `Langzeit-Prophylaxe aktualisiert: ${updates.name ?? existing.name}`,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const locale = getRequestLocale(req);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const doseId = searchParams.get("doseId");
  const planId = searchParams.get("id");
  const db = await getDb();

  if (doseId) {
    await db
      .delete(prophylaxisDoses)
      .where(
        and(eq(prophylaxisDoses.id, doseId), eq(prophylaxisDoses.userId, user.id))
      );
    return NextResponse.json({ ok: true });
  }

  if (planId) {
    await db
      .delete(prophylaxisPlans)
      .where(
        and(eq(prophylaxisPlans.id, planId), eq(prophylaxisPlans.userId, user.id))
      );
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json(
    { error: translate(locale, "ID fehlt.", "ID is missing.") },
    { status: 400 }
  );
}
