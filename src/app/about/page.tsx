import type { Metadata } from "next";
import Link from "next/link";
import { SOURCES } from "@/core/place";
import { about } from "@/server/db";
export const metadata: Metadata = { title: "Sources and privacy" };
export const dynamic = "force-dynamic";
export default function About() {
  const a = about();
  return (
    <main id="main" className="wrap page"><article className="prose">
      <h1>Sources and privacy</h1>
      <h2>Where the restrooms come from</h2>
      {(Object.keys(SOURCES) as (keyof typeof SOURCES)[]).map((k) => { const s = SOURCES[k]; return <div key={k} className="stack tight"><h3><a href={s.url} rel="noreferrer">{s.name}</a></h3><p>{s.says}</p><p className="small soft">{a[k].places.toLocaleString("en")} places, {a[k].at}. {s.owner}. <a href={s.licenceUrl} rel="noreferrer">{s.licence}</a></p></div>; })}
      <p>Where two lists have the same restroom within 40 metres, the official one is kept and the map fills its blanks. Family latrines, staff toilets and places marked as closed are left out.</p>
      <h2>How a status is worked out</h2>
      <ul><li>A report loses half its weight every 36 hours. After about a week it no longer says anything about today.</li><li>A report from the spot counts double. That means the sign was scanned, or the phone was within 120 metres.</li><li>When visitors disagree, the newer and closer ones win. A refill by the caretaker starts the count again.</li><li>Two people have to say a place is closed before it leaves the list.</li><li>“Should have products” means a list says so and nobody has checked lately.</li></ul>
      <h2>What we keep about you</h2>
      <ul><li>Nothing. There are no accounts, cookies or trackers.</li><li>A report holds the place, the time, what you tapped, and whether it came from the spot. It holds nothing that points to you.</li><li>Your position is used to answer one search and is not stored. When you look for shops, it is rounded to about 500 metres and sent to OpenStreetMap&apos;s search, without your address on the internet.</li><li>To stop spam, the server counts requests in memory under a scrambled code. The code is never written down and changes at every restart.</li><li>The <Link href="/calendar">calendar</Link> never leaves your device. We cannot hand over what we do not have.</li><li>There are no photos on purpose. A camera has no place in a restroom.</li></ul>
      <p>The map pictures come from <a href="https://openfreemap.org" rel="noreferrer">OpenFreeMap</a>, which sees which area you look at, as any map server does.</p>
      <h2>What can be wrong</h2>
      <ul><li>Most of the map says nothing about products. “Nobody has checked” is the honest answer there.</li><li>Walking times are estimates from the straight-line distance.</li><li>Opening hours are what the source says. Holidays are not known.</li><li>The signs come in ten languages. If yours reads badly, please tell us.</li></ul>
    </article></main>
  );
}
