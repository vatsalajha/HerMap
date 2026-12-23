import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createClient, type Client, type InValue } from "@libsql/client";
import { LRUCache } from "lru-cache";
import type { Place, Who } from "@/core/place";
import { look, type Level, type Look, type Report } from "@/core/stock";
import { UserError } from "./api";
import { byId, byTeam, type Box } from "./db";

/**
 * Everything visitors add. A local file by default. Set LIVE_DB to a libsql:// address on hosts whose disk is wiped on restart.
 * There is no table of people, on purpose: no names, no accounts, no addresses, no device numbers.
 */
const ADDRESS = process.env.LIVE_DB || "file:.data/live.db";
const g = globalThis as { __live?: Promise<Client> };
const TABLES = `
create table if not exists reports (id text primary key, place text not null, at integer not null, kind text not null, pads text, tampons text, cost text, there integer not null default 0, hidden integer not null default 0);
create index if not exists reports_place on reports(place, at);
create index if not exists reports_at on reports(at);
create table if not exists added (id text primary key, lat real not null, lon real not null, team text, inside text, doc text not null, at integer not null, hidden integer not null default 0);
create index if not exists added_lat on added(lat, lon);
create index if not exists added_team on added(team);
create table if not exists teams (id text primary key, name text not null, lat real not null, lon real not null, key text, hook text, listed integer not null default 0, at integer not null);
create table if not exists pings (place text primary key, at integer not null);
create table if not exists meta (key text primary key, value text not null);`;
async function open(): Promise<Client> {
  if (ADDRESS.startsWith("file:")) mkdirSync(dirname(resolve(ADDRESS.slice(5))), { recursive: true });
  const db = createClient({ url: ADDRESS, authToken: process.env.LIVE_DB_TOKEN || undefined });
  await db.executeMultiple(TABLES);
  await db.execute({ sql: "insert or ignore into teams (id, name, lat, lon, listed, at) values ('rutgers', 'Rutgers New Brunswick', 40.5006, -74.4474, 1, ?)", args: [Date.now()] });
  return db;
}
export const live = (): Promise<Client> => (g.__live ??= open().catch((e: unknown) => { g.__live = undefined; throw e; }));
async function rows<T>(sql: string, ...args: InValue[]): Promise<T[]> { return (await (await live()).execute({ sql, args })).rows as unknown as T[]; }
const newId = (n = 9) => randomBytes(n).toString("base64url");

// ---- signatures ------------------------------------------------------------------------------------------------
let secret: Promise<string> | null = null;
/** Signs QR codes and undo links. Made once and kept with the data, unless the host sets SIGN_SECRET. */
const getSecret = () => (secret ??= (async () => {
  if (process.env.SIGN_SECRET) return process.env.SIGN_SECRET;
  await rows("insert or ignore into meta values ('secret', ?)", randomBytes(32).toString("base64url"));
  return (await rows<{ value: string }>("select value from meta where key = 'secret'"))[0]!.value;
})().catch((e: unknown) => { secret = null; throw e; }));
const mark = async (what: string, id: string) => createHmac("sha256", await getSecret()).update(`${what}:${id}`).digest("base64url").slice(0, 12);
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const signFor = (place: string) => mark("sign", place);
export const isSign = async (place: string, s: string) => same(await signFor(place), s);

// ---- reading ---------------------------------------------------------------------------------------------------
type Row = { id: string; place: string; at: number; kind: Report["kind"]; pads: Level | null; tampons: Level | null; cost: "free" | "paid" | null; there: number };
const tidy = (r: Row): Report => ({ id: r.id, at: r.at, kind: r.kind, ...(r.pads ? { pads: r.pads } : {}), ...(r.tampons ? { tampons: r.tampons } : {}), ...(r.cost ? { cost: r.cost } : {}), ...(r.there ? { there: true } : {}) });
const KEEP = 200 * 86_400_000;
export async function reportsFor(ids: string[], now = Date.now()): Promise<Map<string, Report[]>> {
  const out = new Map<string, Report[]>();
  if (!ids.length) return out;
  for (const r of await rows<Row>("select * from reports where place in (select value from json_each(?)) and at > ? and hidden = 0 order by at desc", JSON.stringify(ids), now - KEEP)) (out.get(r.place) ?? out.set(r.place, []).get(r.place)!).push(tidy(r));
  return out;
}
type AddedRow = { id: string; lat: number; lon: number; team: string | null; inside: string | null; doc: string };
const place = (r: AddedRow): Place => ({ ...(JSON.parse(r.doc) as Omit<Place, "id" | "lat" | "lon">), id: r.id, lat: r.lat, lon: r.lon, ...(r.team ? { team: r.team } : {}), ...(r.inside ? { inside: r.inside } : {}) });
export const addedIn = async (b: Box) => (await rows<AddedRow>("select * from added where lat between ? and ? and lon between ? and ? and hidden = 0 limit 1000", b.south, b.north, b.west, b.east)).map(place);
export const addedTo = async (team: string) => (await rows<AddedRow>("select * from added where team = ? and hidden = 0 limit 3000", team)).map(place);
export const spotsIn = async (building: string) => (await rows<AddedRow>("select * from added where inside = ? and hidden = 0 limit 300", building)).map(place);
export async function find(id: string): Promise<Place | undefined> {
  if (!/^[\w-]{1,60}$/.test(id)) return;
  return byId(id) ?? (await rows<AddedRow>("select * from added where id = ? and hidden = 0", id)).map(place)[0];
}
export type Seen = Place & { look: Look };
export async function withLooks(places: Place[], now = Date.now()): Promise<Seen[]> {
  const r = await reportsFor(places.map((p) => p.id), now);
  return places.map((p) => ({ ...p, look: look(p.supply, r.get(p.id) ?? [], now) }));
}
/** What visitors said lately, for anyone who wants to reuse it. */
export const since = async (at: number, limit: number) => (await rows<Row>("select * from reports where at > ? and hidden = 0 order by at limit ?", at, limit)).map((r) => ({ place: r.place, ...tidy(r) }));
export async function tally() {
  const [r] = await rows<{ n: number; places: number; week: number }>("select count(*) n, count(distinct place) places, sum(at > ?) week from reports where hidden = 0", Date.now() - 7 * 86_400_000);
  const [a] = await rows<{ n: number }>("select count(*) n from added where hidden = 0");
  return { reports: r!.n, places: r!.places, week: r!.week ?? 0, added: a!.n };
}

// ---- reporting -------------------------------------------------------------------------------------------------
export type NewReport = { place: string; kind: Report["kind"]; pads?: Level; tampons?: Level; cost?: "free" | "paid"; near?: boolean; sign?: string; at?: number };
/** A second tap on the same place within half an hour corrects the first. It does not count twice. */
const recent = new LRUCache<string, string>({ max: 50_000, ttl: 30 * 60_000 });

export async function report(input: NewReport, who: string): Promise<{ id: string; undo: string; look: Look }> {
  const now = Date.now();
  const p = await find(input.place);
  if (!p) throw new UserError("That place is not on the map.", 404);
  if (p.kind === "building") throw new UserError("Pick a restroom inside this building first.");
  if (input.kind === "refill") throw new UserError("Only a caretaker can mark a refill.", 403);
  if (input.kind === "stock" && !input.pads && !input.tampons) throw new UserError("Say how the pads or the tampons are.");
  const at = Math.min(now, input.at ?? now);
  if (now - at > 48 * 3_600_000) throw new UserError("That report is more than two days old. Check the place again before you send it.");
  const there = input.sign ? await isSign(p.id, input.sign) : !!input.near;
  const key = `${who}:${p.id}`, old = recent.get(key), id = newId();
  const db = await live(), before = look(p.supply, (await reportsFor([p.id], now)).get(p.id) ?? [], now);
  const stock = input.kind === "stock";
  await db.batch([
    ...(old ? [{ sql: "delete from reports where id = ?", args: [old] as InValue[] }] : []),
    { sql: "insert into reports (id, place, at, kind, pads, tampons, cost, there) values (?,?,?,?,?,?,?,?)", args: [id, p.id, at, input.kind, stock ? (input.pads ?? null) : null, stock ? (input.tampons ?? null) : null, stock ? (input.cost ?? null) : null, there ? 1 : 0] },
  ], "write");
  recent.set(key, id);
  const after = look(p.supply, (await reportsFor([p.id], now)).get(p.id) ?? [], now);
  if (p.team && after.state !== before.state && (after.state === "out" || after.state === "low")) void tell(p, after).catch(() => undefined);
  return { id, undo: await mark("undo", id), look: after };
}
export async function undo(id: string, token: string): Promise<void> {
  if (!same(await mark("undo", id), token)) throw new UserError("That report cannot be undone from here.", 403);
  await rows("delete from reports where id = ?", id);
}

// ---- adding ----------------------------------------------------------------------------------------------------
export type NewPlace = { lat: number; lon: number; name?: string; who?: Who; floor?: string; where?: string; kind?: "machine"; wheel?: "yes" | "no"; change?: boolean; bin?: boolean; inside?: string; team?: string; building?: string };
export async function add(input: NewPlace): Promise<Place> {
  let { lat, lon } = input, team = input.team, teamName: string | undefined, insideName = input.building, area: string | undefined;
  if (input.inside) {
    const b = byId(input.inside);
    if (b?.kind !== "building") throw new UserError("That building is not on the map.", 404);
    lat = b.lat; lon = b.lon; team = b.team; insideName = b.name; area = b.area;
  }
  if (team) { const t = await getTeam(team); if (!t) throw new UserError("That campus does not exist.", 404); teamName = t.name; }
  if (!insideName && !input.name && !input.where) throw new UserError("Give it a name or say where it is, so the next person can find it.");
  const doc = Object.fromEntries(Object.entries({ name: input.name, who: input.who, floor: input.floor, where: input.where, kind: input.kind, wheel: input.wheel, change: input.change, bin: input.bin, insideName, area, teamName, added: new Date().toISOString().slice(0, 10) }).filter(([, v]) => v !== undefined && v !== ""));
  const id = `add-${newId(6)}`;
  await rows("insert into added (id, lat, lon, team, inside, doc, at) values (?,?,?,?,?,?,?)", id, +lat.toFixed(6), +lon.toFixed(6), team ?? null, input.inside ?? null, JSON.stringify(doc), Date.now());
  return (await find(id))!;
}

// ---- campuses --------------------------------------------------------------------------------------------------
export type Team = { id: string; name: string; lat: number; lon: number; listed: boolean; kept: boolean; hook: boolean };
type TeamRow = { id: string; name: string; lat: number; lon: number; key: string | null; hook: string | null; listed: number };
const hash = (k: string) => createHash("sha256").update(k).digest("hex");
const teamRow = async (id: string) => (await rows<TeamRow>("select * from teams where id = ?", id))[0];
const team = (t: TeamRow): Team => ({ id: t.id, name: t.name, lat: t.lat, lon: t.lon, listed: !!t.listed, kept: !!t.key, hook: !!t.hook });
export const getTeam = async (id: string) => { const t = await teamRow(id); return t && team(t); };
export const listedTeams = async () => (await rows<TeamRow>("select * from teams where listed = 1 order by name limit 200")).map(team);
export async function newTeam(input: { name: string; lat: number; lon: number }): Promise<{ id: string; key: string }> {
  const slug = input.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "campus";
  const id = `${slug}-${randomBytes(2).toString("hex")}`, key = newId(18);
  await rows("insert into teams (id, name, lat, lon, key, at) values (?,?,?,?,?,?)", id, input.name, input.lat, input.lon, hash(key), Date.now());
  return { id, key };
}
/** Only the hash of a caretaker's key is kept. */
export async function caretaker(req: Request, id: string): Promise<Team> {
  const t = await teamRow(id), key = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!t) throw new UserError("That campus does not exist.", 404);
  if (!t.key || !key || !same(hash(key), t.key)) throw new UserError("That caretaker key does not open this campus.", 401);
  return team(t);
}
export async function teamPlaces(id: string): Promise<{ buildings: Place[]; spots: Seen[] }> {
  return { buildings: byTeam(id).filter((p) => p.kind === "building"), spots: await withLooks(await addedTo(id)) };
}
const HOOKS = new Set(["hooks.slack.com", "discord.com", "discordapp.com"]);
export async function setHook(id: string, url: string): Promise<void> {
  if (url) { const u = URL.canParse(url) ? new URL(url) : null; if (!u || u.protocol !== "https:" || u.port || !HOOKS.has(u.hostname)) throw new UserError("Only Slack and Discord webhook addresses work here."); }
  await rows("update teams set hook = ? where id = ?", url || null, id);
}
/** Tells the caretaker's chat that a dispenser needs filling, at most once in six hours for each one. */
async function tell(p: Place, l: Look): Promise<void> {
  const t = await teamRow(p.team!);
  if (!t?.hook) return;
  const now = Date.now(), db = await live();
  const { rowsAffected } = await db.execute({ sql: "insert into pings values (?, ?) on conflict (place) do update set at = excluded.at where excluded.at - at > 21600000", args: [p.id, now] });
  if (!rowsAffected) return;
  // Chat apps read some characters as commands. Place names come from visitors, so those are taken out.
  const name = [p.insideName ?? p.name, p.floor, p.where].filter(Boolean).join(", ").replace(/[<>@*_`~|[\]()]/g, "");
  const text = `${l.state === "out" ? "Empty" : "Running low"}: ${name}. ${process.env.SITE_URL ?? ""}/campus/${t.id}/board`;
  await fetch(t.hook, { method: "POST", redirect: "error", headers: { "Content-Type": "application/json" }, body: JSON.stringify(t.hook.includes("slack.com") ? { text } : { content: text, allowed_mentions: { parse: [] } }), signal: AbortSignal.timeout(8000) });
}

export type BoardRow = Seen & { reports: number; emptyDays: number; since?: number };
export type Board = { team: Team; rows: BoardRow[]; hoursToFill?: number; filled: number; heard: number };
const URGENT = { out: 0, low: 1, unknown: 3, listed: 3, stocked: 4, none: 2, gone: 2 } as const;
export async function board(t: Team): Promise<Board> {
  const now = Date.now(), spots = await addedTo(t.id), all = await reportsFor(spots.map((s) => s.id), now), waits: number[] = [];
  let filled = 0, heard = 0;
  const out = spots.map((s): BoardRow => {
    const mine = (all.get(s.id) ?? []).filter((r) => now - r.at < 90 * 86_400_000).toReversed(), l = look(s.supply, mine, now);
    const days = new Set<number>();
    let empty: number | undefined;
    for (const r of mine) {
      if (r.kind === "refill") { filled++; if (empty !== undefined) waits.push((r.at - empty) / 3_600_000); empty = undefined; continue; }
      heard++;
      if (r.pads === "out" || r.tampons === "out") { empty ??= r.at; days.add(Math.floor(r.at / 86_400_000)); }
    }
    return { ...s, look: l, reports: mine.filter((r) => r.kind !== "refill").length, emptyDays: days.size, since: l.state === "out" || l.state === "low" ? empty : undefined };
  }).sort((a, b) => URGENT[a.look.state] - URGENT[b.look.state] || (a.since ?? now) - (b.since ?? now) || b.emptyDays - a.emptyDays);
  const w = waits.toSorted((a, b) => a - b);
  return { team: t, rows: out, filled, heard, hoursToFill: w.length ? w[Math.floor(w.length / 2)] : undefined };
}
export async function refill(t: Team, id: string, what: { pads: boolean; tampons: boolean }): Promise<void> {
  const p = await find(id);
  if (p?.team !== t.id || p.kind === "building") throw new UserError("That place is not on this campus.", 404);
  await rows("insert into reports (id, place, at, kind, pads, tampons, cost, there) values (?,?,?,'refill',?,?,null,1)", newId(), id, Date.now(), what.pads ? "ok" : null, what.tampons ? "ok" : null);
}
export async function removeSpot(t: Team, id: string): Promise<void> { await rows("update added set hidden = 1 where id = ? and team = ?", id, t.id); }
