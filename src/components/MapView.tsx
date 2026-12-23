"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibre from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { placeName, type Place } from "@/core/place";
import { WORD, type Look } from "@/core/stock";
import { call } from "./geo";

maplibre.setWorkerUrl("/vendor/maplibre/maplibre-gl-worker.mjs");
type Cell = { n: number; helps: number; lat: number; lon: number };
type Dot = { id: string; lat: number; lon: number; state: string };
const css = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const NONE = { type: "FeatureCollection" as const, features: [] };
export type At = { lat: number; lon: number; zoom: number };
type Props = { at: At; /** Shows a marker at `at` that can be dragged. */ onPick?: (p: { lat: number; lon: number }) => void; /** A still map of one place. */ pin?: boolean; you?: boolean; label: string };

export function MapView({ at, onPick, pin, you, label }: Props) {
  const box = useRef<HTMLDivElement>(null), map = useRef<maplibre.Map | null>(null), marker = useRef<maplibre.Marker | null>(null), first = useRef(at), pick = useRef(onPick);
  const [failed, setFailed] = useState(false);
  const picks = !!onPick;
  useEffect(() => { pick.current = onPick; }, [onPick]);

  useEffect(() => {
    let m: maplibre.Map, turn = 0;
    const a = first.current;
    try {
      m = new maplibre.Map({ container: box.current!, style: `https://tiles.openfreemap.org/styles/${matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "positron"}`, center: [a.lon, a.lat], zoom: a.zoom, maxZoom: 19, cooperativeGestures: !!pin || picks, attributionControl: { compact: true } });
    } catch { queueMicrotask(() => setFailed(true)); return; }
    map.current = m;
    m.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
    const end = () => { turn = -1; map.current = null; marker.current = null; m.remove(); };
    if (pin || picks) {
      marker.current = new maplibre.Marker({ color: css("--ink"), draggable: picks }).setLngLat([a.lon, a.lat]).addTo(m);
      if (picks) {
        marker.current.on("dragend", () => { const p = marker.current!.getLngLat(); pick.current?.({ lat: p.lat, lon: p.lng }); });
        m.on("click", (e) => { marker.current!.setLngLat(e.lngLat); pick.current?.({ lat: e.lngLat.lat, lon: e.lngLat.lng }); });
      }
      if (pin) return end;
    }
    const load = async () => {
      const src = m.getSource<maplibre.GeoJSONSource>("spots");
      if (!src) return;
      const b = m.getBounds(), z = m.getZoom(), mine = ++turn;
      const d = await call<{ cells: Cell[]; places: Dot[] }>(`/map?box=${[Math.max(-85, b.getSouth()), Math.max(-180, b.getWest()), Math.min(85, b.getNorth()), Math.min(180, b.getEast())].map((x) => x.toFixed(4)).join(",")}&zoom=${z.toFixed(1)}`).catch(() => null);
      if (!d || mine !== turn) return;
      src.setData({ type: "FeatureCollection", features: [
        ...d.cells.map((c) => ({ type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [c.lon, c.lat] }, properties: { n: c.n, state: c.helps ? "listed" : "unknown", label: c.n >= 1000 ? `${Math.round(c.n / 100) / 10}k` : c.n > 1 ? String(c.n) : "" } })),
        ...d.places.map((p) => ({ type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] }, properties: { n: 0, state: p.state, id: p.id, label: "" } })),
      ] });
    };
    m.on("load", () => {
      m.addSource("spots", { type: "geojson", data: NONE });
      const by = (o: Record<string, string>, rest: string) => ["match", ["get", "state"], ...Object.entries(o).flat(), rest] as unknown as maplibre.ExpressionSpecification;
      m.addLayer({ id: "spots", type: "circle", source: "spots", layout: { "circle-sort-key": ["match", ["get", "state"], "unknown", 0, "none", 0, 1] }, paint: {
        "circle-color": by({ stocked: css("--good"), low: css("--warn"), out: css("--bad"), listed: css("--sign") }, css("--paper")),
        "circle-stroke-color": by({ unknown: css("--map-none"), none: css("--map-none") }, css("--ink")), "circle-stroke-width": 2,
        "circle-radius": ["case", [">", ["get", "n"], 0], ["interpolate", ["linear"], ["ln", ["get", "n"]], 0, 6, 4, 13, 10, 28], ["match", ["get", "state"], "unknown", 6, "none", 6, 10]],
      } });
      m.addLayer({ id: "counts", type: "symbol", source: "spots", layout: { "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": 11.5, "text-allow-overlap": true }, paint: { "text-color": ["match", ["get", "state"], "listed", css("--on-sign"), css("--ink")] } });
      void load();
    });
    m.on("moveend", () => void load());
    m.on("click", "spots", (e) => {
      const f = e.features?.[0];
      if (!f || picks) return;
      const id = f.properties.id as string | undefined, c = (f.geometry as unknown as { coordinates: [number, number] }).coordinates;
      if (!id) return void m.easeTo({ center: c, zoom: m.getZoom() + 2.2 });
      const el = document.createElement("div"), a = document.createElement("a"), s = document.createElement("div");
      a.href = `/p/${id}`; a.textContent = "Open"; el.append(a, s);
      new maplibre.Popup({ maxWidth: "280px", offset: 10 }).setLngLat(c).setDOMContent(el).addTo(m);
      void call<Place & { look: Look }>(`/places/${id}`).then((p) => { a.textContent = placeName(p); s.textContent = WORD[p.look.state]; }).catch(() => undefined);
    });
    for (const [on, look] of [["mouseenter", "pointer"], ["mouseleave", ""]] as const) m.on(on, "spots", () => { m.getCanvas().style.cursor = look; });
    return end;
  }, [pin, picks]);

  const { lat, lon, zoom } = at;
  useEffect(() => {
    const m = map.current;
    if (!m || (lat === first.current.lat && lon === first.current.lon && zoom === first.current.zoom && !you)) return;
    first.current = { lat, lon, zoom };
    if (picks) { const p = marker.current!.getLngLat(); if (Math.abs(p.lat - lat) + Math.abs(p.lng - lon) < 1e-9) return; marker.current!.setLngLat([lon, lat]); }
    m.jumpTo({ center: [lon, lat], zoom });
    if (you) { marker.current?.remove(); marker.current = new maplibre.Marker({ color: css("--ink") }).setLngLat([lon, lat]).addTo(m); }
  }, [lat, lon, zoom, you, picks]);

  return failed ? <p className="note">This browser cannot draw the map. The list has the same places.</p> : <div ref={box} className="map" role="region" aria-label={label} />;
}
