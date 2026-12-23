import type { Metadata } from "next";
import Link from "next/link";
import { CHECKED, RULES } from "@/core/rights";
export const metadata: Metadata = { title: "Your rights", description: "Where the law says period products must be free." };
export default function Rights() {
  return (
    <main id="main" className="wrap page">
      <div className="stack"><h1>Where the law is on your side</h1><p className="big measure">Rules we could confirm at the source on {CHECKED}. Many more places have one. If yours is missing, that means only that we have not checked it.</p></div>
      <ul className="lines">{RULES.map((r) => <li key={r.id} className="stack tight" style={{ paddingBlock: "1.2rem" }}><h2>{r.place}{r.pending && " (not law yet)"}</h2><p><b>{r.where}</b></p><p className="measure">{r.says}</p><p><a href={r.url} rel="noreferrer">{r.source}</a></p></li>)}</ul>
      <p className="measure">A right helps when someone asks for it. <Link href="/gap/letter">Write the letter</Link>, and it will quote the rule that fits.</p>
    </main>
  );
}
