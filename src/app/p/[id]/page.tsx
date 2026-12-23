import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddForm } from "@/components/AddForm";
import { Gauge, toneOf } from "@/components/parts";
import { Pin } from "@/components/Pin";
import { ReportPad } from "@/components/ReportPad";
import { openNow } from "@/core/open";
import { metres, placeName, SOURCES, sourceOf, SUPPLY, WHO, type Place } from "@/core/place";
import { ago, because, WORD, type Report } from "@/core/stock";
import { about } from "@/server/db";
import { near } from "@/server/find";
import { find, reportsFor, spotsIn, withLooks } from "@/server/live";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const p = await find((await params).id); return p ? { title: placeName(p) } : { title: "Not on the map", robots: { index: false } }; }

const LEVEL = { ok: "stocked", low: "low", out: "empty" } as const;
const said = (r: Report) => r.kind === "none" ? "No products here" : r.kind === "gone" ? "Closed or not there" : `${r.kind === "refill" ? "Filled by the caretaker: " : ""}${[r.pads && `pads ${LEVEL[r.pads]}`, r.tampons && `tampons ${LEVEL[r.tampons]}`].filter(Boolean).join(", ")}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default async function PlacePage({ params }: Props) {
  const p = await find((await params).id);
  if (!p) notFound();
  const now = new Date();
  if (p.kind === "building") return <Building p={p} />;
  const [[seen], all, close] = await Promise.all([withLooks([p], now.getTime()), reportsFor([p.id], now.getTime()), near(p, {}, 8)]);
  const l = seen!.look, open = openNow(p, now), reports = all.get(p.id) ?? [], from = sourceOf(p.id), source = from === "add" ? null : SOURCES[from];
  const osm = /^osm-([nwr])(\d+)$/.exec(p.id), kind = osm && { n: "node", w: "way", r: "relation" }[osm[1]!];
  const facts: [string, React.ReactNode][] = [];
  if (open.note || p.hoursText) facts.push(["Hours", [open.note, p.hoursText].filter(Boolean).join(". ")]);
  if (p.who) facts.push(["Door", WHO[p.who]]);
  if (p.where) facts.push(["Where", p.where]);
  if (p.floor && !p.insideName) facts.push(["Floor", p.floor]);
  if (p.fee !== undefined || p.customers || p.key) facts.push(["Entry", [p.fee ? "Costs money" : p.fee === false ? "Free" : "", p.customers && "Customers only", p.key && "Needs a key"].filter(Boolean).join(", ")]);
  if (p.wheel) facts.push(["Wheelchair", { yes: "Accessible", limited: "Partly accessible", no: "Not accessible" }[p.wheel]]);
  if (p.change !== undefined) facts.push(["Changing table", p.change ? "Yes" : "No"]);
  if (p.bin !== undefined) facts.push(["Disposal bin", p.bin ? "Yes" : "None listed"]);
  if (p.by) facts.push(["Run by", p.by]);
  const others = close.results.filter((x) => x.id !== p.id && metres(p, x) > 1).slice(0, 4);
  return (
    <main id="main" className="wrap page">
      <div className="two">
        <div className="stack loose">
          <div className="stack">
            {p.team && <p><Link href={`/campus/${p.team}`}>{p.teamName ?? "Campus"}</Link>{p.inside && <> / <Link href={`/p/${p.inside}`}>{p.insideName}</Link></>}</p>}
            <h1>{placeName(p)}</h1>
            <div className="now"><Gauge look={l} big bare /><div><p className="word" style={toneOf(l.state)}>{WORD[l.state]}</p><p>{because(l, p, now.getTime(), SUPPLY)}.</p>
              {(l.pads || l.tampons) && <p className="soft">{cap([l.pads && `pads ${LEVEL[l.pads.state]}`, l.tampons && `tampons ${LEVEL[l.tampons.state]}`].filter(Boolean).join(", "))}{l.cost && `. ${l.cost === "free" ? "Free" : "Costs money"}`}</p>}</div></div>
            <div className="row"><a className="btn go" href={`https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${p.lat},${p.lon}`} rel="noreferrer">Walk there</a><a className="btn" href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`} rel="noreferrer">Open in OpenStreetMap</a></div>
          </div>
          {facts.length > 0 && <dl className="facts">{facts.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
          <Pin lat={p.lat} lon={p.lon} label={`Map of ${placeName(p)}`} />
        </div>
        <div className="stack loose">
          <ReportPad place={p.id} at={{ lat: p.lat, lon: p.lon }} />
          {reports.length > 0 && <section className="stack"><h2>What visitors said</h2><ul className="lines">{reports.slice(0, 8).map((r) => <li key={r.id}><b>{cap(said(r))}</b><p className="small soft">{cap(ago(r.at, now.getTime()))}{r.there && r.kind !== "refill" && ", from the spot"}</p></li>)}</ul></section>}
          <section className="stack tight"><h2>Where this comes from</h2>
            {source ? <p><a href={p.url ?? (osm ? `https://www.openstreetmap.org/${kind}/${osm[2]}` : source.url)} rel="noreferrer">{source.name}</a>, {from === "osm" && p.seen ? `${p.checked ? "checked" : "last edited"} ${day(p.seen)}` : `list of ${day(about()[from as "nyc"].at)}`}.</p> : <p>Added by a visitor{p.added && ` on ${day(p.added)}`}.</p>}
            {osm && <p>Something wrong, or do you know what is in it? <a href={`https://www.openstreetmap.org/edit?${kind}=${osm[2]}`} rel="noreferrer">Correct it at the source</a>, and every map that uses it improves too.</p>}
            <p><Link href={`/p/${p.id}/sign`}>Print a sign for this wall</Link></p>
          </section>
        </div>
      </div>
      {others.length > 0 && <section className="stack"><h2>Nearby</h2><ul className="lines">{others.map((o) => <li key={o.id}><Link href={`/p/${o.id}`}><b>{placeName(o)}</b></Link><p className="small soft">{o.minutes} min walk. {WORD[o.look.state]}{o.open.note && `. ${o.open.note}`}</p></li>)}</ul></section>}
    </main>
  );
}
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });

async function Building({ p }: { p: Place }) {
  const spots = await withLooks(await spotsIn(p.id)), now = new Date().getTime();
  return (
    <main id="main" className="wrap page"><div className="two">
      <div className="stack loose">
        <div className="stack"><p><Link href={`/campus/${p.team}`}>{p.teamName}</Link> / {p.area}</p><h1>{p.name}</h1>
          {spots.length === 0 && <p className="big measure">Nobody has added the restrooms in this building yet. If you are inside, you can be the first.</p>}</div>
        {spots.length > 0 && <ul className="stops">{spots.map((s) => <li key={s.id}><Link className="stop" style={{ gridTemplateColumns: "1fr auto" }} href={`/p/${s.id}`}><span><span className="title">{[s.floor, s.where].filter(Boolean).join(", ") || "Restroom"}</span><p>{because(s.look, s, now, SUPPLY)}</p>{s.who && <p className="soft">{WHO[s.who]}</p>}</span><Gauge look={s.look} /></Link></li>)}</ul>}
        <Pin lat={p.lat} lon={p.lon} label={`Map of ${p.name}`} />
      </div>
      <AddForm inside={{ id: p.id, name: p.name! }} />
    </div></main>
  );
}
