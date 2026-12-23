import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddForm } from "@/components/AddForm";
import { Buildings, type Block } from "@/components/Buildings";
import { getTeam, teamPlaces } from "@/server/live";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const t = await getTeam((await params).id); return t ? { title: t.name, robots: t.listed ? undefined : { index: false } } : {}; }
export default async function Campus({ params }: Props) {
  const t = await getTeam((await params).id);
  if (!t) notFound();
  const { buildings, spots } = await teamPlaces(t.id), now = new Date().getTime();
  const blocks = new Map<string, Block>(buildings.map((b) => [b.id, { id: b.id, name: b.name!, area: b.area, spots: [] }]));
  for (const s of spots) {
    const k = s.inside ?? s.insideName ?? "";
    (blocks.get(k) ?? blocks.set(k, { name: s.insideName ?? "Elsewhere", spots: [] }).get(k)!).spots.push({ id: s.id, floor: s.floor, where: s.where, who: s.who, look: s.look });
  }
  const all = [...blocks.values()].sort((a, b) => a.name.localeCompare(b.name)), done = all.filter((b) => b.spots.length).length;
  return (
    <main id="main" className="wrap page">
      <div className="stack"><p><Link href="/campus">Campuses</Link></p><h1>{t.name}</h1>
        {buildings.length > 0 ? <><p className="big measure">{done === 0 ? `All ${all.length} buildings are on the map, but nobody has said what is inside them yet. Pick the one you are in.` : `${done} of ${all.length} buildings ${done === 1 ? "has" : "have"} at least one restroom entered.`}</p>
          <div role="img" aria-label={`${done} of ${all.length} buildings`} style={{ height: 14, border: "2px solid var(--ink)", borderRadius: 7, overflow: "hidden", maxWidth: 520 }}><div style={{ height: "100%", width: `${(100 * done) / all.length}%`, background: "var(--sign)" }} /></div></>
          : spots.length === 0 && <p className="big measure">Nothing here yet. Add the restroom closest to you to get going.</p>}
        <div className="row"><Link className="btn" href={`/campus/${t.id}/board`}>Refill list for caretakers</Link>{spots.length > 0 && <Link className="btn" href={`/campus/${t.id}/signs`}>Print signs</Link>}</div>
      </div>
      {buildings.length > 0 ? <Buildings blocks={all} now={now} /> : <div className="two"><Buildings blocks={all} now={now} /><AddForm team={{ id: t.id, name: t.name, lat: t.lat, lon: t.lon }} /></div>}
    </main>
  );
}
