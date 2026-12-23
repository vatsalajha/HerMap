import { z } from "zod";
import { endpoint, UserError } from "@/server/api";
import { cells, inBox } from "@/server/db";
import { addedIn, withLooks } from "@/server/live";

const schema = z.object({ box: z.string().regex(/^-?[\d.]+(,-?[\d.]+){3}$/, "Give south,west,north,east"), zoom: z.coerce.number().min(0).max(22) });
/** Counts for far away, single places from zoom 13 on. */
export const GET = endpoint({ name: "map", perMinute: 240, schema }, async ({ box, zoom }) => {
  const [s, w, n, e] = box.split(",").map(Number) as [number, number, number, number];
  if (s >= n || w >= e || Math.abs(s) > 90 || Math.abs(n) > 90) throw new UserError("That box is not on the map.", 400);
  const b = { south: Math.max(-85, s), west: Math.max(-180, w), north: Math.min(85, n), east: Math.min(180, e) };
  if (zoom < 13 || (n - s) * (e - w) > 0.2) return { cells: cells(b, Math.min(12, Math.floor(zoom))), places: [] };
  const seen = await withLooks([...inBox(b, 1500), ...(await addedIn(b))].filter((p) => p.kind !== "building"));
  return { cells: [], places: seen.filter((p) => p.look.state !== "gone").map((p) => ({ id: p.id, lat: p.lat, lon: p.lon, state: p.look.state })) };
});
