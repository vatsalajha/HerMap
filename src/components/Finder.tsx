"use client";
import { LocateFixed, Navigation } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { placeName, SUPPLY, WHO } from "@/core/place";
import { because, helps } from "@/core/stock";
import type { Found } from "@/server/find";
import type { Shop } from "@/server/outside";
import { bearing, call, compass, Down, locate, type Here } from "./geo";
import { MapView } from "./MapView";
import { PlaceSearch } from "./Place";
import { Gauge } from "./parts";

type Answer = { results: Found[]; reach: number; more: boolean; campus?: { id: string; name: string } };
const WISHES = [["products", "Has products"], ["open", "Open now"], ["wheel", "Wheelchair access"], ["free", "Free to enter"], ["change", "Changing table"], ["bin", "Disposal bin"]] as const;
const DOORS = [["w", "Women's"], ["all", "All-gender"], ["m", "Men's"]] as const;
const STARTS = [["Rutgers, New Brunswick", 40.5006, -74.4474], ["New York", 40.7527, -73.9772], ["London", 51.5074, -0.1278], ["Delhi", 28.6315, 77.2167], ["Mumbai", 18.94, 72.835], ["Sydney", -33.8708, 151.2073]] as const;
const WORLD = { lat: 25, lon: 20, zoom: 1.4 };

export function Finder({ totals }: { totals: { places: number; sure: number } }) {
  const router = useRouter(), params = useSearchParams();
  const at = params.get("at"), name = params.get("name") ?? "";
  const here = useMemo<Here | null>(() => { const [a, b] = (at ?? "").split(",").map(Number); return at && Number.isFinite(a) && Number.isFinite(b) && Math.abs(a!) <= 85 && Math.abs(b!) <= 180 ? { lat: a!, lon: b! } : null; }, [at]);
  const wishes = [...WISHES.map(([k]) => k), "who"].flatMap((k) => { const v = params.get(k); return v ? [`${k}=${encodeURIComponent(v)}`] : []; }).join("&");
  const [state, setState] = useState<{ key: string; data?: Answer; error?: string; saved?: number }>({ key: "" });
  const [locating, setLocating] = useState(false), [problem, setProblem] = useState("");
  const key = here ? `lat=${here.lat}&lon=${here.lon}&${wishes}` : "";

  const go = useCallback((change: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(change)) if (v === null) p.delete(k); else p.set(k, v);
    router.replace(`/?${p.toString().replaceAll("%2C", ",")}`, { scroll: false });
  }, [params, router]);

  useEffect(() => {
    if (!key) return;
    const stop = new AbortController();
    void call<Answer>(`/near?${key}`, { signal: stop.signal }).then((data) => {
      setState({ key, data });
      try { localStorage.setItem("hermap:last", JSON.stringify({ key, data, at: Date.now() })); } catch { /* storage may be off */ }
    }).catch((e: Error) => {
      if (e.name === "AbortError") return;
      if (e instanceof Down) try {
        // No signal inside a building is common. The last list is better than nothing, with its age shown.
        const old = JSON.parse(localStorage.getItem("hermap:last") ?? "null") as { data: Answer; at: number } | null;
        if (old) return setState({ key, data: old.data, saved: old.at });
      } catch { /* fall through */ }
      setState({ key, error: e.message });
    });
    return () => stop.abort();
  }, [key]);

  async function mine() {
    setLocating(true); setProblem("");
    try { const p = await locate(); go({ at: `${p.lat},${p.lon}`, name: "Your location" }); } catch (e) { setProblem((e as Error).message); } finally { setLocating(false); }
  }
  const ready = state.key === key ? state : null, list = ready?.data?.results ?? [];
  const sure = list.filter((p) => helps(p.look.state)), rest = list.filter((p) => !helps(p.look.state));
  const view = useMemo(() => (here ? { ...here, zoom: 14.2 } : WORLD), [here]);

  return (
    <main id="main" className="finder">
      <div className="side">
        <div className="ask">
          <h1>{here ? <>Near {name === "Your location" ? "you" : name || "this point"}</> : "Find a pad or tampon near you"}</h1>
          <button className="btn go" onClick={() => void mine()} disabled={locating}><LocateFixed size={20} aria-hidden />{locating ? "Finding you…" : "Use my location"}</button>
          {problem && <p className="err" role="alert">{problem}</p>}
          <PlaceSearch label="Or search for a place" start={name === "Your location" ? "" : name} onPick={(h) => (h.id?.startsWith("campus-") ? router.push(`/p/${h.id}`) : go({ at: `${h.lat},${h.lon}`, name: h.name }))} />
          {here && <details open={!!wishes || undefined}><summary className="plain" style={{ display: "list-item" }}>Filters</summary><div className="stack" style={{ paddingTop: "0.4rem" }}>
            <div className="chipset" role="group" aria-label="Must have">{WISHES.map(([k, t]) => <button key={k} className="chip" aria-pressed={params.has(k)} onClick={() => go({ [k]: params.has(k) ? null : "1" })}>{t}</button>)}</div>
            <div className="chipset" role="group" aria-label="Which door">{DOORS.map(([k, t]) => <button key={k} className="chip" aria-pressed={params.get("who") === k} onClick={() => go({ who: params.get("who") === k ? null : k })}>{t}</button>)}</div>
          </div></details>}
        </div>
        <div className="found stack loose" aria-live="polite" aria-busy={!!here && !ready}>
          {!here && <>
            <section className="stack tight"><h2>Look around</h2><ul className="links row">{STARTS.map(([n, a, b]) => <li key={n}><Link href={`/?at=${a},${b}&name=${encodeURIComponent(n)}`}>{n}</Link></li>)}</ul></section>
            <p>{totals.places.toLocaleString("en")} public restrooms are on this map. Only {totals.sure} of them are known to have period products. <Link href="/gap">Why so few</Link></p>
          </>}
          {here && !ready && <p className="soft">Looking around…</p>}
          {ready?.error && <p className="note bad">{ready.error}</p>}
          {ready?.saved && <p className="note">You are offline. This is the list you last opened, from {new Date(ready.saved).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}.</p>}
          {ready?.data?.campus && <p className="note">You are at {ready.data.campus.name}. <Link href={`/campus/${ready.data.campus.id}`}>See it building by building</Link></p>}
          {ready?.data && <>
            {sure.length > 0 && <section className="stack"><h2>{sure.length === 1 ? "One place" : `${sure.length} places`} that should have products</h2><List list={sure} from={here!} /></section>}
            {sure.length === 0 && <section className="stack tight"><h2>{list.length ? "No restroom here is known to have products" : "Nothing found that fits"}</h2><p>{list.length ? "The nearest restrooms are below, but nobody has said what is in them. A shop is the surer way to get a pad now." : "Take off a filter, or add a restroom you know."}</p></section>}
            <Shops key={key.split("&").slice(0, 2).join()} here={here!} now={sure.length === 0} />
            {rest.length > 0 && <section className="stack"><h2>Other restrooms</h2><List list={rest} from={here!} /></section>}
            <p>Missing one? <Link href={`/add?at=${here!.lat},${here!.lon}`}>Add a restroom</Link></p>
          </>}
        </div>
      </div>
      <div className="chart"><MapView at={view} you={!!here} label="Map of restrooms" />
        <ul className="key" aria-label="Map key"><li><i style={{ background: "var(--good)" }} />A visitor found products</li><li><i style={{ background: "var(--sign)" }} />{here ? "Listed as having products" : "At least one here is listed"}</li><li><i style={{ borderColor: "var(--map-none)" }} />Not known</li></ul></div>
    </main>
  );
}

function List({ list, from }: { list: Found[]; from: Here }) {
  const [now] = useState(() => Date.now()), [all, setAll] = useState(false);
  return (
    <>
      <ul className="stops">{list.slice(0, all ? 100 : 8).map((p) => {
        const turn = bearing(from, p);
        return <li key={p.id}><Link className="stop" href={`/p/${p.id}`}>
          <span className="mins"><b>{p.minutes > 90 ? `${Math.round(p.away / 1000)}` : p.minutes}<Navigation size={15} aria-hidden fill="currentColor" style={{ transform: `rotate(${turn - 45}deg)` }} /></b><small>{p.minutes > 90 ? "km" : "min"} {compass(turn).split("-").map((w) => w[0]!.toUpperCase()).join("")}<span className="sr"> ({compass(turn)})</span></small></span>
          <span><span className="title">{placeName(p)}</span>{helps(p.look.state) || p.look.people ? <p>{because(p.look, p, now, SUPPLY)}</p> : p.look.state === "none" ? <p>{SUPPLY.none}</p> : null}<p className="soft">{[p.open.note, p.who && WHO[p.who], p.fee && "Costs money", p.customers && "Customers only", p.key && "Needs a key", p.wheel === "yes" && "Wheelchair access", !p.name && !p.insideName && p.where].filter(Boolean).join(" · ")}</p></span>
          <Gauge look={p.look} /></Link></li>;
      })}</ul>
      {!all && list.length > 8 && <button className="btn" onClick={() => setAll(true)}>Show {list.length - 8} more</button>}
    </>
  );
}

const KIND = { pharmacy: "Pharmacy", supermarket: "Supermarket", convenience: "Convenience store" };
/** Asked for only when needed, because it uses a shared public service. */
function Shops({ here, now }: { here: Here; now: boolean }) {
  const [s, set] = useState<{ shops: Shop[]; down: boolean } | "wait" | null>(null);
  const load = useCallback(() => { void call<{ shops: Shop[]; down: boolean }>(`/shops?lat=${here.lat}&lon=${here.lon}`).then(set, () => set({ shops: [], down: true })); }, [here]);
  useEffect(() => { if (now) load(); }, [now, load]);
  if (!s && !now) return <button className="btn" onClick={() => { set("wait"); load(); }}>Show shops that sell them</button>;
  return (
    <section className="stack"><h2>Shops that usually sell them</h2>
      {!s || s === "wait" ? <p className="soft">Looking for shops…</p> : s.shops.length === 0 ? <p>{s.down ? "The shop search is not answering right now." : "No pharmacy or supermarket is on the map within about 2 km."} <a href={`https://www.google.com/maps/search/pharmacy/@${here.lat},${here.lon},15z`} rel="noreferrer">Search in Google Maps</a></p>
        : <ul className="lines">{s.shops.map((x) => <li key={x.url}><a href={`https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${x.lat},${x.lon}`} rel="noreferrer"><b>{x.name}</b></a><p className="small soft">{KIND[x.type]}, {x.minutes} min walk{x.where && `, ${x.where}`}</p></li>)}</ul>}
    </section>
  );
}
