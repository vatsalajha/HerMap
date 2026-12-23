"use client";
import Link from "next/link";
import { useState } from "react";
import { SUPPLY, WHO, type Who } from "@/core/place";
import { because, type Look } from "@/core/stock";
import { Gauge } from "./parts";

export type Block = { id?: string; name: string; area?: string; spots: { id: string; floor?: string; where?: string; who?: Who; look: Look }[] };
export function Buildings({ blocks, now }: { blocks: Block[]; now: number }) {
  const [q, setQ] = useState(""), [area, setArea] = useState("");
  const areas = [...new Set(blocks.flatMap((b) => b.area ?? []))].sort();
  const shown = blocks.filter((b) => (!area || b.area === area) && b.name.toLowerCase().includes(q.trim().toLowerCase()));
  const full = shown.filter((b) => b.spots.length), bare = shown.filter((b) => !b.spots.length);
  if (!blocks.length) return null;
  return (
    <div className="stack loose">
      {blocks.length > 12 && <div className="stack"><label className="field" style={{ maxWidth: 520 }}><span>Find a building</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Alexander Library" /></label>
        {areas.length > 1 && <div className="chipset" role="group" aria-label="Part of campus">{areas.map((a) => <button key={a} className="chip" aria-pressed={a === area} onClick={() => setArea(a === area ? "" : a)}>{a}</button>)}</div>}</div>}
      {full.map((b) => <section key={b.id ?? b.name} className="stack tight"><h2>{b.id ? <Link href={`/p/${b.id}`}>{b.name}</Link> : b.name}</h2><ul className="stops">{b.spots.map((s) => <li key={s.id}><Link className="stop" style={{ gridTemplateColumns: "1fr auto" }} href={`/p/${s.id}`}><span><span className="title">{[s.floor, s.where].filter(Boolean).join(", ") || "Restroom"}</span><p>{because(s.look, {}, now, SUPPLY)}</p>{s.who && <p className="soft">{WHO[s.who]}</p>}</span><Gauge look={s.look} /></Link></li>)}</ul></section>)}
      {bare.length > 0 && <section className="stack"><h2>{full.length ? "Still to do" : "Buildings"}</h2><ul className="links" style={{ columns: "16rem", columnGap: "2rem" }}>{bare.map((b) => <li key={b.id} style={{ breakInside: "avoid", paddingBlock: "0.2rem", lineHeight: 1.3 }}><Link href={`/p/${b.id}`}>{b.name}</Link></li>)}</ul></section>}
      {shown.length === 0 && <p role="status">No building matches. Try fewer letters.</p>}
    </div>
  );
}
