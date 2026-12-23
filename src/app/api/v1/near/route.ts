import { z } from "zod";
import { metres, SOURCES, sourceOf, type SourceId } from "@/core/place";
import { endpoint, lat, lon, OPEN, yes } from "@/server/api";
import { near } from "@/server/find";
import { listedTeams } from "@/server/live";

const schema = z.object({ lat, lon, who: z.enum(["w", "m", "all"]).optional(), products: yes, wheel: yes, change: yes, bin: yes, free: yes, open: yes, limit: z.coerce.number().int().min(1).max(100).default(40), format: z.enum(["json", "geojson"]).default("json") });
export const GET = endpoint({ name: "near", perMinute: 60, schema }, async ({ lat, lon, limit, format, ...wish }) => {
  const [r, teams] = await Promise.all([near({ lat, lon }, wish, limit), listedTeams()]);
  const campus = teams.find((t) => metres(t, { lat, lon }) < 4500);
  const credit = [...new Set(r.results.map((p) => sourceOf(p.id)))].filter((s): s is Exclude<SourceId, "add"> => s !== "add").map((s) => ({ name: SOURCES[s].name, licence: SOURCES[s].licence, url: SOURCES[s].url }));
  if (format === "json") return { ...r, credit, ...(campus ? { campus: { id: campus.id, name: campus.name } } : {}) };
  return Response.json({ type: "FeatureCollection", credit, features: r.results.map(({ lat, lon, ...p }) => ({ type: "Feature", id: p.id, geometry: { type: "Point", coordinates: [lon, lat] }, properties: p })) }, { headers: { "Content-Type": "application/geo+json", "Cache-Control": "no-store", ...OPEN } });
});
