"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { cycles, ics, isDay, notable, num, toDay, type Day } from "@/core/cycle";

const KEY = "hermap:days", EVENT = "hermap:days";
const watch = (f: () => void) => { window.addEventListener(EVENT, f); window.addEventListener("storage", f); return () => { window.removeEventListener(EVENT, f); window.removeEventListener("storage", f); }; };
const raw = () => { try { return localStorage.getItem(KEY) ?? "[]"; } catch { return "[]"; } };
const parse = (s: string): Day[] => { try { const x: unknown = JSON.parse(s); return Array.isArray(x) ? [...new Set(x.filter(isDay))].sort() : []; } catch { return []; } };
const nice = (d: Day, year = false) => new Date(`${d}T12:00:00`).toLocaleDateString("en", { day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}) });
const download = (name: string, text: string, type: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); URL.revokeObjectURL(a.href); };

export function Calendar() {
  const text = useSyncExternalStore(watch, raw, () => null), [shift, setShift] = useState(0), [say, setSay] = useState(""), file = useRef<HTMLInputElement>(null);
  if (text === null) return <p className="soft">Opening your calendar…</p>;
  const days = parse(text), marked = new Set(days), today = toDay(new Date()), c = cycles(days), notes = notable(c, days, today);
  const save = (d: Day[]) => { try { if (d.length) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY); setSay(""); } catch { setSay("This browser does not let pages keep data. Private windows often block it."); } window.dispatchEvent(new Event(EVENT)); };
  const month = new Date(); month.setDate(1); month.setMonth(month.getMonth() + shift);
  const lead = (month.getDay() + 6) % 7, count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(), title = month.toLocaleDateString("en", { month: "long", year: "numeric" });
  const left = c.next ? num(c.next.likely) - num(today) : 0;
  async function load(f: File | undefined) {
    if (!f) return;
    const got = f.size < 200_000 ? parse(await f.text().catch(() => "")) : [];
    if (got.length) { save([...new Set([...days, ...got])].sort()); setSay(`Added ${got.length} days from the file.`); } else setSay("That file has no days from this calendar in it.");
    if (file.current) file.current.value = "";
  }
  return (
    <div className="two">
      <section className="stack" aria-label="Calendar">
        <div className="row" style={{ justifyContent: "space-between" }}><button className="btn" aria-label="Month before" onClick={() => setShift(shift - 1)}><ChevronLeft size={20} aria-hidden /></button><h2 aria-live="polite">{title}</h2><button className="btn" aria-label="Month after" onClick={() => setShift(shift + 1)}><ChevronRight size={20} aria-hidden /></button></div>
        <div className="month">{["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <span key={d}>{d}</span>)}{Array.from({ length: lead }, (_, i) => <i key={i} />)}
          {Array.from({ length: count }, (_, i) => { const d = toDay(new Date(month.getFullYear(), month.getMonth(), i + 1, 12)), on = marked.has(d), maybe = !on && !!c.next && d >= c.next.from && d <= c.next.to; return <button key={d} className={`day${maybe ? " maybe" : ""}${d === today ? " today" : ""}`} aria-pressed={on} aria-label={`${nice(d, true)}${maybe ? ", next period may start" : ""}`} disabled={d > today} onClick={() => save(on ? days.filter((x) => x !== d) : [...days, d].sort())}>{i + 1}</button>; })}</div>
        <p className="small soft">Black: you marked it. Dashed: your next period may start. Underlined: today.</p>
      </section>
      <div className="stack loose">
        <section className="stack tight" aria-live="polite">
          {c.next ? <><h2>{today > c.next.to ? `Later than usual by ${num(today) - num(c.next.to)} ${num(today) - num(c.next.to) === 1 ? "day" : "days"}` : left > 0 ? `Next period in about ${left} ${left === 1 ? "day" : "days"}` : "Your next period may start now"}</h2><p>Most likely between {nice(c.next.from)} and {nice(c.next.to)}.</p><p className="soft">Your usual cycle is {c.usual} days, from {c.lengths.length === 1 ? "one cycle" : `the last ${Math.min(6, c.lengths.length)} cycles`} you marked. Do not use this to avoid or plan a pregnancy.</p></>
            : <><h2>{c.starts.length ? "One more to go" : "Mark your last period"}</h2><p>{c.starts.length ? "Mark another period, before or after this one. Two are enough for a first guess." : "Go back a month or two and mark what you remember. Two periods are enough for a first guess."}</p></>}
        </section>
        {notes.length > 0 && <div className="note stack tight">{notes.map((n) => <p key={n}>{n}</p>)}<p>This is often harmless, and still worth asking a doctor about. <Link href="/guide/when-to-get-help">When to get help</Link></p></div>}
        <section className="stack"><h2>Your data, your file</h2><p>If you clear this browser or change phones, the calendar is gone. Keep a copy if you want one.</p>
          <div className="row"><button className="btn" disabled={!days.length} onClick={() => download("my-days.json", JSON.stringify(days), "application/json")}>Save a copy</button><button className="btn" onClick={() => file.current?.click()}>Open a copy</button><input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void load(e.target.files?.[0])} />
            {c.next && <button className="btn" onClick={() => download("reminder.ics", ics(c.next!, "Pack a spare"), "text/calendar")}>Calendar reminder</button>}
            <button className="btn" disabled={!days.length} onClick={() => { if (confirm("Delete every day you marked? This cannot be undone.")) { save([]); setSay("Deleted. Nothing is left."); } }}>Delete everything</button></div>
          <p className="small soft">The reminder is called “Pack a spare”, so a shared calendar gives nothing away.</p><p role="status">{say}</p></section>
      </div>
    </div>
  );
}
