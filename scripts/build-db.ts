/** Turns the snapshots in data/ into one searchable SQLite file. Runs before every build and start. */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { gunzipSync } from "node:zlib";
import type { Place, SourceId, Supply } from "../src/core/place.ts";

const DIR = new URL("../.data/", import.meta.url).pathname, OUT = `${DIR}places.db`;
const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url));
const sources = ["osm", "nyc", "au", "campus"] as const satisfies SourceId[];
const stamp = createHash("sha256").update(read("scripts/build-db.ts")).update(read("data/about.json"));
stamp.update(read("data/towns.ndjson.gz"));
for (const s of sources) stamp.update(read(`data/${s}.ndjson.gz`));
const key = stamp.digest("hex");
if (process.argv.includes("--if-stale") && existsSync(OUT)) {
  const old = new DatabaseSync(OUT, { readOnly: true });
  const row = old.prepare("select value from facts where key = 'stamp'").get() as { value: string } | undefined;
  old.close();
  if (row && JSON.parse(row.value) === key) process.exit(0);
}
const began = Date.now();
mkdirSync(DIR, { recursive: true });
const TMP = `${OUT}.new`;
rmSync(TMP, { force: true });
const db = new DatabaseSync(TMP);
db.exec(`
pragma journal_mode = off; pragma synchronous = off;
create table places (n integer primary key, id text not null, team text, doc text not null);
create virtual table spots using rtree_i32(n, x0, x1, y0, y1);
create table cells (z integer, y integer, x integer, n integer, helps integer, lat real, lon real, primary key (z, y, x)) without rowid;
create table towns (n integer primary key, name text, english text, region text, cc text, lat real, lon real, people integer);
create virtual table names using fts5(name, content='', tokenize="unicode61 remove_diacritics 2", prefix='2 3');
create virtual table townnames using fts5(name, content='', tokenize="unicode61 remove_diacritics 2", prefix='2 3');
create table facts (key text primary key, value text);
begin;`);
const place = db.prepare("insert into places values (?,?,?,?)"), spot = db.prepare("insert into spots values (?,?,?,?,?)"), cell = db.prepare("insert into cells values (?,?,?,?,?,?,?)"), fact = db.prepare("insert into facts values (?,?)");

/** Zoomed-out maps show counts per square. A square at zoom z is 64 pixels wide. */
export const TOP = 12;
type Cell = { n: number; helps: number; lat: number; lon: number };
const cells = Array.from({ length: TOP + 1 }, () => new Map<number, Cell>());
const called = db.prepare("insert into names (rowid, name) values (?,?)"), town = db.prepare("insert into towns values (?,?,?,?,?,?,?,?)"), townname = db.prepare("insert into townnames (rowid, name) values (?,?)");
type Land = { places: number; listed: number; paid: number; none: number; bin: number };
const lands = new Map<string, Land>();
const supplies: Partial<Record<`${SourceId}:${Supply | "unknown"}`, number>> = {};
let n = 0;
for (const s of sources) for (const line of gunzipSync(read(`data/${s}.ndjson.gz`)).toString("utf8").split("\n")) {
  const p = JSON.parse(line) as Place;
  place.run(++n, p.id, p.team ?? null, line);
  const x = Math.round(p.lon * 1e6), y = Math.round(p.lat * 1e6);
  spot.run(n, x, x, y, y);
  if (p.name) called.run(n, [p.name, p.area, p.teamName].filter(Boolean).join(" "));
  if (p.kind === "building") continue;
  const helps = p.supply && p.supply !== "none" ? 1 : 0;
  supplies[`${s}:${p.supply ?? "unknown"}`] = (supplies[`${s}:${p.supply ?? "unknown"}`] ?? 0) + 1;
  const sin = Math.sin((Math.max(-85, Math.min(85, p.lat)) * Math.PI) / 180), wx = (p.lon + 180) / 360, wy = 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
  for (let z = 0; z <= TOP; z++) {
    const size = 2 ** z * 8, k = Math.floor(wy * size) * size + Math.floor(wx * size);
    const c = cells[z]!.get(k);
    if (c) { c.n++; c.helps += helps; c.lat += p.lat; c.lon += p.lon; } else cells[z]!.set(k, { n: 1, helps, lat: p.lat, lon: p.lon });
  }
  const c = p.cc ?? "Elsewhere";
  const l = lands.get(c) ?? lands.set(c, { places: 0, listed: 0, paid: 0, none: 0, bin: 0 }).get(c)!;
  l.places++; if (helps) l[p.supply === "paid" ? "paid" : "listed"]++; if (p.supply === "none") l.none++; if (p.bin) l.bin++;
}
// Bigger towns first, so the row number doubles as the ranking.
const towns = gunzipSync(read("data/towns.ndjson.gz")).toString("utf8").split("\n").map((l) => JSON.parse(l) as [string, string | null, string | null, string, number, number, number, number]).sort((a, b) => b[6] - a[6] || b[7] - a[7]);
towns.forEach((t, i) => { town.run(i + 1, t[0], t[1], t[2], t[3], t[4], t[5], t[6]); townname.run(i + 1, `${t[0]} ${t[1] ?? ""} ${t[2] ?? ""}`); });
cells.forEach((m, z) => { const size = 2 ** z * 8; for (const [k, c] of m) cell.run(z, Math.floor(k / size), k % size, c.n, c.helps, +(c.lat / c.n).toFixed(5), +(c.lon / c.n).toFixed(5)); });
fact.run("stamp", JSON.stringify(key));
fact.run("about", read("data/about.json").toString());
fact.run("supplies", JSON.stringify(supplies));
fact.run("countries", JSON.stringify([...lands].map(([name, l]) => ({ name, ...l })).sort((a, b) => b.places - a.places)));
db.exec("commit; create unique index place_id on places (id); create index place_team on places (team) where team is not null; analyze;");
db.close();
renameSync(TMP, OUT);
console.log(`[data] ${n.toLocaleString("en")} places in ${((Date.now() - began) / 1000).toFixed(1)} s`, supplies);
