import { NextResponse } from "next/server";
import { clearDoctorSessionCookie, getActiveDoctorShare } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const active = await getActiveDoctorShare(token);
  if (active) {
    await logActivity({
      req,
      ownerUserId: active.patient.id,
      actorType: "doctor",
      actorLabel: `Arzt: ${active.share.label}`,
      action: "doctor.logout",
      severity: "security",
      summary: `Arzt-Sitzung „${active.share.label}“ beendet`,
      shareId: active.share.id,
      details: { label: active.share.label },
    });
  }
  await clearDoctorSessionCookie();
  return NextResponse.json({ ok: true });
}
