import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { doctorShares } from "@/db/schema";
import {
  generatePin,
  generateShareToken,
  getCurrentUser,
  hashSecret,
} from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import {
  DEFAULT_DOCTOR_PERMISSIONS,
  formatBlockedPermissionsSummary,
  parseDoctorPermissions,
} from "@/lib/doctor-permissions";

const permissionsSchema = z.object({
  allowAiAnalysis: z.boolean().optional(),
  allowNutritionAndTriggers: z.boolean().optional(),
  allowLocationAndGeo: z.boolean().optional(),
  allowPersonalNotes: z.boolean().optional(),
  allowBirthDate: z.boolean().optional(),
});

const createShareSchema = z.object({
  label: z.string().trim().min(2, "Bitte Bezeichnung angeben").max(80),
  expiresInDays: z.number().int().min(1).max(365).default(14),
  rangeDays: z.number().int().min(7).max(730).nullable().optional(),
  permissions: permissionsSchema.optional(),
  customPin: z
    .string()
    .trim()
    .regex(/^[0-9]{4,12}$/, "PIN muss 4–12 Ziffern haben")
    .optional(),
});

const updatePermissionsSchema = z.object({
  id: z.string().min(1),
  permissions: permissionsSchema,
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const db = await getDb();
  const list = await db
    .select({
      id: doctorShares.id,
      token: doctorShares.token,
      label: doctorShares.label,
      rangeDays: doctorShares.rangeDays,
      permissionsJson: doctorShares.permissionsJson,
      expiresAt: doctorShares.expiresAt,
      revokedAt: doctorShares.revokedAt,
      lastAccessedAt: doctorShares.lastAccessedAt,
      accessCount: doctorShares.accessCount,
      createdAt: doctorShares.createdAt,
    })
    .from(doctorShares)
    .where(eq(doctorShares.userId, user.id))
    .orderBy(desc(doctorShares.createdAt));

  const shares = list.map((s) => ({
    id: s.id,
    token: s.token,
    label: s.label,
    rangeDays: s.rangeDays,
    permissions: parseDoctorPermissions(s.permissionsJson),
    expiresAt: s.expiresAt,
    revokedAt: s.revokedAt,
    lastAccessedAt: s.lastAccessedAt,
    accessCount: s.accessCount,
    createdAt: s.createdAt,
  }));

  const origin = process.env.APP_ORIGIN || "";
  return NextResponse.json({ shares, appOrigin: origin });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createShareSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben" },
      { status: 400 }
    );
  }

  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000
  ).toISOString();
  const token = generateShareToken();
  const pin = parsed.data.customPin || generatePin();
  const id = crypto.randomUUID();

  const permissions = {
    ...DEFAULT_DOCTOR_PERMISSIONS,
    ...(parsed.data.permissions ?? {}),
  };

  const db = await getDb();
  await db.insert(doctorShares).values({
    id,
    userId: user.id,
    token,
    pinHash: hashSecret(pin),
    label: parsed.data.label,
    rangeDays: parsed.data.rangeDays ?? null,
    permissionsJson: JSON.stringify(permissions),
    expiresAt,
    revokedAt: null,
    lastAccessedAt: null,
    accessCount: 0,
    createdAt: now.toISOString(),
  });

  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: "doctor_share.created",
    severity: "security",
    summary: `Arzt-Freigabe „${parsed.data.label}“ erstellt (gültig ${parsed.data.expiresInDays} Tage · ${formatBlockedPermissionsSummary(permissions)})`,
    shareId: id,
    details: {
      label: parsed.data.label,
      expiresInDays: parsed.data.expiresInDays,
      expiresAt,
      rangeDays: parsed.data.rangeDays ?? "alle",
      berechtigungen: formatBlockedPermissionsSummary(permissions),
    },
  });

  return NextResponse.json(
    {
      share: {
        id,
        token,
        label: parsed.data.label,
        rangeDays: parsed.data.rangeDays ?? null,
        permissions,
        expiresAt,
        createdAt: now.toISOString(),
      },
      pin,
      sharePath: `/arzt/${token}`,
    },
    { status: 201 }
  );
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updatePermissionsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ungültige Berechtigungen." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const [existing] = await db
    .select()
    .from(doctorShares)
    .where(and(eq(doctorShares.id, parsed.data.id), eq(doctorShares.userId, user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Freigabe nicht gefunden." }, { status: 404 });
  }

  const currentPerms = parseDoctorPermissions(existing.permissionsJson);
  const nextPerms = {
    ...currentPerms,
    ...parsed.data.permissions,
  };

  await db
    .update(doctorShares)
    .set({ permissionsJson: JSON.stringify(nextPerms) })
    .where(eq(doctorShares.id, existing.id));

  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: "doctor_share.permissions_updated",
    severity: "security",
    summary: `Berechtigungen für Arzt „${existing.label}“ geändert (${formatBlockedPermissionsSummary(nextPerms)})`,
    shareId: existing.id,
    details: {
      label: existing.label,
      berechtigungen: formatBlockedPermissionsSummary(nextPerms),
    },
  });

  return NextResponse.json({ ok: true, id: existing.id, permissions: nextPerms });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id fehlt." }, { status: 400 });
  }

  const db = await getDb();
  const [existing] = await db
    .select({ id: doctorShares.id, label: doctorShares.label })
    .from(doctorShares)
    .where(and(eq(doctorShares.id, id), eq(doctorShares.userId, user.id)))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Freigabe nicht gefunden." }, { status: 404 });
  }

  await db
    .update(doctorShares)
    .set({ revokedAt: new Date().toISOString() })
    .where(eq(doctorShares.id, id));

  await logActivity({
    req,
    ownerUserId: user.id,
    actorType: user.role,
    actorLabel: `${user.displayName} (${user.username})`,
    action: "doctor_share.revoked",
    severity: "security",
    summary: `Arzt-Freigabe „${existing.label}“ widerrufen`,
    shareId: existing.id,
    details: { label: existing.label },
  });

  return NextResponse.json({ ok: true });
}
