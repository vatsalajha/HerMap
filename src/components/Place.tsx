"use client";
import { Search } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { call } from "./geo";

export type Hit = { name: string; note?: string; lat: number; lon: number; id?: string };
/** Not a form of its own, because it also sits inside other forms. Towns and named places appear while typing, from this site. A street address is looked up only on Enter. */
export function PlaceSearch({ onPick, label, start = "" }: { onPick: (h: Hit) => void; label: string; start?: string }) {
  const id = useId(), [q, setQ] = useState(start), [hits, setHits] = useState<Hit[]>([]), [open, setOpen] = useState(false), [at, setAt] = useState(-1), [say, setSay] = useState("");
  const turn = useRef(0), typed = useRef(false);
  const [from, setFrom] = useState(start);
  if (from !== start) { setFrom(start); setQ(start); }
  useEffect(() => {
    if (!typed.current || q.trim().length < 2) return;
    const mine = ++turn.current, t = setTimeout(async () => {
      try {
        const d = await call<{ towns: Hit[]; places: Hit[] }>(`/search?q=${encodeURIComponent(q.trim())}`);
        if (mine !== turn.current) return;
        setHits([...d.towns, ...d.places]); setOpen(true); setAt(-1); setSay("");
      } catch { /* the next key tries again */ }
    }, 140);
    return () => clearTimeout(t);
  }, [q]);
  const pick = (h: Hit) => { turn.current++; typed.current = false; setQ(h.name); setOpen(false); setSay(""); onPick(h); };
  async function submit() {
    if (at >= 0 && hits[at]) return pick(hits[at]);
    if (q.trim().length < 2) return setSay("Type a town, a building or an address.");
    const mine = ++turn.current;
    setSay("Searching…"); setOpen(false);
    try {
      const d = await call<{ towns: Hit[]; places: Hit[]; addresses: Hit[] | null }>(`/search?q=${encodeURIComponent(q.trim())}&address=1`);
      if (mine !== turn.current) return;
      const all = [...d.towns, ...d.places, ...(d.addresses ?? [])];
      const same = d.towns.find((t) => t.name.toLowerCase() === q.trim().toLowerCase()) ?? (all.length === 1 ? all[0] : undefined);
      if (same) return pick(same);
      setHits(all); setOpen(all.length > 0); setAt(-1);
      setSay(all.length ? "" : d.addresses ? "Nothing found. Try the town's name." : "Address search is not answering. Try the town's name.");
    } catch (e) { setSay((e as Error).message); }
  }
  return (
    <div className="field" role="search">
      <label htmlFor={id}>{label}</label>
      <div className="search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "0.5rem" }}>
          <input id={id} type="text" autoComplete="off" enterKeyHint="search" value={q} placeholder="Town, building or address" role="combobox" aria-expanded={open} aria-controls={`${id}-l`} aria-autocomplete="list" aria-activedescendant={open && at >= 0 ? `${id}-${at}` : undefined}
            onChange={(e) => { typed.current = true; setQ(e.target.value); if (e.target.value.trim().length < 2) setOpen(false); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void submit(); return; } if (!open) return; if (e.key === "ArrowDown") { e.preventDefault(); setAt((at + 1) % hits.length); } else if (e.key === "ArrowUp") { e.preventDefault(); setAt((at + hits.length - 1) % hits.length); } else if (e.key === "Escape") setOpen(false); }} />
          <button type="button" className="btn" style={{ width: "auto" }} aria-label="Search" onClick={() => void submit()}><Search size={20} aria-hidden /></button>
        </div>
        {open && hits.length > 0 && <ul id={`${id}-l`} role="listbox" aria-label="Places">{hits.map((h, i) => <li key={`${h.id ?? ""}${h.lat},${h.lon},${i}`} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => { e.preventDefault(); pick(h); }}>{h.name}{h.note && <small>{h.note}</small>}</li>)}</ul>}
      </div>
      <p className="small soft" role="status">{say}</p>
    </div>
  );
}
