import "server-only";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import type { Place, SourceId, Supply } from "@/core/place";

/** The published lists. Read-only: rebuilt from data/ by scripts/build-db.ts and never written to by the site. */
const FILE = resolve(process.env.PLACES_DB || ".data/places.db");
let db: DatabaseSync | null = null;
const cache = new Map<string, StatementSync>();
function sql(q: string): StatementSync {
  if (!db) {
    if (!existsSync(FILE)) throw new Error("The places database is missing. Run `node scripts/build-db.ts`.");
    db = new DatabaseSync(FILE, { readOnly: true });
    db.exec("pragma mmap_size = 268435456; pragma cache_size = -16000;");
  }
  let s = cache.get(q);
  if (!s) cache.set(q, (s = db.prepare(q)));
  return s;
}
type Arg = string | number;
const all = <T>(q: string, ...a: Arg[]) => sql(q).all(...a) as T[];
const parse = (rows: { doc: string }[]) => rows.map((r) => JSON.parse(r.doc) as Place);
const facts = new Map<string, unknown>();
const fact = <T>(key: string): T => { if (!facts.has(key)) facts.set(key, JSON.parse(all<{ value: string }>("select value from facts where key = ?", key)[0]!.value)); return facts.get(key) as T; };

export type Box = { south: number; west: number; north: number; east: number };
const M = (x: number) => Math.round(x * 1e6);
export const inBox = (b: Box, limit = 4000) => parse(all("select doc from spots s join places p on p.n = s.n where x0 >= ? and x1 <= ? and y0 >= ? and y1 <= ? limit ?", M(b.west), M(b.east), M(b.south), M(b.north), limit));
export const countIn = (b: Box) => all<{ n: number }>("select count(*) n from spots where x0 >= ? and x1 <= ? and y0 >= ? and y1 <= ?", M(b.west), M(b.east), M(b.south), M(b.north))[0]!.n;
export const byId = (id: string) => parse(all("select doc from places where id = ?", id))[0];
export const byIds = (ids: string[]) => (ids.length ? parse(all(`select doc from places where id in (select value from json_each(?))`, JSON.stringify(ids))) : []);
export const byTeam = (team: string) => parse(all("select doc from places where team = ?", team));
export function cells(b: Box, z: number) {
  const size = 2 ** z * 8, y = (lat: number) => { const s = Math.sin((lat * Math.PI) / 180); return Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size); }, x = (lon: number) => Math.floor(((lon + 180) / 360) * size);
  return all<{ n: number; helps: number; lat: number; lon: number }>("select n, helps, lat, lon from cells where z = ? and y between ? and ? and x between ? and ? limit 2500", z, y(b.north), y(b.south), x(b.west), x(b.east));
}

export type Hit = { name: string; note?: string; lat: number; lon: number; id?: string };
const match = (q: string) => q.normalize("NFC").split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean).slice(0, 6).map((w) => `"${w}"*`).join(" ");
let region: Intl.DisplayNames | null = null;
export const countryName = (cc: string) => { try { return (region ??= new Intl.DisplayNames("en", { type: "region" })).of(cc) ?? cc; } catch { return cc; } };
const LATIN = /^[\p{Script=Latin}\p{P}\p{N}\s]+$/u;
export function search(q: string): { towns: Hit[]; places: Hit[] } {
  const m = match(q);
  if (!m) return { towns: [], places: [] };
  const exact = q.trim().toLowerCase();
  const towns = all<{ name: string; english: string | null; region: string | null; cc: string; lat: number; lon: number; people: number }>("select t.* from townnames f join towns t on t.n = f.rowid where townnames match ? order by f.rowid limit 40", m)
    // "Paris" should give the city, and "Paris, Texas" is found by adding the state.
    .map((t) => ({ t, w: ((t.english ?? t.name).toLowerCase() === exact || t.name.toLowerCase() === exact ? 3 : (t.english ?? t.name).toLowerCase().startsWith(exact) ? 1.5 : 0) + Math.log10(t.people + 10) }))
    .sort((a, b) => b.w - a.w).slice(0, 5).map(({ t }) => ({ name: t.english ?? t.name, note: [t.region && LATIN.test(t.region) && t.region !== t.name ? t.region : null, countryName(t.cc)].filter(Boolean).join(", "), lat: t.lat, lon: t.lon }));
  const places = parse(all("select p.doc from names f join places p on p.n = f.rowid where names match ? order by p.team is null, rank limit 6", m)).map((p) => ({ name: p.name!, note: [p.area ?? p.where, p.teamName ?? p.cc].filter(Boolean).join(", "), lat: p.lat, lon: p.lon, id: p.id }));
  return { towns, places };
}

export type About = Record<Exclude<SourceId, "add">, { at: string; places: number }>;
export const about = () => fact<About>("about");
export type Land = { name: string; places: number; listed: number; paid: number; none: number; bin: number };
export const countries = () => fact<Land[]>("countries");
export const supplies = () => fact<Partial<Record<`${SourceId}:${Supply | "unknown"}`, number>>>("supplies");
/** One line of numbers for the front page and the gap page. */
export function totals() {
  const c = countries(), sum = (k: "places" | "listed" | "paid" | "none") => c.reduce((a, x) => a + x[k], 0);
  return { places: sum("places"), listed: sum("listed"), paid: sum("paid"), none: sum("none"), countries: c.length };
}
