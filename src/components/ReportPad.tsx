"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { metres } from "@/core/place";
import type { Level } from "@/core/stock";
import { WORDS, type Lang, type Words } from "@/core/words";
import { call, type Here } from "./geo";
import { forget, send, type Sent } from "./queue";

type Said = { pads?: Level; tampons?: Level; kind: "stock" | "none" | "gone" };
const ICON: Record<Level, number> = { ok: 1, low: 0.35, out: 0 };
/** Every tap is saved at once. A second tap corrects the first, so there is no send button to miss. */
export function ReportPad({ place, sign, lang = "en", at }: { place: string; sign?: string; lang?: Lang; at?: Here }) {
  const w: Words = WORDS[lang], router = useRouter();
  const [said, setSaid] = useState<Said | null>(null), [state, setState] = useState<{ sent?: Sent; later?: boolean; error?: string; undone?: boolean }>({});
  const near = useRef(false), chain = useRef(Promise.resolve());

  function say(next: Said) {
    setSaid(next); setState((s) => ({ sent: s.sent }));
    // Taps are sent one after another, so the last one always wins.
    chain.current = chain.current.then(async () => {
      try {
        // The check happens on the phone. Only yes or no is sent.
        if (at && !near.current && "permissions" in navigator && (await navigator.permissions.query({ name: "geolocation" })).state === "granted") {
          near.current = await new Promise<boolean>((ok) => navigator.geolocation.getCurrentPosition((p) => ok(metres(at, { lat: p.coords.latitude, lon: p.coords.longitude }) < 120), () => ok(false), { timeout: 1500, maximumAge: 120_000 }));
        }
        const r = await send({ place, ...next, ...(sign ? { sign } : {}), ...(near.current ? { near: true } : {}) });
        setState(r === "later" ? { later: true } : { sent: r });
        if (r !== "later") router.refresh();
      } catch (e) { setSaid(null); setState({ error: (e as Error).message }); }
    });
  }
  async function back() {
    try { if (state.sent) await call("/reports", { method: "DELETE", body: { id: state.sent.id, undo: state.sent.undo } }); else forget(place); setSaid(null); setState({ undone: true }); router.refresh(); } catch (e) { setState({ ...state, error: (e as Error).message }); }
  }
  const row = (key: "pads" | "tampons") => (
    <fieldset><legend>{w[key]}</legend><div className="seg">{(["ok", "low", "out"] as const).map((l) => (
      <button key={l} type="button" aria-pressed={said?.kind === "stock" && said[key] === l} onClick={() => say({ kind: "stock", ...(said?.kind === "stock" ? { pads: said.pads, tampons: said.tampons } : {}), [key]: l })}>
        <svg width="16" height="26" viewBox="0 0 16 26" aria-hidden><rect x="1" y="1" width="14" height="24" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />{ICON[l] > 0 && <rect x="4" y={4 + 18 * (1 - ICON[l])} width="8" height={18 * ICON[l]} rx="1" fill="currentColor" />}</svg>{w[l]}</button>))}</div></fieldset>
  );
  return (
    <div className="pad" lang={lang} dir={w.dir}>
      <h2>{w.ask}</h2>
      {row("pads")}{row("tampons")}
      <div className="stack tight"><button type="button" className="btn" aria-pressed={said?.kind === "none"} onClick={() => say({ kind: "none" })}>{w.none}</button><button type="button" className="plain" onClick={() => say({ kind: "gone" })}>{w.closed}</button></div>
      <div role="status">{state.error ? <p className="err">{state.error}</p> : state.undone ? <p>{w.undone}</p> : said && (state.sent || state.later) ? <p className="row fresh"><b>{state.later ? w.later : w.thanks}</b><button type="button" className="plain" onClick={() => void back()}>{w.undo}</button></p> : null}</div>
    </div>
  );
}
