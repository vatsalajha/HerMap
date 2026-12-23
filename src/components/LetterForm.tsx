"use client";
import { useState } from "react";
import { COST, cost, KINDS, letter, type Kind } from "@/core/letter";
import { RULES } from "@/core/rights";
export function LetterForm() {
  const [kind, setKind] = useState<Kind>("college"), [place, setPlace] = useState(""), [people, setPeople] = useState(""), [rule, setRule] = useState(""), [name, setName] = useState(""), [mine, setMine] = useState<string | null>(null), [copied, setCopied] = useState(false);
  const count = Math.min(2_000_000, Math.max(0, Math.floor(+people || 0))), fit = RULES.filter((r) => r.line && r.for?.some((f) => f === kind)), auto = letter({ kind, place, people: count, rule: fit.some((r) => r.id === rule) ? rule : undefined, name }), text = mine ?? auto, c = count ? cost(count) : null;
  const subject = `Free period products at ${place || "your building"}`;
  return (
    <div className="two">
      <div className="stack">
        <label className="field"><span>What kind of place is it?</span><select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></label>
        <label className="field"><span>Its name</span><input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={120} placeholder="Rutgers University–New Brunswick" /></label>
        <label className="field"><span>How many people there menstruate, roughly?</span><input inputMode="numeric" value={people} onChange={(e) => setPeople(e.target.value.replace(/\D/g, ""))} maxLength={7} placeholder="5000" /></label>
        {c && <p className="note">About ${c.low.toLocaleString("en-US")} to ${c.high.toLocaleString("en-US")} a year for products. The low end is <a href={COST.lowFrom.url} rel="noreferrer">{COST.lowFrom.name}</a>. The high end is the <a href={COST.highFrom.url} rel="noreferrer">{COST.highFrom.name}</a>. Both are US prices from around 2020.</p>}
        {fit.length > 0 && <label className="field"><span>A law to mention</span><select value={rule} onChange={(e) => setRule(e.target.value)}><option value="">None</option>{fit.map((r) => <option key={r.id} value={r.id}>{r.place}{r.pending ? " (bill, not law yet)" : ""}</option>)}</select></label>}
        <label className="field"><span>Your name</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" /></label>
      </div>
      <div className="stack">
        <label className="field"><span>Your letter</span><textarea rows={24} value={text} onChange={(e) => { setMine(e.target.value); setCopied(false); }} /></label>
        <div className="row"><button className="btn main" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}>{copied ? "Copied" : "Copy the letter"}</button><a className="btn" href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`}>Open in email</a>{mine !== null && <button className="plain" onClick={() => setMine(null)}>Undo my edits</button>}</div>
      </div>
    </div>
  );
}
