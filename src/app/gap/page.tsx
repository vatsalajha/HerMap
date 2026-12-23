import type { Metadata } from "next";
import Link from "next/link";
import { about, countries, supplies, totals } from "@/server/db";
export const metadata: Metadata = { title: "The gap", description: "How many public restrooms are known to have period products, counted from open data." };
export const dynamic = "force-dynamic";
const n = (x: number) => x.toLocaleString("en"), pct = (a: number, b: number) => { const p = (100 * a) / b; return `${p < 1 ? p.toFixed(1) : Math.round(p)}%`; };
export default function Gap() {
  const t = totals(), s = supplies(), a = about(), land = countries().filter((c) => c.name !== "Elsewhere"), sure = t.listed + t.paid;
  const ny = { yes: (s["nyc:yes"] ?? 0) + (s["nyc:some"] ?? 0) + (s["nyc:free"] ?? 0), no: s["nyc:none"] ?? 0, open: s["nyc:unknown"] ?? 0 };
  const rows = [["Has a dispenser", ny.yes], ["Has none", ny.no], ["The city left it blank", ny.open]] as const;
  const known = land.filter((c) => c.listed + c.paid > 0).sort((x, y) => y.listed + y.paid - x.listed - x.paid).slice(0, 12);
  return (
    <main id="main">
      <div className="band"><div className="wrap stack"><p className="figure">1 in {n(Math.round(t.places / sure / 100) * 100)}</p><h1 style={{ maxWidth: "22ch" }}>public restrooms is known to have period products</h1><p className="measure big">Open maps know {n(t.places)} public restrooms and machines. {n(sure)} are listed with pads or tampons. {n(t.none)} are listed without. For the rest, nobody has written anything down.</p></div></div>
      <div className="wrap page">
        <section className="two"><div className="stack"><h2>New York counted, and this is the answer</h2><p className="measure">The city lists {n(a.nyc.places)} public restrooms and says which have a dispenser. That is {pct(ny.yes, a.nyc.places)}.</p>
          <ul className="bars">{rows.map(([k, v]) => <li key={k}><div className="lab"><span>{k}</span><b>{n(v)}</b></div><i style={{ width: `${(100 * v) / a.nyc.places}%` }} /></li>)}</ul><p className="small soft"><a href="https://data.cityofnewyork.us/City-Government/Public-Restrooms/i7jb-7jku" rel="noreferrer">NYC Open Data</a>, {a.nyc.at}</p></div>
          <div className="stack"><h2>Why the number is so small</h2><p>Two things are mixed together here. Many restrooms really have nothing, as New York shows. And hardly any list asks the question: maps record wheelchair access and opening hours, and leave this out.</p><p>Australia&apos;s national toilet map notes disposal bins in {n(land.find((c) => c.name === "Australia")?.bin ?? 0)} places. It has no field for products at all.</p><p>What is not counted is easy to leave empty.</p></div></section>
        <section className="stack"><h2>Where something is listed</h2><div className="table"><table><thead><tr><th scope="col">Country</th><th scope="col" className="n">Restrooms on the map</th><th scope="col" className="n">Free or unclear</th><th scope="col" className="n">Machine that sells</th><th scope="col" className="n">Listed without</th></tr></thead><tbody>{known.map((c) => <tr key={c.name}><th scope="row">{c.name}</th><td className="n">{n(c.places)}</td><td className="n">{n(c.listed)}</td><td className="n">{n(c.paid)}</td><td className="n">{n(c.none)}</td></tr>)}</tbody></table></div><p className="small soft">Counted from OpenStreetMap ({a.osm.at}), New York City and Australia ({a.au.at}). A low number can mean few restrooms, or few people mapping them.</p></section>
        <section className="grid3">
          <div className="stack tight"><h3><Link href="/">Say what you see</Link></h3><p>One tap at the next restroom you use. It takes three seconds and moves the number.</p></div>
          <div className="stack tight"><h3><Link href="/gap/letter">Ask for a dispenser</Link></h3><p>A letter with the cost and the law already in it.</p></div>
          <div className="stack tight"><h3><Link href="/campus">Map your campus</Link></h3><p>Buildings, signs and a refill list, ready to use.</p></div>
        </section>
      </div>
    </main>
  );
}
