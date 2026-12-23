import "server-only";
import { openNow, type Open } from "@/core/open";
import { metres, walk, type Place } from "@/core/place";
import { helps, order } from "@/core/stock";
import { countIn, inBox, type Box } from "./db";
import { addedIn, withLooks, type Seen } from "./live";

export type Wish = { who?: "w" | "m" | "all"; products?: boolean; wheel?: boolean; change?: boolean; bin?: boolean; free?: boolean; open?: boolean };
export type Found = Seen & { away: number; minutes: number; open: Open };
export const around = (lat: number, lon: number, m: number): Box => { const dy = m / 111_320, dx = m / (111_320 * Math.max(0.05, Math.cos((lat * Math.PI) / 180))); return { south: lat - dy, north: lat + dy, west: lon - dx, east: lon + dx }; };

/** Leaves a place out only when it is known not to fit. Unknown is shown as unknown, except for things a person must be sure of. */
function fits(p: Place & { open?: Open }, w: Wish): boolean {
  if (w.who && p.who && !(p.who === w.who || p.who === "all" || (p.who === "wm" && w.who !== "all"))) return false;
  if (w.who === "all" && p.who !== "all") return false;
  if (w.wheel && p.wheel !== "yes") return false;
  if (w.change && !p.change) return false;
  if (w.bin && !p.bin) return false;
  if (w.free && (p.fee || p.customers)) return false;
  return true;
}
/** A known dispenser is worth showing even when plain restrooms are closer. */
const WORTH = 5000;
const REACH = [800, 1600, 4000, 12_000, 50_000];
export async function near(at: { lat: number; lon: number }, wish: Wish, limit: number): Promise<{ results: Found[]; reach: number; more: boolean }> {
  const now = new Date();
  // Look further out only where there is little close by.
  let i = wish.products || wish.wheel || wish.change || wish.bin ? 2 : 1;
  while (i < REACH.length - 1 && countIn(around(at.lat, at.lon, REACH[i]!)) < 30) i++;
  for (; ; i++) {
    const reach = REACH[i]!, far = Math.max(reach, WORTH), box = around(at.lat, at.lon, far);
    const places = [...inBox(box, 6000), ...(await addedIn(box))].filter((p) => p.kind !== "building" && fits(p, wish)).map((p) => ({ p, away: Math.round(metres(at, p)) })).filter((x) => x.away <= far).sort((a, b) => a.away - b.away);
    // Of thousands in a big city, the nearest are enough, plus every one that should have products.
    const kept = places.filter((x, n) => n < 2500 || x.p.supply).slice(0, 4000);
    const looks = new Map((await withLooks(kept.map((x) => x.p), now.getTime())).map((s) => [s.id, s.look]));
    const all = kept.map(({ p, away }) => ({ ...p, look: looks.get(p.id)!, away }))
      .filter((f) => f.look.state !== "gone" && (f.away <= reach || helps(f.look.state)) && (!wish.products || helps(f.look.state)))
      .map((f) => ({ ...f, minutes: walk(f.away), open: { open: null } as Open }));
    const rough = all.sort(order).slice(0, limit * 3 + 40).map((f) => ({ ...f, open: openNow(f, now) })).filter((f) => !wish.open || f.open.open !== false);
    const results = rough.sort(order);
    if (results.length < Math.min(10, limit) && i < REACH.length - 1) continue;
    return { results: results.slice(0, limit), reach, more: results.length > limit };
  }
}
