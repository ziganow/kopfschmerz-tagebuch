import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { searchLocations } from "@/lib/weather";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") ?? "";
  const results = await searchLocations(q);
  return NextResponse.json({ results });
}
