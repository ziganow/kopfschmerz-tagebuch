import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, seedDefaultTagsForUser } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser, hashSecret } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, "Benutzername / E-Mail: mindestens 2 Zeichen erforderlich.")
    .max(120, "Benutzername / E-Mail: maximal 120 Zeichen.")
    .regex(
      /^[a-zA-Z0-9._@+-]+$/,
      "Benutzername / E-Mail: nur Buchstaben, Zahlen sowie @ . _ + - erlaubt."
    ),
  displayName: z
    .string()
    .trim()
    .min(2, "Anzeigename: mindestens 2 Zeichen erforderlich.")
    .max(80),
  password: z
    .string()
    .min(8, "Passwort: mindestens 8 Zeichen erforderlich.")
    .max(128),
  role: z.enum(["admin", "patient"]).default("patient"),
});

export async function GET() {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }
  if (me.role !== "admin") {
    return NextResponse.json({ error: "Nur für Admins." }, { status: 403 });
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
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }
  if (me.role !== "admin") {
    return NextResponse.json({ error: "Nur für Admins." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben" },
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
      { error: "Dieser Benutzername existiert bereits." },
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
