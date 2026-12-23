import "server-only";
import { LRUCache } from "lru-cache";
import { metres, walk } from "@/core/place";

/**
 * OpenStreetMap's own search, used for street addresses and nearby shops. Its rules allow one request a second and ask for answers to be kept.
 * The visitor's address is not passed on, and a position is rounded to about 500 metres first.
 */
const HOST = process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org";
const kept = new LRUCache<string, object>({ max: 3000, ttl: 7 * 86_400_000 });
let last: Promise<unknown> = Promise.resolve();
let waiting = 0;
async function ask<T extends object>(path: string): Promise<T | null> {
  const had = kept.get(path);
  if (had) return had as T;
  if (waiting >= 4) return null;
  waiting++;
  const turn = last.then(async () => {
    try {
      const r = await fetch(`${HOST}${path}`, { headers: { "User-Agent": `HerMap/2 (${process.env.SITE_URL || "self-hosted"})`, "Accept-Language": "en" }, signal: AbortSignal.timeout(6000) });
      if (!r.ok) return null;
      const d = (await r.json()) as T;
      kept.set(path, d);
      return d;
    } catch { return null; } finally { waiting--; }
  });
  last = turn.then(() => new Promise((ok) => setTimeout(ok, 1100)));
  return turn;
}
type Raw = { osm_type: string; osm_id: number; lat: string; lon: string; name: string; display_name: string; type: string };
export async function address(q: string) {
  const r = await ask<Raw[]>(`/search?format=jsonv2&limit=4&q=${encodeURIComponent(q)}`);
  return r?.map((x) => ({ name: x.name || x.display_name.split(",").slice(0, 2).join(","), note: x.display_name, lat: +x.lat, lon: +x.lon })) ?? null;
}
const place = (x: Raw) => x.display_name.split(", ").slice(x.name ? 1 : 0).slice(0, 2).join(" ");
export type Shop = { name: string; type: "pharmacy" | "supermarket" | "convenience"; where: string; lat: number; lon: number; away: number; minutes: number; url: string };
export async function shops(at: { lat: number; lon: number }): Promise<Shop[] | null> {
  const la = Math.round(at.lat * 200) / 200, lo = Math.round(at.lon * 200) / 200, d = 0.02, w = d / Math.max(0.2, Math.cos((la * Math.PI) / 180));
  const box = `viewbox=${(lo - w).toFixed(3)},${(la + d).toFixed(3)},${(lo + w).toFixed(3)},${(la - d).toFixed(3)}&bounded=1&format=jsonv2&limit=20`;
  const found = await Promise.all([ask<Raw[]>(`/search?amenity=pharmacy&${box}`), ask<Raw[]>(`/search?q=supermarket&${box}`)]);
  if (found.every((f) => !f)) return null;
  const all = found.flatMap((f) => f ?? []).filter((x) => x.name && /^(pharmacy|supermarket|convenience)$/.test(x.type)).map((x): Shop => {
    const away = Math.round(metres(at, { lat: +x.lat, lon: +x.lon }));
    return { name: x.name, type: x.type as Shop["type"], where: place(x), lat: +x.lat, lon: +x.lon, away, minutes: walk(away), url: `https://www.openstreetmap.org/${x.osm_type}/${x.osm_id}` };
  });
  return [...new Map(all.map((s) => [s.url, s])).values()].sort((a, b) => a.away - b.away).slice(0, 6);
}
