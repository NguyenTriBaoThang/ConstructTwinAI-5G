"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Compass, Download, MapPin } from "lucide-react";
import { Badge, Button } from "@/components/ui/Primitives";

export interface SiteGeoMapProps {
  geojson: any;
  className?: string;
}

export function SiteGeoMap({ geojson, className = "h-[360px] w-full" }: SiteGeoMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [selectedFeature, setSelectedFeature] = useState<any>(null);
  const [webglError, setWebglError] = useState("");

  useEffect(() => {
    if (!containerRef.current || !geojson?.features) return;
    if (mapRef.current) {
      const src = mapRef.current.getSource("site") as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(geojson);
      return;
    }

    const center: [number, number] = geojson.metadata?.center || [106.7717, 10.8505];

    try {
      // Point MapLibre v6 ES module worker explicitly to /public so Next.js Webpack never mangles worker URL
      maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
      const map = new maplibregl.Map({
        container: containerRef.current,
        center,
        zoom: 17.6,
        pitch: 52,
        bearing: -26,
        attributionControl: false,
        // 100% self-contained offline dark architectural GeoJSON vector style (zero external tile CDN failures!)
        style: {
          version: 8,
          sources: {
            site: {
              type: "geojson",
              data: geojson,
            },
          },
          layers: [
            {
              id: "bg-dark",
              type: "background",
              paint: { "background-color": "#060d19" },
            },
            {
              id: "site-perimeter-fill",
              type: "fill",
              source: "site",
              filter: ["==", ["get", "kind"], "site_boundary"],
              paint: { "fill-color": "#0f213a", "fill-opacity": 0.65 },
            },
            {
              id: "site-perimeter-line",
              type: "line",
              source: "site",
              filter: ["==", ["get", "kind"], "site_boundary"],
              paint: { "line-color": "#06B6D4", "line-width": 2, "line-dasharray": [4, 2] },
            },
            {
              id: "gnb-5g-sectors",
              type: "fill",
              source: "site",
              filter: ["==", ["get", "kind"], "gnb_sector"],
              paint: { "fill-color": "#06B6D4", "fill-opacity": 0.11 },
            },
            {
              id: "gnb-5g-sector-border",
              type: "line",
              source: "site",
              filter: ["==", ["get", "kind"], "gnb_sector"],
              paint: { "line-color": "#22D3EE", "line-width": 1, "line-opacity": 0.35 },
            },
            {
              id: "hazard-zones-fill",
              type: "fill",
              source: "site",
              filter: ["==", ["get", "kind"], "hazard_zone"],
              paint: { "fill-color": ["get", "color"], "fill-opacity": 0.28 },
            },
            {
              id: "hazard-zones-line",
              type: "line",
              source: "site",
              filter: ["==", ["get", "kind"], "hazard_zone"],
              paint: { "line-color": ["get", "color"], "line-width": 2 },
            },
            {
              id: "buildings-3d",
              type: "fill-extrusion",
              source: "site",
              filter: ["==", ["get", "kind"], "building_extrusion"],
              paint: {
                "fill-extrusion-color": "#1d4ed8",
                "fill-extrusion-height": ["get", "height_m"],
                "fill-extrusion-base": ["get", "base_m"],
                "fill-extrusion-opacity": 0.78,
              },
            },
            {
              id: "asset-points",
              type: "circle",
              source: "site",
              filter: ["==", ["get", "kind"], "asset_point"],
              paint: {
                "circle-radius": 6,
                "circle-stroke-width": 2,
                "circle-stroke-color": "#07101f",
                "circle-color": [
                  "match",
                  ["get", "status"],
                  "CRITICAL", "#EF4444",
                  "WARNING", "#F59E0B",
                  "DELAYED", "#F97316",
                  "COMPLETED", "#10B981",
                  "#06B6D4",
                ],
              },
            },
          ],
        },
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");

      map.on("click", "asset-points", (e: maplibregl.MapLayerMouseEvent) => {
        const f = e.features?.[0];
        if (f) {
          setSelectedFeature({
            ...f.properties,
            coords: (f.geometry as any)?.coordinates,
          });
        }
      });

      map.on("mouseenter", "asset-points", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "asset-points", () => {
        map.getCanvas().style.cursor = "";
      });

      mapRef.current = map;
    } catch (err: any) {
      setWebglError(err?.message || "MapLibre WebGL context unavailable.");
    }

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [geojson]);

  const exportGeoJson = () => {
    if (!geojson) return;
    const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: "application/geo+json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${geojson.metadata?.project_code || "site"}_wgs84.geojson`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">Geospatial 3D GIS Twin &amp; 5G gNB Sectors (MapLibre GL)</h2>
            <Badge status="IMPLEMENTED">EPSG:4326 WGS-84</Badge>
          </div>
          <p className="text-[11px] text-slate-400">
            {geojson?.metadata?.location || "Ho Chi Minh City"} ({geojson?.metadata?.center?.[1]?.toFixed(4)}°N, {geojson?.metadata?.center?.[0]?.toFixed(4)}°E) • 3D Extruded Tower, 3-Sector 5G n78 Coverage &amp; Hazard Polygons
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={exportGeoJson}>
          <Download className="h-3.5 w-3.5" /> Export GeoJSON
        </Button>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-navy-700 bg-navy-950">
        {webglError ? (
          <div className="flex h-[320px] items-center justify-center p-4 text-xs text-amber-300">{webglError}</div>
        ) : (
          <div ref={containerRef} className={className} />
        )}

        {/* Map Legend */}
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2.5 rounded-lg border border-navy-700/90 bg-navy-950/85 px-3 py-1.5 text-[10px] font-mono backdrop-blur">
          <span className="text-blue-400">■ 3D Extrusion</span>
          <span className="text-cyan-400">■ 5G n78 Sectors</span>
          <span className="text-red-400">■ Crane Hazard</span>
          <span className="text-amber-400">■ Excavation</span>
          <span className="text-emerald-400">● Healthy Asset</span>
        </div>

        {selectedFeature && (
          <div className="absolute right-12 bottom-3 max-w-xs rounded-lg border border-cyan-500/40 bg-navy-950/92 p-3 text-xs backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-cyan-400 inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {selectedFeature.asset_code}</span>
              <Badge status={selectedFeature.status}>{selectedFeature.status}</Badge>
            </div>
            <div className="mt-1 font-medium text-white">{selectedFeature.name}</div>
            {Array.isArray(selectedFeature.coords) && (
              <div className="mt-1 font-mono text-[10px] text-slate-400">
                WGS-84: {Number(selectedFeature.coords[1]).toFixed(6)}°N, {Number(selectedFeature.coords[0]).toFixed(6)}°E
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
