"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "./geo";
import { MapView } from "./MapView";
import { PlaceSearch } from "./Place";

export const keyFor = (id: string) => `hermap:key:${id}`;
export function NewCampus() {
  const [name, setName] = useState(""), [at, setAt] = useState<{ lat: number; lon: number; zoom: number } | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), [made, setMade] = useState<{ id: string; key: string } | null>(null), [copied, setCopied] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!at) return setError("Find the campus on the map first.");
    setBusy(true); setError("");
    try {
      const m = await call<{ id: string; key: string }>("/campuses", { body: { name, lat: at.lat, lon: at.lon } });
      try { localStorage.setItem(keyFor(m.id), m.key); } catch { /* the key is shown below anyway */ }
      setMade(m);
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  }
  if (made) {
    const link = `${location.origin}/campus/${made.id}/board#${made.key}`;
    return (
      <div className="pad" role="status"><h2>{name} is ready</h2>
        <div className="stack tight"><b>Your caretaker link</b><p>Anyone with this link can mark refills and remove restrooms. It is shown only now, so keep it somewhere safe.</p><pre tabIndex={0}><code>{link}</code></pre><div><button className="btn" onClick={() => void navigator.clipboard.writeText(link).then(() => setCopied(true))}>{copied ? "Copied" : "Copy the link"}</button></div></div>
        <div className="row"><Link className="btn main" href={`/campus/${made.id}`}>Add the first restroom</Link><Link className="btn" href={`/campus/${made.id}/board`}>Open the refill list</Link></div>
      </div>
    );
  }
  return (
    <form className="pad" onSubmit={(e) => void save(e)}>
      <label className="field"><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} minLength={3} maxLength={80} required placeholder="Lady Shri Ram College" /></label>
      <PlaceSearch label="Where is it?" onPick={(h) => setAt({ lat: h.lat, lon: h.lon, zoom: 14 })} />
      {at && <><p className="small">Drag the marker to the middle of the campus.</p><div style={{ height: 300, borderRadius: 10, overflow: "hidden" }}><MapView at={at} onPick={(p) => setAt({ ...at, ...p })} label="Pick the middle of the campus" /></div></>}
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn main" disabled={busy}>{busy ? "Setting up…" : "Start this campus"}</button>
      <p className="small">Its page is open to anyone who has the link. It appears in the public list once the people who run this site have checked it.</p>
    </form>
  );
}
