import type { Place, Supply } from "./place";

/** One tap by one visitor. Nothing in it says who. */
export type Level = "ok" | "low" | "out";
export type Report = {
  id: string; at: number;
  pads?: Level; tampons?: Level;
  /** "none": there is no supply here at all. "refill": a caretaker filled it. "gone": the restroom is closed or not there. */
  kind: "stock" | "none" | "refill" | "gone";
  cost?: "free" | "paid";
  /** The visitor scanned the sign in the room, or their phone says they stand next to it. */
  there?: boolean;
};
export type State = "stocked" | "low" | "out" | "listed" | "none" | "gone" | "unknown";
export type Item = { state: Level; people: number; at: number };
export type Look = {
  state: State; pads?: Item; tampons?: Item;
  /** How much the recent reports weigh together. One person standing there now is 2. */
  weight: number; people: number; at?: number; refilled?: number; cost?: "free" | "paid";
};

const HOUR = 3_600_000;
export const HALF_LIFE = 36 * HOUR;
/** Below this the reports are too old to describe today. A single tap gets there in about a week. */
export const FAINT = 0.05;
const VALUE: Record<Level, number> = { ok: 1, low: 0.5, out: 0 };
const DAY = 24 * HOUR;

/** A report loses half its say every 36 hours, and counts double when the visitor was shown to be there. */
export const weigh = (r: Report, now: number) => (r.there ? 2 : 1) * 0.5 ** (Math.max(0, now - r.at) / HALF_LIFE);
const level = (x: number): Level => (x >= 0.65 ? "ok" : x >= 0.25 ? "low" : "out");

function item(reports: Report[], key: "pads" | "tampons", now: number): (Item & { weight: number }) | undefined {
  const own = reports.filter((r) => r[key]);
  const weight = own.reduce((a, r) => a + weigh(r, now), 0);
  if (weight < FAINT) return;
  return { state: level(own.reduce((a, r) => a + weigh(r, now) * VALUE[r[key]!], 0) / weight), people: own.length, at: Math.max(...own.map((r) => r.at)), weight };
}

/** Works out what is probably in the room now. Every page and the caretaker's list use this one rule. */
export function look(supply: Supply | undefined, all: Report[], now: number): Look {
  const reports = all.filter((r) => r.at <= now + 5 * 60_000).toSorted((a, b) => b.at - a.at);
  const closed = reports.filter((r) => r.kind === "gone" && now - r.at < 60 * DAY);
  const alive = reports.find((r) => r.kind !== "gone");
  // Two people must say a place is gone, and nobody since may have used it.
  if (closed.length >= 2 && (!alive || alive.at < closed[0]!.at)) return { state: "gone", weight: 0, people: closed.length, at: closed[0]!.at };

  const refill = reports.find((r) => r.kind === "refill");
  // Filling the dispenser ends the story of what came before it.
  const since = reports.filter((r) => r.kind === "stock" && (!refill || r.at >= refill.at) || r === refill);
  const pads = item(since, "pads", now);
  const tampons = item(since, "tampons", now);
  const cost = reports.find((r) => r.cost)?.cost;
  const seen = [pads, tampons].filter((x) => !!x);
  const none = reports.filter((r) => r.kind === "none" && now - r.at < 180 * DAY);
  const lastStock = reports.find((r) => r.kind === "stock" || r.kind === "refill");
  const missing = none.length > 0 && (!lastStock || lastStock.at < none[0]!.at) && (none.length >= 2 || none[0]!.there || supply === undefined || supply === "none");
  if (missing) return { state: "none", weight: weigh(none[0]!, now), people: none.length, at: none[0]!.at, cost };

  if (seen.length) {
    const best = seen.some((x) => x.state === "ok") ? "stocked" : seen.some((x) => x.state === "low") ? "low" : "out";
    const bare = ({ state, people, at }: Item): Item => ({ state, people, at });
    return { state: best, pads: pads && bare(pads), tampons: tampons && bare(tampons), weight: Math.max(...seen.map((x) => x.weight)), people: since.filter((r) => weigh(r, now) >= FAINT).length, at: Math.max(...seen.map((x) => x.at)), refilled: refill?.at, cost };
  }
  if (supply === "none") return { state: "none", weight: 0, people: 0 };
  if (supply || lastStock) return { state: "listed", weight: 0, people: 0, at: lastStock?.at, cost };
  return { state: "unknown", weight: 0, people: 0 };
}

export const WORD: Record<State, string> = { stocked: "Stocked", low: "Running low", out: "Empty", listed: "Should have products", none: "No products", gone: "Closed or gone", unknown: "Nobody has checked" };
/** The order of a list: what is likely to help first, then how far it is. */
export const RANK: Record<State, number> = { stocked: 0, low: 1, listed: 1, unknown: 2, out: 3, none: 3, gone: 4 };
/** Metres a person would walk further for a surer thing. */
const DETOUR: Record<State, number> = { stocked: 0, listed: 250, low: 250, unknown: 0, out: 0, none: 400, gone: 9000 };
export const helps = (s: State) => RANK[s] < 2;
export function order<T extends { away: number; look: Look; open?: { open: boolean | null } }>(a: T, b: T): number {
  const g = (x: T) => (helps(x.look.state) && x.away <= 5000 ? 0 : x.look.state === "unknown" ? 1 : 2);
  // Past an hour on foot, a sure thing no longer beats a closer maybe.
  const c = (x: T) => x.away + DETOUR[x.look.state] + (x.open?.open === false ? 3000 : 0);
  return g(a) - g(b) || c(a) - c(b);
}

export function ago(at: number, now: number): string {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 2) return "just now";
  if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? "an hour ago" : `${h} hours ago`;
  const d = Math.round(h / 24);
  if (d < 14) return d === 1 ? "yesterday" : `${d} days ago`;
  return d < 60 ? `${Math.round(d / 7)} weeks ago` : d < 700 ? `${Math.round(d / 30.4)} months ago` : `${Math.round(d / 365)} years ago`;
}

/** The one line under a name. It always says where the knowledge comes from. */
export function because(l: Look, p: Pick<Place, "supply" | "kind">, now: number, supplyText: Record<Supply, string>): string {
  const n = l.people;
  if (l.state === "stocked" || l.state === "low" || l.state === "out") {
    if (l.refilled && l.at === l.refilled) return `Filled by its caretaker ${ago(l.refilled, now)}`;
    return n === 1 ? `One visitor said so ${ago(l.at!, now)}` : `${n} visitors, last ${ago(l.at!, now)}`;
  }
  if (l.state === "gone") return `${n} visitors could not get in, last ${ago(l.at!, now)}`;
  if (l.state === "none") return n ? `${n === 1 ? "One visitor" : `${n} visitors`} found nothing here, ${n === 1 ? "" : "last "}${ago(l.at!, now)}` : supplyText.none;
  if (l.state === "listed") return p.supply ? `${supplyText[p.supply]}. No recent visitor` : `A visitor found products ${ago(l.at!, now)}`;
  return p.kind === "building" ? "Nobody has added its restrooms yet" : "The map knows the restroom, not what is in it";
}
