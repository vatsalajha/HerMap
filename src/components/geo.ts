"use client";
/** Small browser helpers: position, direction, and one place where all requests go. */
export type Here = { lat: number; lon: number };
export function locate(): Promise<Here> {
  return new Promise((ok, no) => {
    if (!("geolocation" in navigator)) return no(new Error("This browser cannot share its position. Search for a place instead."));
    navigator.geolocation.getCurrentPosition(
      // Four decimals are about 11 metres. The server needs no more than that.
      (p) => ok({ lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4) }),
      (e) => no(new Error(e.code === 1 ? "Your browser did not share your position. Search for a place instead." : "Your position could not be found. Search for a place instead.")),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  });
}
export function bearing(a: Here, b: Here): number {
  const r = Math.PI / 180, d = (b.lon - a.lon) * r;
  return (Math.atan2(Math.sin(d) * Math.cos(b.lat * r), Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos(d)) / r + 360) % 360;
}
export const compass = (deg: number) => ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][Math.round(deg / 45) % 8]!;
export class Down extends Error {}
export async function call<T>(path: string, init?: { method?: string; body?: unknown; key?: string; signal?: AbortSignal }): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/v1${path}`, { method: init?.method ?? (init?.body ? "POST" : "GET"), signal: init?.signal, headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...(init?.key ? { Authorization: `Bearer ${init.key}` } : {}) }, body: init?.body ? JSON.stringify(init.body) : undefined });
  } catch (e) { if ((e as Error).name === "AbortError") throw e; throw new Down("No connection. Check your signal and try again."); }
  const d = (await r.json().catch(() => ({ error: "The answer could not be read." }))) as T & { error?: string };
  if (!r.ok) throw r.status === 503 ? new Down("No connection. Check your signal and try again.") : new Error(d.error ?? "Something went wrong.");
  return d;
}
