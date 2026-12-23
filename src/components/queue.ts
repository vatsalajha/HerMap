"use client";
import type { NewReport } from "@/server/live";
import type { Look } from "@/core/stock";
import { call, Down } from "./geo";

const KEY = "hermap:waiting";
const read = (): NewReport[] => { try { const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(x) ? (x as NewReport[]) : []; } catch { return []; } };
const write = (q: NewReport[]) => { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* storage may be off */ } };
export type Sent = { id: string; undo: string; look: Look };
/** Sends a report, or keeps it on this device until there is signal. One waits per place. */
export async function send(r: NewReport): Promise<Sent | "later"> {
  const rest = read().filter((x) => x.place !== r.place);
  try { const s = await call<Sent>("/reports", { body: r }); write(rest); return s; }
  catch (e) { if (!(e instanceof Down)) throw e; write([...rest, { ...r, at: Date.now() }]); return "later"; }
}
export const forget = (place: string) => write(read().filter((x) => x.place !== place));
let busy = false;
export async function flush(): Promise<number> {
  const q = read();
  if (busy || !q.length) return 0;
  busy = true;
  let n = 0;
  const left: NewReport[] = [];
  for (const r of q) try { await call("/reports", { body: r }); n++; } catch (e) { if (e instanceof Down) left.push(r); }
  write(left); busy = false;
  return n;
}
