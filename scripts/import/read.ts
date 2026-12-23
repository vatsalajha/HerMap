/** Turns the downloads in .raw into the small, tidy snapshots in data/. Unknown stays unknown: nothing is guessed. */
import { createReadStream, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import { gzipSync } from "node:zlib";
import { feature } from "topojson-client";
import type { Place, Supply, Who } from "../../src/core/place.ts";
import { metres } from "../../src/core/place.ts";
import { fromAustralia, fromNewYork } from "../../src/core/hours.ts";

type Tags = Record<string, string>;
const yes = (v?: string) => v === "yes" || v === "only" || v === "designated";
const flag = (v?: string) => (v === undefined ? undefined : /^(yes|room|limited|counter)$/.test(v) ? true : v === "no" ? false : undefined);
const clean = <T extends object>(o: T): T => { for (const k of Object.keys(o) as (keyof T)[]) if (o[k] === undefined || o[k] === "") delete o[k]; return o; };
const short = (s: string | undefined, n = 90) => { const x = s?.replace(/\s+/g, " ").trim(); return !x ? undefined : x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x; };

// ---- which country a point is in -------------------------------------------------------------------------------
type Ring = [number, number][];
const world = createRequire(import.meta.url)("world-atlas/countries-10m.json");
const lands = (feature(world, world.objects.countries) as unknown as { features: { properties: { name: string }; geometry: { type: string; coordinates: Ring[] | Ring[][] } }[] }).features.flatMap((f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates as Ring[]] : (f.geometry.coordinates as Ring[][])).map((rings) => {
  const xs = rings[0]!.map((p) => p[0]), ys = rings[0]!.map((p) => p[1]);
  return { name: f.properties.name, rings, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const };
}));
const LONG: Record<string, string> = { "United States of America": "United States", "Dem. Rep. Congo": "DR Congo", "Bosnia and Herz.": "Bosnia and Herzegovina", "Dominican Rep.": "Dominican Republic", "Central African Rep.": "Central African Republic", "S. Sudan": "South Sudan", "Eq. Guinea": "Equatorial Guinea", Macedonia: "North Macedonia", "Solomon Is.": "Solomon Islands", "N. Cyprus": "Northern Cyprus" };
const grid = new Map<number, typeof lands>();
const cellOf = (x: number, y: number) => Math.floor(x) * 1000 + Math.floor(y);
for (const l of lands) for (let x = Math.floor(l.box[0]); x <= l.box[2]; x++) for (let y = Math.floor(l.box[1]); y <= l.box[3]; y++) { const k = cellOf(x, y); (grid.get(k) ?? grid.set(k, []).get(k)!).push(l); }
const within = (x: number, y: number, ring: Ring) => { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i]!, b = ring[j]!; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) on = !on; } return on; };
const inLand = (x: number, y: number) => grid.get(cellOf(x, y))?.find((l) => within(x, y, l.rings[0]!) && !l.rings.slice(1).some((r) => within(x, y, r)));
const near: [number, number][] = [[0, 0], [0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03], [0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]];
const country = (lat: number, lon: number) => { for (const [dx, dy] of near) { const l = inLand(lon + dx, lat + dy); if (l) return LONG[l.name] ?? l.name; } return undefined; };

// ---- OpenStreetMap ---------------------------------------------------------------------------------------------
const why = new Map<string, number>();
const drop = (r: string) => void why.set(r, (why.get(r) ?? 0) + 1);

function fromOsm(r: { class: string; lat: number; lon: number; name?: string; id: string; edited?: string; tags: Tags }): Place | undefined {
  const t = r.tags;
  const sells = Object.entries(t).some(([k, v]) => (k === "vending" && /feminine_hygiene|menstrual|tampon|\bpads\b/.test(v)) || (/^vending:(tampons|applicator_tampons|pads|sanitary_towels|feminine_hygiene|menstrual_products)$/.test(k) && v === "yes"));
  const says = t["toilets:menstrual_products"];
  if (r.class !== "toilets" && !sells) return drop("not a restroom or a machine"), undefined;
  if (/^(no|private|permit|residents|employees|staff|forestry|agricultural|military|delivery)$/.test(t.access ?? "")) return drop("not open to the public"), undefined;
  // A 2017 survey of three towns in Liberia mapped every family's own latrine. Showing those would send strangers to people's homes.
  const survey = /^(Gbarnga|Ganta|Zwedru)$/.test(t["addr:city"] ?? "") && !/^(public|customers|yes)$/.test(t["toilets:access"] ?? "") && !r.name;
  if (survey || /^(private|family|multifamil|household)/i.test(t["toilets:access"] ?? "") || /plot|household/i.test(t.location ?? "") || /^(house|residential|detached|semidetached_house|apartments|hut|bungalow)$/.test(t.building ?? "")) return drop("belongs to a home"), undefined;
  if (yes(t.disused) || yes(t.abandoned) || t["disused:amenity"] || /^(closed|non.?operational|abandoned)/i.test(t.operational_status ?? "") || /^(ruins|construction)$/.test(t.building ?? "")) return drop("out of use"), undefined;

  const supply: Supply | undefined = says === "yes" ? "free" : says === "limited" ? "some" : sells ? (t.fee === "no" ? "free" : "paid") : says === "no" ? "none" : undefined;
  const men = yes(t.male), women = yes(t.female);
  const all = yes(t.unisex) || yes(t["toilets:unisex"]) || t.gender_segregated === "no";
  const who: Who | undefined = all && !(men && women && t.gender_segregated === "yes") ? "all" : men && women ? "wm" : women ? "w" : men ? "m" : undefined;
  const level = t.level?.split(";")[0];
  const checked = [t.check_date, t["survey:date"]].find((d) => /^20\d\d-\d\d-\d\d$/.test(d ?? ""));
  const street = t["addr:street"] && [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" ");
  const seen = checked ?? r.edited?.slice(0, 10);
  return clean<Place>({
    id: `osm-${r.id.split("@")[0]}`, lat: r.lat, lon: r.lon, name: short(r.name), kind: r.class === "toilets" ? undefined : "machine", supply,
    wheel: /^(yes|designated)$/.test(t.wheelchair ?? "") || (!t.wheelchair && t["toilets:wheelchair"] === "yes") ? "yes" : t.wheelchair === "limited" ? "limited" : t.wheelchair === "no" ? "no" : undefined,
    who: r.class === "toilets" ? who : undefined, change: flag(t.changing_table), bin: flag(t["watsan:sanitary_bin"]), fee: t.fee === "no" ? false : t.fee === "yes" || /^[\d.]+/.test(t.fee ?? "") || t.charge ? true : undefined,
    customers: t.access === "customers" || undefined, key: t.access === "key" || yes(t.locked) || undefined, hours: short(t.opening_hours, 200),
    floor: level && /^-?\d+$/.test(level) ? (level === "0" ? "Ground floor" : `Level ${level}`) : undefined, where: short(street), by: short(t.operator, 60), seen, checked: checked ? true : undefined,
  });
}

const osm: Place[] = [];
let release = "";
for await (const line of createInterface({ input: createReadStream(".raw/osm.jsonl") })) {
  const r = JSON.parse(line);
  if (r.release) { release = r.release; continue; }
  const p = fromOsm(r);
  if (p) osm.push(p);
}

// ---- New York and Australia ------------------------------------------------------------------------------------
type Nyc = Record<"facility_name" | "operator" | "status" | "open" | "hours_of_operation" | "accessibility" | "restroom_type" | "changing_stations" | "menstrual_friendly" | "additional_notes", string | undefined> & { latitude: string; longitude: string; website?: { url: string } };
const counts = new Map<string, number>();
const fetched = (JSON.parse(readFileSync(".raw/fetched.json", "utf8")) as { at: string }).at;
const nyc: Place[] = (JSON.parse(readFileSync(".raw/nyc.json", "utf8")) as Nyc[]).filter((r) => r.open !== "Future" && +r.latitude).map((r) => {
  const lat = +(+r.latitude).toFixed(6), lon = +(+r.longitude).toFixed(6);
  // The city gives rows no number of their own. Position and name keep a restroom's page the same from one release to the next.
  const base = `nyc-${Math.round(lat * 1e5).toString(36)}${Math.round(-lon * 1e5).toString(36)}`;
  const n = (counts.get(base) ?? 0) + 1; counts.set(base, n);
  const m = r.menstrual_friendly ?? "", a = r.accessibility ?? "", type = r.restroom_type ?? "";
  return clean<Place>({
    id: n > 1 ? `${base}-${n}` : base, lat, lon, name: short(r.facility_name), supply: m === "Yes" ? "yes" : /only/.test(m) ? "some" : m === "No" ? "none" : undefined,
    wheel: a === "Fully Accessible" ? "yes" : a === "Not Accessible" ? "no" : a ? "limited" : undefined, who: /^Both|^Single.*All Gender|All Gender Restrooms$/.test(type) ? "all" : /W\/M/.test(type) ? "wm" : undefined,
    change: /Yes/.test(r.changing_stations ?? "") ? true : r.changing_stations === "No" ? false : undefined, fee: false, by: short(r.operator, 60), shut: r.status !== "Operational" || undefined, ...fromNewYork(r.hours_of_operation),
    where: short(r.additional_notes, 140), url: /^https?:\/\//.test(r.website?.url ?? "") ? r.website!.url : undefined
  });
});

function* csv(text: string): Generator<string[]> {
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); yield row; row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) yield [...row, cell];
}
const [head, ...rest] = csv(readFileSync(".raw/au.csv", "utf8").replace(/^\uFEFF/, ""));
const au: Place[] = rest.map((v) => Object.fromEntries(head!.map((h, i) => [h, v[i] ?? ""]))).filter((r) => +r.Latitude! && !/^(dump point)$/i.test(r.FacilityType!)).map((r) => {
  const on = (k: string) => r[k] === "True";
  return clean<Place>({
    id: `au-${r.FacilityID}`, lat: +(+r.Latitude!).toFixed(6), lon: +(+r.Longitude!).toFixed(6), name: short(r.Name), wheel: on("Accessible") ? "yes" : "no",
    who: on("AllGender") || on("Unisex") ? "all" : on("Male") && on("Female") ? "wm" : on("Female") ? "w" : on("Male") ? "m" : undefined, change: on("BabyChange"), bin: on("SanitaryDisposal") || on("MensPadDisposal"),
    fee: on("PaymentRequired"), key: on("KeyRequired") || undefined, ...fromAustralia(r.OpeningHours!, r.OpeningHoursNote), where: short([r.Address1, r.Town, r.State].filter(Boolean).join(", ")), url: r.URL
  });
});

// ---- one restroom, one entry -----------------------------------------------------------------------------------
const STEP = 0.0005;
class Near {
  private map = new Map<string, Place[]>();
  private key = (y: number, x: number) => `${y},${x}`;
  add(p: Place) { const k = this.key(Math.round(p.lat / STEP), Math.round(p.lon / STEP)); const c = this.map.get(k); if (c) c.push(p); else this.map.set(k, [p]); }
  of(p: Place, m: number): Place[] {
    const y = Math.round(p.lat / STEP), x = Math.round(p.lon / STEP), w = Math.min(20, Math.ceil(1 / Math.max(0.05, Math.cos((p.lat * Math.PI) / 180)))), out: Place[] = [];
    for (let i = -1; i <= 1; i++) for (let j = -w; j <= w; j++) for (const q of this.map.get(this.key(y + i, x + j)) ?? []) if (q !== p && metres(p, q) <= m) out.push(q);
    return out;
  }
}
/** Official entries win. The map fills in what the office left blank. */
const official = new Near();
for (const p of [...nyc, ...au]) official.add(p);
let joined = 0;
const alone = osm.filter((p) => {
  if (p.kind === "machine") return true;
  const o = official.of(p, 40).sort((a, b) => metres(a, p) - metres(b, p))[0];
  if (!o) return true;
  joined++;
  for (const k of ["supply", "wheel", "who", "change", "bin", "hours", "floor"] as const) if (o[k] === undefined && !(k === "hours" && o.hoursText)) Object.assign(o, p[k] === undefined ? {} : { [k]: p[k] });
  return false;
});
/** Two doors side by side, one for women and one for men, are one stop on a walk. */
const men = new Near();
for (const p of alone) if (p.who === "m" && !p.name && !p.supply) men.add(p);
const paired = new Set<Place>();
for (const p of alone) {
  if (p.who !== "w" || p.name) continue;
  const m = men.of(p, 25).find((q) => !paired.has(q) && q.floor === p.floor);
  if (!m) continue;
  paired.add(m); p.who = "wm";
}
const map = alone.filter((p) => !paired.has(p));

const campus = JSON.parse(readFileSync(".raw/campus.json", "utf8")) as { buildings: { name: string; area: string; lat: number; lon: number; id: string }[] };
const rutgers: Place[] = campus.buildings.map((b) => ({ id: `campus-ru-${b.id.split("@")[0]}`, lat: b.lat, lon: b.lon, kind: "building", name: b.name, area: b.area, team: "rutgers", teamName: "Rutgers New Brunswick" }));

const sets = { osm: map, nyc, au, campus: rutgers };
for (const [name, rows] of Object.entries(sets)) {
  for (const p of rows) { const c = country(p.lat, p.lon); if (c) p.cc = c; }
  // Neighbours next to each other compress far better.
  rows.sort((a, b) => Math.floor(a.lon) - Math.floor(b.lon) || a.lat - b.lat || a.id.localeCompare(b.id));
  writeFileSync(`data/${name}.ndjson.gz`, gzipSync(rows.map((r) => JSON.stringify(r)).join("\n"), { level: 9 }));
}
type Town = [name: string, english: string | null, region: string | null, cc: string, lat: number, lon: number, people: number, size: number];
const towns = JSON.parse(readFileSync(".raw/towns.json", "utf8")) as Town[];
writeFileSync("data/towns.ndjson.gz", gzipSync(towns.map((t) => JSON.stringify(t)).join("\n"), { level: 9 }));
writeFileSync("data/about.json", `${JSON.stringify({ osm: { at: release, places: map.length }, nyc: { at: fetched, places: nyc.length }, au: { at: fetched, places: au.length }, campus: { at: release, places: rutgers.length } }, null, 2)}\n`);
console.log(Object.fromEntries(why), { joined, paired: paired.size, noCountry: [...map, ...au, ...nyc].filter((p) => !p.cc).length }, Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v.length])));
