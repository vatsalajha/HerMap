"use client";
import Link from "next/link";
import { useState } from "react";
import { lookUp } from "@/core/guide";
export function GuideSearch() {
  const [q, setQ] = useState(""), hits = lookUp(q);
  return (
    <div className="stack loose">
      <div className="stack tight"><label className="field" style={{ maxWidth: 560 }}><span>What do you want to know?</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Can I sleep with a tampon?" /></label><p className="small soft">Your question stays in this browser.</p></div>
      <p className="sr" role="status">{q && `${hits.length} ${hits.length === 1 ? "answer" : "answers"}`}</p>
      {hits.length === 0 && <p className="measure">Nothing here covers that. A pharmacist can answer many questions without an appointment. If it feels urgent, read <Link href="/guide/when-to-get-help">when to get medical help</Link>.</p>}
      <ul className="lines">{hits.map((t) => <li key={t.slug}><Link className="big" href={`/guide/${t.slug}`}><b>{t.title}</b></Link><p className="measure">{t.short}</p></li>)}</ul>
    </div>
  );
}
