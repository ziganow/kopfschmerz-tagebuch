"use client";

import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin } from "lucide-react";
import type { EpisodeDto } from "@/lib/client-types";
import { formatDateTimeLoc, useI18n } from "@/lib/i18n";
import { getPainLevelInfo } from "@/lib/constants";

interface GeoHeatmapProps {
  episodes: EpisodeDto[];
}

interface GeoCluster {
  key: string;
  lat: number;
  lon: number;
  label: string;
  readingCount: number;
  episodeIds: Set<string>;
  intensitySum: number;
  maxIntensity: number;
  lastAt: string;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function GeoHeatmap({ episodes }: GeoHeatmapProps) {
  const { tr, locale } = useI18n();
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  const clusters = useMemo(() => {
    const map = new Map<string, GeoCluster>();
    for (const ep of episodes) {
      for (const r of ep.readings) {
        if (r.latitude == null || r.longitude == null) continue;
        // ~110m cluster grid
        const key = `${r.latitude.toFixed(3)},${r.longitude.toFixed(3)}`;
        const effectiveLvl = r.intensity > 0 ? r.intensity : ep.peakIntensity;
        const existing = map.get(key);
        if (!existing) {
          map.set(key, {
            key,
            lat: r.latitude,
            lon: r.longitude,
            label:
              r.locationLabel ||
              `${r.latitude.toFixed(3)}°, ${r.longitude.toFixed(3)}°`,
            readingCount: 1,
            episodeIds: new Set([ep.id]),
            intensitySum: effectiveLvl,
            maxIntensity: effectiveLvl,
            lastAt: r.recordedAt,
          });
        } else {
          const n = existing.readingCount + 1;
          existing.lat = (existing.lat * existing.readingCount + r.latitude) / n;
          existing.lon = (existing.lon * existing.readingCount + r.longitude) / n;
          existing.readingCount = n;
          existing.episodeIds.add(ep.id);
          existing.intensitySum += effectiveLvl;
          existing.maxIntensity = Math.max(existing.maxIntensity, effectiveLvl);
          if (r.recordedAt > existing.lastAt) existing.lastAt = r.recordedAt;
          if (
            r.locationLabel &&
            existing.label.includes("°")
          ) {
            existing.label = r.locationLabel;
          }
        }
      }
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        b.episodeIds.size - a.episodeIds.size || b.readingCount - a.readingCount
    );
  }, [episodes]);

  useEffect(() => {
    const el = mapElRef.current;
    if (!el || clusters.length === 0) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(el, {
      scrollWheelZoom: false,
      attributionControl: true,
    });
    mapInstanceRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    }).addTo(map);

    const maxCount = Math.max(1, ...clusters.map((c) => c.readingCount));
    const bounds = L.latLngBounds([]);

    for (const c of clusters) {
      const avg = c.intensitySum / c.readingCount;
      const color = getPainLevelInfo(Math.round(avg)).color;
      const weight = c.readingCount / maxCount;
      const baseRadius = 12 + weight * 14;

      // Multi-layer heatmap glow (outer halo -> mid ring -> core)
      L.circleMarker([c.lat, c.lon], {
        radius: baseRadius * 2.1,
        stroke: false,
        fillColor: color,
        fillOpacity: 0.16,
        interactive: false,
      }).addTo(map);

      L.circleMarker([c.lat, c.lon], {
        radius: baseRadius * 1.35,
        stroke: false,
        fillColor: color,
        fillOpacity: 0.32,
        interactive: false,
      }).addTo(map);

      const core = L.circleMarker([c.lat, c.lon], {
        radius: Math.max(8, baseRadius * 0.72),
        color: "#ffffff",
        weight: 2,
        fillColor: color,
        fillOpacity: 0.88,
      }).addTo(map);

      const popupHtml = `
        <div style="font-size:12px;line-height:1.45;color:#0f172a;min-width:170px;">
          <div style="font-weight:700;margin-bottom:4px;">${escapeHtml(c.label)}</div>
          <div>${tr("Episoden", "Episodes")}: <strong>${c.episodeIds.size}</strong> · ${tr("Messpunkte", "Readings")}: <strong>${c.readingCount}</strong></div>
          <div>${tr("Ø Stärke", "Avg. intensity")}: <strong>${avg.toFixed(1)}/10</strong> · Max: <strong>${c.maxIntensity}/10</strong></div>
          <div style="color:#475569;font-size:11px;margin-top:3px;">
            ${tr("Koordinaten", "Coordinates")}: ${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}<br/>
            ${tr("Zuletzt", "Last")}: ${escapeHtml(formatDateTimeLoc(c.lastAt, locale))}
          </div>
        </div>
      `;
      core.bindPopup(popupHtml);
      bounds.extend([c.lat, c.lon]);
    }

    if (clusters.length === 1) {
      map.setView([clusters[0].lat, clusters[0].lon], 13);
    } else if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [clusters, tr, locale]);

  if (clusters.length === 0) {
    return (
      <div className="rounded-xl p-6 bg-[var(--surface-elevated)] border border-[var(--border)] text-center text-xs text-[var(--text-muted)]">
        {tr(
          "Im gewählten Zeitraum sind noch keine GPS-Koordinaten vorhanden. Sobald Episoden mit Standort (oder Standard-Ort) gespeichert werden, erscheint hier die Geo-Heatmap.",
          "No GPS coordinates are available for the selected period yet. As soon as episodes with a location (or default location) are saved, the geo heatmap will appear here."
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={mapElRef}
        className="w-full h-72 sm:h-80 rounded-xl overflow-hidden border border-[var(--border)] z-0"
        aria-label={tr(
          "Geo-Heatmap der Kopfschmerz-Standorte",
          "Geo heatmap of headache locations"
        )}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <span>
          {tr(
            "Kreisgröße = Häufigkeit · Farbe = Ø Schmerzstärke (grün → gelb → orange → rot) · Klick für Details",
            "Circle size = frequency · Colour = avg. pain intensity (green → yellow → orange → red) · Click for details"
          )}
        </span>
        <span>
          {clusters.length}{" "}
          {tr("Standort(e) im Zeitraum", "location(s) in period")}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {clusters.slice(0, 8).map((c) => {
          const avg = c.intensitySum / c.readingCount;
          const info = getPainLevelInfo(Math.round(avg));
          return (
            <span
              key={c.key}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs border bg-[var(--surface-elevated)]"
              style={{ borderColor: `${info.color}80` }}
            >
              <MapPin className="w-3 h-3 shrink-0" style={{ color: info.color }} />
              <span className="font-medium">{c.label}</span>
              <span className="text-[var(--text-muted)]">
                {c.episodeIds.size}× · Ø {avg.toFixed(1)}/10
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
