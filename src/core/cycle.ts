/** A cycle calendar as plain sums over dates. It runs in the browser only. */
export type Day = string;
const MS = 86_400_000;
export const toDay = (d: Date): Day => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const num = (d: Day) => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / MS);
export const fromNum = (n: number): Day => new Date(n * MS).toISOString().slice(0, 10);
export const plus = (d: Day, n: number) => fromNum(num(d) + n);
export const isDay = (s: unknown): s is Day => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromNum(num(s)) === s;

export type Cycles = { starts: Day[]; lengths: number[]; next?: { from: Day; to: Day; likely: Day }; usual?: number; spread?: number };
/** Bleeding days become starts: a day opens a new period when the one before it is at least 10 days away. */
export function cycles(days: Iterable<Day>): Cycles {
  const all = [...new Set(days)].filter(isDay).sort();
  const starts = all.filter((d, i) => i === 0 || num(d) - num(all[i - 1]!) >= 10);
  // A gap over 90 days is more likely a month nobody wrote down than one cycle.
  const lengths = starts.slice(1).map((d, i) => num(d) - num(starts[i]!)).filter((n) => n <= 90);
  if (!lengths.length) return { starts, lengths };
  const recent = lengths.slice(-6);
  const sorted = recent.toSorted((a, b) => a - b);
  const usual = Math.round(sorted.length % 2 ? sorted[(sorted.length - 1) / 2]! : (sorted[sorted.length / 2 - 1]! + sorted[sorted.length / 2]!) / 2);
  const spread = Math.max(recent.length < 3 ? 4 : 2, Math.ceil((sorted.at(-1)! - sorted[0]!) / 2));
  const last = starts.at(-1)!;
  return { starts, lengths, usual, spread, next: { from: plus(last, usual - spread), to: plus(last, usual + spread), likely: plus(last, usual) } };
}

/** Things a clinic would want to hear about. The limits are the ones in the guide, with their sources. */
export function notable(c: Cycles, days: Iterable<Day>, today: Day): string[] {
  const out: string[] = [];
  const set = new Set(days);
  const last = c.starts.at(-1);
  if (c.lengths.slice(-3).some((n) => n < 21)) out.push("A recent cycle was shorter than 21 days.");
  if (c.lengths.slice(-3).some((n) => n > 45)) out.push("A recent cycle was longer than 45 days.");
  if (last && num(today) - num(last) > 90) out.push("The last period on this calendar began more than 90 days ago.");
  for (const s of c.starts.slice(-3)) { let n = 0; while (set.has(plus(s, n))) n++; if (n > 7) { out.push("A recent period lasted longer than 7 days."); break; } }
  return out;
}

export function ics(next: { from: Day; to: Day }, title: string): string {
  const d = (x: Day) => x.replaceAll("-", "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HerMap//EN", "BEGIN:VEVENT", `UID:${d(next.from)}@hermap`, `DTSTAMP:${d(next.from)}T000000Z`, `DTSTART;VALUE=DATE:${d(next.from)}`, `DTEND;VALUE=DATE:${d(plus(next.to, 1))}`, `SUMMARY:${title.replace(/([,;\\])/g, "\\$1").replace(/\r?\n/g, " ")}`, "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
