/** Is it open now? Works out the clock and the sun at the place, not at the server. */
import OpeningHours from "opening_hours";
import tz from "tz-lookup";

export type Open = { open: boolean | null; note?: string };
const zones = new Map<string, Intl.DateTimeFormat>();
/** The wall clock at the place, as a Date whose local fields read like that clock. */
export function wall(lat: number, lon: number, now: Date): Date {
  const zone = tz(lat, lon);
  let f = zones.get(zone);
  if (!f) zones.set(zone, (f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })));
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, +x.value]));
  return new Date(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!);
}

/** Sunrise and sunset on the place's own clock, good to a few minutes. Nothing near the poles, where the sun may not set. */
export function sun(lat: number, lon: number, now: Date): { rise: string; set: string } | null {
  const local = wall(lat, lon, now), rad = Math.PI / 180;
  const day = Math.round((Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()) - Date.UTC(local.getFullYear(), 0, 0)) / 86_400_000);
  const b = (2 * Math.PI * (day - 81)) / 364, drift = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const tilt = 23.45 * rad * Math.sin((2 * Math.PI * (284 + day)) / 365);
  const cos = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(tilt)) / (Math.cos(lat * rad) * Math.cos(tilt));
  if (cos < -1 || cos > 1) return null;
  const half = (Math.acos(cos) / rad) * 4, noon = 720 - 4 * lon - drift;
  const offset = Math.round((Date.UTC(local.getFullYear(), local.getMonth(), local.getDate(), local.getHours(), local.getMinutes()) - now.getTime()) / 60_000);
  const text = (m: number) => { const x = Math.round((((m + offset) % 1440) + 1440) % 1440); return `${String(Math.floor(x / 60) % 24).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`; };
  return { rise: text(noon - half), set: text(noon + half) };
}

const clock = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: d.getMinutes() ? "2-digit" : undefined }).replace(":00", "").toLowerCase();
export function openNow(p: { hours?: string; lat: number; lon: number; shut?: boolean }, now = new Date()): Open {
  if (p.shut) return { open: false, note: "Listed as closed" };
  if (!p.hours) return { open: null };
  if (p.hours.trim() === "24/7") return { open: true, note: "Always open" };
  let rule = p.hours;
  if (/sun(rise|set)|dawn|dusk/i.test(rule)) {
    const s = sun(p.lat, p.lon, now);
    if (!s || /\((sun|dawn|dusk)/i.test(rule)) return { open: null };
    rule = rule.replace(/sunrise|dawn/gi, s.rise).replace(/sunset|dusk/gi, s.set);
  }
  try {
    const t = wall(p.lat, p.lon, now), oh = new OpeningHours(rule, null);
    if (oh.getUnknown(t)) return { open: null };
    const open = oh.getState(t), next = oh.getNextChange(t);
    if (!next) return { open, note: open ? "Always open" : "Closed" };
    const today = next.toDateString() === t.toDateString(), tomorrow = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1).toDateString() === next.toDateString();
    const midnight = open && tomorrow && next.getHours() + next.getMinutes() === 0;
    if (open) return { open, note: today ? `Open until ${clock(next)}` : midnight ? "Open until midnight" : tomorrow ? `Open until ${clock(next)} tomorrow` : "Open all day" };
    return { open, note: `Opens ${today ? "" : tomorrow ? "tomorrow " : `${next.toLocaleDateString("en-US", { weekday: "long" })} `}at ${clock(next)}` };
  } catch { return { open: null }; }
}
