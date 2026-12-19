import { NextResponse } from "next/server";
import { clearPatientSessionCookie, getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (user) {
    await logActivity({
      req,
      ownerUserId: user.id,
      actorType: user.role,
      actorLabel: `${user.displayName} (${user.username})`,
      action: "auth.logout",
      severity: "info",
      summary: `Abgemeldet (${user.displayName})`,
    });
  }
  await clearPatientSessionCookie();
  return NextResponse.json({ ok: true });
}
