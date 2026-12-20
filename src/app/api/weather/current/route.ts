import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { fetchAndStoreWeatherSnapshot, reverseGeocodeLabel } from "@/lib/weather";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/types";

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
  const latParam = searchParams.get("lat");
  const lonParam = searchParams.get("lon");

  const lat = latParam != null ? Number(latParam) : user.defaultLat;
  const lon = lonParam != null ? Number(lonParam) : user.defaultLon;

  if (lat == null || lon == null || Number.isNaN(lat) || Number.isNaN(lon)) {
    return NextResponse.json({ weather: null, reason: "no_location" });
  }

  let locationLabel =
    latParam != null && lonParam != null
      ? await reverseGeocodeLabel(lat, lon, locale)
      : user.defaultLocationName;
  if (!locationLabel) {
    locationLabel = `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
  }

  const weather = await fetchAndStoreWeatherSnapshot({
    userId: user.id,
    lat,
    lon,
    timestampIso: new Date().toISOString(),
    locationLabel,
  });

  return NextResponse.json({ weather });
}
