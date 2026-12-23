import type { Metadata } from "next";
import Link from "next/link";
import { listedTeams, teamPlaces } from "@/server/live";
export const metadata: Metadata = { title: "Campuses", description: "Map a campus building by building, put signs up, and let caretakers see what is empty." };
export const dynamic = "force-dynamic";
export default async function Campuses() {
  const teams = await Promise.all((await listedTeams()).map(async (t) => ({ t, ...(await teamPlaces(t.id)) })));
  return (
    <main id="main" className="wrap page">
      <div className="stack"><h1>One campus, every restroom</h1><p className="big measure">A campus has hundreds of restrooms and a few people who refill them. HerMap gives students the answer and caretakers the list.</p><div className="row"><Link className="btn go" href="/campus/new">Start your campus</Link></div></div>
      <section className="stack"><h2>Open campuses</h2><ul className="lines">{teams.map(({ t, buildings, spots }) => <li key={t.id}><Link href={`/campus/${t.id}`}><b className="big">{t.name}</b></Link><p className="soft">{buildings.length > 0 && `${buildings.length} buildings on the map, `}{spots.length} {spots.length === 1 ? "restroom" : "restrooms"} added by visitors</p></li>)}</ul></section>
      <section className="grid3">
        <div className="stack tight"><h3>Students add restrooms</h3><p>Pick the building, the floor and the door. Two people can cover a building in ten minutes.</p></div>
        <div className="stack tight"><h3>A sign goes on the wall</h3><p>Each restroom gets its own QR code. One scan, one tap: stocked, low or empty.</p></div>
        <div className="stack tight"><h3>Caretakers see the queue</h3><p>Empty ones come first, with how long they have been empty. Slack or Discord can be told too.</p></div>
      </section>
    </main>
  );
}
