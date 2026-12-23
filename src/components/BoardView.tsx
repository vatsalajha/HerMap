"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { placeName, SUPPLY } from "@/core/place";
import { ago, because } from "@/core/stock";
import type { Board, BoardRow } from "@/server/live";
import { call } from "./geo";
import { keyFor } from "./NewCampus";
import { Gauge } from "./parts";

const cell = (v: unknown) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`; };
export function BoardView({ id, kept }: { id: string; kept: boolean }) {
  const [key, setKey] = useState<string | null>(null), [data, setData] = useState<Board | null>(null), [error, setError] = useState(""), [typed, setTyped] = useState(""), [now, setNow] = useState(0), [hook, setHook] = useState(""), [said, setSaid] = useState("");
  const path = `/campuses/${encodeURIComponent(id)}/board`;
  const load = useCallback(async (k: string) => {
    try { const d = await call<Board>(path, { key: k }); setData(d); setNow(Date.now()); setKey(k); setError(""); try { localStorage.setItem(keyFor(id), k); } catch { /* storage may be off */ } }
    catch (e) { setError((e as Error).message); }
  }, [path, id]);
  useEffect(() => {
    // The key sits after the # so that it never reaches a server log. It is taken out of the address bar at once.
    let k = decodeURIComponent(location.hash.slice(1));
    if (k) history.replaceState(null, "", location.pathname); else try { k = localStorage.getItem(keyFor(id)) ?? ""; } catch { /* storage may be off */ }
    if (k) queueMicrotask(() => void load(k));
  }, [id, load]);
  useEffect(() => { if (!key) return; const t = setInterval(() => { if (!document.hidden) void load(key); }, 60_000); return () => clearInterval(t); }, [key, load]);
  async function act(body: object, done = "") { try { setData(await call<Board>(path, { key: key!, body })); setNow(new Date().getTime()); setSaid(done); setError(""); } catch (e) { setError((e as Error).message); } }

  if (!data) return !kept ? <p className="note measure">This campus has no caretaker yet. If you look after its restrooms, ask the people who run this site for a key.</p> : (
    <form className="pad" style={{ maxWidth: 520 }} onSubmit={(e) => { e.preventDefault(); void load(typed.trim().split("#").pop()!); }}>
      <label className="field"><span>Caretaker key</span><input type="password" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} required /></label>{error && <p className="err" role="alert">{error}</p>}<button className="btn main">Open the list</button></form>
  );
  const urgent = data.rows.filter((r) => r.look.state === "out" || r.look.state === "low"), rest = data.rows.filter((r) => !urgent.includes(r));
  function csv() {
    const lines = [["Place", "Where", "State", "Empty or low since", "Reports in 90 days", "Days found empty", "Address"], ...data!.rows.map((r) => [placeName(r), r.where, r.look.state, r.since ? new Date(r.since).toISOString() : "", r.reports, r.emptyDays, `${location.origin}/p/${r.id}`])].map((l) => l.map(cell).join(",")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`\uFEFF${lines}`], { type: "text/csv" })); a.download = `${id}-refills.csv`; a.click(); URL.revokeObjectURL(a.href);
  }
  const line = (r: BoardRow) => (
    <li key={r.id}><div className="stop" style={{ gridTemplateColumns: "auto 1fr", cursor: "default" }}><Gauge look={r.look} /><div className="stack tight"><Link href={`/p/${r.id}`} className="title">{placeName(r)}</Link>{r.where && r.floor && <p>{r.where}</p>}
      <p>{r.since ? `First found empty ${ago(r.since, now)}` : because(r.look, r, now, SUPPLY)}{r.emptyDays > 1 && `. Found empty on ${r.emptyDays} days in the last 90`}</p>
      <div className="row"><button className="btn go" onClick={() => void act({ do: "refill", place: r.id, pads: true, tampons: true }, `${placeName(r)} marked as filled.`)}>Filled it</button><button className="plain small" onClick={() => void act({ do: "refill", place: r.id, pads: true, tampons: false }, "Pads marked as filled.")}>Only pads</button><button className="plain small" onClick={() => void act({ do: "refill", place: r.id, pads: false, tampons: true }, "Tampons marked as filled.")}>Only tampons</button>{!urgent.includes(r) && <button className="plain small" onClick={() => { if (confirm(`Take ${placeName(r)} off the map?`)) void act({ do: "remove", place: r.id }, "Taken off the map."); }}>Take off the map</button>}</div></div></div></li>
  );
  return (
    <div className="stack loose">
      <div className="stack tight"><p className="big">{data.rows.length === 0 ? "No restrooms have been added yet." : urgent.length === 0 ? "Nothing needs filling right now." : `${urgent.length} ${urgent.length === 1 ? "needs" : "need"} filling.`} {data.hoursToFill !== undefined && `Half of all empty dispensers are filled within ${data.hoursToFill < 1 ? "an hour" : `${Math.round(data.hoursToFill)} hours`}.`}</p><p role="status">{said}</p>{error && <p className="err" role="alert">{error}</p>}</div>
      {urgent.length > 0 && <section className="stack"><h2>Fill these first</h2><ul className="stops">{urgent.map(line)}</ul></section>}
      {rest.length > 0 && <section className="stack"><h2>Everything else</h2><ul className="stops">{rest.map(line)}</ul></section>}
      <div className="row"><button className="btn" onClick={csv} disabled={!data.rows.length}>Download as a spreadsheet</button><Link className="btn" href={`/campus/${id}/signs`}>Print signs</Link></div>
      <form className="stack" style={{ maxWidth: 560 }} onSubmit={(e) => { e.preventDefault(); void act({ do: "hook", url: hook.trim() }, hook ? "Alerts are on." : "Alerts are off."); setHook(""); }}>
        <h2>Alerts</h2><p>{data.team.hook ? "Your chat gets a message when a dispenser runs low or empty." : "Paste a webhook address from Slack or Discord to get a message when a dispenser runs low or empty."}</p>
        <label className="field"><span>Webhook address</span><input type="url" value={hook} onChange={(e) => setHook(e.target.value)} placeholder="https://hooks.slack.com/services/…" /></label><div><button className="btn">{data.team.hook && !hook ? "Turn alerts off" : "Save"}</button></div></form>
    </div>
  );
}
