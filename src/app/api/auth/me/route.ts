import { NextResponse } from "next/server";
import { count } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { parsePreferencesJson } from "@/lib/preferences";

export async function GET() {
  const db = await getDb();
  const [row] = await db.select({ value: count() }).from(users);
  const total = Number(row?.value ?? 0);
  const user = await getCurrentUser();

  return NextResponse.json({
    initialized: total > 0,
    user: user
      ? {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          birthDate: user.birthDate ?? null,
          role: user.role,
          defaultLat: user.defaultLat,
          defaultLon: user.defaultLon,
          defaultLocationName: user.defaultLocationName,
          preferences: parsePreferencesJson(user.preferencesJson),
        }
      : null,
  });
}
