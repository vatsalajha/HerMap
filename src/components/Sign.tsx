import { headers } from "next/headers";
import { placeName, type Place } from "@/core/place";
import { WORDS } from "@/core/words";
import { signFor } from "@/server/live";
import { Code } from "./Code";

/** The address the site is reached at. Set SITE_URL in production, so that a printed code never points anywhere else. */
export async function origin(): Promise<string> {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const h = await headers(), host = h.get("host") ?? "localhost:3000";
  return `${/^(localhost|127\.|\[::1\])/.test(host) ? "http" : "https"}://${host}`;
}
export async function Sign({ place, base }: { place: Place; base: string }) {
  const url = `${base}/r/${place.id}?s=${await signFor(place.id)}`;
  return (
    <article className="sign">
      <header><p>{WORDS.en.sign}<br />Scan and tell us.</p><ul>{Object.entries(WORDS).filter(([k]) => k !== "en").map(([k, w]) => <li key={k} lang={k} dir={"dir" in w ? w.dir : undefined}>{w.sign}</li>)}</ul></header>
      <div className="code"><Code text={url} label={`QR code for ${placeName(place)}`} /></div>
      <footer><b>{placeName(place)}</b><span>{[place.where, "One tap. No app, no account, no name."].filter(Boolean).join(". ")}</span></footer>
    </article>
  );
}
