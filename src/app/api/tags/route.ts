import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { tags } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { DEFAULT_TAGS } from "@/lib/constants";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate, type Locale } from "@/lib/i18n/types";

function makeCreateTagSchema(locale: Locale) {
  return z.object({
    category: z.enum(["medication", "prophylaxis", "relief", "nutrition", "trigger"]),
    name: z
      .string()
      .trim()
      .min(
        1,
        translate(locale, "Name darf nicht leer sein", "Name must not be empty")
      )
      .max(80),
    defaultDosage: z.string().trim().max(40).nullable().optional(),
  });
}

const patchTagSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80).optional(),
  defaultDosage: z.string().trim().max(40).nullable().optional(),
  archived: z.boolean().optional(),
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
  const category = searchParams.get("category");
  const includeArchived = searchParams.get("includeArchived") === "true";

  const db = await getDb();

  // Automatische klinische Migration für bestehende Konten:
  // 1) Magnesium -> prophylaxis (kein MOH), Pfefferminzöl -> relief (lokale Hilfe)
  // 2) Ungenutzte Alt-Dosierungen (Paracetamol/Aspirin 500 mg) auf DGN-Standard 1000 mg aktualisieren
  // 3) Fehlende DGN/DMKG-Standard-Tags ergänzen (ohne Duplikate oder archivierte Einträge zu duplizieren)
  const userTagsAll = await db
    .select({
      id: tags.id,
      category: tags.category,
      name: tags.name,
      defaultDosage: tags.defaultDosage,
      usageCount: tags.usageCount,
    })
    .from(tags)
    .where(eq(tags.userId, user.id));

  const now = new Date().toISOString();

  // 1) Magnesium -> prophylaxis
  const legacyMagnesium = userTagsAll.find(
    (t) => t.category === "medication" && /^magnesium/i.test(t.name)
  );
  if (legacyMagnesium) {
    await db
      .update(tags)
      .set({ category: "prophylaxis" })
      .where(eq(tags.id, legacyMagnesium.id));
    legacyMagnesium.category = "prophylaxis";
  }

  // 2) Pfefferminzöl -> relief
  const legacyPeppermint = userTagsAll.find(
    (t) => t.category === "medication" && /^pfefferminz/i.test(t.name)
  );
  if (legacyPeppermint) {
    await db
      .update(tags)
      .set({ category: "relief", name: "Pfefferminzöl (10% lokal)", defaultDosage: null })
      .where(eq(tags.id, legacyPeppermint.id));
    legacyPeppermint.category = "relief";
    legacyPeppermint.name = "Pfefferminzöl (10% lokal)";
  }

  // 3) DGN-Standarddosierung für ungenutzte Alt-Tags (Paracetamol & Aspirin 500 mg -> 1000 mg)
  // sowie neutrales Umbenennen von "Stressabfall / Wochenende" -> "Stressabfall / Entspannung"
  for (const t of userTagsAll) {
    if (
      t.category === "medication" &&
      t.usageCount === 0 &&
      t.defaultDosage === "500 mg" &&
      (/^(paracetamol|aspirin|ass)/i.test(t.name))
    ) {
      await db
        .update(tags)
        .set({ defaultDosage: "1000 mg" })
        .where(eq(tags.id, t.id));
      t.defaultDosage = "1000 mg";
    }
    if (t.category === "trigger" && t.name === "Stressabfall / Wochenende") {
      await db
        .update(tags)
        .set({ name: "Stressabfall / Entspannung" })
        .where(eq(tags.id, t.id));
      t.name = "Stressabfall / Entspannung";
    }
  }

  // 4) Fehlende DGN/DMKG-Standard-Tags ergänzen (inkl. Prophylaxe, Triptane, Zyklus/Stressabfall)
  const existingNameKeys = new Set(
    userTagsAll.map((t) => `${t.category}:${t.name.toLowerCase()}`)
  );
  const hasAspirinAlias = userTagsAll.some(
    (t) => t.category === "medication" && /aspirin|\bass\b/i.test(t.name)
  );
  const hasPeppermintAlias = userTagsAll.some(
    (t) => t.category === "relief" && /pfefferminz/i.test(t.name)
  );
  const missingDefaults = DEFAULT_TAGS.filter((seed) => {
    if (existingNameKeys.has(`${seed.category}:${seed.name.toLowerCase()}`)) {
      return false;
    }
    if (seed.category === "medication" && /aspirin|\bass\b/i.test(seed.name) && hasAspirinAlias) {
      return false;
    }
    if (seed.category === "relief" && /pfefferminz/i.test(seed.name) && hasPeppermintAlias) {
      return false;
    }
    return true;
  }).map((t) => ({
    id: crypto.randomUUID(),
    userId: user.id,
    category: t.category,
    name: t.name,
    defaultDosage: t.defaultDosage ?? null,
    usageCount: 0,
    lastUsedAt: null,
    archived: false,
    createdAt: now,
  }));

  if (missingDefaults.length > 0) {
    await db.insert(tags).values(missingDefaults);
  }

  const conditions = [eq(tags.userId, user.id)];
  if (
    category === "medication" ||
    category === "prophylaxis" ||
    category === "relief" ||
    category === "nutrition" ||
    category === "trigger"
  ) {
    conditions.push(eq(tags.category, category));
  }
  if (!includeArchived) {
    conditions.push(eq(tags.archived, false));
  }

  // Häufigste zuerst, dann zuletzt genutzte (NULLS LAST in Postgres!), dann alphabetisch
  const list = await db
    .select()
    .from(tags)
    .where(and(...conditions))
    .orderBy(
      desc(tags.usageCount),
      sql`${tags.lastUsedAt} DESC NULLS LAST`,
      asc(tags.name)
    );

  return NextResponse.json({ tags: list });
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
  const parsed = makeCreateTagSchema(locale).safeParse(body);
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

  const db = await getDb();
  const existingList = await db
    .select()
    .from(tags)
    .where(
      and(eq(tags.userId, user.id), eq(tags.category, parsed.data.category))
    );

  const match = existingList.find(
    (t) => t.name.toLowerCase() === parsed.data.name.toLowerCase()
  );

  if (match) {
    if (match.archived) {
      await db
        .update(tags)
        .set({
          archived: false,
          defaultDosage: parsed.data.defaultDosage ?? match.defaultDosage,
        })
        .where(eq(tags.id, match.id));
      const [restored] = await db
        .select()
        .from(tags)
        .where(eq(tags.id, match.id))
        .limit(1);
      return NextResponse.json({ tag: restored, existed: true });
    }
    return NextResponse.json({ tag: match, existed: true });
  }

  const now = new Date().toISOString();
  const newTag = {
    id: crypto.randomUUID(),
    userId: user.id,
    category: parsed.data.category,
    name: parsed.data.name,
    defaultDosage: parsed.data.defaultDosage || null,
    usageCount: 0,
    lastUsedAt: null,
    archived: false,
    createdAt: now,
  };
  await db.insert(tags).values(newTag);
  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: "tag.created",
    severity: "info",
    summary: `Neuen Eintrag angelegt: ${newTag.name} (${newTag.category})`,
    details: { tagId: newTag.id, name: newTag.name, category: newTag.category, defaultDosage: newTag.defaultDosage },
  });

  return NextResponse.json({ tag: newTag, existed: false }, { status: 201 });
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
  const parsed = patchTagSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: translate(locale, "Ungültige Eingaben", "Invalid input") },
      { status: 400 }
    );
  }

  const db = await getDb();
  const [existing] = await db
    .select()
    .from(tags)
    .where(and(eq(tags.id, parsed.data.id), eq(tags.userId, user.id)))
    .limit(1);
  if (!existing) {
    return NextResponse.json(
      { error: translate(locale, "Tag nicht gefunden.", "Tag not found.") },
      { status: 404 }
    );
  }

  const updates: Partial<typeof tags.$inferInsert> = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.defaultDosage !== undefined)
    updates.defaultDosage = parsed.data.defaultDosage || null;
  if (parsed.data.archived !== undefined) updates.archived = parsed.data.archived;

  if (Object.keys(updates).length > 0) {
    await db.update(tags).set(updates).where(eq(tags.id, existing.id));
  }
  const [updated] = await db
    .select()
    .from(tags)
    .where(eq(tags.id, existing.id))
    .limit(1);
  return NextResponse.json({ tag: updated });
}
