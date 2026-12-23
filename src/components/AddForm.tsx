"use client";
import { LocateFixed } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Place } from "@/core/place";
import { call, locate } from "./geo";
import { MapView } from "./MapView";
import { PlaceSearch } from "./Place";

const STOCK = [["", "I did not look"], ["ok", "Stocked"], ["low", "Low"], ["out", "Empty"]] as const;
type Props = { inside?: { id: string; name: string }; team?: { id: string; name: string; lat: number; lon: number }; start?: { lat: number; lon: number } };
export function AddForm({ inside, team, start }: Props) {
  const router = useRouter(), [error, setError] = useState(""), [busy, setBusy] = useState(false), [near, setNear] = useState(false);
  const [at, setAt] = useState<{ lat: number; lon: number; zoom: number } | null>(inside ? null : start ? { ...start, zoom: 17 } : team ? { lat: team.lat, lon: team.lon, zoom: 16 } : null);
  const [has, setHas] = useState("yes");

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? "").trim() || undefined;
    if (!inside && !at) return setError("Mark the spot on the map first.");
    setBusy(true); setError("");
    const pads = get("pads"), tampons = get("tampons");
    const first = has === "no" ? { kind: "none" } : pads || tampons ? { kind: "stock", pads, tampons, cost: get("cost") } : undefined;
    try {
      const p = await call<Place>("/places", { body: { lat: at?.lat ?? 0, lon: at?.lon ?? 0, name: get("name"), building: get("building"), floor: get("floor"), where: get("where"), who: get("who"), wheel: f.has("wheel") ? "yes" : undefined, change: f.has("change") || undefined, bin: f.has("bin") || undefined, inside: inside?.id, team: team?.id, first: first && { ...first, ...(near ? { near: true } : {}) } } });
      if (inside || team) { (e.target as HTMLFormElement).reset(); }
      router.push(`/p/${p.id}`); router.refresh();
    } catch (x) { setError((x as Error).message); setBusy(false); }
  }
  async function mine() { try { setAt({ ...(await locate()), zoom: 18 }); setNear(true); setError(""); } catch (e) { setError((e as Error).message); } }
  return (
    <form className="pad" onSubmit={(e) => void save(e)}>
      <h2>{inside ? "Add a restroom in this building" : team ? `Add a restroom at ${team.name}` : "Where is it?"}</h2>
      {!inside && <>
        <button type="button" className="btn go" onClick={() => void mine()}><LocateFixed size={20} aria-hidden />I am there now</button>
        {!team && <PlaceSearch label="Or find the place" onPick={(h) => { setAt({ lat: h.lat, lon: h.lon, zoom: 16 }); setNear(false); }} />}
        {at && <><p className="small">Drag the marker to the door, or tap the map.</p><div style={{ height: 300, borderRadius: 10, overflow: "hidden" }}><MapView at={at} onPick={(p) => setAt({ ...at, ...p })} label="Pick the spot" /></div></>}
        {team ? <label className="field"><span>Building</span><input name="building" maxLength={80} required /></label> : <label className="field"><span>Name</span><input name="name" maxLength={80} placeholder="Central Library" /></label>}
      </>}
      <div className="grid2"><label className="field"><span>Floor</span><input name="floor" maxLength={30} placeholder="Floor 2" required={!!inside} /></label>
        <label className="field"><span>Door</span><select name="who" defaultValue=""><option value="">Not sure</option><option value="w">Women</option><option value="all">All genders</option><option value="m">Men</option><option value="wm">Women and men, separate</option></select></label></div>
      <label className="field"><span>How to find it</span><input name="where" maxLength={120} placeholder="Next to the lifts" /></label>
      <fieldset><legend>Is there a dispenser or a basket with products?</legend><div className="ticks">{[["yes", "Yes"], ["no", "No"]].map(([v, t]) => <label key={v} className="tick"><input type="radio" name="has" value={v} checked={has === v} onChange={() => setHas(v!)} />{t}</label>)}</div></fieldset>
      {has === "yes" && <div className="grid2">{(["pads", "tampons"] as const).map((k) => <label key={k} className="field"><span>{k === "pads" ? "Pads" : "Tampons"}</span><select name={k} defaultValue="">{STOCK.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>)}
        <label className="field"><span>Price</span><select name="cost" defaultValue=""><option value="">Not sure</option><option value="free">Free</option><option value="paid">Costs money</option></select></label></div>}
      <div className="ticks">{[["wheel", "Wheelchair access"], ["change", "Changing table"], ["bin", "Disposal bin"]].map(([k, t]) => <label key={k} className="tick"><input type="checkbox" name={k} />{t}</label>)}</div>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn main" disabled={busy}>{busy ? "Saving…" : "Add it to the map"}</button>
    </form>
  );
}
