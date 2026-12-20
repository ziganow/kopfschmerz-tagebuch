import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, seedDefaultTagsForUser } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser, hashSecret } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate, type Locale } from "@/lib/i18n/types";

function makeCreateUserSchema(locale: Locale) {
  return z.object({
    username: z
      .string()
      .trim()
      .min(
        2,
        translate(
          locale,
          "Benutzername / E-Mail: mindestens 2 Zeichen erforderlich.",
          "Username / email: at least 2 characters required."
        )
      )
      .max(
        120,
        translate(
          locale,
          "Benutzername / E-Mail: maximal 120 Zeichen.",
          "Username / email: maximum 120 characters."
        )
      )
      .regex(
        /^[a-zA-Z0-9._@+-]+$/,
        translate(
          locale,
          "Benutzername / E-Mail: nur Buchstaben, Zahlen sowie @ . _ + - erlaubt.",
          "Username / email: only letters, numbers and @ . _ + - allowed."
        )
      ),
    displayName: z
      .string()
      .trim()
      .min(
        2,
        translate(
          locale,
          "Anzeigename: mindestens 2 Zeichen erforderlich.",
          "Display name: at least 2 characters required."
        )
      )
      .max(80),
    password: z
      .string()
      .min(
        8,
        translate(
          locale,
          "Passwort: mindestens 8 Zeichen erforderlich.",
          "Password: at least 8 characters required."
        )
      )
      .max(128),
    role: z.enum(["admin", "patient"]).default("patient"),
  });
}

export async function GET(req: Request) {
  const locale = getRequestLocale(req);
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }
  if (me.role !== "admin") {
    return NextResponse.json(
      { error: translate(locale, "Nur für Admins.", "Admins only.") },
      { status: 403 }
    );
  }
  const db = await getDb();
  const list = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
      defaultLocationName: users.defaultLocationName,
      createdAt: users.createdAt,
    })
    .from(users);

  return NextResponse.json({ users: list });
}

export async function POST(req: Request) {
  const locale = getRequestLocale(req);
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json(
      { error: translate(locale, "Nicht angemeldet.", "Not signed in.") },
      { status: 401 }
    );
  }
  if (me.role !== "admin") {
    return NextResponse.json(
      { error: translate(locale, "Nur für Admins.", "Admins only.") },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = makeCreateUserSchema(locale).safeParse(body);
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
  const usernameLower = parsed.data.username.toLowerCase();
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, usernameLower))
    .limit(1);
  if (existing) {
    return NextResponse.json(
      {
        error: translate(
          locale,
          "Dieser Benutzername existiert bereits.",
          "This username already exists."
        ),
      },
      { status: 409 }
    );
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.insert(users).values({
    id,
    username: usernameLower,
    displayName: parsed.data.displayName,
    passwordHash: hashSecret(parsed.data.password),
    role: parsed.data.role,
    createdAt: now,
  });

  await seedDefaultTagsForUser(id);

  await logActivity({
    req,
    ownerUserId: me.id,
    actorType: "admin",
    actorLabel: `${me.displayName} (${me.username})`,
    action: "user.created",
    severity: "security",
    summary: `Neues Konto angelegt: ${parsed.data.displayName} (${usernameLower}, Rolle: ${parsed.data.role})`,
    details: { createdUserId: id, username: usernameLower, role: parsed.data.role },
  });

  return NextResponse.json(
    {
      user: {
        id,
        username: usernameLower,
        displayName: parsed.data.displayName,
        role: parsed.data.role,
        createdAt: now,
      },
    },
    { status: 201 }
  );
}
