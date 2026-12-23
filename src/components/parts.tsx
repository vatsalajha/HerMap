import type { Level, Look, State } from "@/core/stock";
import { WORD } from "@/core/stock";

/** Two dispenser columns, one half full: the site's mark and its status sign share a shape. */
export function Mark({ size = 28 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden><rect x="2" y="2" width="24" height="24" rx="5" fill="currentColor" /><g fill="var(--bar, #ffd100)"><rect x="7" y="7" width="5.5" height="14" rx="1.5" /><rect x="15.5" y="14" width="5.5" height="7" rx="1.5" /></g></svg>;
}
const FILL: Record<Level, number> = { ok: 1, low: 0.35, out: 0 };
const TINT: Record<State, string> = { stocked: "var(--good)", low: "var(--warn)", out: "var(--bad)", listed: "var(--ink)", none: "var(--soft)", gone: "var(--soft)", unknown: "var(--soft)" };
const SHORT: Partial<Record<State, string>> = { listed: "Listed", unknown: "Not checked", gone: "Closed" };
/** Left column pads, right column tampons. A dashed column means nobody has said. A yellow one is only on a list. */
export function Gauge({ look, big, bare }: { look: Look; big?: boolean; bare?: boolean }) {
  const tint = TINT[look.state], h = big ? 84 : 34;
  const column = (x: number, l?: Level) => {
    const none = look.state === "none" || look.state === "gone";
    return <g key={x}><rect x={x} y="2" width="18" height="36" rx="4" fill={look.state === "listed" && !l ? "var(--sign)" : "none"} stroke={tint} strokeWidth="2.5" strokeDasharray={l || none || look.state === "listed" ? undefined : "4 3.4"} />
      {l && FILL[l] > 0 && <rect x={x + 3.6} y={5.6 + 28.8 * (1 - FILL[l])} width="10.8" height={28.8 * FILL[l]} rx="1.6" fill={tint} />}
      {none && <path d={`M${x + 4.5} 33.5 L${x + 13.5} 6.5`} stroke={tint} strokeWidth="2.5" />}</g>;
  };
  const svg = <svg width={(h * 48) / 40} height={h} viewBox="0 0 48 40" aria-hidden>{column(4, look.pads?.state)}{column(26, look.tampons?.state)}</svg>;
  return bare ? svg : <span className="gauge" style={{ color: tint }}>{svg}<span>{SHORT[look.state] ?? WORD[look.state]}</span></span>;
}
export const toneOf = (s: State) => ({ color: TINT[s] });
